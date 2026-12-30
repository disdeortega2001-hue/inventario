/* Conexión con el servidor propio: usuario y contraseña, sin cuentas de terceros. */
import * as M from './motor.js?v=2612301425';
import { cfgDe } from './comercios.js?v=2612301425';
import { API } from './config.js?v=2612301425';
export const S = { cfg: null, prods: {}, libro: null, arch: {}, ordenes: [], conteos: [], yo: '', puede: true, costos: true, propio: true, listo: false, D: null, nombres: {}, archivos: true, fuera: null, bajar: { save: async ({ filename, data }) => { const a = document.createElement('a'), u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } } };
let docs = {}, v = 0, cb = () => {}, reloj, pidiendo = null, tk = null, visita = null, completo = false, vuelta = 0;
const mem = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, x) => { try { x == null ? localStorage.removeItem(k) : localStorage.setItem(k, x); } catch { /* sin almacenamiento */ } } };
async function pedir(a, d = {}) {
  let r; try { r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tk ? { Authorization: `Bearer ${tk}` } : {}), ...(visita ? { 'x-empresa': visita } : {}) }, body: JSON.stringify({ a, ...d }) }); } catch { throw new Error('No hay conexión. No se guardó nada; revisa tu internet e intenta de nuevo.'); }
  const j = await r.json().catch(() => ({})); if (r.status === 401 && tk && a !== 'entrar' && a !== 'recuperar') { olvidar(); fuera('entrar'); } if (!r.ok) { const e = new Error(j.error || 'No se pudo completar.'); e.estado = r.status; throw e; } return j.r;
}
/* El catálogo se guarda en este equipo mientras la sesión esté abierta: al volver a entrar solo se piden los cambios. */
const llave = () => `${tk}|${visita || ''}`;
const base = () => new Promise((ok, mal) => { const r = indexedDB.open('inventario', 1); r.onupgradeneeded = () => r.result.createObjectStore('copia'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
async function enBase(modo, fn) { try { const b = await base(); return await new Promise((ok, mal) => { const t = b.transaction('copia', modo), r = fn(t.objectStore('copia')); t.oncomplete = () => { b.close(); ok(r.result); }; t.onerror = t.onabort = () => { b.close(); mal(t.error); }; }); } catch { return null; } }
let porGuardar;
const recordar = () => { clearTimeout(porGuardar); const k = llave(); porGuardar = setTimeout(() => { if (tk && S.listo && k === llave()) enBase('readwrite', (a) => a.put({ k, v, rol: S.rol, docs }, 'actual')); }, 1500); };
async function recuperarCopia() { const c = await enBase('readonly', (a) => a.get('actual')); if (c?.k === llave() && !S.listo) { docs = c.docs; v = c.v; S.rol = c.rol; } }
function olvidar() { clearTimeout(porGuardar); enBase('readwrite', (a) => a.clear()); tk = null; visita = null; mem.set('sesion', null); mem.set('visita', null); }
function limpiar() { docs = {}; v = 0; completo = false; vuelta++; Object.assign(S, { rol: undefined, listo: false, cfg: null, libro: null, prods: {}, arch: {}, ordenes: [], conteos: [], nombres: {}, D: null }); }
function fuera(q) { clearTimeout(reloj); limpiar(); S.fuera = q; cb(); }
export async function traer(todo = false) {
  while (pidiendo) await pidiendo; const mia = vuelta; let otra = false;
  pidiendo = (async () => { const r = await pedir('ver', { desde: todo ? 0 : v, todo }); if (mia !== vuelta) return; if (!todo && v && (r.v < v || (S.rol && S.rol !== r.yo.rol))) { docs = {}; v = 0; S.rol = undefined; otra = true; return; } const cambio = !S.listo || r.v !== v || r.docs.length || JSON.stringify(r.nombres) !== JSON.stringify(S.nombres); if (todo) completo = true; v = r.v; for (const [k, d] of r.docs) d === null ? delete docs[k] : (docs[k] = d); Object.assign(S, { yo: r.yo.id, yoNombre: r.yo.nombre, costos: r.yo.rol === 'admin', rol: r.yo.rol, puede: r.yo.rol !== 'vendedor', vende: r.yo.rol !== 'almacen', dueno: r.yo.dueno && !visita, visita: r.yo.dueno && visita, nombres: r.nombres, fuera: null }); if (r.yo.dueno && !visita) S.propia = r.yo.empresa; if (cambio) { armar(); recordar(); } })();
  try { await pidiendo; } finally { pidiendo = null; }
  if (otra) await traer(todo); // Otro permiso o una copia restaurada: se pide todo de nuevo.
}
const grupo = (p) => Object.entries(docs).filter(([k]) => k.startsWith(`${p}/`)).map(([k, d]) => [k.slice(p.length + 1), d]);
export const movs = () => { const m = new Map(); for (const [, a] of grupo('archivo').sort((a, b) => (a[0] < b[0] ? -1 : 1))) for (const x of a.m) m.set(x.i, x); for (const x of S.libro?.m || []) m.set(x.i, x); return [...m.values()].sort((a, b) => a.i - b.i); };
function armar() {
  S.cfg = docs['config/empresa']; S.libro = docs['libro/actual'] || M.libroNuevo(); S.prods = Object.fromEntries(grupo('productos')); S.arch = Object.fromEntries(grupo('archivo'));
  S.ordenes = grupo('ordenes').map(([id, d]) => ({ id, ...d, est: d.estado })).sort((a, b) => b.num - a.num); S.conteos = grupo('conteos').map(([id, d]) => ({ id, ...structuredClone(d) })).sort((a, b) => b.num - a.num);
  const ms = movs(), camino = {}, recibidas = {}; for (const m of ms) if (m.oc && !m.an) recibidas[m.oc] = m.f; for (const o of S.ordenes) if (o.est === 'pedida' || o.est === 'borrador') for (const l of o.lineas) camino[l.p] = (camino[l.p] || 0) + l.q; for (const o of S.ordenes) if (o.est === 'recibida') recibidas[o.id] ??= o.f;
  S.D = { movs: ms, recibidas, ...M.analizar({ prods: S.prods, ex: S.libro.ex, movs: ms, cfg: S.cfg, enCamino: camino }) }; S.listo = true; cb();
}
const latir = () => { clearTimeout(reloj); reloj = setTimeout(async () => { if (!document.hidden && tk && S.listo) await traer().catch(() => {}); latir(); }, 10000); };
const hacer = async (a, d) => { const r = await pedir(a, d); await traer().catch(() => {}); return r; };
export const operar = (op) => hacer('operar', { op }), anularMovs = (id, ids, mo) => hacer('anular', { id, ids, mo }), guardarProductos = (lista, id) => hacer('productos', { lista, id }), moverA = (p, ubi) => hacer('mover', { p, ubi });
export async function editarCfg(fn) { for (let i = 0; i < 4; i++) { const c = structuredClone(S.cfg), n = fn(c) || c; try { return await hacer('config', { cfg: n, rev: S.cfg.rev || 0 }); } catch (e) { if (e.message !== 'REINTENTAR') throw e; await traer(); } } throw new Error('Otra persona está cambiando la configuración. Intenta de nuevo.'); }
export const guardarDoc = (ruta, datos) => hacer('doc', { ruta, datos, modo: 'poner' }); const filas = {};
export const cambiarDoc = (ruta, datos) => (filas[ruta] = (filas[ruta] || Promise.resolve()).catch(() => {}).then(() => hacer('doc', { ruta, datos, modo: 'cambiar' })));
export const historial = async () => { if (!completo && S.libro.k > Object.keys(S.arch).length) await traer(true); return movs(); };
export const empezar = (n, m, pl, extra = {}) => hacer('empezar', { cfg: { ...CFG(n, m, pl), ...extra } }), cargarEjemplo = (cfg, lista, id) => hacer('config', { cfg, rev: S.cfg.rev || 0 }).then(() => hacer('productos', { lista, id })), usuarios = () => pedir('usuarios'), usuario = (d) => hacer('usuario', d), clientes = () => pedir('clientes'), cliente = (d) => pedir('cliente', d), cambiarClave = (actual, nueva) => pedir('clave', { actual, nueva });
export const urlFoto = (id) => `${API}?foto=${id}`;
export const subir = async (b) => { const datos = await new Promise((ok, mal) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => mal(new Error('No se pudo leer la imagen.')); f.readAsDataURL(b); }); return (await pedir('foto', { datos })).id; };
export const respaldo = async () => { await historial(); return { version: 3, fecha: new Date().toISOString(), datos: docs, ...(await pedir('copia')) }; };
export const nombres = async () => false;
export const CFG = cfgDe;
async function sesion(t) { tk = t; visita = null; mem.set('sesion', t); mem.set('visita', null); limpiar(); S.fuera = null; await traer(); latir(); }
export const entrar = async (usuario, clave) => sesion((await pedir('entrar', { usuario, clave })).token), activar = async (d) => sesion((await pedir('activar', d)).token);
export const recuperar = async (d) => sesion((await pedir('recuperar', d)).token), codigo = (actual) => pedir('codigo', { actual });
export const venderVenta = (d) => hacer('vender', d), anularVenta = (id, mo) => hacer('anularVenta', { id, mo }), ventas = (d) => pedir('ventas', d), venta = (id) => pedir('venta', { id }), resumen = (d) => pedir('resumen', d);
export const compradores = () => pedir('compradores'), comprador = (d) => pedir('comprador', d), abonar = (d) => pedir('abonar', d), abonos = (comprador) => pedir('abonos', { comprador }), anularAbono = (op) => pedir('anularAbono', { op });
export const caja = async () => (await pedir('caja')) || null, cajas = () => pedir('cajas'), abrirCaja = (id, fondo) => pedir('abrirCaja', { id, fondo }), moverCaja = (d) => pedir('moverCaja', d), cerrarCaja = (d) => pedir('cerrarCaja', d);
export const respaldos = () => pedir('respaldos'), respaldar = () => pedir('respaldar'), restaurar = (id) => hacer('restaurar', { id });
export async function salir() { try { await pedir('salir'); } catch { /* se cierra igual aquí */ } olvidar(); fuera('entrar'); }
export async function visitar(e) { visita = e; mem.set('visita', e); limpiar(); location.hash = ''; await traer(); }
export async function conectar(f, alFallar) {
  cb = f; tk = mem.get('sesion'); visita = mem.get('visita');
  try { if (tk) { await recuperarCopia(); await traer(); latir(); } else fuera((await pedir('estado')).configurado ? 'entrar' : 'activar'); } catch (e) { if (S.fuera) return; if (e.estado === 404 || e.estado === 403) { olvidar(); return fuera('entrar'); } alFallar(e.message, true); setTimeout(() => conectar(f, alFallar), 5000); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && tk && S.listo) traer().catch(() => {}); });
}
