#!/bin/sh
# Une las pantallas con la conexión al servidor propio. Uso: ./armar.sh [dirección de la API]
cd "$(dirname "$0")" && rm -rf web && mkdir web && cp -r pagina/* web/ && cp cliente/nube.js web/ && printf "export const API = '%s';\n" "${1:-/api}" > web/config.js && cp pagina/motor.js pagina/calculo.js servidor/ && sed -i 's|<meta name="claude:search"[^>]*>||' web/index.html
