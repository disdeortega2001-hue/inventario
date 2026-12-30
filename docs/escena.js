/* El plano de cada negocio en isométrico. Cada mueble se dibuja con la existencia real de lo que guarda. */
import { h, nuevoId } from './util.js?v=2612301425';
import { cant } from './motor.js?v=2612301425';
export const COLOR = ['#f7c131', '#f58a72', '#8fd3b4', '#a9c4ff', '#f3a6c4', '#7fd0e6', '#c4b2f2', '#d9c3a0'];
/* Muebles: g = guarda productos, w/d = tamaño inicial en metros, nv = niveles. */
export const MUEBLE = {
  estante: { n: 'Estante', g: 1, w: 2, d: 1, nv: 2, ay: 'Rack o estantería alta' }, gondola: { n: 'Góndola', g: 1, w: 2.5, d: 1, nv: 2, ay: 'Mueble bajo de tienda' }, nevera: { n: 'Nevera', g: 1, w: 1.5, d: 1, ay: 'Refrigerador o cava' },
  cajones: { n: 'Cajonera', g: 1, w: 2, d: .5, ay: 'Gavetas para piezas pequeñas' }, paleta: { n: 'Paleta', g: 1, w: 1.5, d: 1.5, ay: 'Mercancía en el piso' }, mostrador: { n: 'Mostrador', g: 1, w: 3, d: 1, ay: 'Barra, vitrina o caja' },
  muro: { n: 'Pared', w: 4, d: .25, ay: 'Límites del local' }, puerta: { n: 'Puerta', w: 1.5, d: .25, ay: 'Entrada o salida' }, zona: { n: 'Zona', w: 3, d: 3, ay: 'Área con nombre: oficina, baño, carga' },
};
const sombra = (c, f) => '#' + [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))).toString(16).padStart(2, '0'); }).join('');
const U = 34, X = (x, y) => (x - y) * .866 * U, Y = (x, y, z) => (x + y) * .5 * U - z * U, pt = (...p) => p.map(([x, y, z = 0]) => `${X(x, y).toFixed(1)},${Y(x, y, z).toFixed(1)}`).join(' ');
const caja = (x, y, z, w, d, a, c) => h`<polygon points="${pt([x, y, z + a], [x + w, y, z + a], [x + w, y + d, z + a], [x, y + d, z + a])}" fill="${sombra(c, 1.35)}"/><polygon points="${pt([x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + a], [x, y + d, z + a])}" fill="${c}"/><polygon points="${pt([x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + a], [x + w, y, z + a])}" fill="${sombra(c, .84)}"/>`;
const cinta = (x, y, z, w, d, a) => h`<polygon points="${pt([x + w * .42, y, z + a], [x + w * .58, y, z + a], [x + w * .58, y + d, z + a], [x + w * .42, y + d, z + a])}" fill="#fff" opacity=".5"/>`;
const azar = (s) => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) >>> 0; return (i) => ((Math.imul(n ^ (i * 2654435761), 1597334677) >>> 0) % 1000) / 1000; };
export const CLARO = { bajo: '#eab13b', pronto: '#eab13b', agotado: '#d8432f' };
const ALTO = { estante: (m) => .2 + (m.nv || 2) * 1.05, gondola: (m) => .15 + (m.nv || 2) * .62, nevera: () => 2, cajones: () => 1.7, paleta: () => 1.3, mostrador: () => .9, muro: () => .55, puerta: () => 0, zona: () => 0 };

