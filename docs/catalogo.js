/* Cómo se ve un producto en cualquier pantalla: su foto, o un letrero con su nombre si todavía no tiene. */
import { h, nf } from './util.js?v=2612301423';
import { COLOR } from './escena.js?v=2612301423';

export function crearCatalogo({ N, S, cat }) {
  const fondo = (p) => COLOR[(cat(p)?.c || 0) % COLOR.length];
  const talla = (n) => (n.length > 34 ? 'chico' : n.length > 16 ? 'medio' : '');

  const letrero = (p) => h`<span class="letrero ${talla(p.nom)}" style="background:${fondo(p)}"><span>${p.nom}</span></span>`;
  const mini = (p) => (p.mini || p.foto ? h`<img src="${N.urlFoto(p.mini || p.foto)}" alt="" loading="lazy" decoding="async">` : letrero(p));
  const grande = (p, i = 0) => (p.fotos?.[i] || p.foto ? h`<img src="${N.urlFoto(p.fotos?.[i] || p.foto)}" alt="${p.nom}">` : letrero(p));

  /* Precio de encarte: enteros grandes y céntimos arriba. */
  const monto = (centimos, clase = '') => {
    const c = Math.round(centimos), entero = nf(0).format(Math.floor(Math.abs(c) / 100)), dec = String(Math.abs(c) % 100).padStart(2, '0');
    return h`<span class="monto ${clase} ${entero.length > 5 ? 'largo' : ''}" role="text" aria-label="${S.cfg.moneda} ${c < 0 ? '−' : ''}${entero},${dec}"><span aria-hidden="true">${c < 0 && '−'}${entero}</span><sup aria-hidden="true">${dec}</sup></span>`;
  };
  return { mini, grande, monto, fondo };
}
