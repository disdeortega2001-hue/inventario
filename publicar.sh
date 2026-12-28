#!/bin/sh
# Prepara docs/, que es lo que GitHub Pages muestra. El número evita que el navegador use archivos viejos.
cd "$(dirname "$0")" && ./armar.sh https://kuvgmwigbobphovinrlb.supabase.co/functions/v1/api && V=$(date +%y%m%d%H%M) && sed -i -E "s#(from '\./[a-z]+\.js)'#\1?v=$V'#g" web/*.js && sed -i -E "s#(estilos\.css|app\.js)\"#\1?v=$V\"#" web/index.html && rm -rf docs && cp -r web docs && touch docs/.nojekyll && grep -c "?v=$V" docs/index.html docs/app.js
