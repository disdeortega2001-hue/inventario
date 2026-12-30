/* Fotos de productos: las reduce, prepara una miniatura y puede quitarles el fondo. */
const GRANDE = 900;
const MINI = 320;

const lienzo = (w, alto) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(alto)) });

function reducir(origen, lado) {
  const escala = Math.min(1, lado / Math.max(origen.width, origen.height));
  const c = lienzo(origen.width * escala, origen.height * escala), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(origen, 0, 0, c.width, c.height);
  return c;
}

/* WebP pesa menos. Donde el navegador no lo crea, se usa JPG, o PNG si hay partes transparentes. */
function archivo(c, transparente) {
  const crear = (tipo) => new Promise((ok) => c.toBlob(ok, tipo, 0.82));
  return crear('image/webp').then((b) => (b?.type === 'image/webp' ? b : crear(transparente ? 'image/png' : 'image/jpeg')));
}

/* Devuelve { grande, mini, vista, lienzo } a partir de un archivo o de un lienzo ya preparado. */
export async function preparar(origen, transparente = false) {
  let imagen = origen;
  if (origen instanceof Blob) {
    try { imagen = await createImageBitmap(origen, { imageOrientation: 'from-image' }); } catch { throw new Error('No se pudo leer esa imagen. Prueba con una foto JPG o PNG.'); }
  }
  const c = reducir(imagen, GRANDE);
  const [grande, mini] = await Promise.all([archivo(c, transparente), archivo(reducir(c, MINI), transparente)]);
  if (!grande || !mini) throw new Error('No se pudo preparar la imagen.');
  return { grande, mini, lienzo: c, vista: URL.createObjectURL(grande), transparente };
}

export async function desdeDireccion(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('No se pudo abrir la foto.');
  return preparar(await r.blob());
}

/* Quita el fondo cuando es liso: avanza desde los bordes mientras el color cambie poco a poco.
   Trabaja en el teléfono o la computadora; la foto no se envía a ningún otro servicio. */
export async function quitarFondo(c) {
  const { width: w, height: alto } = c, img = c.getContext('2d').getImageData(0, 0, w, alto), d = img.data, total = w * alto;
  const borde = [];
  for (let x = 0; x < w; x++) borde.push(x, (alto - 1) * w + x);
  for (let y = 0; y < alto; y++) borde.push(y * w, y * w + w - 1);
  const media = [0, 1, 2].map((k) => borde.map((i) => d[i * 4 + k]).sort((a, b) => a - b)[borde.length >> 1]);

  const lejos = (i, r, g, b) => Math.hypot(d[i * 4] - r, d[i * 4 + 1] - g, d[i * 4 + 2] - b);
  const alFondo = (i) => lejos(i, media[0], media[1], media[2]);
  const CERCA = 34, SOMBRA = 120, PASO = 9;
  const fuera = new Uint8Array(total), cola = new Int32Array(total);
  let ini = 0, fin = 0;
  const entra = (i) => { if (!fuera[i]) { fuera[i] = 1; cola[fin++] = i; } };
  for (const i of borde) if (alFondo(i) < 60) entra(i);
  while (ini < fin) {
    const i = cola[ini++], x = i % w, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    const vecinos = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
    for (const v of vecinos) {
      if (v < 0 || v >= total || fuera[v]) continue;
      const f = alFondo(v);
      // Una sombra conserva el tono del fondo: solo es más oscura y cambia de a poco.
      const gris = Math.abs((d[v * 4] - d[v * 4 + 2]) - (media[0] - media[2])) < 16;
      if (f < CERCA || (f < SOMBRA && gris && lejos(v, r, g, b) < PASO)) entra(v);
    }
  }
  const parte = fin / total;
  if (parte < 0.08 || parte > 0.97) throw new Error('No se distingue el producto del fondo. Prueba sobre una hoja blanca, con buena luz.');

  const alfa = suavizar(fuera, w, alto);
  let x0 = w, x1 = 0, y0 = alto, y1 = 0;
  for (let i = 0; i < total; i++) {
    d[i * 4 + 3] = alfa[i];
    if (alfa[i] > 40) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  c.getContext('2d').putImageData(img, 0, 0);
  const aire = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04), rec = lienzo(x1 - x0 + 1 + aire * 2, y1 - y0 + 1 + aire * 2);
  rec.getContext('2d').drawImage(c, aire - x0, aire - y0);
  return preparar(rec, true);
}

/* Borde de un píxel hacia adentro y desenfoque leve, para que no quede dentado. */
function suavizar(fuera, w, alto) {
  const total = w * alto, dentro = new Float32Array(total), sal = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    const x = i % w;
    const junto = (x > 0 && fuera[i - 1]) || (x < w - 1 && fuera[i + 1]) || (i >= w && fuera[i - w]) || (i < total - w && fuera[i + w]);
    dentro[i] = fuera[i] || junto ? 0 : 1;
  }
  for (let y = 0; y < alto; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && X < w && Y >= 0 && Y < alto) { s += dentro[Y * w + X]; n++; } }
    sal[y * w + x] = (s / n) * 255;
  }
  return sal;
}
