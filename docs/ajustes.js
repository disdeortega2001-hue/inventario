/* Ajustes, ayuda y puesta en marcha. */
import { h, poner, $, nuevoId, hoy, avisar, ventana, plural } from './util.js?v=2612301423';
import { COMERCIOS, USOS, adaptar } from './comercios.js?v=2612301423';
import { COLOR } from './escena.js?v=2612301423';
import * as M from './motor.js?v=2612301423';

const QUE = {
  movimientos: 'Todo lo que entró y salió, y quién lo hizo', conteo: 'Compara lo que hay de verdad con el sistema', reponer: 'Qué conviene pedir y qué viene en camino', almacen: 'Dónde está cada producto',
  analisis: 'Qué te deja más y qué no se mueve', empresa: 'Nombre, color, usuarios, datos de productos y copias', negocios: 'Los comercios que usan tu sistema', ayuda: 'Cómo se hace cada cosa', ventas: 'Recibos, cotizaciones y cierres de caja', clientes: 'Quién te compra y quién te debe',
};

export const tipos = (elegido) => h`<fieldset class="tipos"><legend class="lb">¿Qué vende?</legend>${Object.entries(COMERCIOS).map(([k, c], i) => h`<label style="--c:${COLOR[i % COLOR.length]}"><input type="radio" name="pl" value="${k}" required ${k === elegido ? h`checked` : ''}><span>${c.n}</span></label>`)}</fieldset>`;

