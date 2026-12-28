class Crudo { constructor(s) { this.s = s; } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pinta = (v) => v instanceof Crudo ? v.s : Array.isArray(v) ? v.map(pinta).join('') : v == null || v === false ? '' : esc(v);
/* Plantilla que escapa todo lo insertado: ningún dato puede colar código. */
export const h = (t, ...v) => new Crudo(t.reduce((s, x, i) => s + x + (i < v.length ? pinta(v[i]) : ''), ''));
export const poner = (el, x) => { el.innerHTML = pinta(x); return el; };
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const nuevoId = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
export const nf = (max, min = 0) => new Intl.NumberFormat('es-VE', { maximumFractionDigits: max, minimumFractionDigits: min, useGrouping: 'always' });
export const hoy = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fecha = (i) => new Date(i).toLocaleDateString('es-VE', { day: 'numeric', month: 'short' }).replace('.', '');
export const hora = (i) => new Date(i).toLocaleTimeString('es-VE', { hour: 'numeric', minute: '2-digit' });
export const diaT = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('es-VE', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ').replace('.', ''); };
export const faltan = (s) => { const [a, m, d] = s.split('-').map(Number), x = new Date(); return Math.round((new Date(a, m - 1, d) - new Date(x.getFullYear(), x.getMonth(), x.getDate())) / 864e5); };
export const limpio = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const plural = (n, a, b) => `${nf(0).format(n)} ${n === 1 ? a : b}`;
const TRAZO = {
  inicio: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', almacen: 'M3 21V8l9-5 9 5v13M7 21v-9h10v9M7 16h10', productos: 'M4 7.5L12 3l8 4.5v9L12 21l-8-4.5zM4 7.5l8 4.5 8-4.5M12 12v9', reponer: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
  ordenes: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7', movimientos: 'M7 20V5M3 9l4-4 4 4M17 4v15M13 15l4 4 4-4', conteo: 'M6 4h12v17H6zM9 2h6v4H9zM9 13l2 2 4-4', analisis: 'M4 20V4M4 20h16M8 16v-4M12 16V7M16 16v-6', empresa: 'M4 21V6l8-3v18M12 9h8v12M4 21h17M7.5 9h1M7.5 13h1M15.500 13h1M15.500 17h1',
  clientes: 'M8.500 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2.500.600 4 2.700 4 5.500',
  vender: 'M4 4h16l-1.500 9h-13zM7 13v7h10v-7M9 17h6M9 8h6', ventas: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', negocios: 'M3 21V9l5-4 5 4v12M13 21V12h8v9M3 21h18M7 12h2M7 16h2M16.500 15.500h1',
  ok: 'M5 13l4 4L19 7', ayuda: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.8.5-1.200 1-1.200 1.800M12 16.500v.500',
  mas: 'M12 5v14M5 12h14', menu: 'M4 7h16M4 12h16M4 17h16', buscar: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20', x: 'M6 6l12 12M18 6L6 18',
};
export const icono = (n) => h`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRAZO[n]}"/></svg>`;

/* ---------- Avisos, ventanas y formularios ---------- */
let t; export function avisar(m, mal) { const a = $('#aviso'); a.textContent = m; a.className = mal ? 'mal' : ''; clearTimeout(t); t = setTimeout(() => (a.textContent = ''), mal ? 7000 : 3800); }
export const datos = (f) => { const d = Object.fromEntries(new FormData(f)); $$('input[type=checkbox][name]', f).forEach((c) => (d[c.name] = c.checked)); return d; };
export async function enviar(f, fn) {
  const b = $('[type=submit]', f); if (b.disabled) return;
  $('.error', f)?.remove(); b.disabled = true; const tx = b.textContent; b.textContent = 'Guardando…';
  try { await fn(); return true; }
  catch (e) { console.warn(e); const p = document.createElement('p'); p.className = 'error'; p.setAttribute('role', 'alert'); p.textContent = e.message || 'No se pudo guardar.'; b.closest('footer').before(p); p.scrollIntoView({ block: 'nearest' }); }
  finally { b.disabled = false; b.textContent = tx; }
}
/* lado: panel que entra por la derecha. Sin "boton" es solo de lectura. */
export function ventana({ titulo, cuerpo, boton, guardar, listo, lado, peligro, pie, alCerrar }) {
  const d = document.createElement('dialog'); d.className = lado ? 'lado' : '';
  poner(d, h`<form method="dialog"><header><h2>${titulo}</h2><button type="button" class="redondo" data-x aria-label="Cerrar">${icono('x')}</button></header><div class="cuerpo">${cuerpo}</div>${(boton || pie) && h`<footer>${pie}${boton && h`<button type="submit" class="b ${peligro ? 'rojo' : 'p'}">${boton}</button>`}</footer>`}</form>`);
  document.body.append(d); const f = $('form', d), id = nuevoId();
  $('[data-x]', d).onclick = () => d.close();
  d.addEventListener('click', (e) => { if (e.target === d && !boton) d.close(); });
  d.onclose = () => { d.remove(); alCerrar?.(); };
  f.onsubmit = (e) => { e.preventDefault(); if (guardar) enviar(f, async () => { if (await guardar(datos(f), id) !== false) d.close(); }); };
  d.showModal(); listo?.(f, d); return d;
}
export const ops = (l, sel, vacio) => h`${vacio !== undefined && h`<option value="">${vacio}</option>`}${l.map((x) => h`<option value="${x.id}" ${x.id === sel ? h`selected` : ''}>${x.n}</option>`)}`;

/* ---------- Etiqueta flotante de gráficos ---------- */
export function etiquetas() {
  const e = $('#tip'), ver = (o) => { const x = o.closest?.('[data-tip]'); if (!x) { e.hidden = true; return; } e.textContent = x.dataset.tip; e.hidden = false; const r = x.getBoundingClientRect(), w = e.offsetWidth; e.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; e.style.top = `${r.top - e.offsetHeight - 8 < 8 ? r.bottom + 8 : r.top - e.offsetHeight - 8}px`; };
  document.addEventListener('pointerover', (x) => ver(x.target)); document.addEventListener('focusin', (x) => ver(x.target)); addEventListener('scroll', () => (e.hidden = true), true);
}

/* ---------- Archivos ---------- */
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const col = (i) => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
function zip(fs) {
  const te = new TextEncoder(), ps = [], dir = []; let pos = 0;
  const b = (...v) => { const a = []; for (const [n, x] of v) for (let i = 0; i < n; i++) a.push(Math.floor(x / 256 ** i) & 255); return new Uint8Array(a); };
  for (const [n, s] of fs) { const nm = te.encode(n), d = te.encode(s), c = b([2, 20], [2, 2048], [2, 0], [2, 0], [2, 33], [4, crc(d)], [4, d.length], [4, d.length], [2, nm.length], [2, 0]); ps.push(b([4, 0x04034b50]), c, nm, d); dir.push(b([4, 0x02014b50], [2, 20]), c, b([2, 0], [2, 0], [2, 0], [4, 0], [4, pos]), nm); pos += 30 + nm.length + d.length; }
  const t = dir.reduce((s, x) => s + x.length, 0); return new Blob([...ps, ...dir, b([4, 0x06054b50], [2, 0], [2, 0], [2, fs.length], [2, fs.length], [4, t], [4, pos], [2, 0])]);
}
/* hojas: [{ n, c: [[título, ancho, 'd'?]], f: filas }] */
export function excel(hojas) {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const lim = (s) => esc(String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''));
  const hoja = ({ c, f }) => `${X}<worksheet xmlns="${S}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${c.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k[1]}" customWidth="1"/>`).join('')}</cols><sheetData>${[c.map((k) => k[0]), ...f].map((r, i) => `<row r="${i + 1}">${r.map((v, j) => v == null || v === '' || v !== v ? '' : typeof v === 'number' ? `<c r="${col(j)}${i + 1}" s="${c[j][2] ? 2 : 0}"><v>${v}</v></c>` : `<c r="${col(j)}${i + 1}" s="${i ? 0 : 1}" t="inlineStr"><is><t xml:space="preserve">${lim(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  return zip([['[Content_Types].xml', `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${S}" xmlns:r="${R}"><sheets>${hojas.map((x, i) => `<sheet name="${lim(x.n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${P}/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${X}<styleSheet xmlns="${S}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...hojas.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(x)])]);
}
export function achicar(a, lado) {
  return new Promise((ok, mal) => { const i = new Image(), u = URL.createObjectURL(a); i.onerror = () => mal(new Error('No se pudo leer esa imagen. Prueba con JPG o PNG.')); i.onload = () => { const f = Math.min(1, lado / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * f || 1; c.height = i.height * f || 1; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo preparar la imagen.'))), 'image/webp', 0.85); }; i.src = u; });
}
