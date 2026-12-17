// Secret Santa Veterinaria Usam
// Todo se cifra en el navegador (AES-256-GCM). Firestore solo guarda texto cifrado.
// Las claves viajan en el fragmento (#...) de los enlaces; el fragmento nunca se envía al servidor.

// MODO_LOCAL = true: guarda los datos en localStorage del mismo navegador (pruebas).
// MODO_LOCAL = false: guarda en Firestore (producción, requiere firebaseConfig).
const MODO_LOCAL = false;

const COLECCION = "grupos";
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBxj3bz_PvKCa9P9s7YguyarFM3H7ZjwoI",
  authDomain: "secret-santa-446fb.firebaseapp.com",
  projectId: "secret-santa-446fb",
  storageBucket: "secret-santa-446fb.firebasestorage.app",
  messagingSenderId: "192930253906",
  appId: "1:192930253906:web:7b560229a357e07834238b"
};

// Adaptador de almacenamiento: misma interfaz para localStorage y Firestore.
const DB = MODO_LOCAL
  ? {
      async set(id, datos) {
        localStorage.setItem(COLECCION + ":" + id, JSON.stringify(datos));
      },
      async get(id) {
        const raw = localStorage.getItem(COLECCION + ":" + id);
        return { exists: raw !== null, data: () => (raw !== null ? JSON.parse(raw) : undefined) };
      },
      async update(id, cambios) {
        const raw = localStorage.getItem(COLECCION + ":" + id);
        if (raw === null) throw new Error("No existe");
        const actual = JSON.parse(raw);
        if (actual.sorteado) throw new Error("Ya sorteado");
        localStorage.setItem(COLECCION + ":" + id, JSON.stringify({ ...actual, ...cambios }));
      }
    }
  : (() => {
      firebase.initializeApp(FIREBASE_CONFIG);
      const fs = firebase.firestore();
      return {
        set: (id, datos) => fs.collection(COLECCION).doc(id).set(datos),
        get: (id) => fs.collection(COLECCION).doc(id).get(),
        update: (id, cambios) => fs.collection(COLECCION).doc(id).update(cambios)
      };
    })();

const app = document.getElementById("app");
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const gid = params.get("g");
const pidx = params.get("p");
const claveHash = location.hash.slice(1);
const BASE = location.origin + location.pathname;

const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- utilidades ----------
function aB64(bytes) {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function desdeB64(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
function escHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const nuevaClave = () => crypto.getRandomValues(new Uint8Array(32));

async function cifrar(claveBytes, obj) {
  const key = await crypto.subtle.importKey("raw", claveBytes, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)));
  return { iv: aB64(iv), ct: aB64(new Uint8Array(ct)) };
}
async function descifrar(claveBytes, caja) {
  const key = await crypto.subtle.importKey("raw", claveBytes, "AES-GCM", false, ["decrypt"]);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: desdeB64(caja.iv) }, key, desdeB64(caja.ct));
  return JSON.parse(dec.decode(pt));
}