/* Orden de atrás hacia delante para cajas en cualquier posición. */
function ordenar(L) {
  const E = 1e-6, det = (a, b) => (a.x + a.w <= b.x + E || a.y + a.d <= b.y + E) && !(b.x + b.w <= a.x + E || b.y + b.d <= a.y + E), antes = L.map((a, i) => L.reduce((s, b, j) => (i !== j && det(b, a) ? [...s, j] : s), [])), visto = new Set(), sal = [], ent = new Set();
  const ir = (i) => { if (visto.has(i) || ent.has(i)) return; ent.add(i); antes[i].forEach(ir); visto.add(i); sal.push(L[i]); };
  L.map((m, i) => [m.x + m.w / 2 + m.y + m.d / 2, i]).sort((a, b) => a[0] - b[0]).forEach(([, i]) => ir(i)); return sal;
}
/* Coloca cajas a lo largo del mueble. */
function fila(m, z, alto, desde, n, r, col, anim) {
  const lx = m.w >= m.d, L = lx ? m.w : m.d, S = lx ? m.d : m.w, k = Math.max(1, Math.floor((L - .1) / .62)), paso = (L - .1) / k, o = [];
  for (let b = 0; b < k; b++) { if (desde + b >= n) break; const a = alto * (.62 + r(desde + b) * .3), lg = paso * .84, pr = S * .74, u = .05 + b * paso + paso * .08, v = S * .13, x = m.x + (lx ? u : v), y = m.y + (lx ? v : u), w = lx ? lg : pr, d = lx ? pr : lg; o.push(h`<g ${anim(desde + b)}>${caja(x, y, z, w, d, a, col)}${cinta(x, y, z, w, d, a)}</g>`); }
  return [o, k];
}
const porFila = (m) => Math.max(1, Math.floor((Math.max(m.w, m.d) - .1) / .62));
function frente(m, z, a, u0, u1, v0, v1, c, op = 1) { // Rectángulo sobre la cara larga visible; u y v van de 0 a 1.
  const q = m.w >= m.d ? (u, v) => [m.x + u * m.w, m.y + m.d, z + v * a] : (u, v) => [m.x + m.w, m.y + (1 - u) * m.d, z + v * a]; return h`<polygon points="${pt(q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1))}" fill="${c}" opacity="${op}"/>`;
}
const canto = (m, z, a, c) => h`<polygon points="${pt([m.x, m.y + m.d, z], [m.x + m.w, m.y + m.d, z], [m.x + m.w, m.y + m.d, z + a], [m.x, m.y + m.d, z + a])}" fill="${c}"/><polygon points="${pt([m.x + m.w, m.y, z], [m.x + m.w, m.y + m.d, z], [m.x + m.w, m.y + m.d, z + a], [m.x + m.w, m.y, z + a])}" fill="${sombra(c, .8)}"/>`;
function mueble(m, e, acento, cae, k) {
  const col = e?.color || COLOR[0], r = azar(m.id), ll = e ? e.lleno : 0, n = (t) => (ll > 0 ? Math.max(1, Math.round(Math.min(1, ll) * t)) : 0), g = [], anim = (i) => (cae ? h`class="cae" style="animation-delay:${((k * 22 + i * 26) / 1000).toFixed(2)}s"` : ''), GR = '#b4bdb8', BL = '#eef1ef';
  if (m.t === 'estante' || m.t === 'gondola') {
    const nv = m.nv || 2, al = m.t === 'estante' ? 1.05 : .62, H = ALTO[m.t](m), po = (x, y) => caja(x, y, 0, .06, .06, H, GR), x1 = m.x + m.w - .06, y1 = m.y + m.d - .06, tot = n(porFila(m) * nv); let i = 0;
    g.push(po(m.x, m.y), po(x1, m.y)); if (m.w < m.d) g.push(po(m.x, y1));
    for (let v = 0; v < nv; v++) { const z = .15 + v * al; g.push(caja(m.x, m.y, z, m.w, m.d, .07, '#dfe5e2'), canto(m, z, .07, acento)); const [o, c] = fila(m, z + .07, al * .84, i, tot, r, col, anim); g.push(o); i += c; }
    if (m.w >= m.d) g.push(po(m.x, y1)); g.push(po(x1, y1));
  } else if (m.t === 'nevera') {
    g.push(caja(m.x, m.y, 0, m.w, m.d, 2, BL)); const p = Math.max(1, Math.round(Math.max(m.w, m.d) / .8)), t = p * 9, tt = n(t);
    for (let i = 0; i < p; i++) { const a = i / p + .03, b = (i + 1) / p - .03; g.push(frente(m, 0, 2, a, b, .1, .93, '#cfe6ee')); for (let q = 0; q < 9; q++) if (i * 9 + q < tt) { const f = Math.floor(q / 3), c = q % 3, w = (b - a) / 3; g.push(frente(m, 0, 2, a + c * w + w * .16, a + (c + 1) * w - w * .16, .14 + f * .27, .14 + f * .27 + .17, col)); } g.push(frente(m, 0, 2, a, b, .39, .4, '#fff'), frente(m, 0, 2, a, b, .66, .67, '#fff'), frente(m, 0, 2, b - .03, b - .015, .4, .62, '#7d8a84')); }
  } else if (m.t === 'cajones') {
    g.push(caja(m.x, m.y, 0, m.w, m.d, 1.7, BL)); const c = Math.max(2, Math.round(Math.max(m.w, m.d) / .42)), f = 5, tt = n(c * f);
    for (let v = 0; v < f; v++) for (let u = 0; u < c; u++) { const s = v * c + u < tt; g.push(frente(m, 0, 1.7, u / c + .015, (u + 1) / c - .015, .05 + v * .185, .05 + v * .185 + .155, s ? col : '#dfe4e1'), frente(m, 0, 1.7, (u + .38) / c, (u + .62) / c, .12 + v * .185, .14 + v * .185, s ? '#fff' : '#b4bdb8')); }
  } else if (m.t === 'paleta') {
    g.push(caja(m.x, m.y, 0, m.w, m.d, .14, '#c9a878')); const cx = Math.max(1, Math.round(m.w / .75)), cy = Math.max(1, Math.round(m.d / .75)), tt = n(cx * cy * 2); let i = 0;
    for (let z = 0; z < 2; z++) for (let y = 0; y < cy; y++) for (let x = 0; x < cx; x++) if (i++ < tt) { const w = m.w / cx, d = m.d / cy; g.push(h`<g ${anim(i)}>${caja(m.x + x * w + .03, m.y + y * d + .03, .14 + z * .56, w - .06, d - .06, .54, col)}${cinta(m.x + x * w + .03, m.y + y * d + .03, .14 + z * .56, w - .06, d - .06, .54)}</g>`); }
  } else if (m.t === 'mostrador') {
    g.push(caja(m.x + .04, m.y + .04, 0, m.w - .08, m.d - .08, .82, '#f3f0ea'), frente({ ...m, x: m.x - .04, y: m.y - .04 }, 0, .82, .04, .96, .12, .2, acento), caja(m.x, m.y, .82, m.w, m.d, .08, '#d9c3a0')); g.push(fila(m, .9, .42, 0, n(porFila(m)), r, col, anim)[0]);
  } else if (m.t === 'muro') g.push(caja(m.x, m.y, 0, m.w, m.d, .55, '#e4e8e6'));
  return g;
}
const texto = (tx, x, y, giro, cls, largo) => h`<g transform="matrix(${giro ? '.866 -.5 .866 .5' : '.866 .5 -.866 .5'} ${X(x, y).toFixed(1)} ${Y(x, y, 0).toFixed(1)})"><text class="${cls}" text-anchor="middle" y="4" ${tx.length * 7.4 > largo * U ? h`textLength="${(largo * U * .96).toFixed(0)}" lengthAdjust="spacingAndGlyphs"` : ''}>${tx}</text></g>`;

