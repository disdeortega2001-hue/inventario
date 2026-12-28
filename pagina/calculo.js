/* Cuentas de una venta. La pantalla y el servidor usan este mismo archivo, así que siempre coinciden.
   Cantidades en milésimas, precios en diezmilésimas y dinero en céntimos: siempre enteros. */
export const VENTAS = { iva: 0, inc: true, m2: null, descMax: 10, pie: 'Gracias por su compra.', dir: '', tel: '', doc: '',
  metodos: [{ id: 'efe', n: 'Efectivo', mon: 1, e: true }, { id: 'tar', n: 'Tarjeta', mon: 1, e: false }, { id: 'tra', n: 'Transferencia', mon: 1, e: false }, { id: 'efe2', n: 'Efectivo en segunda moneda', mon: 2, e: true }, { id: 'pmo', n: 'Pago móvil', mon: 2, e: false }, { id: 'pdv', n: 'Punto de venta', mon: 2, e: false }] };
export const ventasDe = (cfg) => { const v = { ...VENTAS, ...(cfg?.ven || {}) }; return { ...v, metodos: v.metodos.filter((m) => v.m2 || m.mon === 1) }; };
/* lineas: [{ q, pr, de: % de descuento, ex: exento }]; desc: % general */
export function calcular(lineas, desc, { iva, inc }) {
  const L = lineas.map((l) => { const b = Math.round((l.q * l.pr) / 1e5); return { b, n: b - Math.round((b * (l.de || 0)) / 100) }; }), sub = L.reduce((s, l) => s + l.n, 0), dg = Math.round((sub * (desc || 0)) / 100);
  let ac = 0, dado = 0, gr = 0, exe = 0; L.forEach((l, i) => { ac += l.n; const h = sub ? Math.round((ac * dg) / sub) : 0; l.t = l.n - (h - dado); dado = h; if (lineas[i].ex || !iva) exe += l.t; else gr += l.t; });
  const imp = iva ? Math.round(inc ? (gr * iva) / (100 + iva) : (gr * iva) / 100) : 0, base = inc ? gr - imp : gr;
  return { sub, dg, base, exe, imp, total: base + imp + exe, lineas: L.map((l, i) => ({ n: l.n, t: l.t, ne: lineas[i].ex || !iva || !inc ? l.t : (l.t * 100) / (100 + iva) })) };
}
/* tasa: cuántas unidades de la segunda moneda vale una de la principal. */
export const aM2 = (c, tasa) => Math.round(c * tasa), aM1 = (c, tasa) => Math.round(c / tasa);
/* Reparte los pagos contra un total. Devuelve lo que falta, el vuelto y cada pago en moneda principal. */
export function repartir(total, pagos, metodos, tasa) {
  const P = pagos.map((p) => { const m = metodos.find((x) => x.id === p.m); return { ...p, mon: m?.mon || 1, e: !!m?.e, base: m?.mon === 2 ? aM1(p.v, tasa) : p.v }; }); let dif = P.reduce((s, p) => s + p.base, 0) - total;
  const ult = P.filter((p) => p.mon === 2).at(-1); if (ult && dif && Math.abs(dif) <= Math.ceil(0.5 / tasa)) { ult.base -= dif; dif = 0; }
  return { pagos: P, falta: Math.max(0, -dif), vuelto: Math.max(0, dif), efectivo: P.filter((p) => p.e).reduce((s, p) => s + p.base, 0) };
}