function barajar(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
// perm[g] = índice de la persona que le toca regalar a g. Ninguna se asigna a sí misma ni a una exclusión.
function sortearCombinacion(gente) {
  const n = gente.length;
  for (let intento = 0; intento < 10000; intento++) {
    const perm = barajar([...Array(n).keys()]);
    if (perm.every((r, g) => r !== g && !gente[g].excluir.includes(r))) return perm;
  }
  return null;
}

// ---------- vista: crear intercambio ----------
let gente = [];
const nuevaPersona = () => ({ nombre: "", deseos: "", excluir: [] });

function pintarLista() {
  $("lista").innerHTML = gente
    .map(
      (p, i) => `
    <div class="card">
      <div class="fila">
        <input class="nom" data-i="${i}" value="${escHtml(p.nombre)}" placeholder="Nombre de la persona">
        <button class="peq quitar" data-i="${i}" title="Quitar">✕</button>
      </div>
      <textarea class="des" data-i="${i}" placeholder="Lista de deseos (opcional)">${escHtml(p.deseos)}</textarea>
      <details>
        <summary>No puede regalar a… (${p.excluir.length})</summary>
        ${gente
          .map((q, j) =>
            j === i
              ? ""
              : `<label class="chk"><input type="checkbox" class="exc" data-i="${i}" data-j="${j}" ${
                  p.excluir.includes(j) ? "checked" : ""
                }> ${escHtml(q.nombre || "(sin nombre)")}</label>`
          )
          .join("")}
      </details>
    </div>`
    )
    .join("");
}

function aviso(texto) {
  $("resultado").innerHTML = `<div class="err">${escHtml(texto)}</div>`;
}

function vistaCrear() {
  app.innerHTML = `
    <h1>Secret Santa Veterinaria Usam</h1>
    <p class="nota">Todo se cifra en tu navegador. La base de datos solo guarda texto cifrado y ninguna clave.</p>
    <label>Título del intercambio<input id="titulo" placeholder="Ej. Intercambio 2026"></label>
    <label>Presupuesto (opcional)<input id="presupuesto" placeholder="Ej. $10"></label>
    <label>Fecha de revelación (opcional)<input id="fecha" type="date"></label>
    <h2>Participantes</h2>
    <div id="lista"></div>
    <button id="agregar" class="sec">+ Agregar participante</button>
    <button id="crear">Crear intercambio</button>
    <div id="resultado"></div>`;

  gente = [nuevaPersona(), nuevaPersona(), nuevaPersona()];
  pintarLista();

  $("agregar").onclick = () => {
    gente.push(nuevaPersona());
    pintarLista();
  };

  $("lista").addEventListener("input", (e) => {
    const t = e.target;
    if (t.classList.contains("nom")) gente[Number(t.dataset.i)].nombre = t.value;
    if (t.classList.contains("des")) gente[Number(t.dataset.i)].deseos = t.value;
  });

  $("lista").addEventListener("change", (e) => {
    const t = e.target;
    const i = Number(t.dataset.i);
    if (t.classList.contains("nom")) {
      gente[i].nombre = t.value.trim();
      pintarLista();
    }
    if (t.classList.contains("exc")) {
      const j = Number(t.dataset.j);
      const ex = gente[i].excluir;
      if (t.checked) {
        if (!ex.includes(j)) ex.push(j);
      } else {
        gente[i].excluir = ex.filter((x) => x !== j);
      }
      pintarLista();
    }
  });

  $("lista").addEventListener("click", (e) => {
    if (!e.target.classList.contains("quitar")) return;
    const i = Number(e.target.dataset.i);
    gente.splice(i, 1);
    gente.forEach((p) => (p.excluir = p.excluir.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x))));
    pintarLista();
  });

  $("crear").onclick = crearIntercambio;
}

async function crearIntercambio() {
  $("resultado").innerHTML = "";
  if (gente.length < 3) return aviso("Se necesitan al menos 3 participantes.");
  const nombres = gente.map((p) => p.nombre.trim());
  if (nombres.some((n) => !n)) return aviso("Todos los participantes necesitan nombre.");
  if (new Set(nombres.map((n) => n.toLowerCase())).size !== nombres.length)
    return aviso("Los nombres deben ser distintos.");

  const datos = {
    titulo: $("titulo").value.trim() || "Secret Santa Veterinaria Usam",
    presupuesto: $("presupuesto").value.trim(),
    fecha: $("fecha").value,
    gente: gente.map((p, i) => ({ nombre: nombres[i], deseos: p.deseos.trim(), excluir: p.excluir }))
  };

  const clave = nuevaClave();
  const caja = await cifrar(clave, datos);
  const id = aB64(crypto.getRandomValues(new Uint8Array(16)));
  await DB.set(id, { ct: caja.ct, iv: caja.iv, sorteado: false });

  const enlace = `${BASE}?g=${id}#${aB64(clave)}`;
  $("resultado").innerHTML = `
    <div class="ok">
      <p><strong>Intercambio creado.</strong> Guarda este enlace: quien lo tenga podrá sortear, una sola vez.</p>
      <input readonly id="enlace" value="${escHtml(enlace)}">
      <button id="copiarE">Copiar enlace</button>
      <p class="nota">Recomendación de privacidad: que el enlace lo use alguien distinto al desarrollador de la página, para que quien administra el código no pueda ver los resultados.</p>
    </div>`;
  $("copiarE").onclick = () => navigator.clipboard.writeText(enlace);
}