/* est: { idMueble: { lleno 0..1, color, alerta, tx } } */
export function escena({ plano: P, est = {}, sel, cae, vivo = true, acento = '#0f7a5c', rotulos = true }) {
  const piso = P.items.filter((m) => m.t === 'zona' || m.t === 'puerta'), alto = ordenar(P.items.filter((m) => m.t !== 'zona' && m.t !== 'puerta')), top = Math.max(.6, ...alto.map((m) => ALTO[m.t](m))) + .7, x0 = X(0, P.d) - 8, x1 = X(P.w, 0) + 8, y0 = Math.min(Y(0, 0, 0), ...alto.map((m) => Y(m.x, m.y, ALTO[m.t](m) + .8))) - 6, y1 = Y(P.w, P.d, -.16) + 8, gr = [];
  for (let i = 1; i < P.w; i++) gr.push(h`<path d="M${pt([i, 0]).replace(',', ' ')}L${pt([i, P.d]).replace(',', ' ')}"/>`); for (let i = 1; i < P.d; i++) gr.push(h`<path d="M${pt([0, i]).replace(',', ' ')}L${pt([P.w, i]).replace(',', ' ')}"/>`);
  return h`<svg class="escena" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}" role="group" aria-label="Plano: ${P.n}"><polygon class="canto" points="${pt([0, P.d, 0], [P.w, P.d, 0], [P.w, P.d, -.16], [0, P.d, -.16])}"/><polygon class="canto2" points="${pt([P.w, 0, 0], [P.w, P.d, 0], [P.w, P.d, -.16], [P.w, 0, -.16])}"/><polygon class="piso" points="${pt([0, 0], [P.w, 0], [P.w, P.d], [0, P.d])}"/><g class="cuadros">${gr}</g>
  ${piso.map((m) => (m.t === 'zona' ? h`<polygon class="zona" points="${pt([m.x, m.y], [m.x + m.w, m.y], [m.x + m.w, m.y + m.d], [m.x, m.y + m.d])}"/>${rotulos && texto(m.n, m.x + m.w / 2, m.y + m.d / 2, m.d > m.w, 'nz', Math.max(m.w, m.d))}` : h`<polygon points="${pt([m.x, m.y], [m.x + m.w, m.y], [m.x + m.w, m.y + m.d], [m.x, m.y + m.d])}" fill="${acento}" opacity=".55"/>`))}
  ${alto.map((m, k) => { const e = est[m.id], g = MUEBLE[m.t].g, tx = e?.tx || `${m.n}: vacío`, lx = m.w >= m.d, H = ALTO[m.t](m), c = [m.x + m.w / 2, m.y + m.d / 2, H + .25]; return h`<g class="${g ? `est ${sel === m.id ? 'sel' : ''}` : ''}" ${g && vivo ? h`data-est="${m.id}" role="button" tabindex="0" data-tip="${tx}" aria-label="${tx}"` : ''}>${g && h`<polygon class="base" points="${pt([m.x - .12, m.y - .12], [m.x + m.w + .12, m.y - .12], [m.x + m.w + .12, m.y + m.d + .12], [m.x - .12, m.y + m.d + .12])}"/><polygon points="${pt([m.x + .05, m.y + .05], [m.x + m.w + .14, m.y + .05], [m.x + m.w + .14, m.y + m.d + .14], [m.x + .05, m.y + m.d + .14])}" fill="#1c2a24" opacity=".09"/>`}${mueble(m, e, acento, cae, k)}${g && rotulos ? (lx ? texto(m.n, m.x + m.w / 2, m.y + m.d + .32, 0, 'rotulo', m.w) : texto(m.n, m.x + m.w + .32, m.y + m.d / 2, 1, 'rotulo', m.d)) : ''}${e?.alerta ? h`<g class="pin" transform="translate(${X(c[0], c[1]).toFixed(1)} ${Y(...c).toFixed(1)})"><path d="M0 10C-3.500 4-10 1.500-10-5.500A10 10 0 0 1 10-5.500C10 1.500 3.500 4 0 10Z" fill="${CLARO[e.alerta]}" stroke="#fff" stroke-width="2"/><path d="M0-11v6M0-1.500v.1" stroke="${e.alerta === 'agotado' ? '#fff' : '#2a1d00'}" stroke-width="2.400" stroke-linecap="round"/></g>` : ''}</g>`; })}</svg>`;
}
export const cajita = (c, lleno = 1) => { const col = COLOR[c % 8], n = lleno <= 0 ? 0 : lleno < .34 ? 1 : lleno < .8 ? 2 : 3; return h`<svg viewBox="-52 -62 104 104" aria-hidden="true"><polygon points="${pt([-.15, -.15], [1.75, -.15], [1.75, 1.4], [-.15, 1.4])}" fill="currentColor" opacity=".06"/>${[[.08, .05], [.85, .05], [.4, .62]].slice(0, n).map(([x, y]) => h`${caja(x, y, 0, .7, .66, .72, col)}${cinta(x, y, 0, .7, .66, .72)}`)}${!n && h`<polygon points="${pt([.2, .2], [1.3, .2], [1.3, 1.1], [.2, 1.1])}" fill="none" stroke="currentColor" stroke-dasharray="4 4" opacity=".45"/>`}</svg>`; };