export function crearAjustes(X) {
  const { N, S, R, usa, vivos, lugares, cab } = X;

  function mas(m, menu) {
    poner(m, h`<div class="hoja angosta"><h1 class="marcador">Ajustes</h1><ul class="indice">${menu.filter(([id]) => QUE[id]).map(([id, n]) => h`<li><a href="#${id}"><b>${n}</b><span>${QUE[id]}</span></a></li>`)}<li><button data-cuenta><b>Mi cuenta</b><span>Contraseña, código de recuperación y salir</span></button></li></ul></div>`);
  }

  const elegirTipo = (luego) => ventana({
    lado: true, titulo: 'Qué vende tu negocio', boton: 'Usar este',
    cuerpo: h`<p class="s" style="margin-bottom:14px">Prepara tus categorías y los datos que puedes guardar de cada producto. ${vivos().length ? 'Tus productos y ventas no cambian.' : 'Después puedes cambiar todo.'}</p>${tipos(S.cfg.tipo)}`,
    guardar: async (d) => { await N.editarCfg((c) => adaptar(c, d.pl, !Object.keys(S.prods).length)); avisar(`Listo para ${COMERCIOS[d.pl].n.toLowerCase()}.`); if (luego) setTimeout(luego); },
  });

  /* Productos de muestra según el tipo de negocio, con algunas salidas para que se vea movimiento. */
  async function llenarEjemplo(boton) {
    if (!S.cfg.tipo) return elegirTipo(() => llenarEjemplo());
    if (boton) { boton.disabled = true; boton.textContent = 'Preparando los ejemplos…'; }
    try {
      const T = COMERCIOS[S.cfg.tipo], id = nuevoId(), en = new Date(); en.setDate(en.getDate() + 9);
      const cats = T.cats.map(([n], i) => (S.cfg.cats.find((c) => c.n === n) || S.cfg.cats[i] || S.cfg.cats[0]).id), L = usa('plano') ? lugares().filter((x) => !/caja|mostrador|vitrina/i.test(x.n)) : [];
      const fotos = await Promise.all((T.fotos || []).map(async (f) => { const r = await fetch(`ejemplo/${f}.webp`); return r.ok ? N.subir(await r.blob()) : ''; }));
      const sale = (min) => Math.max(1, Math.round(min * 0.7));
      const productos = T.ej.map(([nom, c, co, pr, hay, min], i) => {
        const ven = usa('venc') && /yogur|leche|jarabe|queso|jamón|carne|crema|gato 156/i.test(nom);
        return { id: `${id}${i}`, d: { nom, cat: cats[c], uni: S.cfg.unis.some((u) => u.id === T.uni) ? T.uni : 'und', pre: pr == null ? null : M.dinero(pr, nom), may: null, exe: false, min: min * 1000, ven, ubi: L.length ? L[(i * 2) % L.length].id : '', prov: '', bar: '', act: true, fotos: fotos[i] ? [fotos[i]] : [], mini: fotos[i] || '' }, costo: M.dinero(co, nom), inicial: { q: String(hay + sale(min)), vence: ven ? hoy(en) : null } };
      });
      await N.cargarEjemplo({ ...S.cfg, ejemplo: true }, productos, id);
      await N.operar({ id: `ej${id}`, tipo: 'salida', mo: S.cfg.mots.salida.at(-1), no: '', lineas: T.ej.map((x, i) => ({ p: `${id}${i}`, q: String(sale(x[5])), sis: R(`${id}${i}`).s })) });
      avisar('Listo. Prueba lo que quieras.');
    } catch (e) { avisar(e.message, true); if (boton?.isConnected) { boton.disabled = false; boton.textContent = 'Llenar con productos de ejemplo'; } }
  }

  function ayuda(m) {
    const A = S.costos, T = [
      [S.vende, 'Hacer una venta', ['Entra en Vender y toca la foto de cada producto, o escanea su código.', 'En la cuenta puedes cambiar la cantidad o tocar el nombre para darle otro precio.', 'Toca Cobrar y elige cómo paga. El vuelto se calcula solo.', 'Imprime el recibo o mándalo por WhatsApp.'], '#vender', 'Ir a Vender'],
      [A, 'Agregar un producto con su foto', ['En Mercancía, toca Agregar producto.', 'Tómale una foto sobre una hoja o mesa lisa y clara. Toca Quitar el fondo para que se vea limpia.', 'Escribe el nombre, el precio y cuánto hay. Con eso basta.', 'Marca, descripción, códigos y otros datos están abajo, por partes. Llena solo lo que te sirva.'], '#mercancia', 'Ir a Mercancía'],
      [A, 'Guardar un dato que no aparece', ['Abre un producto y toca Editar.', 'En Más datos, toca Agregar un dato: por ejemplo, Garantía o Color.', 'Desde ese momento lo tienes en todos tus productos y también puedes buscar por él.'], '#mercancia', 'Ir a Mercancía'],
      [S.puede, 'Anotar mercancía que llegó', ['En Mercancía, toca el producto y luego Llegó más.', 'Pon cuántos y lo que costaron.', 'Puedes agregar más productos en la misma compra.'], '#mercancia', 'Ir a Mercancía'],
      [S.vende && usa('clientes'), 'Vender fiado', ['Crea al cliente. Un administrador le pone un límite de crédito.', 'En Vender, toca Cliente y elígelo.', 'Al cobrar, pon solo lo que paga hoy. El resto queda como deuda.', 'Cuando te pague, búscalo en Cuentas y toca Recibir abono.'], '#clientes', 'Ir a Clientes'],
      [S.vende, 'Abrir y cerrar la caja', ['Al empezar, entra en Cuentas y toca Abrir la caja. Cuenta el efectivo que tienes.', 'Al terminar, toca Cerrar la caja y escribe lo que contaste. Verás si sobra o falta.'], '#cuentas', 'Ir a Cuentas'],
      [S.vende, 'Corregir una venta equivocada', ['En Cuentas, entra en Todas las ventas y toca su número.', 'Un administrador toca Anular y escribe el motivo. La mercancía vuelve sola.'], '#ventas', 'Ver las ventas'],
      [S.puede, 'Contar la mercancía', ['En Ajustes, entra en Contar y elige qué parte vas a contar.', 'Escribe lo que ves. Varias personas pueden contar a la vez.', 'Elige el motivo de cada diferencia y toca Aplicar conteo.'], '#conteo', 'Ir a Contar'],
      [A, 'Dar acceso a un empleado', ['En Ajustes, entra en Mi negocio y busca Usuarios.', 'Agrégalo con una contraseña y elige qué puede hacer.', 'El vendedor y el almacenista no ven costos ni ganancias.'], '#empresa', 'Ir a Mi negocio'],
      [A && S.propio, 'No perder el acceso', ['En Ajustes, toca Mi cuenta.', 'Escribe tu contraseña y toca Crear código.', 'Guárdalo en papel. Con él entras si olvidas la contraseña.'], '#mas', 'Ir a Ajustes'],
    ].filter((x) => x[0]);
    poner(m, h`<div class="hoja angosta"><h1 class="marcador">¿Qué quieres hacer?</h1><div class="partes">${T.map(([, t, L, ruta, b]) => h`<details class="parte" name="ayuda"><summary><b>${t}</b></summary><ol class="pasos">${L.map((x) => h`<li>${x}</li>`)}</ol><p style="padding-bottom:20px"><a class="b" href="${ruta}">${b}</a></p></details>`)}</div><p class="s" style="margin-top:26px">Las fotos de ejemplo de frutas y verduras son de Mihai Oltean (<a href="https://github.com/fruits-360" target="_blank" rel="noopener">Fruits-360</a>), editadas, con licencia <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p></div>`);
  }

  const secciones = () => h`<section><h2>Datos de tus productos</h2><p class="s" style="margin:6px 0 4px">Además de marca, modelo, presentación, referencia y descripción, puedes guardar:</p><ul class="lis">${X.campos().map((c) => h`<li><span class="f">${c.n}</span><button class="b m" data-campo-ed="${c.id}" aria-label="Editar ${c.n}">Editar</button></li>`)}</ul><p style="margin-top:14px"><button class="b m" data-campo-ed="">Agregar un dato</button></p></section>
    <section><h2>Funciones adicionales</h2><p class="s" style="margin:6px 0 4px">Enciende solo lo que uses. Apagar algo no borra nada.</p><ul class="lis">${Object.entries(USOS).map(([k, [n, x]]) => h`<li><label class="uso"><input type="checkbox" data-uso="${k}" ${usa(k) ? h`checked` : ''}><span>${n}<small>${x}</small></span></label></li>`)}</ul><p style="margin-top:14px"><button class="b m" data-tipo-neg>Cambiar tipo de negocio</button></p></section>`;
  return { mas, ayuda, secciones, elegirTipo, llenarEjemplo };
}
