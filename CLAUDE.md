# Secret Santa Veterinaria Usam

Página estática de intercambio de regalos (amigo secreto). Sin build ni dependencias: HTML + JavaScript puro.

## Archivos
- `index.html`: estructura y estilos. Carga Firebase solo para el modo Firestore.
- `app.js`: lógica, cifrado AES-256-GCM (Web Crypto), sorteo y vistas. Contiene `MODO_LOCAL` y `FIREBASE_CONFIG`.
- `firestore.rules`: reglas de Firestore (colección `grupos`).
- `README.md`: despliegue y límites de privacidad.

## Estado actual
- `MODO_LOCAL = false`: usa Firestore (proyecto `secret-santa-446fb`), `FIREBASE_CONFIG` ya tiene los valores reales.
- Firestore (Edición Standard, región `nam5`) y sus reglas (`firestore.rules`) ya están creados y publicados en la consola de Firebase.
- Repositorio público: https://github.com/oscargonzalezpleitez-dot/secret-santa
- Publicado en GitHub Pages: https://oscargonzalezpleitez-dot.github.io/secret-santa/

## Reglas que no se deben romper
- Firestore nunca guarda claves ni texto en claro (nombres, deseos, asignaciones van cifrados).
- Las claves viajan solo en el fragmento `#` de la URL.
- Un intercambio se sortea una sola vez (`sorteado` pasa de false a true; las reglas lo imponen).
- No agregar logs que muestren asignaciones o datos descifrados.

## Probar en local
Desde esta carpeta: `python -m http.server 8000` y abrir http://localhost:8000