/* Resume los productos de cada mueble. modo: existencia | vence | giro */
export function estantes(S, modo = 'existencia') {
  const E = {}, orden = { agotado: 3, bajo: 2, pronto: 1, bien: 0 }, nom = Object.fromEntries(S.cfg.planos.flatMap((p) => p.items.map((m) => [m.id, m.n]))), dc = Object.fromEntries(S.cfg.cats.map((c) => [c.id, c.c]));
  for (const [id, p] of Object.entries(S.prods)) {
    if (!p.act || !nom[p.ubi]) continue; const r = S.D.R[id], u = S.cfg.unis.find((x) => x.id === p.uni)?.n, e = (E[p.ubi] ??= { ps: [], f: 0, peor: 'bien', v: null, abc: 'Z', cat: p.cat });
    e.ps.push(`${p.nom}, ${cant(r.s)} ${u}`); e.f += Math.min(1, r.s / Math.max(p.min * 2.5, r.dia * 40, 1)); if (orden[r.est] > orden[e.peor]) e.peor = r.est; if (r.l[0] && (!e.v || r.l[0].v < e.v)) e.v = r.l[0].v; if (r.abc && r.abc < e.abc) e.abc = r.abc;
  }
  for (const [id, e] of Object.entries(E)) {
    e.lleno = e.f / e.ps.length; e.tx = `${nom[id]}: ${e.ps.slice(0, 6).join('; ')}${e.ps.length > 6 ? ` y ${e.ps.length - 6} más` : ''}`;
    if (modo === 'giro') e.color = { A: '#d9786c', B: '#eec48e', C: '#a9bdd0' }[e.abc] || '#c3cac6';
    else if (modo === 'vence') { const d = e.v ? (new Date(e.v) - Date.now()) / 864e5 : Infinity; e.color = d < 0 ? '#d8432f' : d <= S.cfg.aviso ? '#eab13b' : d < Infinity ? '#8fc0a4' : '#c3cac6'; }
    else { e.color = COLOR[(dc[e.cat] ?? 0) % 8]; e.alerta = e.peor === 'agotado' || e.peor === 'bajo' ? e.peor : null; }
  }
  return E;
}

