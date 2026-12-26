/* Datos en la nube y estado de la aplicación. */
import * as M from './motor.js';
import { nuevoId } from './util.js';
import { dePlantilla, dePasillos } from './escena.js';
export const S = { cfg: null, prods: {}, libro: null, arch: {}, ordenes: [], conteos: [], yo: '', puede: false, listo: false, costos: true, propio: false, D: null, nombres: {} };
let db, user, alCambiar = () => {}, pend;
const quien = nuevoId(), esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const FALLAS = { unavailable: 'La nube no respondió y no se guardó nada. Intenta de nuevo.', quota_exceeded: 'Se llenó el espacio de datos. Borra conteos u órdenes viejas.', resource_exhausted: 'Demasiadas operaciones seguidas. Espera unos segundos.', revoked: 'Se perdió la conexión con los datos. Recarga la página.', not_granted: 'No tienes acceso a los datos.', invalid_argument: 'No tienes permiso para cambiar estos datos. Pide al dueño acceso de editor.' };
const traducir = (e) => (e instanceof M.Aviso ? e : new Error(FALLAS[e?.code] || e?.message || 'No se pudo completar.'));
const intento = async (fn) => { try { return await fn(); } catch (e) { if (e?.code !== 'unavailable') throw e; await esperar(400 + Math.random() * 600); return fn(); } };
const poner = (ruta, d) => intento(() => db.doc(ruta).set(d));
async function leer(ruta) { // Solo vale lo confirmado por la nube, no una copia guardada.
  for (let i = 0; i < 6; i++) { const s = await intento(() => db.doc(ruta).get()); if (!s.metadata?.fromCache) return s.exists ? structuredClone(s.data()) : null; await esperar(500); }
  throw new Error('No hay conexión con la nube. No se guardó nada.');
}

/* Turno: una sola persona escribe a la vez. Quien llega después espera y trabaja con lo más reciente. */
let cola = Promise.resolve();
function turno(fn) {
  const r = cola.then(async () => {
    const c = db.doc('candado/libro'); let ok = false, t0;
    for (let i = 0; i < 40 && !ok; i++) { t0 = Date.now(); ok = (await intento(() => c.acquire({ holder: quien, ttlMs: 30000 }))).acquired; if (!ok) await esperar(350 + Math.random() * 350); }
    if (!ok) throw new Error('Otra persona está guardando. Intenta de nuevo en unos segundos.');
    try { return await fn(() => { if (Date.now() - t0 > 22000) throw new Error('La conexión está muy lenta y no se guardó nada. Intenta de nuevo.'); }); }
    finally { c.acquire({ holder: quien, ttlMs: 1000 }).catch(() => {}); }
  });
  cola = r.catch(() => {}); return r.catch((e) => { throw traducir(e); });
}
const reglas = (prods = S.prods) => Object.fromEntries(Object.entries(prods).map(([id, p]) => { const u = S.cfg.unis.find((x) => x.id === p.uni); return [id, { ...p, u: u?.n || '', f: u?.f }]; }));
async function escribir(cambio, vigente) {
  let L = (await leer('libro/actual')) || M.libroNuevo();
  if (L.m.length >= 200) { // Lo viejo pasa a un archivo aparte antes de seguir.
    await poner(`archivo/a${String(L.k + 1).padStart(5, '0')}`, { m: L.m }); L = { ...L, k: L.k + 1, m: [] };
  }
  const N = await cambio(L);
  if (N === L) return;
  if (JSON.stringify(N).length > 245000) throw new M.Aviso('Este registro es demasiado grande. Divídelo en partes.');
  vigente(); await poner('libro/actual', N); S.libro = N; avisa();
}
export async function historial() { // Todos los movimientos, también los que no están cargados.
  if (S.libro && Object.keys(S.arch).length < S.libro.k) { const q = await intento(() => db.collection('archivo').get()); q.docs.forEach((d) => (S.arch[d.id] = d.data().m)); avisa(); }
  return movs();
}
const yaHecha = (id) => movs().some((m) => m.op === id);
export const operar = (op) => turno((v) => escribir((L) => (yaHecha(op.id) ? L : M.aplicar(L, reglas(), { u: S.yo, f: new Date().toISOString(), ...op })), v));
export const anularMovs = (id, ids, mo) => turno(async (v) => { const H = await historial(); await escribir((L) => M.anular(L, reglas(), H, { id, ids, mo, u: S.yo, f: new Date().toISOString() }), v); });

