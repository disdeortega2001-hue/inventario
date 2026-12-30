/* Mercancía: todo lo que hay, con su foto y cuánto queda. */
import { h, poner, $, plural, limpio } from './util.js?v=2612301425';
import * as M from './motor.js?v=2612301425';

const POR_PAGINA = 47;
const ORDEN = { agotado: 0, bajo: 1, pronto: 2, bien: 3 };

export function crearMercancia(X) {
  const { S, R, uni, vivos, lista, buscar, mini, grande, monto, ficha, formulario, importar, exportar, mostrar, usa, datosDe, elegirTipo, llenarEjemplo } = X;
  let texto = '', categoria = '', filtro = '', tope = POR_PAGINA, elegido = null;
  const enTelefono = () => matchMedia('(max-width:900px)').matches;
  const poco = (p) => { const e = R(p.id).est; return e === 'agotado' || e === 'bajo'; };

  function frase(todos) {
    const n = todos.filter(poco).sort((a, b) => R(a.id).s - R(b.id).s);
    if (!n.length) return 'Hay de todo';
    const nombres = n.slice(0, 3).map((p) => p.nom.split(',')[0].toLowerCase()), resto = n.length - nombres.length;
    if (resto) return `Se está acabando: ${nombres.join(', ')} y ${resto} más`;
    return `Se está acabando: ${nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0]}`;
  }

  function filtrar() {
    const base = filtro === 'fuera' ? lista().filter((p) => !p.act) : vivos();
    const pasa = { poco, sinfoto: (p) => !p.foto, sincosto: (p) => R(p.id).c == null, quieto: (p) => R(p.id).s && Date.now() - R(p.id).ult > 60 * M.DIA };
    const L = base.filter((p) => (!categoria || p.cat === categoria) && (!pasa[filtro] || pasa[filtro](p)));
    return texto.trim() ? buscar(L, texto) : L.sort((a, b) => ORDEN[R(a.id).est] - ORDEN[R(b.id).est]);
  }

  const tarjeta = (p) => { const r = R(p.id); return h`<button class="art" data-m="${p.id}" aria-pressed="${p.id === elegido}"><span class="im ${r.s ? '' : 'sin'}">${mini(p)}</span><span class="pie"><b class="monto ${poco(p) ? '' : 'tinta'}">${M.cant(r.s)}</b><span class="nm">${p.nom}<small>${uni(p)}</small></span></span></button>`; };

  function panel(p) {
    const r = R(p.id), datos = datosDe(p).slice(0, 4);
    return h`<aside class="lateral" aria-label="Producto elegido"><div class="fotol">${grande(p)}</div><h2>${p.nom}</h2>
      <div class="cuanto"><b class="monto">${M.cant(r.s)}</b><span>${uni(p)}<br>${p.pre == null ? 'sin precio' : `a ${S.cfg.moneda} ${X.dos(p.pre / 1e4)}`}</span></div>
      ${datos.length ? h`<dl>${datos.map(([n, v]) => h`<div><dt>${n}</dt><dd>${v}</dd></div>`)}</dl>` : ''}
      <div class="abajol">${S.puede ? h`<button class="accion" data-tipo-reg="${S.costos ? 'compra' : 'entrada'}" data-ps="${p.id}">Llegó más</button>` : ''}<div class="enlaces"><button class="enl" data-p="${p.id}">Ver todo</button>${S.costos ? h`<button class="enl" data-editar="${p.id}">Editar</button>` : ''}${S.puede ? h`<button class="enl" data-tipo-reg="merma" data-ps="${p.id}">Se dañó</button><button class="enl" data-tipo-reg="ajuste" data-ps="${p.id}">Corregir cantidad</button>` : ''}</div></div></aside>`;
  }

  const agregar = () => h`<button class="art nuevo" data-nuevo><svg viewBox="0 0 64 52" aria-hidden="true"><path d="M4 12h13l5-8h20l5 8h13v36H4z"/><circle cx="32" cy="29" r="10"/></svg><span><b>Agregar producto</b>Tómale una foto y ponle precio</span></button>`;

  function vacio(m) {
    poner(m, h`<div class="hoja"><h1 class="marcador">Todavía no hay productos</h1>${S.costos ? h`<div class="articulos">${agregar()}</div><div class="enlaces ini"><button class="enl" data-imp>Pegar mi lista de Excel</button>${S.cfg.tipo ? '' : h`<button class="enl" data-tipo>Decir qué vende mi negocio</button>`}<button class="enl" data-ejemplo>Llenar con productos de ejemplo</button></div>` : h`<p>Pide al administrador que cargue los productos.</p>`}</div>`);
    eventos(m);
  }

  function mercancia(m) {
    const todos = vivos(); if (!lista().length) return vacio(m);
    const L = filtrar(), l = L.slice(0, tope), cats = S.cfg.cats.filter((c) => X.conCategoria().has(c.id));
    if (!S.prods[elegido]) elegido = null;
    const visto = elegido || (enTelefono() ? null : l[0]?.id), p = visto && { id: visto, ...S.prods[visto] };
    const opciones = [['', 'Todo'], ['poco', 'Se está acabando'], ['sinfoto', 'Sin foto'], ...(S.costos ? [['sincosto', 'Sin costo']] : []), ['quieto', 'Sin venderse en 60 días'], ['fuera', 'Fuera de la venta']];
    poner(m, h`<div class="dosl"><section class="hoja"><h1 class="marcador">${frase(todos)}</h1>
      <div class="buscador"><input type="search" data-vivo="qm" value="${texto}" placeholder="Buscar o escanear" aria-label="Buscar productos" autocomplete="off"><select data-filtro aria-label="Mostrar">${opciones.map(([k, n]) => h`<option value="${k}" ${k === filtro ? h`selected` : ''}>${n}</option>`)}</select></div>
      ${cats.length > 1 ? h`<div class="cats" role="group" aria-label="Categorías"><button data-c="" aria-pressed="${!categoria}">Todo</button>${cats.map((c) => h`<button data-c="${c.id}" aria-pressed="${categoria === c.id}">${c.n}</button>`)}</div>` : ''}
      <div class="articulos">${S.costos && !texto && !filtro ? agregar() : ''}${l.map(tarjeta)}</div>
      ${!l.length ? h`<p class="nohay">Ningún producto coincide.</p>` : ''}
      <div class="enlaces fin">${L.length > l.length ? h`<button class="b" data-mas>Mostrar más (${L.length - l.length})</button>` : ''}${S.costos ? h`<button class="enl" data-imp>Pegar lista de Excel</button><button class="enl" data-xls>Descargar Excel</button>` : ''}<span class="s">${plural(todos.length, 'producto', 'productos')}</span></div></section>${p ? panel(p) : ''}</div>`);
    eventos(m);
  }

  function eventos(m) {
    m.oninput = (e) => { if (e.target.dataset.vivo) { texto = e.target.value; tope = POR_PAGINA; elegido = null; mostrar(); } };
    m.onkeydown = (e) => { if (e.key !== 'Enter' || !e.target.dataset.vivo) return; e.preventDefault(); const p = texto.trim() && filtrar()[0]; if (p) ficha(p.id); };
    m.onchange = (e) => { if ('filtro' in e.target.dataset) { filtro = e.target.value; tope = POR_PAGINA; elegido = null; e.target.blur(); mostrar(); } };
    m.onclick = (e) => {
      const q = (s) => e.target.closest(s); let x;
      if ((x = q('[data-m]'))) { if (enTelefono()) return ficha(x.dataset.m); elegido = x.dataset.m; mostrar(); $(`[data-m="${elegido}"]`)?.focus({ preventScroll: true }); }
      else if ((x = q('[data-c]'))) { categoria = x.dataset.c; tope = POR_PAGINA; elegido = null; mostrar(); }
      else if (q('[data-nuevo]')) formulario();
      else if ((x = q('[data-editar]'))) formulario(x.dataset.editar);
      else if (q('[data-mas]')) { tope += 96; mostrar(); }
      else if (q('[data-imp]')) importar();
      else if (q('[data-xls]')) exportar();
      else if (q('[data-tipo]')) elegirTipo();
      else if ((x = q('[data-ejemplo]'))) llenarEjemplo(x);
    };
  }
  return { mercancia, elegir: (id) => { elegido = id; texto = ''; filtro = ''; categoria = ''; } };
}