// ---------- vista: sorteo ----------
async function vistaSorteo() {
  const doc = await DB.get(gid);
  if (!doc.exists) return mostrarError("Intercambio no encontrado.");
  if (!claveHash) return mostrarError("Falta la clave en el enlace (la parte después de #).");
  const g = doc.data();

  if (g.sorteado) {
    app.innerHTML = `<h1>Secret Santa Veterinaria Usam</h1><p>Este intercambio ya fue sorteado. Abre tu enlace personal.</p>`;
    return;
  }

  app.innerHTML = `
    <h1>Sortear</h1>
    <p class="nota">Solo puede hacerse una vez. Al terminar se mostrarán los enlaces personales: cópialos antes de cerrar la página, porque no se pueden recuperar.</p>
    <button id="sortear">Sortear ahora</button>
    <div id="resultado"></div>`;
  $("sortear").onclick = () => sortear(g);
}

async function sortear(g) {
  const btn = $("sortear");
  btn.disabled = true;
  try {
    const datos = await descifrar(desdeB64(claveHash), g);
    const perm = sortearCombinacion(datos.gente);
    if (!perm) {
      btn.disabled = false;
      return aviso("No hay combinación válida con estas exclusiones. Crea un nuevo intercambio con menos restricciones.");
    }

    const asignaciones = [];
    const enlaces = [];
    for (let i = 0; i < datos.gente.length; i++) {
      const receptor = datos.gente[perm[i]];
      const claveP = nuevaClave();
      asignaciones.push(
        await cifrar(claveP, {
          titulo: datos.titulo,
          presupuesto: datos.presupuesto,
          fecha: datos.fecha,
          nombre_receptor: receptor.nombre,
          deseos_receptor: receptor.deseos
        })
      );
      enlaces.push({ quien: datos.gente[i].nombre, url: `${BASE}?g=${gid}&p=${i}#${aB64(claveP)}` });
    }

    await DB.update(gid, { sorteado: true, asignaciones });

    $("resultado").innerHTML =
      `<h2>Enlaces personales</h2>
       <p class="nota">Envía a cada persona su enlace por un canal privado. Esta lista desaparece al cerrar la página.</p>` +
      enlaces
        .map(
          (e, k) => `
        <div class="card">
          <strong>${escHtml(e.quien)}</strong>
          <input readonly value="${escHtml(e.url)}">
          <button class="copiar" data-k="${k}">Copiar</button>
        </div>`
        )
        .join("");
    document.querySelectorAll(".copiar").forEach((b) => {
      b.onclick = () => navigator.clipboard.writeText(enlaces[Number(b.dataset.k)].url);
    });
  } catch (err) {
    console.error(err);
    btn.disabled = false;
    aviso("No se pudo completar el sorteo. Si ya se sorteó desde otro dispositivo, usa tu enlace personal.");
  }
}

// ---------- vista: participante ----------
async function vistaParticipante() {
  const doc = await DB.get(gid);
  if (!doc.exists) return mostrarError("Intercambio no encontrado.");
  const g = doc.data();
  if (!g.sorteado) {
    app.innerHTML = `<h1>Secret Santa Veterinaria Usam</h1><p>Aún no se ha realizado el sorteo. Vuelve más tarde.</p>`;
    return;
  }
  const caja = g.asignaciones && g.asignaciones[Number(pidx)];
  if (!caja || !claveHash) return mostrarError("Enlace personal no válido.");

  let d;
  try {
    d = await descifrar(desdeB64(claveHash), caja);
  } catch {
    return mostrarError("Enlace personal no válido o incompleto.");
  }

  app.innerHTML = `
    <h1>${escHtml(d.titulo)}</h1>
    <div class="card">
      <p>Tu amigo secreto es:</p>
      <h2>${escHtml(d.nombre_receptor)}</h2>
      <p><strong>Deseos:</strong> ${escHtml(d.deseos_receptor || "No indicó")}</p>
      ${d.presupuesto ? `<p><strong>Presupuesto:</strong> ${escHtml(d.presupuesto)}</p>` : ""}
      ${d.fecha ? `<p><strong>Revelación:</strong> ${escHtml(d.fecha)}</p>` : ""}
    </div>
    <p class="nota">Guarda este enlace: es la única forma de ver tu asignación.</p>`;
}

function mostrarError(texto) {
  app.innerHTML = `<div class="err">${escHtml(texto)}</div>`;
}

// ---------- arranque ----------
(async function iniciar() {
  try {
    if (gid && pidx !== null) await vistaParticipante();
    else if (gid) await vistaSorteo();
    else vistaCrear();
  } catch (err) {
    console.error(err);
    mostrarError("Ocurrió un error al cargar. Revisa la configuración de Firebase.");
  }
})();