const siguiente = (lista) => { const pre = S.cfg.prefijo + '-'; return Math.max(0, ...lista.map((p) => (p.cod.startsWith(pre) ? parseInt(p.cod.slice(pre.length), 10) || 0 : 0))) + 1; };
export const codigo = (n) => `${S.cfg.prefijo}-${String(n).padStart(4, '0')}`;
/* lista: [{ id, d: datos, inicial: { q, vence }, costo }] */
export const guardarProductos = (lista, idOp) => turno(async (v) => {
  const q = await intento(() => db.collection('productos').get()), act = Object.fromEntries(q.docs.map((x) => [x.id, x.data()]));
  let n = siguiente(Object.values(act)); const todos = { ...S.prods, ...act };
  for (const x of lista) {
    if (x.d.bar && Object.entries(todos).some(([i, p]) => i !== x.id && p.bar === x.d.bar)) throw new M.Aviso(`${x.d.nom}: otro producto ya usa ese código de barras.`);
    todos[x.id] = { ...x.d, cod: act[x.id]?.cod || codigo(n++) };
  }
  for (let i = 0; i < lista.length; i += 5) await Promise.all(lista.slice(i, i + 5).map((x) => poner(`productos/${x.id}`, todos[x.id])));
  S.prods = todos; const f = new Date().toISOString();
  await turnoLibro(v, idOp, f, lista, todos); avisa(); return lista.map((x) => todos[x.id].cod);
});
async function turnoLibro(v, id, f, lista, todos) {
  const base = { u: S.yo, f }, cs = lista.filter((x) => x.costo !== undefined).map((x) => ({ p: x.id, c: x.costo })), is = lista.filter((x) => x.inicial).map((x) => ({ p: x.id, ...x.inicial }));
  await escribir((L) => {
    if (cs.length) L = M.aplicar(L, reglas(todos), { ...base, id: `${id}-c`, tipo: 'costo', mo: 'Costo escrito a mano', lineas: cs });
    if (is.length) L = M.aplicar(L, reglas(todos), { ...base, id: `${id}-i`, tipo: 'entrada', mo: 'Existencia inicial', lineas: is });
    return L;
  }, v);
}
const alDia = (c) => (c.planos ? c : { ...structuredClone(c), color: 'pino', planos: [dePasillos(c.pasillos)] });
export const urlFoto = (id) => `/_blob/${id}`;
export const subir = async (b) => (await S.archivos.upload(b)).id;
export const moverA = (id, ubi) => turno(async () => { const p = await leer(`productos/${id}`); if (!p) throw new M.Aviso('Ese producto ya no existe.'); await poner(`productos/${id}`, { ...p, ubi }); });
export const editarCfg = (fn) => turno(async () => { const c = alDia(await leer('config/empresa')); const n = fn(c) || c; await poner('config/empresa', n); S.cfg = n; avisa(); });
export const guardarDoc = (ruta, d) => intento(() => db.doc(ruta).set(d)).catch((e) => { throw traducir(e); });
const filas = {}; // Una escritura a la vez por documento.
export const cambiarDoc = (ruta, d) => { const r = (filas[ruta] || Promise.resolve()).catch(() => {}).then(() => intento(() => db.doc(ruta).update(d))); filas[ruta] = r; return r.catch((e) => { throw traducir(e); }); };

export const CFG = (nombre, moneda, pl) => ({ nombre, moneda, prefijo: 'PRD', aviso: 15, cobertura: 30, ejemplo: false, color: 'pino', negocio: pl,
  cats: [{ id: 'c1', n: 'General', c: 0 }], unis: [{ id: 'und', n: 'und', f: false }, { id: 'kg', n: 'kg', f: true }, { id: 'l', n: 'L', f: true }, { id: 'm', n: 'm', f: true }, { id: 'caja', n: 'caja', f: false }], provs: [],
  mots: { entrada: ['Devolución de cliente', 'Donación', 'Otra entrada'], salida: ['Venta', 'Consumo interno', 'Entrega', 'Devolución a proveedor'], merma: ['Dañado', 'Vencido', 'Robo o pérdida'], ajuste: ['Diferencia de conteo', 'Error de registro'] },
  planos: [dePlantilla(pl)] });
