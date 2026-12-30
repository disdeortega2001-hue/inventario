/* Cuentas: cuánto entró, cuánto queda y quién debe. */
import { h, poner, $, nf, avisar, plural } from './util.js?v=2612301423';
import { cant } from './motor.js?v=2612301423';

const DIAS = 7;
const CORTOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export function crearCuentas(X) {
  const { N, S, uni, mini, monto, usa, verCliente, mostrar } = X;
  let datos = null, pedido = 0;
  const plata = (c) => `${S.cfg.moneda} ${nf(2, 2).format(c / 100)}`;
  const inicio = (atras) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - atras); return d; };
  const clave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  async function traer() {
    pedido = Date.now();
    try {
      const zona = new Date().getTimezoneOffset();
      const [hoy, semana, clientes, caja] = await Promise.all([N.resumen({ desde: inicio(0).toISOString(), zona }), N.resumen({ desde: inicio(DIAS - 1).toISOString(), zona }), usa('clientes') ? N.compradores() : [], N.caja()]);
      const nuevos = { hoy, semana, deben: clientes.filter((c) => c.debe).sort((a, b) => b.debe - a.debe), caja }, cambio = JSON.stringify(nuevos) !== JSON.stringify(datos);
      datos = nuevos; if (cambio && $('.cuentas')) mostrar();
    } catch (e) { pedido = 0; avisar(e.message, true); }
  }

  function semana() {
    const porDia = Object.fromEntries(datos.semana.dias.map((d) => [d.k, d.v])), D = Array.from({ length: DIAS }, (_, i) => { const d = inicio(DIAS - 1 - i); return { n: i === DIAS - 1 ? 'hoy' : CORTOS[d.getDay()], v: porDia[clave(d)] || 0 }; }), max = Math.max(1, ...D.map((d) => d.v));
    return h`<div class="tirasr" role="img" aria-label="Ventas de los últimos siete días: ${D.map((d) => `${d.n}, ${plata(d.v)}`).join('; ')}">${D.map((d) => h`<div class="${d.n === 'hoy' ? 'hoy' : ''}"><div style="height:${Math.round(60 + (d.v / max) * 170)}px"><b>${nf(0).format(Math.round(d.v / 100))}</b><span>${d.n}</span></div><i></i></div>`)}</div>`;
  }

  function cuentas(m) {
    if (Date.now() - pedido > 3000) setTimeout(traer);
    if (!datos) { poner(m, h`<div class="cuentas"><section class="rojo"><p>Sumando…</p></section></div>`); return; }
    const { hoy, deben, caja } = datos, top = (hoy.n ? hoy : datos.semana).top.slice(0, 4), deuda = deben.reduce((s, c) => s + c.debe, 0);
    poner(m, h`<div class="cuentas"><section class="rojo"><div class="entro"><h1>${monto(hoy.total, 'enorme')}</h1><p>${hoy.n ? `Entraron hoy, en ${plural(hoy.n, 'venta', 'ventas')}.` : 'Hoy todavía no hay ventas.'}${S.costos && hoy.n ? h` Te quedan <b>${plata(hoy.gana || 0)}</b> de ganancia${hoy.sincosto ? `, sin contar ${plural(hoy.sincosto, 'venta', 'ventas')} a las que les falta el costo` : ''}.` : ''}</p></div>
      <h2>Los últimos siete días</h2>${semana()}</section>
      <aside class="lado2">${top.length ? h`<section><h2 class="marcador">Lo que más salió${hoy.n ? ' hoy' : ''}</h2><ol class="tops">${top.map((x) => { const p = S.prods[x.p]; return h`<li><span class="im">${p ? mini({ id: x.p, ...p }) : ''}</span><button class="li" data-p="${x.p}">${x.n}<small>${cant(x.q)} ${p ? uni(p) : ''}</small></button>${monto(x.v)}</li>`; })}</ol></section>` : ''}
      ${usa('clientes') ? h`<section><h2 class="marcador">${deuda ? `Te deben ${plata(deuda)}` : 'Nadie te debe'}</h2>${deben.length ? h`<ul class="lis">${deben.slice(0, 4).map((c) => h`<li><button class="li" data-cliente="${c.id}">${c.nombre}</button><b>${plata(c.debe)}</b></li>`)}</ul>` : ''}</section>` : ''}
      <nav class="enlaces" aria-label="Más de cuentas"><a class="enl" href="#ventas">Todas las ventas</a>${usa('clientes') ? h`<a class="enl" href="#clientes">Clientes</a>` : ''}${S.costos ? h`<a class="enl" href="#analisis">Análisis</a>` : ''}</nav>
      <button class="accion" data-caja="${caja ? 'cerrar' : 'abrir'}">${caja ? 'Cerrar la caja' : 'Abrir la caja'}</button></aside></div>`);
    m.onclick = (e) => {
      const x = e.target.closest('[data-cliente]'), c = e.target.closest('[data-caja]');
      if (x) verCliente(x.dataset.cliente, () => { pedido = 0; traer(); });
      if (c) X.caja(c.dataset.caja, () => { pedido = 0; traer(); });
    };
  }
  return { cuentas, alSalir: () => { datos = null; pedido = 0; }, vencer: () => { pedido = 0; } };
}
