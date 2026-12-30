/* Un producto: crearlo, editarlo y ver todo lo que se sabe de él. */
import { h, poner, $, $$, nuevoId, nf, fecha, diaT, faltan, limpio, avisar, ventana, ops, icono } from './util.js?v=2612301425';
import { preparar, quitarFondo, desdeDireccion } from './foto.js?v=2612301425';
import * as M from './motor.js?v=2612301425';

const MAX_FOTOS = 6;
const TIPOS = { texto: 'Texto', numero: 'Número', fecha: 'Fecha', si: 'Sí o no', lista: 'Lista para elegir' };
/* Datos que cualquier producto puede tener. */
const DETALLES = [['marca', 'Marca', 80], ['modelo', 'Modelo', 80], ['pres', 'Presentación', 80], ['ref', 'Referencia', 80]];

export function crearProducto(X) {
  const { N, S, R, uni, cat, prov, donde, ubis, usa, solo, dias, cu, nombre, tipoNegocio } = X;
  const campos = () => S.cfg.campos || tipoNegocio();
  const num = (x, f) => (x == null ? '' : x / f);
  const valor = (c, v) => (c.t === 'si' ? 'Sí' : c.t === 'fecha' ? diaT(v) : v);

  /* ---------- Formulario ---------- */
  function entrada(c, v = '') {
    const nombreCampo = `ex_${c.id}`;
    if (c.t === 'si') return h`<label class="casilla"><input type="checkbox" name="${nombreCampo}" ${v === 'si' ? h`checked` : ''}>${c.n}</label>`;
    if (c.t === 'lista') return h`<label>${c.n}<select name="${nombreCampo}">${ops([...new Set([...c.o, ...(v ? [v] : [])])].map((o) => ({ id: o, n: o })), v, 'Sin elegir')}</select></label>`;
    return h`<label>${c.n}<input name="${nombreCampo}" maxlength="300" value="${v}" ${c.t === 'numero' ? h`type="number" step="any" inputmode="decimal"` : c.t === 'fecha' ? h`type="date"` : ''}></label>`;
  }

  const seccion = (titulo, pista, cuerpo, abierta) => h`<details class="parte" ${abierta ? h`open` : ''}><summary><b>${titulo}</b><span>${pista}</span></summary><div class="g">${cuerpo}</div></details>`;
  const tallas = (s) => [...new Set(String(s || '').split(',').map((x) => x.trim().slice(0, 30)).filter(Boolean))].slice(0, 20);

  function formulario(id) {
    if (!solo()) return;
    const p = id ? S.prods[id] : { nom: '', ven: false, act: true, min: 0, bar: '', ex: {} }, r = id ? R(id) : {}, nid = id || nuevoId();
    const unaCat = S.cfg.cats.length === 1 ? S.cfg.cats[0].id : '';
    let fotos = (p.fotos || (p.foto ? [p.foto] : [])).map((f, i) => ({ id: f, mini: i ? '' : p.mini })), elegida = 0, ocupado = false;

    ventana({
      lado: true, titulo: id ? 'Editar producto' : 'Nuevo producto', boton: id ? 'Guardar cambios' : 'Guardar producto',
      cuerpo: h`<div data-fotos></div><input type="file" accept="image/*" multiple hidden data-archivo>
      <div class="g"><label class="t gran">Nombre<input name="nom" required maxlength="100" value="${p.nom}" autocomplete="off"></label>
      <label class="gran">Precio de venta<input name="pre" type="number" min="0" step="0.0001" inputmode="decimal" value="${num(p.pre, 1e4)}"></label>
      ${id ? '' : h`<label class="gran" data-ini>Cuánto hay<input name="ini" type="number" min="0" step="0.001" inputmode="decimal"></label>`}
      <label class="${id ? 'gran' : ''}">Categoría<select name="cat" required>${ops([...S.cfg.cats, { id: '+', n: 'Otra, escribir su nombre' }], p.cat || unaCat, 'Elige una')}</select><input name="catn" maxlength="40" placeholder="Nombre de la categoría" aria-label="Nombre de la categoría" hidden></label>
      <label>Se vende por<select name="uni" required>${ops(S.cfg.unis, p.uni || S.cfg.unis[0].id)}</select></label></div>
      ${!id && usa('tallas') ? h`<div class="g" style="margin-top:16px"><label class="t">Tallas, colores o medidas<input name="tallas" maxlength="300" placeholder="S, M, L" autocomplete="off"><small>Opcional. Sepáralas con comas y se crea un producto por cada una.</small></label><div class="t g" data-tl hidden></div></div>` : ''}
      <div class="partes">
      ${seccion('Costo y precios', 'Lo que te cuesta, precio al mayor, impuesto', h`<label>Lo que te cuesta<input name="costo" type="number" min="0.0001" step="0.0001" inputmode="decimal" value="${num(r.c, 1e4)}"><small>${id ? 'Las compras lo recalculan.' : 'Vacío si no lo sabes.'}</small></label><label>Precio al mayor<input name="may" type="number" min="0" step="0.0001" inputmode="decimal" value="${num(p.may, 1e4)}"></label><p class="t f" data-gana></p><label class="t casilla"><input type="checkbox" name="exe" ${p.exe ? h`checked` : ''}>No paga impuesto</label>`)}
      ${seccion('Descripción y marca', 'Marca, modelo, presentación, detalles', h`${DETALLES.map(([k, n, max]) => h`<label>${n}<input name="${k}" maxlength="${max}" value="${p[k]}"></label>`)}<label class="t">Descripción<textarea name="desc" maxlength="2000">${p.desc}</textarea></label><label class="t">Nota interna<input name="nota" maxlength="1000" value="${p.nota}"><small>Solo la ven los administradores.</small></label>`)}
      <details class="parte" data-propios><summary><b>Más datos</b><span data-pista></span></summary><div class="g" data-campos></div><button type="button" class="enl" data-campo>Agregar un dato</button></details>
      ${seccion('Códigos', 'Barras y códigos del proveedor', h`<label class="t">Código de barras<input name="bar" maxlength="60" value="${p.bar}" autocomplete="off"><small>Pon el cursor aquí y pasa el lector.</small></label><label class="t">Otros códigos<textarea name="bars" class="baja" placeholder="Uno por línea">${(p.bars || []).join('\n')}</textarea><small>Por ejemplo, el de la caja o el del proveedor. También sirven para buscarlo y venderlo.</small></label>`)}
      ${seccion('Existencia', 'Avisos, vencimiento, proveedor', h`<label>Avisar cuando queden<input name="min" type="number" min="0" step="0.001" inputmode="decimal" value="${num(p.min, 1e3)}"></label>${S.cfg.provs.length ? h`<label>Quién lo trae<select name="prov">${ops(S.cfg.provs, p.prov, 'Ninguno')}</select></label>` : ''}${usa('plano') || p.ubi ? h`<label>Lugar en el local<select name="ubi">${ops(ubis(), p.ubi, 'Sin ubicar')}</select></label>` : ''}<label class="t casilla"><input type="checkbox" name="ven" ${p.ven ? h`checked` : ''}>Tiene fecha de vencimiento</label>${id ? h`<label class="t casilla"><input type="checkbox" name="act" ${p.act ? h`checked` : ''}>A la venta<small>Al quitarlo conserva su historial, pero ya no se puede vender ni mover.</small></label>` : h`<label data-iv hidden>Vence lo que hay<input name="iv" type="date"></label>`}`)}</div>`,

      listo(f, d) {
        d.classList.add('ancho');
        const zona = $('[data-fotos]', f), archivo = $('[data-archivo]', f);
        const direccion = (x) => x.vista || N.urlFoto(x.id);
        const pintarFotos = () => {
          elegida = Math.max(0, Math.min(elegida, fotos.length - 1));
          const x = fotos[elegida];
          poner(zona, !x
            ? h`<button type="button" class="sinfoto" data-mas-foto><svg viewBox="0 0 64 52" aria-hidden="true"><path d="M4 12h13l5-8h20l5 8h13v36H4z"/><circle cx="32" cy="29" r="10"/></svg><b>Agregar foto</b><span>Tómala ahora o elígela de tu galería</span></button>`
            : h`<div class="confoto"><div class="vistaf"><img src="${direccion(x)}" alt="Foto ${elegida + 1} del producto"></div><div class="tiras">${fotos.map((y, i) => h`<button type="button" data-ver-foto="${i}" aria-label="Ver foto ${i + 1}" aria-pressed="${i === elegida}"><img src="${direccion(y)}" alt=""></button>`)}${fotos.length < MAX_FOTOS ? h`<button type="button" data-mas-foto aria-label="Agregar otra foto">${icono('mas')}</button>` : ''}</div><div class="enlaces"><button type="button" class="enl" data-fondo ${ocupado || x.transparente ? h`disabled` : ''}>${ocupado ? 'Quitando el fondo…' : x.transparente ? 'Fondo quitado' : 'Quitar el fondo'}</button>${x.original ? h`<button type="button" class="enl" data-original>Volver a la original</button>` : ''}${elegida ? h`<button type="button" class="enl" data-principal>Usar como principal</button>` : ''}<button type="button" class="enl" data-borrar-foto>Quitar foto</button></div></div>`);
        };
        pintarFotos();
        archivo.onchange = async () => {
          for (const a of [...archivo.files].slice(0, MAX_FOTOS - fotos.length)) { try { fotos.push(await preparar(a)); elegida = fotos.length - 1; } catch (e) { avisar(e.message, true); } }
          archivo.value = ''; pintarFotos();
        };
        zona.onclick = async (e) => {
          const q = (s) => e.target.closest(s); let x;
          if (q('[data-mas-foto]')) archivo.click();
          else if ((x = q('[data-ver-foto]'))) { elegida = Number(x.dataset.verFoto); pintarFotos(); }
          else if (q('[data-principal]')) { fotos.unshift(...fotos.splice(elegida, 1)); elegida = 0; pintarFotos(); }
          else if (q('[data-borrar-foto]')) { fotos.splice(elegida, 1); pintarFotos(); }
          else if (q('[data-original]')) { fotos[elegida] = fotos[elegida].original; pintarFotos(); }
          else if (q('[data-fondo]') && !ocupado) {
            const y = fotos[elegida]; ocupado = true; pintarFotos(); await new Promise((ok) => setTimeout(ok, 30));
            try {
              const base = y.lienzo ? y : { ...(await desdeDireccion(N.urlFoto(y.id))), id: y.id }, copia = document.createElement('canvas');
              copia.width = base.lienzo.width; copia.height = base.lienzo.height; copia.getContext('2d').drawImage(base.lienzo, 0, 0);
              const sin = await quitarFondo(copia), i = fotos.indexOf(y); if (i >= 0) fotos[i] = { ...sin, original: y };
            } catch (err) { avisar(err.message, true); }
            ocupado = false; if (f.isConnected) pintarFotos();
          }
        };

        const zc = $('[data-campos]', f), leer = () => Object.fromEntries($$('[name^=ex_]', zc).map((i) => [i.name.slice(3), i.type === 'checkbox' ? (i.checked ? 'si' : '') : i.value]));
        const pintarCampos = (v) => { const L = campos(); poner(zc, L.map((c) => entrada(c, v[c.id]))); $('[data-pista]', f).textContent = L.slice(0, 3).map((c) => c.n).join(', ') || 'Color, medida, garantía o lo que necesites'; };
        pintarCampos(p.ex || {});
        $('[data-campo]', f).onclick = () => { const v = leer(); nuevoCampo(() => { pintarCampos(v); $$('input,select', zc).at(-1)?.focus(); }); };

        f.cat.onchange = () => { const n = f.cat.value === '+'; f.catn.hidden = !n; f.catn.required = n; if (n) f.catn.focus(); };
        const gana = () => { const a = Number(f.pre.value), b = Number(f.costo.value); $('[data-gana]', f).textContent = a > 0 && b > 0 ? (a > b ? `Ganas ${S.cfg.moneda} ${nf(2, 2).format(a - b)} por cada uno, el ${nf(1).format(((a - b) / a) * 100)} % del precio.` : 'El precio no cubre el costo.') : ''; };
        f.addEventListener('input', gana); gana();
        const iv = $('[data-iv]', f), tl = $('[data-tl]', f);
        if (iv) {
          const v = () => { const hay = Number(f.ini.value) > 0 || (tl && !tl.hidden && $$('input', tl).some((x) => Number(x.value) > 0)); iv.hidden = !(f.ven.checked && hay); f.iv.required = !iv.hidden; if (!iv.hidden) iv.closest('details').open = true; };
          f.ven.addEventListener('change', v); f.ini.addEventListener('input', v);
          if (tl) { tl.addEventListener('input', v); f.tallas.addEventListener('input', () => { const L = tallas(f.tallas.value), ya = $$('input', tl).map((x) => x.value); tl.hidden = !L.length; $('[data-ini]', f).hidden = !!L.length; poner(tl, L.map((t, i) => h`<label>Hay en ${t}<input name="tl${i}" type="number" min="0" step="0.001" inputmode="decimal" value="${ya[i]}"></label>`)); v(); }); }
        }
        // Un dato inválido dentro de una parte cerrada debe poder verse.
        f.addEventListener('invalid', (e) => { const x = e.target.closest('details'); if (x) x.open = true; }, true);
      },
      guardar: (d, op) => guardar({ id, p, r, nid, fotos, d, op, ocupado }),
    });
  }

  async function guardar({ id, p, r, nid, fotos, d, op, ocupado }) {
    if (ocupado) throw new M.Aviso('Espera a que termine de prepararse la foto.');
    const u = S.cfg.unis.find((x) => x.id === d.uni), dec = u.f ? 3 : 0, costo = M.dinero(d.costo, 'Costo'), pre = M.dinero(d.pre, 'Precio'), act = id ? d.act : true;
    if (costo !== null && costo <= 0) throw new M.Aviso('El costo debe ser mayor que cero. Si no lo sabes, déjalo vacío.');
    if (id && !act && r.s) throw new M.Aviso('Deja la existencia en cero antes de quitarlo de la venta.');
    if (id && !u.f && R(id).s % 1e3) throw new M.Aviso('La existencia tiene decimales y esa unidad no los admite.');
    const min = M.entero(d.min || 0, 1e3, 'Avisar cuando queden', dec), TL = id ? [] : tallas(d.tallas), bar = d.bar.trim(), bars = d.bars.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    const ini = !id && !TL.length && Number(d.ini) ? { q: d.ini, vence: d.iv } : null;
    if (ini) M.entero(d.ini, 1e3, 'Cuánto hay', dec);
    if (TL.length && (bar || bars.length)) throw new M.Aviso('Cada talla lleva su propio código. Déjalos vacíos y agrégalos después en cada una.');

    let categoria = d.cat;
    if (categoria === '+') {
      const n = d.catn.trim(), ya = S.cfg.cats.find((c) => limpio(c.n) === limpio(n)); if (!n) throw new M.Aviso('Escribe el nombre de la categoría.');
      categoria = ya?.id || nuevoId(); if (!ya) await N.editarCfg((c) => ({ ...c, cats: [...c.cats, { id: categoria, n, c: c.cats.length % 8 }] }));
    }
    for (const x of fotos) if (!x.id) { [x.id, x.mini] = [await N.subir(x.grande), await N.subir(x.mini)]; }
    // La principal necesita miniatura: si cambió por una foto anterior, se prepara ahora.
    if (fotos[0] && !fotos[0].mini) { try { fotos[0].mini = await N.subir((await desdeDireccion(N.urlFoto(fotos[0].id))).mini); } catch { fotos[0].mini = ''; } }

    const ex = { ...(p.ex || {}) }; for (const c of campos()) { const v = d[`ex_${c.id}`]; ex[c.id] = v === true ? 'si' : v === false ? '' : (v || '').trim(); }
    const base = { cat: categoria, uni: d.uni, pre, may: d.may ? M.dinero(d.may, 'Precio al mayor') : null, exe: !!d.exe, min, ven: !!d.ven, ubi: d.ubi ?? p.ubi ?? '', prov: d.prov ?? p.prov ?? '', act, bars, ex, desc: d.desc, nota: d.nota, fotos: fotos.map((x) => x.id), mini: fotos[0]?.mini || '', ...Object.fromEntries(DETALLES.map(([k]) => [k, d[k]])) };
    const nuevoCosto = costo !== (r.c ?? null) ? costo : undefined, nom = d.nom.trim();
    const lista = TL.length
      ? TL.map((t, i) => { const q = d[`tl${i}`]; if (Number(q)) M.entero(q, 1e3, t, dec); return { id: `${nid}${i}`, d: { ...base, nom: `${nom}, ${t}`.slice(0, 100), bar: '', ex: campos().some((c) => c.id === 'talla') ? { ...ex, talla: t } : ex }, costo: nuevoCosto, inicial: Number(q) ? { q, vence: d.iv } : null }; })
      : [{ id: nid, d: { ...base, nom, bar }, costo: nuevoCosto, inicial: ini }];
    await N.guardarProductos(lista, op);
    avisar(id ? 'Cambios guardados.' : lista.length > 1 ? `${lista.length} productos guardados.` : 'Producto guardado.');
    X.alGuardar?.(lista[0].id);
  }

  /* ---------- Datos propios del negocio ---------- */
  const guardarCampos = (fn) => N.editarCfg((c) => ({ ...c, campos: fn(c.campos || tipoNegocio()) }));
  function nuevoCampo(fin, c) {
    const usado = c ? Object.values(S.prods).filter((p) => p.ex?.[c.id]).length : 0;
    ventana({
      titulo: c ? `Editar ${c.n}` : 'Agregar un dato', boton: 'Guardar',
      cuerpo: h`<p class="s">Aparecerá en la ficha de todos tus productos.</p><br><div class="g"><label>Nombre<input name="n" required maxlength="60" value="${c?.n}" placeholder="Por ejemplo, Garantía"></label><label>Qué se escribe<select name="t" ${usado ? h`disabled` : ''}>${ops(Object.entries(TIPOS).map(([id, n]) => ({ id, n })), c?.t || 'texto')}</select></label><label class="t" data-o ${c?.t === 'lista' ? '' : h`hidden`}>Opciones, una por línea<textarea name="o" class="baja">${c?.o?.join('\n')}</textarea></label>${c ? h`<label class="t casilla"><input type="checkbox" name="del">Quitar este dato${usado ? h`<small>${usado === 1 ? 'Un producto lo tiene lleno' : `${usado} productos lo tienen lleno`}. Dejará de verse.</small>` : ''}</label>` : ''}</div>`,
      listo(f) { f.t.onchange = () => { $('[data-o]', f).hidden = f.t.value !== 'lista'; }; },
      guardar: async (d) => {
        const n = d.n.trim(), t = usado ? c.t : d.t, o = [...new Set(d.o.split(/\r?\n/).map((x) => x.trim().slice(0, 80)).filter(Boolean))].slice(0, 60);
        if (!d.del && t === 'lista' && !o.length) throw new M.Aviso('Escribe al menos una opción.');
        if (!d.del && campos().some((x) => x.id !== c?.id && limpio(x.n) === limpio(n))) throw new M.Aviso('Ya tienes un dato con ese nombre.');
        const y = { id: c?.id || nuevoId(), n, t, ...(t === 'lista' ? { o } : {}) };
        await guardarCampos((L) => (d.del ? L.filter((x) => x.id !== c.id) : c ? L.map((x) => (x.id === c.id ? y : x)) : [...L, y]));
        avisar(d.del ? 'Dato quitado.' : 'Dato guardado.'); setTimeout(() => fin?.());
      },
    });
  }

  /* ---------- Ficha completa ---------- */
  const datosDe = (p) => [...DETALLES.map(([k, n]) => [n, p[k]]), ...campos().filter((c) => p.ex?.[c.id]).map((c) => [c.n, valor(c, p.ex[c.id])])].filter((x) => x[1]);

  function ficha(id) {
    const p = S.prods[id] && { id, ...S.prods[id] }; if (!p) return;
    $$('dialog').forEach((d) => d.close());
    const r = R(id), movs = S.D.movs.filter((x) => x.p === id).reverse().slice(0, 12), g = r.c != null && p.pre ? ((p.pre - r.c) / p.pre) * 100 : null, fotos = p.fotos?.length ? p.fotos : p.foto ? [p.foto] : [];
    const fila = (n, v) => v !== '' && v != null && v !== false && h`<div><dt>${n}</dt><dd>${v}</dd></div>`;
    const accion = (t, n, c = '') => h`<button type="button" class="b ${c}" data-tipo-reg="${t}" data-ps="${id}">${n}</button>`;
    ventana({
      lado: true, titulo: p.nom,
      cuerpo: h`<div class="fotof"><div data-grande>${X.grande(p)}</div>${fotos.length > 1 ? h`<div class="tiras">${fotos.map((f, i) => h`<button type="button" data-otra="${i}" aria-label="Foto ${i + 1}" aria-pressed="${!i}"><img src="${N.urlFoto(f)}" alt=""></button>`)}</div>` : ''}</div>
      <div class="resf"><div>${p.pre == null ? h`<span class="s">Sin precio</span>` : X.monto(p.pre / 100)}<span class="s">por ${uni(p)}</span></div><div><b class="monto tinta">${M.cant(r.s)}</b><span class="s">${uni(p)}. ${dias(r)}${r.camino ? `, vienen ${M.cant(r.camino)}` : ''}</span></div></div>
      ${S.puede ? h`<div class="acc">${p.act ? h`${accion(S.costos ? 'compra' : 'entrada', 'Llegó mercancía', 'p')}${accion('merma', 'Se dañó')}${accion('ajuste', 'Corregir cantidad')}` : ''}${S.costos ? h`<button type="button" class="b" data-ed>Editar</button>` : ''}</div>` : ''}
      ${p.desc ? h`<p class="descf">${p.desc}</p>` : ''}
      <dl>${datosDe(p).map(([n, v]) => fila(n, v))}${fila('Categoría', cat(p)?.n)}${fila('Código', p.cod)}${fila('Código de barras', [p.bar, ...(p.bars || [])].filter(Boolean).join(', '))}${p.may != null && fila('Precio al mayor', cu(p.may))}${S.costos && fila('Costo promedio', cu(r.c))}${S.costos && g != null && fila('Ganancia', `${nf(1).format(g)} %`)}${p.min ? fila('Avisa cuando queden', `${M.cant(p.min)} ${uni(p)}`) : ''}${r.dia ? fila('Sale al día', `${nf(1).format(r.dia / 1e3)} ${uni(p)}`) : ''}${usa('plano') && fila('Lugar', donde(p))}${S.costos && fila('Proveedor', prov(p.prov)?.n)}${S.costos && fila('Nota interna', p.nota)}</dl>
      ${r.l.length ? h`<h3>Vencimientos</h3><ul class="lis">${r.l.map((l) => { const d = faltan(l.v); return h`<li><div><span class="f">Vence ${diaT(l.v)}</span><div class="c s">${l.k ? `Lote ${l.k}` : 'Sin número de lote'}</div></div><span class="et ${d < 0 ? 'mal' : d <= S.cfg.aviso ? 'ojo' : ''}">${M.cant(l.s)} ${uni(p)}</span></li>`; })}</ul><br>` : ''}
      <h3>Últimos movimientos</h3><ul class="lis">${movs.length ? movs.map((x) => h`<li style="${S.D.nulos.has(x.i) ? 'opacity:.55' : ''}"><div><span class="f">${M.TIPOS[x.t]}${S.D.nulos.has(x.i) ? ' (anulada)' : ''}</span><div class="c s">${x.mo}. ${nombre(x.u)}, ${fecha(x.f)}</div></div><b>${x.t === 'costo' ? cu(x.c) : `${x.q > 0 ? '+' : ''}${M.cant(x.q)}`}</b></li>`) : h`<li class="s">Aún no tiene movimientos.</li>`}</ul>`,
      listo(f, d) {
        $('[data-ed]', f)?.addEventListener('click', () => { d.close(); formulario(id); });
        f.addEventListener('click', (e) => { const x = e.target.closest('[data-otra]'); if (!x) return; poner($('[data-grande]', f), X.grande(p, Number(x.dataset.otra))); $$('[data-otra]', f).forEach((y) => y.setAttribute('aria-pressed', y === x)); });
      },
    });
  }
  return { formulario, ficha, campos, nuevoCampo, datosDe, DETALLES };
}