/* Borra todo y empieza con otra empresa. La configuración va al final: si algo falla a mitad, se puede repetir. */
export const empezar = (nombre, moneda, pl) => turno(async (v) => {
  for (const c of ['conteos', 'ordenes', 'productos', 'archivo']) { const q = await intento(() => db.collection(c).get()); for (let i = 0; i < q.docs.length; i += 8) await Promise.all(q.docs.slice(i, i + 8).map((d) => intento(() => db.doc(`${c}/${d.id}`).delete()))); }
  await poner('libro/actual', M.libroNuevo()); await poner('config/empresa', CFG(nombre, moneda, pl));
});
export const respaldo = async () => { await historial(); return { version: 1, fecha: new Date().toISOString(), empresa: S.cfg, productos: S.prods, libro: S.libro, archivo: S.arch, ordenes: S.ordenes, conteos: S.conteos }; };

export function movs() { const m = new Map(); for (const k of Object.keys(S.arch).sort()) for (const x of S.arch[k]) m.set(x.i, x); for (const x of S.libro?.m || []) m.set(x.i, x); return [...m.values()].sort((a, b) => a.i - b.i); }
function calcular() {
  const ms = movs(), recibidas = {}, nulos = new Set(ms.filter((m) => m.an).map((m) => m.an));
  for (const m of ms) if (m.oc && !m.an && !nulos.has(m.i)) recibidas[m.oc] = m.f;
  // Una orden está recibida si su mercancía entró al libro: no depende de una segunda escritura.
  for (const o of S.ordenes) o.est = recibidas[o.id] ? 'recibida' : o.estado === 'recibida' ? 'pedida' : o.estado;
  const camino = {}; for (const o of S.ordenes) if (o.est === 'pedida' || o.est === 'borrador') for (const l of o.lineas) camino[l.p] = (camino[l.p] || 0) + l.q;
  S.D = { movs: ms, recibidas, ...M.analizar({ prods: S.prods, ex: S.libro?.ex || {}, movs: ms, cfg: S.cfg, enCamino: camino }) };
}
function avisa() { clearTimeout(pend); pend = setTimeout(() => { if (S.cfg && S.libro) calcular(); alCambiar(); }, 40); }

export async function nombres(ids) {
  const f = [...new Set(ids)].filter((i) => i && !(i in S.nombres)); if (!f.length || !user?.profiles) return false;
  try { const p = await user.profiles(f); f.forEach((i) => (S.nombres[i] = p[i]?.name || '')); return true; } catch { return false; }
}
export async function conectar(cb, alFallar) {
  alCambiar = cb; const cl = window.claude;
  if (!cl?.use) return alFallar('Abre esta aplicación desde su enlace de Claude para ver los datos.');
  [db, user] = await Promise.all([cl.use('db'), cl.use('user')]);
  if (!db) return alFallar('Para ver los datos, inicia sesión en Claude y vuelve a abrir el enlace.');
  S.yo = (await user?.id?.().catch(() => null)) || ''; S.puede = (await user?.can?.('data.write').catch(() => null)) !== false;
  S.archivos = await cl.use('assets').catch(() => null); S.bajar = await cl.use('downloads').catch(() => null);
  const falta = new Set(['cfg', 'libro', 'prods', 'arch', 'ordenes', 'conteos']); let reloj = setTimeout(() => alFallar('La nube está tardando en responder. Seguimos intentando.', true), 10000);
  const mal = (e) => { clearTimeout(reloj); alFallar(FALLAS[e.code] || 'No se pudieron leer los datos. Recarga la página.'); };
  const lleg = (k, meta) => { if (!meta?.fromCache && falta.delete(k) && !falta.size) { clearTimeout(reloj); S.listo = true; } if (S.listo) avisa(); };
  db.doc('config/empresa').onSnapshot((s) => { S.cfg = s.exists ? alDia(s.data()) : null; lleg('cfg', s.metadata); }, mal);
  db.doc('libro/actual').onSnapshot((s) => { const L = s.exists ? s.data() : M.libroNuevo(); if (!S.libro || L.n >= S.libro.n || !s.metadata?.fromCache) S.libro = L; lleg('libro', s.metadata); }, mal);
  db.collection('productos').onSnapshot((q) => { S.prods = Object.fromEntries(q.docs.map((d) => [d.id, d.data()])); lleg('prods', q.metadata); }, mal);
  db.collection('archivo').onSnapshot((q) => { S.arch = Object.fromEntries(q.docs.map((d) => [d.id, d.data().m])); lleg('arch', q.metadata); }, mal);
  db.collection('ordenes').onSnapshot((q) => { S.ordenes = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.num - a.num); lleg('ordenes', q.metadata); }, mal);
  db.collection('conteos').onSnapshot((q) => { S.conteos = q.docs.map((d) => ({ id: d.id, ...structuredClone(d.data()) })).sort((a, b) => b.num - a.num); lleg('conteos', q.metadata); }, mal);
}
