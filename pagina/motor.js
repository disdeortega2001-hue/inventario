/* Reglas del inventario, sin pantalla ni red. Todo pasa por aquí.
   Cantidades en milésimas y dinero en diezmilésimas, siempre enteros.
   El libro guarda existencias y movimientos en un solo documento, así que cada operación se guarda completa o no se guarda.
   Libro:      { n: próximo número, k: archivos, o: últimas operaciones, ex: { producto: { s: existencia, c: costo, l: [lotes] } }, m: [movimientos] }
   Movimiento: { i, f, p, t, q, r: saldo, c: costo, mo, no, u, op, pr, fa, oc, an: anula a, l: [[lote, cantidad, vence, código]] } */
export const MIL = 1000, DIN = 10000, DIA = 864e5;
export const TIPOS = { compra: 'Compra', entrada: 'Entrada', salida: 'Salida', merma: 'Merma', ajuste: 'Ajuste', anulacion: 'Anulación', costo: 'Cambio de costo' };
export const libroNuevo = () => ({ n: 1, k: 0, o: [], ex: {}, m: [] });
export class Aviso extends Error {}
const falla = (t) => { throw new Aviso(t); };
const nf = new Intl.NumberFormat('es-VE', { maximumFractionDigits: 3, useGrouping: 'always' });
export const cant = (q) => nf.format(q / MIL);

export function entero(v, factor, nombre, decimales) {
  const s = String(v ?? '').trim();
  if (!/^-?\d{1,9}(\.\d+)?$/.test(s)) falla(`${nombre}: escribe un número válido.`);
  if ((s.split('.')[1] || '').replace(/0+$/, '').length > decimales) falla(decimales ? `${nombre}: usa hasta ${decimales} decimales.` : `${nombre}: esta unidad no admite decimales.`);
  return Math.round(Number(s) * factor);
}
export const dinero = (v, nombre) => (v === '' || v == null ? null : entero(v, DIN, nombre, 4));

/* Costo promedio ponderado leído desde el historial, sin lo anulado. */
export function costoDe(movs) {
  const nulos = new Set(movs.filter((m) => m.an).map((m) => m.an));
  let s = 0, c = null;
  for (const m of [...movs].sort((a, b) => a.i - b.i)) {
    if (m.an || nulos.has(m.i)) continue;
    if (m.t === 'costo') c = m.c;
    else if (m.t === 'compra') c = s > 0 && c !== null ? Math.max(1, Math.round((s * c + m.q * m.c) / (s + m.q))) : m.c;
    s = Math.max(0, s + m.q);
  }
  return c;
}
const promedio = (e, q, c) => (e.s > 0 && e.c !== null ? Math.max(1, Math.round((e.s * e.c + q * c) / (e.s + q))) : c);

/* prods: { id: { nom, f: admite decimales, u: unidad, ven, act } }. op: { id, u, f, tipo, mo, no, pr, fa, oc, lineas } */
export function aplicar(libro, prods, op) {
  if (libro.o.includes(op.id)) return libro; // La misma operación enviada dos veces no se duplica.
  if (!op.lineas?.length) falla('Agrega al menos un producto.');
  if (op.lineas.length > 300) falla('Máximo 300 productos por registro.');
  const L = structuredClone(libro);
  for (const l of op.lineas) {
    const p = prods[l.p] || falla('Ese producto ya no existe.');
    if (!p.act) falla(`${p.nom} está desactivado.`);
    const e = (L.ex[l.p] ??= { s: 0, c: null });
    let q = 0, c = e.c, lotes = [];
    if (op.tipo === 'costo') { c = l.c; if (c !== null && c <= 0) falla(`${p.nom}: el costo debe ser mayor que cero.`); }
    else {
      q = entero(l.q, MIL, p.nom, p.f ? 3 : 0);
      if (op.tipo === 'ajuste') {
        if (q < 0) falla(`${p.nom}: la existencia real no puede ser negativa.`);
        if (l.sis !== e.s && l.dif === undefined) falla(`${p.nom}: la existencia cambió mientras ajustabas. Ahora hay ${cant(e.s)} ${p.u}; revisa y guarda de nuevo.`);
        q = l.dif ?? q - e.s;
        if (!q) falla(`${p.nom}: la cantidad real es igual a la del sistema.`);
      } else if (q <= 0) falla(`${p.nom}: la cantidad debe ser mayor que cero.`);
      else if (op.tipo === 'salida' || op.tipo === 'merma') q = -q;
      else if (op.tipo !== 'compra' && op.tipo !== 'entrada') falla('Tipo de movimiento desconocido.');
      if (e.s + q < 0) falla(`${p.nom}: solo hay ${cant(e.s)} ${p.u} y quieres sacar ${cant(-q)}.`);
      if (op.tipo === 'compra') { c = l.c; if (!(c > 0)) falla(`${p.nom}: falta el costo.`); }
      if (q > 0 && p.ven && op.tipo !== 'ajuste') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(l.vence || '')) falla(`${p.nom}: falta la fecha de vencimiento.`);
        const n = { id: `L${L.n}`, v: l.vence, k: String(l.cod || '').slice(0, 40), s: q };
        (e.l ??= []).push(n); e.l.sort((a, b) => (a.v < b.v ? -1 : a.v > b.v ? 1 : 0)); lotes.push([n.id, q, n.v, n.k]);
      } else if (q < 0 && e.l?.length) {
        let falta = -q; const elegido = l.lote && (e.l.find((x) => x.id === l.lote) || falla(`${p.nom}: ese lote ya no tiene existencia.`));
        if (elegido && elegido.s < falta) falla(`${p.nom}: en ese lote solo hay ${cant(elegido.s)} ${p.u}.`);
        for (const x of elegido ? [elegido] : e.l) { if (!falta) break; const y = Math.min(x.s, falta); x.s -= y; falta -= y; lotes.push([x.id, -y, x.v, x.k]); }
        e.l = e.l.filter((x) => x.s > 0);
      }
      if (op.tipo === 'compra') e.c = promedio(e, q, c);
    }
    e.s += q; if (op.tipo === 'costo') e.c = c;
    if (e.l && !e.l.length) delete e.l;
    const m = { i: L.n++, f: op.f, p: l.p, t: op.tipo, q, r: e.s, c, mo: l.mo || op.mo, u: op.u, op: op.id };
    for (const k of ['no', 'pr', 'fa', 'oc']) if (op[k]) m[k] = op[k];
    if (lotes.length) m.l = lotes;
    L.m.push(m);
  }
  L.o = [...L.o, op.id].slice(-40);
  return L;
}

