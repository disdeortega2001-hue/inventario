/* El anaquel: cada producto se dibuja con la forma de lo que vende el negocio y tantas piezas como quedan. */
import { h, poner, $, $$, nf, nuevoId, hoy, fecha, hora, faltan, plural, icono, avisar, ventana } from './util.js?v=2612281511';
import { COLOR } from './escena.js?v=2612281511';
import { COMERCIOS, USOS, formaDe, adaptar } from './comercios.js?v=2612281511';
import * as M from './motor.js?v=2612281511';

/* Siluetas en una celda de 26 x 46: [contorno, franja de la etiqueta, detalle]. */
const FORMA = {
  caja: ['M3 1h20q2 0 2 2v41q0 2-2 2H3q-2 0-2-2V3q0-2 2-2z', 'M1 15h24v15H1z'], bolsa: ['M5 1h16l1 5 3 4v33q0 3-3 3H4q-3 0-3-3V10l3-4z', 'M1 19h24v14H1z', 'M4 6h18'],
  botella: ['M10 0h6v10c0 3 7 5 7 12v21q0 3-3 3H6q-3 0-3-3V22c0-7 7-9 7-12z', 'M3 25h20v12H3z', 'M10 4h6'], lata: ['M4 13h18l2 3v27l-2 3H4l-2-3V16z', 'M2 22h22v14H2z'], frasco: ['M7 8h12v6c4 1 5 3 5 6v23q0 3-3 3H5q-3 0-3-3V20c0-3 1-5 5-6z', 'M2 25h22v12H2z', 'M7 13h12'],
  pote: ['M2 16h22v3h-1l-1 25q0 2-2 2H6q-2 0-2-2L3 19H2z', 'M3.400 27h19.200l-.4 10H3.800z', 'M4 16q9-14 18 0'], prenda: ['M8 9q5 5 10 0l7 5-3 8-3-1.500V46H7V20.500L4 22l-3-8z', ''], zapato: ['M0 24h26v6h-1v16H1V30H0z', 'M6 34h14v8H6z', 'M1 30h24'],
  rollo: ['M13 20a13 13 0 1 1 0 26 13 13 0 0 1 0-26z', 'M13 28a5 5 0 1 0 0 10 5 5 0 0 0 0-10z'], blister: ['M4 4h18q2 0 2 2v38q0 2-2 2H4q-2 0-2-2V6q0-2 2-2z', 'M6 18h14v22H6z', 'M10 10h6'], libro: ['M6 5h15q1 0 1 1v39q0 1-1 1H6q-2 0-2-2V7q0-2 2-2z', 'M8 13h14v9H8z', 'M8 5v41'],
  pan: ['M13 22c8 0 12 5 12 11 0 4-2 5-2 5v6q0 2-2 2H5q-2 0-2-2v-6s-2-1-2-5c0-6 4-11 12-11z', '', 'M9 28l-2 6M14 27l-2 7M19 28l-2 6'], bandeja: ['M0 30h26l-3 14q-.5 2-2.500 2h-15q-2 0-2.500-2z', 'M3 24q10-9 20 0v6H3z'], aparato: ['M6 5h14q3 0 3 3v35q0 3-3 3H6q-3 0-3-3V8q0-3 3-3z', 'M6 10h14v28H6z', 'M11 42h4'],
};
export const FORMAS = { caja: 'Caja', bolsa: 'Bolsa', botella: 'Botella', lata: 'Lata', frasco: 'Frasco', pote: 'Pote o galón', prenda: 'Prenda', zapato: 'Caja de zapatos', rollo: 'Rollo o caucho', blister: 'Colgante o blíster', libro: 'Libro', pan: 'Pan', bandeja: 'Bandeja', aparato: 'Teléfono o equipo' };
/* lleno va de 0 a 1. Lo que falta queda punteado. Si caben pocas unidades, se dibuja una pieza por cada una. */
export function piezas(fo, color, lleno, cols = 6, filas = 2, hay = 0, cabe = 99) {
  const [a, b, d] = FORMA[fo] || FORMA.caja, t = Math.min(cols * filas, Math.max(1, Math.ceil(cabe), hay)), n = lleno <= 0 ? 0 : t < cols * filas ? Math.min(t, Math.ceil(hay)) : Math.max(1, Math.min(t, Math.round(lleno * t)));
  return h`<svg class="pz" viewBox="-1 -1 ${cols * 30 - 2} ${filas * 50 - 2}" aria-hidden="true">${Array.from({ length: t }, (_, i) => { const f = Math.floor(i / cols), si = i < n; return h`<g transform="translate(${(i % cols) * 30} ${(filas - 1 - f) * 50})">${si ? h`<path d="${a}" fill="${color}"/>${b && h`<path d="${b}" fill="#fff" opacity=".6"/>`}${d && h`<path d="${d}" fill="none" stroke="#14235c" stroke-opacity=".35" stroke-width="1.500"/>`}` : h`<path class="hu" d="${a}"/>`}</g>`; })}</svg>`;
}
export const tipos = (el) => h`<fieldset class="gal neg"><legend class="lb">¿Qué vende?</legend>${Object.entries(COMERCIOS).map(([k, c], i) => h`<label><input type="radio" name="pl" value="${k}" required ${k === el ? h`checked` : ''}><span>${piezas(c.i, COLOR[i % 7], 1, 3, 1)}<b>${c.n}</b></span></label>`)}</fieldset>`;