/* ---------- Plantillas por tipo de negocio ---------- */
const m = (t, n, x, y, w, d, nv) => ({ t, n, x, y, w, d, ...(nv ? { nv } : {}) }), serie = (t, l, k, x, y, w, d, dx, dy, nv) => Array.from({ length: k }, (_, i) => m(t, `${l}-${String(i + 1).padStart(2, '0')}`, x + i * dx, y + i * dy, w, d, nv)), muros = (w, d) => [m('muro', 'Pared', 0, 0, w, .25), m('muro', 'Pared', 0, .25, .25, d - .25)];
export const PLANTILLAS = {
  almacen: { n: 'Almacén o depósito', w: 17, d: 13, i: () => [...muros(17, 13), ...serie('estante', 'A', 6, 1.5, 1, 2, 1, 2.1, 0), ...serie('estante', 'B', 6, 1.5, 4.25, 2, 1, 2.1, 0), ...serie('estante', 'C', 5, 1.5, 7.5, 2, 1, 2.1, 0), ...serie('paleta', 'P', 3, 1.5, 10.5, 1.5, 1.5, 2, 0), m('zona', 'Recepción', 11.5, 10, 5, 2.5), m('puerta', 'Entrada', 13, 12.75, 2.5, .25)] },
  tienda: { n: 'Tienda o supermercado', w: 15, d: 12, i: () => [...muros(15, 12), ...serie('nevera', 'N', 5, 1, .5, 1.75, 1, 1.85, 0), m('estante', 'D-01', 11.5, .5, 3, 1, 2), ...serie('gondola', 'G', 3, 2, 3, 3, 1, 3.25, 0), ...[4, 5, 6].map((i, k) => m('gondola', `G-0${i}`, 2 + k * 3.25, 5.5, 3, 1, 2)), m('mostrador', 'Caja 1', 3, 9, 3, 1), m('mostrador', 'Caja 2', 7.5, 9, 3, 1), m('zona', 'Entrada', 11.75, 8, 3, 3.75), m('puerta', 'Puerta', 12.25, 11.75, 2, .25)] },
  panaderia: { n: 'Panadería, café o restaurante', w: 13, d: 11, i: () => [...muros(13, 11), m('zona', 'Hornos y cocina', .75, .5, 5, 3), ...serie('estante', 'I', 2, 6.5, .5, 2, 1, 2.1, 0), m('nevera', 'Cava', 11, .5, 1.5, 1), m('muro', 'Pared', .25, 4.25, 8, .25), m('mostrador', 'Vitrina 1', 1.5, 6, 3, 1), m('mostrador', 'Vitrina 2', 4.75, 6, 3, 1), m('nevera', 'Bebidas', 11.5, 3.5, 1, 2), m('gondola', 'Pan empacado', 9, 6, 2, 1, 2), m('zona', 'Mesas', 1, 8, 7, 2.5), m('puerta', 'Puerta', 9.5, 10.75, 2, .25)] },
  farmacia: { n: 'Farmacia o consultorio', w: 12, d: 10, i: () => [...muros(12, 10), ...serie('cajones', 'C', 4, 1, .5, 2, .5, 2.1, 0), m('nevera', 'Frío', 10, .5, 1.5, 1), ...serie('estante', 'E', 4, 1, 2.5, 2, .75, 2.1, 0, 3), m('mostrador', 'Mostrador', 2, 5, 6, 1), m('zona', 'Público', 1, 7, 7, 2.5), m('gondola', 'Vitrina', 9.5, 5, 1, 3, 2), m('puerta', 'Puerta', 3.5, 9.75, 2, .25)] },
  repuestos: { n: 'Repuestos, taller o ferretería', w: 15, d: 12, i: () => [...muros(15, 12), ...serie('cajones', 'T', 5, 1, .5, 2, .5, 2.1, 0), ...serie('estante', 'R', 5, 1, 2.75, 2, 1, 2.1, 0, 3), ...serie('estante', 'S', 3, 1, 5.75, 2, 1, 2.1, 0), ...serie('paleta', 'P', 2, 8.5, 5.5, 1.5, 1.5, 2, 0), m('mostrador', 'Mostrador', 2, 8.75, 5, 1), m('zona', 'Taller', 10, 8, 4.5, 3.5), m('puerta', 'Puerta', 3.5, 11.75, 2.5, .25)] },
  boutique: { n: 'Tienda pequeña o boutique', w: 11, d: 9, i: () => [...muros(11, 9), ...serie('estante', 'E', 4, 1, .5, 2, .75, 2.2, 0, 3), ...serie('gondola', 'M', 2, 2, 3.25, 2.5, 1.25, 3.25, 0), m('gondola', 'Pared 1', .5, 2.5, .75, 3, 2), m('mostrador', 'Caja', 7.5, 5.75, 2.5, 1), m('zona', 'Entrada', 1.5, 6.25, 4.5, 2.25), m('puerta', 'Puerta', 2.5, 8.75, 2, .25)] },
  vacio: { n: 'Plano vacío', w: 12, d: 10, i: () => muros(12, 10) },
};
export const dePlantilla = (k, n) => { const p = PLANTILLAS[k] || PLANTILLAS.vacio; return { id: nuevoId(), n: n || 'Principal', w: p.w, d: p.d, items: p.i().map((x) => ({ id: nuevoId(), ...x })) }; };
/* Los inventarios creados con pasillos pasan a plano sin perder ubicaciones. */
export const dePasillos = (l) => { const w = Math.max(...l.map((p) => p.e)) * 2.1 + 3, d = l.length * 3.25 + 3; return { id: 'principal', n: 'Principal', w: Math.ceil(w), d: Math.ceil(d), items: [...muros(Math.ceil(w), Math.ceil(d)).map((x, i) => ({ id: `muro${i}`, ...x })), ...l.flatMap((p, i) => serie('estante', p.id, p.e, 1.5, 1 + i * 3.25, 2, 1, 2.1, 0).map((x) => ({ id: x.n, ...x })))] }; };
