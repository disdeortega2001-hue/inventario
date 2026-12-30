/* API del inventario. Funciona igual en Supabase, Render o cualquier servidor con Postgres.
   Las reglas se ejecutan aquí: la pantalla no puede saltárselas. */
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import * as M from './motor.js';
import { leerFicha, validarCampos, indiceDeCodigos } from './ficha.js';
import { acciones, diario, respaldar, vaciar, validarVentas } from './ventas.js';
const falla = (t, s = 400) => { const e = new M.Aviso(t); e.estado = s; throw e; };
const sha = (t) => createHash('sha256').update(t).digest('hex');
export const cifrar = (c) => { const s = randomBytes(16); return `${s.toString('hex')}:${scryptSync(c, s, 32).toString('hex')}`; };
const coincide = (c, g) => { const [s, k] = g.split(':'); return timingSafeEqual(scryptSync(c, Buffer.from(s, 'hex'), 32), Buffer.from(k, 'hex')); };
const SENUELO = cifrar(randomBytes(6).toString('hex'));
const tx = (v, n, max, ob = true) => { const s = typeof v === 'string' ? v.trim() : ''; if (ob && !s) falla(`${n}: este dato es obligatorio.`); if (s.length > max) falla(`${n}: máximo ${max} caracteres.`); return s; };
const claveOk = (c) => { if (typeof c !== 'string' || c.length < 8) falla('La contraseña debe tener al menos 8 caracteres.'); if (c.length > 100) falla('La contraseña es demasiado larga.'); return cifrar(c); };
const login = (v) => { const s = tx(v, 'Usuario', 60); if (!/^[\w.@+-]+$/.test(s)) falla('Usuario: usa letras sin acento, números, punto, guion o un correo, sin espacios.'); return s; };
const ID = /^[\w-]{1,60}$/, esId = (v) => (typeof v === 'string' && ID.test(v) ? v : falla('Dato inválido.'));
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : falla('Dato inválido.'));
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function crearApi(sql) {
  /* ---------- Documentos de una empresa, en una transacción con turno ---------- */
  async function cambiar(emp, fn, cargar) {
    return sql.begin(async (t) => {
      const [e] = await t`select v from inventario.empresas where id = ${emp} for update`; if (!e) falla('Esa empresa no existe.', 404);
      await diario(t, emp); const v = Number(e.v) + 1; let toco = false;
      const D = {
        leer: async (r) => (await t`select datos from inventario.docs where empresa_id = ${emp} and ruta = ${r}`)[0]?.datos ?? null,
        listar: async (p) => Object.fromEntries((await t`select ruta, datos from inventario.docs where empresa_id = ${emp} and starts_with(ruta, ${p + '/'}) and datos is not null order by ruta`).map((x) => [x.ruta.slice(p.length + 1), x.datos])),
        algunos: async (p, ids) => Object.fromEntries((await t`select ruta, datos from inventario.docs where empresa_id = ${emp} and ruta in ${t(ids.map((i) => `${p}/${i}`))} and datos is not null`).map((x) => [x.ruta.slice(p.length + 1), x.datos])),
        poner: async (r, d) => { if (d && JSON.stringify(d).length > (r === 'libro/actual' ? 8e6 : 900000)) falla('Este registro es demasiado grande. Divídelo en partes.'); toco = true; await t`insert into inventario.docs (empresa_id, ruta, datos, v) values (${emp}, ${r}, ${d === null ? null : t.json(d)}, ${v}) on conflict (empresa_id, ruta) do update set datos = excluded.datos, v = excluded.v`; },
        t,
      };
      if (cargar) { D.cfg = await D.leer('config/empresa'); D.prods = await D.listar('productos'); }
      const r = await fn(D); if (toco) await t`update inventario.empresas set v = ${v} where id = ${emp}`; return r;
    });
  }
  const limpiar = (ruta, d, rol) => { // El almacenista no recibe costos ni compras.
    if (!d || rol === 'admin') return d; if (ruta.startsWith('ordenes/')) return null; const mv = (m) => m.filter((x) => x.t !== 'costo').map(({ c, fa, pr, ...x }) => (x.t === 'compra' ? { ...x, mo: 'Compra' } : x));
    if (ruta === 'libro/actual') return { ...d, ex: Object.fromEntries(Object.entries(d.ex).map(([k, e]) => [k, { ...e, c: null }])), m: mv(d.m) }; if (ruta.startsWith('archivo/')) return { m: mv(d.m) }; if (ruta === 'config/empresa') return { ...d, provs: [] }; if (ruta.startsWith('productos/')) return { ...d, nota: '' }; return d;
  };
  async function novedades(emp, desde, rol, todo) {
    const [e] = await sql`select v from inventario.empresas where id = ${emp}`, f = desde > 0 ? await sql`select ruta, datos from inventario.docs where empresa_id = ${emp} and v > ${desde} and v <= ${e.v}` : todo ? await sql`select ruta, datos from inventario.docs where empresa_id = ${emp} and datos is not null` : await sql`select ruta, datos from inventario.docs where empresa_id = ${emp} and datos is not null and ruta not like 'archivo/%' union all (select ruta, datos from inventario.docs where empresa_id = ${emp} and ruta like 'archivo/%' order by ruta desc limit 40)`;
    return { v: Number(e.v), docs: f.map((x) => [x.ruta, limpiar(x.ruta, x.datos, rol)]) };
  }
  const reglas = (cfg, prods) => Object.fromEntries(Object.entries(prods).map(([id, p]) => { const u = cfg.unis.find((x) => x.id === p.uni); return [id, { ...p, u: u?.n || '', f: u?.f }]; }));
  async function libro(D, fn) {
    let L = (await D.leer('libro/actual')) || M.libroNuevo(); if (L.m.length >= 400) { await D.poner(`archivo/a${String(L.k + 1).padStart(5, '0')}`, { m: L.m }); L = { ...L, k: L.k + 1, m: [] }; }
    const N = await fn(L); if (N !== L) await D.poner('libro/actual', N);
  }
  const hist = async (D) => Object.values(await D.listar('archivo')).flatMap((a) => a.m), yaHecha = async (D, id) => ((await D.t`select 1 from inventario.docs where empresa_id = (select id from inventario.empresas where id = ${D.emp}) and ruta like 'archivo/%' and datos @> ${D.t.json({ m: [{ op: id }] })} limit 1`).length > 0);
  const sesion = async (u) => { const t = randomBytes(32).toString('hex'); await sql`delete from inventario.sesiones where vence < now()`; await sql`insert into inventario.sesiones values (${sha(t)}, ${u.id}, now() + interval '14 days')`; return { token: t }; };
  const nuevoUsuario = (t, e, d, rol, dueno = false) => { const n = tx(d.nombre, 'Nombre', 80), u = login(d.usuario), c = claveOk(d.clave); return t`insert into inventario.usuarios (empresa_id, nombre, usuario, clave, rol, dueno) values (${e}, ${n}, ${u}, ${c}, ${rol}, ${dueno}) returning id`; };
  async function crearEmpresa(t, nombre, cfg) { const n = tx(nombre, 'Nombre de la empresa', 60), [e] = await t`insert into inventario.empresas (nombre, v) values (${n}, 1) returning id`; await t`insert into inventario.docs values (${e.id}, 'config/empresa', ${t.json({ ...validarCfg(cfg), nombre: n })}, 1), (${e.id}, 'libro/actual', ${t.json(M.libroNuevo())}, 1)`; return e.id; }
  function validarCfg(c) {
    obj(c); for (const k of ['cats', 'unis', 'provs', 'planos']) if (!Array.isArray(c[k]) || c[k].length > 500 || c[k].some((x) => !x || !ID.test(x.id || '') || typeof x.n !== 'string' || !x.n || x.n.length > 100)) falla('La configuración tiene datos inválidos.');
    if (!c.cats.length || !c.unis.length || !c.planos.length || c.planos.length > 20) falla('Debe quedar al menos una categoría, una unidad y un plano.');
    for (const p of c.planos) if (!(p.w >= 4 && p.w <= 60 && p.d >= 4 && p.d <= 60) || !Array.isArray(p.items) || p.items.length > 200 || p.items.some((m) => !ID.test(m.id || '') || !['estante', 'gondola', 'nevera', 'cajones', 'paleta', 'mostrador', 'muro', 'puerta', 'zona'].includes(m.t) || typeof m.n !== 'string' || m.n.length > 40 || ![m.x, m.y, m.w, m.d].every((n) => Number.isFinite(n) && n >= 0 && n <= 60))) falla('El plano tiene datos inválidos.');
    for (const p of c.provs) if (!Number.isFinite(p.plazo) || p.plazo < 0 || p.plazo > 365) falla('Los días de entrega deben estar entre 0 y 365.');
    for (const k of ['aviso', 'cobertura']) if (!Number.isInteger(c[k]) || c[k] < 1 || c[k] > 365) falla('Los días deben estar entre 1 y 365.');
    if (!/^[A-Z0-9]{1,6}$/.test(c.prefijo || '')) falla('Prefijo: usa solo letras y números.'); for (const k of ['entrada', 'salida', 'merma', 'ajuste']) if (!Array.isArray(c.mots?.[k]) || !c.mots[k].length || c.mots[k].some((x) => typeof x !== 'string' || x.length > 80)) falla('Los motivos tienen datos inválidos.');
    validarVentas(c.ven, falla); validarCampos(c.campos, falla); tx(c.nombre, 'Nombre', 60); tx(c.moneda, 'Moneda', 5); return c;
  }

  const CA = ['admin', 'almacen'];
  const A = { // acción: [quién puede, función]
    estado: [null, async () => ({ configurado: (await sql`select 1 from inventario.usuarios where dueno limit 1`).length > 0 })],
    activar: [null, async (_, d) => sql.begin(async (t) => {
      await t`lock table inventario.activacion in exclusive mode`; if ((await t`select 1 from inventario.usuarios where dueno`).length) falla('El sistema ya está activado.', 409);
      const [a] = await t`select codigo from inventario.activacion`; if (!a || sha(String(d.codigo || '').trim()) !== a.codigo) falla('El código de activación no es correcto.', 403);
      const e = await crearEmpresa(t, d.empresa, d.cfg), [u] = await nuevoUsuario(t, e, d, 'admin', true); await t`delete from inventario.activacion`; return u;
    }).then(sesion)],
    entrar: [null, async (_, d) => {
      const [u] = await sql`select u.*, e.activa from inventario.usuarios u join inventario.empresas e on e.id = u.empresa_id where lower(u.usuario) = lower(${String(d.usuario || '').trim()}) and u.activo`;
      if (u?.bloqueado > new Date()) falla('Demasiados intentos. Espera 10 minutos.', 429);
      const ok = coincide(String(d.clave || '').slice(0, 100), u ? u.clave : SENUELO);
      if (!u || !ok) { if (u) await sql`update inventario.usuarios set fallos = case when fallos >= 7 then 0 else fallos + 1 end, bloqueado = case when fallos >= 7 then now() + interval '10 minutes' end where id = ${u.id}`; falla('Usuario o contraseña incorrectos.', 401); }
      if (!u.activa) falla('El acceso de esta empresa está suspendido.', 403); await sql`update inventario.usuarios set fallos = 0, bloqueado = null where id = ${u.id}`; return sesion(u);
    }],
    recuperar: [null, async (_, d) => {
      const cl = claveOk(d.nueva), cod = sha(String(d.codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
      const r = await sql.begin(async (t) => {
        const [u] = await t`select u.*, e.activa, r.codigo, r.vence from inventario.usuarios u join inventario.empresas e on e.id = u.empresa_id left join inventario.recuperacion r on r.usuario_id = u.id where lower(u.usuario) = lower(${String(d.usuario || '').trim()}) and u.activo for update of u`;
        if (u?.bloqueado > new Date()) return { mal: 'Demasiados intentos. Espera 10 minutos.', s: 429 };
        if (!u || !u.activa || u.codigo !== cod || (u.vence && u.vence < new Date())) { if (u) await t`update inventario.usuarios set fallos = case when fallos >= 7 then 0 else fallos + 1 end, bloqueado = case when fallos >= 7 then now() + interval '10 minutes' end where id = ${u.id}`; return { mal: 'El usuario o el código no son correctos, o el código ya se usó.', s: 403 }; }
        await t`update inventario.usuarios set clave = ${cl}, fallos = 0, bloqueado = null where id = ${u.id}`; await t`delete from inventario.recuperacion where usuario_id = ${u.id}`; await t`delete from inventario.sesiones where usuario_id = ${u.id}`; return { u };
      });
      if (r.mal) falla(r.mal, r.s); return sesion(r.u);
    }],
    codigo: ['todos', async (y, d) => { const [u] = await sql`select clave from inventario.usuarios where id = ${y.id}`; if (!coincide(String(d.actual || '').slice(0, 100), u.clave)) falla('La contraseña actual no coincide.'); const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = randomBytes(64); let c = ''; for (const x of b) if (x < 248 && c.length < 12) c += A[x % 31]; await sql`insert into inventario.recuperacion values (${y.id}, ${sha(c)}, null) on conflict (usuario_id) do update set codigo = excluded.codigo, vence = null`; return { codigo: c.match(/.{4}/g).join('-') }; }],
    salir: ['todos', async (y) => { await sql`delete from inventario.sesiones where token = ${y.token}`; }],
    clave: ['todos', async (y, d) => { const [u] = await sql`select clave from inventario.usuarios where id = ${y.id}`; if (!coincide(String(d.actual || '').slice(0, 100), u.clave)) falla('La contraseña actual no coincide.'); await sql`update inventario.usuarios set clave = ${claveOk(d.nueva)} where id = ${y.id}`; await sql`delete from inventario.sesiones where usuario_id = ${y.id} and token <> ${y.token}`; }],
    ver: ['todos', async (y, d) => ({ yo: { id: y.id, nombre: y.nombre, rol: y.rol, dueno: y.dueno, empresa: y.empresa }, nombres: Object.fromEntries((await sql`select id, nombre from inventario.usuarios where empresa_id = ${y.empresa} or dueno`).map((u) => [u.id, u.nombre])), ...(await novedades(y.empresa, Number(d.desde) || 0, y.rol, d.todo === true)) })],
    operar: [CA, async (y, d) => cambiar(y.empresa, async (D) => {
      const o = obj(d.op); esId(o.id); if (/^(ven|anv)-/.test(o.id)) falla('Dato inválido.'); if (!['compra', 'entrada', 'salida', 'merma', 'ajuste'].includes(o.tipo)) falla('Tipo de movimiento inválido.'); if (o.tipo === 'compra' && y.rol !== 'admin') falla('Solo un administrador puede registrar compras.', 403);
      if (!Array.isArray(o.lineas)) falla('Agrega al menos un producto.'); D.emp = y.empresa; if (await yaHecha(D, o.id)) return; const cfg = await D.leer('config/empresa'), P = reglas(cfg, await D.listar('productos'));
      let con; if (o.id.startsWith('con-')) { if (o.tipo !== 'ajuste') falla('Tipo de movimiento inválido.'); con = await D.leer(`conteos/${esId(o.id.slice(4))}`); if (!con || con.est !== 'abierto') falla('Ese conteo ya está cerrado.', 409); } let orden; if (o.oc) { orden = await D.leer(`ordenes/${esId(o.oc)}`); if (!orden || orden.estado === 'recibida' || orden.estado === 'cancelada' || o.id !== `rec-${o.oc}`) falla('Esa orden ya no se puede recibir.', 409); }
      const op = { id: o.id, u: y.id, f: new Date().toISOString(), tipo: o.tipo, mo: tx(o.mo, 'Motivo', 120), no: tx(o.no, 'Nota', 200, false), fa: tx(o.fa, 'Factura', 60, false), pr: o.tipo === 'compra' ? (cfg.provs.find((p) => p.id === o.pr) || falla('Elige un proveedor.')).id : undefined, oc: orden ? o.oc : undefined,
        lineas: con ? Object.entries(con.l).filter(([, x]) => x.c != null && x.c !== x.s).map(([p, x]) => ({ p, q: x.c / 1000, dif: x.c - x.s, mo: x.m || falla('Elige el motivo de cada diferencia.') })) : o.lineas.slice(0, 301).map((l) => ({ p: esId(l.p), q: l.q, c: Number.isInteger(l.c) ? l.c : undefined, vence: l.vence, cod: typeof l.cod === 'string' ? l.cod : '', lote: l.lote ? esId(l.lote) : undefined, sis: l.sis })) };
      await libro(D, (L) => M.aplicar(L, P, op)); if (orden) await D.poner(`ordenes/${o.oc}`, { ...orden, estado: 'recibida' }); if (con) await D.poner(`conteos/${o.id.slice(4)}`, { ...con, est: 'aplicado' });
    })],
    anular: [CA, async (y, d) => cambiar(y.empresa, async (D) => { const H = await hist(D), P = reglas(await D.leer('config/empresa'), await D.listar('productos')), ids = Array.isArray(d.ids) ? d.ids.filter(Number.isInteger).slice(0, 400) : []; if (!ids.length) falla('No hay nada que anular.'); const oc = new Set();
      await libro(D, (L) => { const T = new Map([...H, ...L.m].map((m) => [m.i, m])); for (const i of ids) { const m = T.get(i); if (m?.op.startsWith('ven-')) falla('Esto salió con una venta. Anúlala desde Ventas.', 409); if (m && y.rol !== 'admin' && (m.u !== y.id || m.t === 'compra')) falla('Solo un administrador puede anular eso.', 403); if (m?.oc) oc.add(m.oc); } return M.anular(L, P, [...T.values()], { id: esId(d.id), ids, mo: tx(d.mo, 'Motivo', 80), u: y.id, f: new Date().toISOString() }); });
      for (const o of oc) { const x = await D.leer(`ordenes/${o}`); if (x) await D.poner(`ordenes/${o}`, { ...x, estado: 'cancelada' }); } })],
    productos: ['admin', async (y, d) => cambiar(y.empresa, async (D) => {
      if (!Array.isArray(d.lista) || !d.lista.length || d.lista.length > 300) falla('Envía entre 1 y 300 productos.'); const cfg = await D.leer('config/empresa'), T = await D.listar('productos'), pre = `${cfg.prefijo}-`, sale = []; let n = Math.max(0, ...Object.values(T).map((p) => (p.cod.startsWith(pre) ? parseInt(p.cod.slice(pre.length), 10) || 0 : 0))) + 1, ex = (await D.leer('libro/actual'))?.ex || {}; const codigos = indiceDeCodigos(T);
      for (const x of d.lista) { esId(x.id); const q = obj(x.d), u = cfg.unis.find((z) => z.id === q.uni) || falla('Elige una unidad.'); if (!cfg.cats.some((z) => z.id === q.cat)) falla('Elige una categoría.'); if (!(Number.isInteger(q.min) && q.min >= 0) || !(q.pre === null || (Number.isInteger(q.pre) && q.pre >= 0))) falla('El mínimo y el precio no pueden ser negativos.'); if (!(q.may == null || (Number.isInteger(q.may) && q.may >= 0))) falla('El precio al mayor no puede ser negativo.');
        const p = { nom: tx(q.nom, 'Nombre', 100), cat: q.cat, uni: q.uni, pre: q.pre, may: q.may ?? null, exe: !!q.exe, min: q.min, ven: !!q.ven, ubi: q.ubi ? esId(q.ubi) : '', prov: q.prov ? esId(q.prov) : '', bar: tx(q.bar, 'Código de barras', 60, false), act: !!q.act, ...leerFicha(q, T[x.id], { falla, tx }), cod: T[x.id]?.cod || `${pre}${String(n++).padStart(4, '0')}` }, s = ex[x.id]?.s || 0;
        if (!p.act && s) falla('Deja la existencia en cero antes de desactivarlo.'); if (!u.f && s % 1000) falla('La existencia tiene decimales y esa unidad no los admite.'); for (const c of [p.bar, ...p.bars]) if (c) { const otro = codigos.get(c); if (otro && otro !== x.id) falla(`${p.nom}: el código ${c} ya lo usa ${T[otro].nom}.`); codigos.set(c, x.id); } T[x.id] = p; await D.poner(`productos/${x.id}`, p); sale.push(p.cod); }
      const P = reglas(cfg, T), base = { u: y.id, f: new Date().toISOString() }, cs = d.lista.filter((x) => x.costo !== undefined).map((x) => ({ p: x.id, c: x.costo === null ? null : Number.isInteger(x.costo) ? x.costo : falla('El costo no es válido.') })), is = d.lista.filter((x) => x.inicial).map((x) => ({ p: x.id, q: x.inicial.q, vence: x.inicial.vence })); esId(d.id);
      if (cs.length || is.length) await libro(D, (L) => { if (cs.length) L = M.aplicar(L, { ...P, ...Object.fromEntries(cs.map((c) => [c.p, { ...P[c.p], act: true }])) }, { ...base, id: `${d.id}-c`, tipo: 'costo', mo: 'Costo escrito a mano', lineas: cs }); if (is.length) L = M.aplicar(L, P, { ...base, id: `${d.id}-i`, tipo: 'entrada', mo: 'Existencia inicial', lineas: is }); return L; }); return sale;
    })],
    mover: [CA, async (y, d) => cambiar(y.empresa, async (D) => { const r = `productos/${esId(d.p)}`, p = await D.leer(r); if (!p) falla('Ese producto ya no existe.', 404); await D.poner(r, { ...p, ubi: d.ubi ? esId(d.ubi) : '' }); })],
    config: ['admin', async (y, d) => cambiar(y.empresa, async (D) => { const c = validarCfg(d.cfg), a = await D.leer('config/empresa'); if (a && Number(d.rev || 0) !== Number(a.rev || 0)) falla('REINTENTAR', 409); const us = Object.values(await D.listar('productos')); if (us.some((p) => !c.cats.some((x) => x.id === p.cat) || !c.unis.some((x) => x.id === p.uni))) falla('Hay productos que usan esa categoría o unidad.'); await D.poner('config/empresa', { ...c, rev: Number(a?.rev || 0) + 1 }); await D.t`update inventario.empresas set nombre = ${c.nombre.trim()} where id = ${y.empresa}`; })],
    doc: [CA, async (y, d) => cambiar(y.empresa, async (D) => {
      const m = /^(ordenes|conteos)\/([\w-]{1,60})$/.exec(d.ruta || '') || falla('Dato inválido.'); if (m[1] === 'ordenes' && y.rol !== 'admin') falla('Solo un administrador puede hacer eso.', 403); const a = await D.leer(d.ruta), n = obj(d.datos); if (!a && d.modo !== 'poner') falla('Ese registro ya no existe.', 404);
      if (m[1] === 'conteos') { if (a && a.est !== 'abierto') falla('Ese conteo ya está cerrado.', 409); if (a && !['aplicado', 'descartado', undefined].includes(n.est)) falla('Dato inválido.'); if (a && n.est === 'aplicado' && Object.values(a.l).some((x) => x.c != null && x.c !== x.s)) falla('Ese conteo tiene diferencias sin aplicar.', 409); }
      else if (a && (a.estado === 'recibida' || n.estado === 'recibida')) { if (n.estado === 'recibida') return; falla('Esa orden ya fue recibida.', 409); }
      const s = a ? { ...a, ...n, ...(m[1] === 'conteos' && n.l ? { l: { ...a.l, ...n.l } } : {}) } : { ...n, u: y.id, ...(m[1] === 'ordenes' ? { num: Math.max(0, ...Object.values(await D.listar('ordenes')).map((o) => o.num || 0)) + 1 } : {}) }; if (m[1] === 'ordenes' && (!Array.isArray(s.lineas) || s.lineas.some((l) => !ID.test(l.p || '') || !(Number.isInteger(l.q) && l.q > 0)))) falla('La orden tiene datos inválidos.'); if (m[1] === 'conteos') for (const x of Object.values(obj(s.l))) if (x.c != null && !(Number.isInteger(x.c) && x.c >= 0 && Number.isInteger(x.s))) falla('Lo contado no es válido.'); await D.poner(d.ruta, s); return { num: s.num };
    })],
    foto: ['admin', async (y, d) => { const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(d.datos || '') || falla('La imagen debe ser JPG, PNG o WebP.'); if (m[2].length > 1600000) falla('La imagen es demasiado grande.', 413); const [f] = await sql`insert into inventario.fotos (empresa_id, tipo, datos) values (${y.empresa}, ${m[1]}, ${Buffer.from(m[2], 'base64')}) returning id`; return { id: f.id }; }],
    empezar: ['admin', async (y, d) => cambiar(y.empresa, async (D) => { const c = validarCfg(d.cfg), a = await D.leer('config/empresa'); await respaldar(D.t, y.empresa, 'Antes de empezar de cero'); await vaciar(D.t, y.empresa); for (const k of ['conteos', 'ordenes', 'productos', 'archivo']) for (const r of Object.keys(await D.listar(k))) await D.poner(`${k}/${r}`, null); await D.poner('libro/actual', M.libroNuevo()); await D.poner('config/empresa', { ...c, rev: Number(a?.rev || 0) + 1 }); await D.t`update inventario.empresas set nombre = ${c.nombre.trim()} where id = ${y.empresa}`; })],
    usuarios: ['admin', async (y) => sql`select id, nombre, usuario, rol, activo from inventario.usuarios where empresa_id = ${y.empresa} and not dueno order by activo desc, nombre`],
    usuario: ['admin', async (y, d) => sql.begin(async (t) => {
      await t`select 1 from inventario.empresas where id = ${y.empresa} for update`; const rol = ['admin', 'almacen', 'vendedor'].includes(d.rol) ? d.rol : falla('Elige el rol.'); if (!d.id) { const [u] = await nuevoUsuario(t, y.empresa, d, rol); return u; }
      const [u] = await t`select * from inventario.usuarios where id = ${UUID.test(d.id) ? d.id : null} and empresa_id = ${y.empresa} and not dueno`; if (!u) falla('Ese usuario no existe.', 404); const act = !!d.activo;
      if (u.rol === 'admin' && u.activo && (!act || rol !== 'admin') && !(await t`select 1 from inventario.usuarios where empresa_id = ${y.empresa} and rol = 'admin' and activo and id <> ${u.id}`).length) falla('Debe quedar al menos un administrador activo.');
      await t`update inventario.usuarios set nombre = ${tx(d.nombre, 'Nombre', 80)}, usuario = ${login(d.usuario)}, rol = ${rol}, activo = ${act} where id = ${u.id}`; if (d.clave) await t`update inventario.usuarios set clave = ${claveOk(d.clave)}, fallos = 0, bloqueado = null where id = ${u.id}`; if (d.clave || !act) await t`delete from inventario.sesiones where usuario_id = ${u.id}`; return { id: u.id };
    })],
    clientes: ['dueno', async () => sql`select e.id, e.nombre, e.activa, e.creada, (select count(*)::int from inventario.usuarios u where u.empresa_id = e.id and u.activo) usuarios, (select count(*)::int from inventario.docs d where d.empresa_id = e.id and d.ruta like 'productos/%' and d.datos is not null) productos from inventario.empresas e order by e.creada`],
    cliente: ['dueno', async (y, d) => { if (d.id) { if (d.id === y.propia && !d.activa) falla('No puedes suspender tu propia empresa.'); await sql`update inventario.empresas set activa = ${!!d.activa} where id = ${UUID.test(d.id) ? d.id : null}`; if (!d.activa) await sql`delete from inventario.sesiones where usuario_id in (select id from inventario.usuarios where empresa_id = ${UUID.test(d.id) ? d.id : null} and not dueno)`; return {}; } return sql.begin(async (t) => { const e = await crearEmpresa(t, d.empresa, d.cfg); await nuevoUsuario(t, e, d, 'admin'); return { id: e }; }); }],
  };

  Object.assign(A, acciones({ sql, cambiar, libro, reglas, hist, falla, tx, esId, UUID }));

  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, x-empresa', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '86400' };
  const json = (s, d) => new Response(JSON.stringify(d ?? {}), { status: s, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  return async function manejar(req) {
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (req.method === 'GET') { const id = new URL(req.url).searchParams.get('foto'); if (!UUID.test(id || '')) return json(200, { ok: true }); const [f] = await sql`select tipo, datos from inventario.fotos where id = ${id}`; return f ? new Response(f.datos, { headers: { ...CORS, 'Content-Type': f.tipo, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } }) : json(404, { error: 'Sin foto.' }); }
      const cuerpo = await req.text(); if (cuerpo.length > 2500000) falla('El envío es demasiado grande.', 413); let d; try { d = obj(JSON.parse(cuerpo)); } catch { falla('Dato inválido.'); }
      const [rol, fn] = (Object.hasOwn(A, d.a) && A[d.a]) || falla('Acción desconocida.', 404); let y = null;
      if (rol) {
        const tk = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') || '')?.[1], [u] = tk ? await sql`select u.id, u.nombre, u.rol, u.dueno, u.empresa_id from inventario.sesiones s join inventario.usuarios u on u.id = s.usuario_id join inventario.empresas e on e.id = u.empresa_id where s.token = ${sha(tk)} and s.vence > now() and u.activo and e.activa` : []; if (!u) falla('Tu sesión terminó. Entra de nuevo.', 401);
        const otra = req.headers.get('x-empresa'); y = { id: u.id, nombre: u.nombre, rol: u.rol, dueno: u.dueno, propia: u.empresa_id, empresa: u.dueno && UUID.test(otra || '') ? otra : u.empresa_id, token: sha(tk) };
        if ((Array.isArray(rol) && !rol.includes(y.rol)) || (rol === 'admin' && y.rol !== 'admin') || (rol === 'dueno' && !y.dueno)) falla('No tienes permiso para hacer eso.', 403);
      }
      return json(200, { r: await fn(y, d) });
    } catch (e) {
      if (e instanceof M.Aviso) return json(e.estado || 400, { error: e.message }); if (e?.code === '23505') return json(409, { error: 'Ese nombre de usuario ya existe. Prueba con otro.' });
      console.error(e); return json(500, { error: 'Algo falló en el servidor y no se guardó nada. Intenta de nuevo.' });
    }
  };
}