const NUM = ['', 'Un hueco', 'Dos huecos', 'Tres huecos', 'Cuatro huecos', 'Cinco huecos', 'Seis huecos', 'Siete huecos', 'Ocho huecos', 'Nueve huecos', 'Diez huecos'];
export function crearAnaquel(X) {
  const { N, S, R, uni, cat, prov, donde, dias, vivos, corta, usa, ficha, registrar, formProducto, importar, ir, cab, mostrar, operaciones, nombre, ajustes, elegirPlano } = X, cant = M.cant, n2 = nf(2, 2);
  let sel = null, cc = '', hoyR = null, pide = 0; const cen = (c) => `${S.cfg.moneda}\u00a0${n2.format(c / 100)}`;
  const cabe = (p) => Math.max(p.min * 2.5, R(p.id).dia * 40, 1), lleno = (p) => R(p.id).s / cabe(p), color = (p) => COLOR[(cat(p)?.c || 0) % 8], falta = (p) => R(p.id).est !== 'bien';
  const dibujo = (p, c = 5, f = 1) => (p.foto ? h`<img src="${N.urlFoto(p.foto)}" alt="" loading="lazy">` : piezas(formaDe(cat(p)), color(p), lleno(p), c, f, R(p.id).s / 1000, Math.max(cabe(p) / 1000, 3)));
  const estado = (p) => { const r = R(p.id); return !r.s ? 'Agotado' : falta(p) ? `Quedan ${cant(r.s)}, pide pronto` : `Quedan ${cant(r.s)}`; };
  const orden = (l) => { const o = { agotado: 0, bajo: 1, pronto: 1, bien: 2 }; return [...l].sort((a, b) => o[R(a.id).est] - o[R(b.id).est] || R(b.id).dia - R(a.id).dia); };
  const ver = (a) => (usa('plano') ? h`<nav class="seg" aria-label="Forma de ver">${[['inicio', 'Anaquel'], ['almacen', 'Plano']].map(([k, n]) => h`<a href="#${k}" ${k === a ? h`aria-current="page"` : ''}>${n}</a>`)}</nav>` : '');
  const cuentasHoy = () => { if (!S.propio || !S.vende || Date.now() - pide < 20000) return; pide = Date.now(); const d = new Date(); d.setHours(0, 0, 0, 0); N.resumen({ desde: d.toISOString(), zona: d.getTimezoneOffset() }).then((r) => { const k = JSON.stringify(r) !== JSON.stringify(hoyR); hoyR = r; if (k && $('.casa')) mostrar(); }).catch(() => { pide = 0; }); };

  /* ---------- Primeros pasos ---------- */
  const llave = () => `guia:${S.cfg.nombre}`, oculta = () => { try { return localStorage.getItem(llave()); } catch { return null; } };
  const pasos = () => [
    [!!S.cfg.tipo, 'Di qué vendes', 'Preparamos tus categorías, tu plano y lo que necesitas ver.', h`<button class="b m" data-paso="tipo">Elegir</button>`],
    [vivos().length > 0 && !S.cfg.ejemplo, 'Carga tus productos', 'Uno por uno, o pega tu lista de Excel completa.', h`<button class="b m" data-paso="nuevo">Nuevo producto</button><button class="b m" data-paso="excel">Pegar desde Excel</button>`],
    [!!S.cfg.ven, 'Pon tu impuesto, tus monedas y tus datos', 'Salen en el recibo de cada venta.', h`<button class="b m" data-paso="ven">Configurar</button>`],
    [S.D.movs.some((x) => x.op?.startsWith('ven-')), 'Haz tu primera venta', 'Toca un producto, cobra y listo.', h`<a class="b m" href="#vender">Vender</a>`],
  ];
  function guia(vacio) {
    if (!S.costos || !S.propio || (oculta() && !vacio)) return ''; const L = pasos(), van = L.filter((x) => x[0]).length; if (van === L.length || (S.cfg.ejemplo && !vacio)) return ''; const sig = L.findIndex((x) => !x[0]);
    if (!vacio) { const [, t, x, b] = L[sig]; return h`<section class="guia una" aria-label="Siguiente paso"><span class="mk" aria-hidden="true">${sig + 1}</span><div><b>${t}</b><p class="s">${x}</p></div><div class="acc">${b}<button class="b m" data-paso="ocultar">Ocultar</button></div></section>`; }
    return h`<section class="guia" aria-label="Primeros pasos"><div class="cabg"><h2>${vacio ? 'Empieza por aquí' : 'Primeros pasos'}</h2><span class="s">${van} de ${L.length} listos</span></div><ol>${L.map(([si, t, x, b], i) => h`<li class="${si ? 'ya' : i === sig ? 'sig' : ''}"><span class="mk" aria-hidden="true">${si ? icono('ok') : i + 1}</span><div><b>${t}</b>${!si && h`<p class="s">${x}</p>`}</div>${si ? h`<span class="s">Listo</span>` : h`<div class="acc">${b}</div>`}</li>`)}</ol>${h`<p class="prueba">¿Quieres verlo funcionando antes? <button class="enl" data-paso="ejemplo">Llenar con productos de ejemplo</button></p>`}</section>`;
  }
  const tipo = (luego) => ventana({ lado: true, titulo: 'Qué vende tu negocio', boton: 'Usar este', cuerpo: h`<p class="s" style="margin-bottom:14px">${vivos().length ? 'Se agregan las categorías que falten y se ajusta lo que ves. Tus productos y ventas no cambian.' : 'Después puedes cambiar todo.'}</p>${tipos(S.cfg.tipo)}`, guardar: async (d) => { await N.editarCfg((c) => adaptar(c, d.pl, !Object.keys(S.prods).length)); avisar(`Listo para ${COMERCIOS[d.pl].n.toLowerCase()}.`); if (luego) setTimeout(luego); } });
  async function ejemplo(b) {
    if (!S.cfg.tipo) return tipo(() => ejemplo()); if (b) { b.disabled = true; b.textContent = 'Llenando el anaquel…'; }
    try {
      const T = COMERCIOS[S.cfg.tipo], L = X.lugares().filter((x) => !/caja|mostrador|vitrina/i.test(x.n)), en = new Date(); en.setDate(en.getDate() + 9); const id = nuevoId(), sale = (m) => Math.max(1, Math.round(m * .7));
      const cats = T.cats.map(([n], i) => (S.cfg.cats.find((c) => c.n === n) || S.cfg.cats[i] || S.cfg.cats[0]).id);
      const ps = T.ej.map(([nom, c, co, pr, hay, min], i) => { const ven = usa('venc') && /yogur|leche|jarabe|queso|jamón|carne|crema|gato 156/i.test(nom); return { id: `${id}${i}`, d: { nom, cat: cats[c], uni: 'und', pre: pr == null ? null : M.dinero(pr, nom), may: null, exe: false, min: min * 1000, ven, ubi: L.length ? L[(i * 2) % L.length].id : '', prov: '', bar: '', act: true, foto: '' }, costo: M.dinero(co, nom), inicial: { q: String(hay + sale(min)), vence: ven ? hoy(en) : null } }; });
      await N.cargarEjemplo({ ...S.cfg, ejemplo: true }, ps, id); await N.operar({ id: `ej${id}`, tipo: 'salida', mo: S.cfg.mots.salida.at(-1), no: '', lineas: T.ej.map((x, i) => ({ p: `${id}${i}`, q: String(sale(x[5])), sis: R(`${id}${i}`).s })) }); avisar('Listo. Prueba lo que quieras.');
    } catch (e) { avisar(e.message, true); if (b?.isConnected) { b.disabled = false; b.textContent = 'Llenar con productos de ejemplo'; } }
  }

  /* ---------- Inicio ---------- */
  function inicio(m) {
    cuentasHoy(); const T = vivos(), mal = T.filter(falta), L = orden(cc ? T.filter((p) => p.cat === cc) : T), l = L.slice(0, 12); if (!L.some((p) => p.id === sel)) sel = l[0]?.id || null;
    if (!T.length) { poner(m, h`<div class="hoja casa"><div class="cab"><div><h1>${S.costos ? 'Tu anaquel está listo para llenarse' : 'Todavía no hay productos'}</h1>${!S.costos && h`<p>Pide al administrador que cargue los productos.</p>`}</div></div>${guia(true)}<section class="anaquel vacio" aria-hidden="true">${['caja', 'botella', 'bolsa', 'lata'].map((f) => h`<div class="hueco"><span class="cz">${piezas(f, '#000', 0)}</span><i class="tabla"></i></div>`)}</section></div>`); return eventos(m); }
    const p0 = mal.find((p) => R(p.id).s && R(p.id).dias < 2), ag = mal.filter((p) => !R(p.id).s), frase = [hoyR && (hoyR.n ? `Hoy ${hoyR.n === 1 ? 'va 1 venta' : `van ${hoyR.n} ventas`} por ${cen(hoyR.total)}.` : 'Hoy todavía no hay ventas.'), p0 ? `${p0.nom} alcanza hasta mañana.` : ag.length ? `Se agotó ${ag[0].nom}${ag.length > 1 ? ` y ${ag.length - 1} más` : ''}.` : ''].filter(Boolean).join(' ');
    const cs = S.cfg.cats.filter((c) => T.some((p) => p.cat === c.id)), s = sel && { id: sel, ...S.prods[sel] }, r = s && R(sel), lo = usa('venc') ? T.flatMap((p) => R(p.id).l.map((x) => ({ p, x, d: faltan(x.v) }))).filter((x) => x.d <= S.cfg.aviso).sort((a, b) => a.d - b.d) : [], valor = T.reduce((a, p) => a + R(p.id).valor, 0), ult = operaciones(S.D.movs).slice(0, 5);
    poner(m, h`<div class="hoja casa"><div class="cab"><h1>${mal.length ? `${NUM[mal.length] || `${mal.length} huecos`} por llenar` : 'Todo está en su lugar'}</h1><p>${frase}</p></div>${guia(false)}
    <div class="vista">${ver('inicio')}${cs.length > 1 ? h`<div class="chips" role="group" aria-label="Categorías"><button data-cc="" aria-pressed="${!cc}">Todo</button>${cs.map((c) => h`<button data-cc="${c.id}" aria-pressed="${cc === c.id}">${c.n}</button>`)}</div>` : ''}</div>
    <div class="casag"><section class="anaquel" aria-label="Anaquel de productos">${l.map((p) => h`<button class="hueco" data-h="${p.id}" aria-pressed="${p.id === sel}"><span class="cz">${dibujo(p, 6, 2)}</span><i class="tabla"></i><span class="no">${p.nom}</span><span class="es ${falta(p) ? 'mal' : ''}">${estado(p)}</span></button>`)}${L.length > l.length ? h`<a class="b todos" href="#productos">Ver los ${L.length} productos</a>` : ''}</section>
    ${s ? h`<aside class="elegido" aria-label="Producto elegido" style="background:${color(s)}"><h2>${s.nom}</h2><div><b class="gig">${cant(r.s)}</b><p class="f">${uni(s)} ${r.s === 1000 ? 'en existencia' : 'en existencia'}</p></div><dl>${s.pre != null && h`<div><dt>Precio</dt><dd>${S.cfg.moneda} ${nf(4, 2).format(s.pre / 1e4)}</dd></div>`}${r.dia ? h`<div><dt>Salen al día</dt><dd>${nf(1).format(r.dia / 1e3)}</dd></div><div><dt>Alcanza</dt><dd>${!r.s ? 'Nada' : r.dias < 1 ? 'Hoy' : plural(Math.floor(r.dias), 'día', 'días')}</dd></div>` : ''}${donde(s) && usa('plano') ? h`<div><dt>Está en</dt><dd>${donde(s)}</dd></div>` : ''}${S.costos && prov(s.prov) ? h`<div><dt>Lo trae</dt><dd>${prov(s.prov).n}</dd></div>` : ''}</dl><div class="bs">${S.costos && usa('compras') && r.pedir ? h`<a class="b p" href="#reponer">Pedir ${cant(r.pedir)}</a>` : ''}${S.puede ? h`<button class="b" data-tipo-reg="${S.costos ? 'compra' : 'entrada'}" data-ps="${sel}">Llegó mercancía</button>` : ''}<button class="b" data-p="${sel}">Ver todo</button></div></aside>` : ''}</div>
    <div class="cifras suelta">${hoyR && h`<a href="#ventas"><b>${cen(hoyR.total)}</b><span>Vendido hoy</span></a>${S.costos && h`<a href="#ventas"><b>${cen(hoyR.gana || 0)}</b><span>Ganancia de hoy${hoyR.sincosto ? `, sin contar ${plural(hoyR.sincosto, 'venta', 'ventas')} sin costo` : ''}</span></a>`}${usa('clientes') ? h`<a href="#clientes"><b>${cen(hoyR.porCobrar)}</b><span>Te deben</span></a>` : ''}`}${S.costos && h`<a href="#analisis"><b>${corta(valor)}</b><span>Mercancía al costo</span></a>`}</div>
    <div class="tar">${lo.length ? h`<section><h2>Por vencer</h2><ul class="lis">${lo.slice(0, 5).map(({ p, x, d }) => h`<li><div><button class="li" data-p="${p.id}">${p.nom}</button><div class="c s">${cant(x.s)} ${uni(p)}</div></div><span class="et ${d < 0 ? 'mal' : 'ojo'}">${d < 0 ? `Venció hace ${plural(-d, 'día', 'días')}` : d === 0 ? 'Vence hoy' : `En ${plural(d, 'día', 'días')}`}</span></li>`)}</ul></section>` : ''}
    <section><h2>Lo último que pasó</h2><ul class="lis">${ult.map((o) => h`<li><div><span class="f">${o.id.startsWith('ven-') ? 'Venta' : M.TIPOS[o.t]}: ${o.ms.length === 1 ? S.prods[o.ms[0].p]?.nom : plural(o.ms.length, 'producto', 'productos')}</span><div class="c s">${nombre(o.u)}, ${fecha(o.f)} ${hora(o.f)}</div></div>${o.ms.length === 1 && h`<b>${o.ms[0].q > 0 ? '+' : ''}${cant(o.ms[0].q)}</b>`}</li>`)}</ul></section></div></div>`); eventos(m);
  }
  function eventos(m) {
    m.onclick = (e) => { let x; const q = (s) => e.target.closest(s);
      if ((x = q('[data-h]'))) { sel = x.dataset.h; if (matchMedia('(max-width:860px)').matches) return ficha(sel); mostrar(); $(`[data-h="${sel}"]`)?.focus({ preventScroll: true }); } else if ((x = q('[data-cc]'))) { cc = x.dataset.cc; sel = null; mostrar(); }
      else if ((x = q('[data-paso]'))) ({ tipo: () => tipo(), nuevo: () => formProducto(), excel: importar, ven: ajustes, ejemplo: () => ejemplo(x), ocultar: () => { try { localStorage.setItem(llave(), '1'); } catch { /* sin almacenamiento */ } mostrar(); avisar('Los pasos quedan en Ayuda.'); } })[x.dataset.paso](); };
  }

  /* ---------- Más y ayuda ---------- */
  const QUE = { clientes: 'Quién te compra y quién te debe.', reponer: 'Qué conviene pedir y qué viene en camino.', movimientos: 'Todo lo que entró y salió, con su fecha y quién lo hizo.', conteo: 'Cuenta lo que hay de verdad y corrige las diferencias.', analisis: 'Qué te deja más dinero y qué no se mueve.', empresa: 'Colores, usuarios, categorías, recibos y copias.', negocios: 'Los comercios que usan tu sistema.', ayuda: 'Cómo se hace cada cosa, paso a paso.', almacen: 'Dónde está cada producto en tu local.' };
  const mas = (m, menu) => { const mov = new Set(['clientes', 'reponer']); poner(m, h`<div class="hoja">${cab('Más', '')}<div class="tarjs">${menu.filter(([id]) => QUE[id] && id !== 'almacen').map(([id, n]) => h`<a class="tarj ${mov.has(id) ? 'movil' : ''}" href="#${id}">${icono(id)}<b>${n}</b><span class="s">${QUE[id]}</span></a>`)}</div></div>`); };
  function ayuda(m) {
    const A = S.costos, T = [
      [S.vende, 'Hacer una venta', ['Entra en Vender.', 'Toca cada producto, o escanea su código. Con + y − cambias la cantidad.', 'Toca Cobrar y elige cómo paga. Si paga con billetes, el sistema calcula el vuelto.', 'Imprime el recibo o mándalo por WhatsApp.'], 'vender', 'Ir a Vender'],
      [S.vende && usa('clientes'), 'Vender a crédito', ['Crea al cliente en Clientes. Un administrador le pone un límite de crédito.', 'En Vender, toca Venta sin cliente y elígelo.', 'Al cobrar, pon solo lo que paga hoy. El resto queda como deuda.', 'Cuando te pague, abre su ficha y toca Recibir abono.'], 'clientes', 'Ir a Clientes'],
      [S.puede, 'Registrar mercancía que llegó', ['Toca Registrar arriba y elige Llegó mercancía.', 'Busca cada producto y pon la cantidad y lo que costó.', 'Guarda. La existencia sube sola.'], 'registrar', 'Registrar ahora'],
      [S.puede, 'Anotar algo dañado o perdido', ['Toca Registrar y elige Se dañó o se perdió.', 'Busca el producto, pon cuántos y el motivo.'], 'registrar', 'Registrar ahora'],
      [A, 'Agregar un producto', ['Entra en Productos y toca Nuevo producto.', 'Con el nombre, el precio y cuánto hay es suficiente. El costo te muestra la ganancia.', 'Si tienes una lista en Excel, usa Pegar desde Excel y cárgala completa.'], 'productos', 'Ir a Productos'],
      [A, 'Recibir avisos cuando algo se acaba', ['Abre el producto y toca Editar.', 'En Avisar cuando queden, pon el número.', 'Cuando baje de ahí, aparece primero en el anaquel.'], 'productos', 'Ir a Productos'],
      [S.vende, 'Abrir y cerrar la caja', ['Al empezar el día, cuenta el efectivo y toca Abrir caja en Ventas, Caja.', 'Al terminar, toca Cerrar caja y escribe lo que contaste.', 'Verás si sobra o falta.'], 'ventas', 'Ir a Ventas'],
      [S.vende, 'Corregir una venta equivocada', ['Entra en Ventas y toca el número de la venta.', 'Toca Anular y escribe el motivo. La mercancía vuelve al anaquel.', 'Haz la venta de nuevo, bien.'], 'ventas', 'Ir a Ventas'],
      [S.puede, 'Contar la mercancía', ['Entra en Contar y elige qué parte vas a contar.', 'Escribe lo que ves. Varias personas pueden contar a la vez.', 'Elige el motivo de cada diferencia y toca Aplicar conteo.'], 'conteo', 'Ir a Contar'],
      [A, 'Dar acceso a un empleado', ['Entra en Mi negocio y busca Usuarios.', 'Toca Agregar, pon su nombre y una contraseña, y elige qué puede hacer.', 'El vendedor y el almacenista no ven costos ni ganancias.'], 'empresa', 'Ir a Mi negocio'],
      [A && S.propio, 'No perder el acceso', ['Toca tu nombre arriba a la derecha.', 'Escribe tu contraseña y toca Crear código.', 'Guarda ese código en papel. Con él entras si olvidas la contraseña.'], 'cuenta', 'Abrir mi cuenta'],
    ].filter((x) => x[0]);
    poner(m, h`<div class="hoja ay">${cab('Ayuda', 'Toca lo que quieres hacer.', A && oculta() && pasos().some((x) => !x[0]) ? h`<button class="b" data-guia>Mostrar los primeros pasos</button>` : '')}${T.map(([, t, L, id, b]) => h`<details name="ayuda"><summary>${t}</summary><ol>${L.map((x) => h`<li>${x}</li>`)}</ol>${id === 'registrar' ? h`<button class="b p" data-reg>${b}</button>` : id === 'cuenta' ? h`<button class="b p" data-cuenta>${b}</button>` : h`<a class="b p" href="#${id}">${b}</a>`}</details>`)}</div>`);
    m.onclick = (e) => { if (e.target.closest('[data-guia]')) { try { localStorage.removeItem(llave()); } catch { /* sin almacenamiento */ } ir('inicio'); } };
  }
  const usos = () => h`<section><h2>Lo que usa tu negocio</h2><p class="s" style="margin:6px 0 4px">Apaga lo que no necesites para ver menos cosas. No se borra nada.</p><ul class="lis">${Object.entries(USOS).map(([k, [n, x]]) => h`<li><label class="uso"><input type="checkbox" data-uso="${k}" ${usa(k) ? h`checked` : ''}><span>${n}<small>${x}</small></span></label></li>`)}</ul><p style="margin-top:14px"><button class="b m" data-tipo-neg>Cambiar tipo de negocio</button></p></section>`;
  return { inicio, mas, ayuda, usos, tipo, dibujo, ver };
}
