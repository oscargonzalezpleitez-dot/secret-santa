# Secret Santa Veterinaria Usam

Página de intercambio de regalos con cifrado en el navegador.

## Archivos

- `index.html`: estructura y estilos.
- `app.js`: lógica, cifrado y sorteo. Aquí va la configuración de Firebase.
- `firestore.rules`: reglas de seguridad de Firestore.

## Puesta en marcha

1. En la consola de Firebase, crea un proyecto y activa **Firestore Database** (plan Spark, gratuito).
2. En **Configuración del proyecto > Tus apps**, registra una app web y copia el objeto `firebaseConfig` dentro de `FIREBASE_CONFIG` en `app.js` (reemplaza los valores `REEMPLAZAR`).
3. En Firestore, pestaña **Reglas**, pega el contenido de `firestore.rules` y publica.
4. Sube los archivos a un repositorio de GitHub y activa **Settings > Pages** (rama principal, carpeta raíz).

## Cómo funciona

- Quien crea el intercambio recibe un enlace con la clave en el fragmento (`#...`). El fragmento no se envía al servidor.
- Quien tenga ese enlace puede sortear una sola vez. El sorteo genera una clave personal para cada participante y muestra un enlace personal a cada uno.
- Firestore solo guarda texto cifrado (nombres, deseos y asignaciones). No guarda claves.

## Límites de privacidad (leer antes de usar)

- **Lo que la base de datos no revela:** en la consola de Firebase solo aparecen bloques cifrados y el estado `sorteado`. Nombres, deseos y asignaciones no son legibles sin el enlace.
- **Quien sortea sí ve todo:** durante el sorteo, el navegador de quien lo ejecuta conoce las asignaciones. Por eso se recomienda que lo haga alguien distinto al desarrollador.
- **El administrador de la página puede modificar el código:** ninguna medida técnica impide que quien controla el sitio cambie `app.js`. Para verificarlo, el código es público en GitHub y cualquiera puede revisarlo.
- **Los enlaces personales no se recuperan:** se muestran una sola vez. Si se pierden, no hay forma de volver a verlos.
- **El dueño de Firebase puede borrar documentos** desde la consola (las reglas solo bloquean el borrado desde la página).
- **Cualquiera con la URL puede crear intercambios.** Si hay abuso, se puede añadir Firebase App Check más adelante.