/* Anula movimientos completos. historial: todos los movimientos, para recalcular el costo. */
export function anular(libro, prods, historial, { id, u, f, mo, ids }) {
  if (libro.o.includes(id)) return libro;
  const L = structuredClone(libro), todos = new Map([...historial, ...libro.m].map((m) => [m.i, m]));
  const nulos = new Set([...todos.values()].filter((m) => m.an).map((m) => m.an)), tocados = new Set();
  for (const i of [...ids].sort((a, b) => b - a)) {
    const m = todos.get(i) || falla('Ese movimiento no existe.');
    if (m.an || m.t === 'costo') falla('Ese registro no se puede anular.');
    if (nulos.has(i)) falla('Ese movimiento ya fue anulado.');
    const p = prods[m.p], e = L.ex[m.p];
    if (e.s - m.q < 0) falla(`${p.nom}: no se puede anular, porque parte de esa mercancía ya salió. Quedan ${cant(e.s)} ${p.u}.`);
    for (const [lid, q, v, k] of m.l || []) {
      let x = e.l?.find((y) => y.id === lid);
      if (!x) (e.l ??= []).push(x = { id: lid, v, k, s: 0 });
      if (x.s - q < 0) falla(`${p.nom}: no se puede anular, porque parte de ese lote ya salió.`);
      x.s -= q;
    }
    e.s -= m.q;
    if (e.l) { e.l = e.l.filter((x) => x.s > 0).sort((a, b) => (a.v < b.v ? -1 : a.v > b.v ? 1 : 0)); if (e.l.reduce((s, x) => s + x.s, 0) > e.s) falla(`${p.nom}: no se puede anular, porque lo que queda pertenece a otros lotes.`); if (!e.l.length) delete e.l; }
    const a = { i: L.n++, f, p: m.p, t: 'anulacion', q: -m.q, r: e.s, c: m.c, mo, u, op: id, an: i };
    if (m.l) a.l = m.l.map(([l, q, v, k]) => [l, -q, v, k]);
    L.m.push(a); todos.set(a.i, a); tocados.add(m.p);
  }
  for (const p of tocados) L.ex[p].c = costoDe([...todos.values()].filter((m) => m.p === p));
  L.o = [...L.o, id].slice(-40);
  return L;
}

/* ---------- Análisis ---------- */
/* Consumo diario de los últimos 30 días (o desde que el producto existe, mínimo 7). */
export function analizar({ prods, ex, movs, cfg, enCamino, ahora = Date.now() }) {
  const nulos = new Set(movs.filter((m) => m.an).map((m) => m.an)), R = {};
  for (const id in prods) R[id] = { s: ex[id]?.s ?? 0, c: ex[id]?.c ?? null, l: ex[id]?.l ?? [], sal30: 0, val90: 0, ult: 0, pri: Infinity };
  for (const m of movs) {
    const r = R[m.p]; if (!r || m.an || nulos.has(m.i)) continue;
    const t = Date.parse(m.f); r.pri = Math.min(r.pri, t);
    if (m.t !== 'salida') continue;
    const d = (ahora - t) / DIA; r.ult = Math.max(r.ult, t);
    if (d <= 30) r.sal30 -= m.q;
    if (d <= 90) r.val90 += (-m.q * (m.c || 0)) / 1e7;
  }
  for (const id in R) {
    const r = R[id], p = prods[id], edad = r.pri === Infinity ? 30 : (ahora - r.pri) / DIA;
    r.dia = r.sal30 / Math.min(30, Math.max(7, edad));
    r.dias = !r.s ? 0 : r.dia ? r.s / r.dia : Infinity;
    r.camino = enCamino[id] || 0;
    const plazo = cfg.provs.find((x) => x.id === p.prov)?.plazo ?? 7;
    r.punto = Math.max(p.min, r.dia * plazo);
    const meta = Math.max(p.min * 2, r.dia * (plazo + cfg.cobertura));
    const falta = r.s + r.camino <= r.punto && meta > 0 ? meta - r.s - r.camino : 0;
    r.pedir = falta > 0 ? Math.ceil(falta / MIL) * MIL : 0;
    r.est = !r.s ? 'agotado' : r.s < p.min ? 'bajo' : r.dia && r.dias <= plazo ? 'pronto' : 'bien';
    r.valor = (r.s * (r.c || 0)) / 1e7;
  }
  const orden = Object.keys(R).filter((i) => R[i].val90 > 0).sort((a, b) => R[b].val90 - R[a].val90), total = orden.reduce((s, i) => s + R[i].val90, 0);
  let ac = 0;
  for (const i of orden) { R[i].abc = ac < 0.8 * total ? 'A' : ac < 0.95 * total ? 'B' : 'C'; ac += R[i].val90; R[i].acum = ac / total; }
  return { R, nulos };
}
