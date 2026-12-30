/* Datos descriptivos de un producto: qué se acepta y con qué límites. */
const ID = /^[\w-]{1,60}$/;
const TIPOS = ['texto', 'numero', 'fecha', 'si', 'lista'];
const MAX_FOTOS = 6;
const MAX_CODIGOS = 10;
const MAX_CAMPOS = 40;

/* [clave, nombre que ve la persona, largo máximo] */
const TEXTOS = [
  ['marca', 'Marca', 80],
  ['modelo', 'Modelo', 80],
  ['pres', 'Presentación', 80],
  ['ref', 'Referencia', 80],
  ['desc', 'Descripción', 2000],
  ['nota', 'Nota interna', 1000],
];

/* Lo que no venga en el envío conserva su valor anterior: así una pantalla vieja no borra datos. */
export function leerFicha(q, antes, { falla, tx }) {
  const ficha = {};
  for (const [clave, nombre, max] of TEXTOS) {
    ficha[clave] = q[clave] === undefined ? antes?.[clave] || '' : tx(q[clave], nombre, max, false);
  }

  const fotos = q.fotos === undefined ? antes?.fotos || (q.foto ? [q.foto] : []) : q.fotos;
  if (!Array.isArray(fotos) || fotos.length > MAX_FOTOS || fotos.some((f) => !ID.test(f || ''))) {
    falla(`Guarda hasta ${MAX_FOTOS} fotos por producto.`);
  }
  ficha.fotos = fotos;
  ficha.foto = fotos[0] || '';
  ficha.mini = fotos.length ? leerId(q.mini === undefined ? antes?.mini : q.mini, falla) : '';

  const bars = q.bars === undefined ? antes?.bars || [] : q.bars;
  if (!Array.isArray(bars) || bars.length > MAX_CODIGOS) falla(`Guarda hasta ${MAX_CODIGOS} códigos adicionales por producto.`);
  ficha.bars = [...new Set(bars.map((b) => tx(b, 'Código adicional', 60)))];

  const ex = q.ex === undefined ? antes?.ex || {} : q.ex;
  if (!ex || typeof ex !== 'object' || Array.isArray(ex) || Object.keys(ex).length > MAX_CAMPOS) falla('Los datos adicionales no son válidos.');
  ficha.ex = {};
  for (const [campo, valor] of Object.entries(ex)) {
    if (!ID.test(campo)) falla('Los datos adicionales no son válidos.');
    const limpio = tx(valor, 'Dato adicional', 300, false);
    if (limpio) ficha.ex[campo] = limpio;
  }
  return ficha;
}
const leerId = (v, falla) => (!v ? '' : ID.test(v) ? v : falla('Dato inválido.'));

/* Campos que el negocio agrega a sus productos. */
export function validarCampos(campos, falla) {
  if (campos === undefined) return;
  const mal = () => falla('Los datos adicionales tienen una configuración inválida.');
  if (!Array.isArray(campos) || campos.length > MAX_CAMPOS) mal();
  for (const c of campos) {
    if (!c || !ID.test(c.id || '') || typeof c.n !== 'string' || !c.n.trim() || c.n.length > 60 || !TIPOS.includes(c.t)) mal();
    if (c.t === 'lista' && (!Array.isArray(c.o) || !c.o.length || c.o.length > 60 || c.o.some((x) => typeof x !== 'string' || !x || x.length > 80))) mal();
  }
  if (new Set(campos.map((c) => c.id)).size !== campos.length) mal();
}

/* Revisa que ningún código de barras se repita entre productos. */
export function indiceDeCodigos(productos) {
  const dueno = new Map();
  for (const [id, p] of Object.entries(productos)) for (const c of [p.bar, ...(p.bars || [])]) if (c) dueno.set(c, id);
  return dueno;
}
