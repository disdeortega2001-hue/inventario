import test from 'node:test'; import assert from 'node:assert/strict'; import './simulador.js'; import * as M from '../pagina/motor.js';
const cfg = { prefijo: 'P', aviso: 9, cobertura: 30, provs: [], cats: [], unis: [{ id: 'und', n: 'und', f: false }], mots: {}, pasillos: [] }, p = (nom) => ({ cod: 'P-0001', nom, uni: 'und', act: true, min: 0, bar: '' });
const abrir = async (k, C) => { globalThis.window = { claude: C }; const N = await import(`../pagina/nube.js?${k}`); await new Promise((ok, no) => N.conectar(() => N.S.listo && ok(), no)); return N; };
test('dos personas a la vez: nunca se vende de más ni se pierde nada, aun con fallas de red', async () => {
  const C = simular({ 'config/empresa': cfg, 'productos/a': p('A') }, { fallaCada: 9 }), X = await abrir('x', C), Y = await abrir('y', C); let ok = 0, falta = 0, k = 0;
  await X.operar({ id: 'ini', tipo: 'entrada', mo: 'x', lineas: [{ p: 'a', q: 12 }] });
  const v = async (N) => { for (let i = 0; i < 4; i++) try { await N.operar({ id: 'v' + k++, tipo: 'salida', mo: 'x', lineas: [{ p: 'a', q: 2 }] }); ok++; } catch (e) { assert.match(e.message, /solo hay/); falta++; } };
  await Promise.all([v(X), v(Y)]); const L = C.D.get('libro/actual'); assert.equal(ok, 6); assert.equal(falta, 2); assert.equal(L.ex.a.s, 0); assert.equal(L.m.length, 7);
  await Promise.all([X.operar({ id: 'dob', tipo: 'entrada', mo: 'x', lineas: [{ p: 'a', q: 1 }] }), X.operar({ id: 'dob', tipo: 'entrada', mo: 'x', lineas: [{ p: 'a', q: 1 }] })]); assert.equal(C.D.get('libro/actual').ex.a.s, 1000);
});
test('códigos seguidos con dos personas creando', async () => {
  const C = simular({ 'config/empresa': cfg }), X = await abrir('x2', C), Y = await abrir('y2', C), n = (N, i) => N.guardarProductos([{ id: i, d: { ...p(i), cod: undefined }, inicial: { q: 3 }, costo: 5000 }], 'op' + i);
  const c = (await Promise.all([n(X, 'q1'), n(Y, 'q2'), n(X, 'q3')])).flat().sort(); assert.deepEqual(c, ['P-0001', 'P-0002', 'P-0003']); assert.equal(C.D.get('libro/actual').ex.q2.s, 3000); assert.equal(C.D.get('libro/actual').ex.q2.c, 5000);
});
test('archiva lo viejo y sigue pudiendo anular y cuadrar', async () => {
  const C = simular({ 'config/empresa': cfg, 'productos/a': p('A') }, { demora: 0 }), X = await abrir('x3', C); await X.operar({ id: 'c', tipo: 'compra', mo: 'x', lineas: [{ p: 'a', q: 900, c: 10000 }] }); for (let i = 0; i < 230; i++) await X.operar({ id: 's' + i, tipo: 'salida', mo: 'x', lineas: [{ p: 'a', q: 1 }] });
  assert.ok(C.D.has('archivo/a00001')); await new Promise((r) => setTimeout(r, 80)); assert.equal(X.movs().length, 231); await X.anularMovs('an', [2], 'x'); assert.equal(C.D.get('libro/actual').ex.a.s, 671000); assert.equal(C.D.get('libro/actual').ex.a.c, 10000); assert.equal(X.movs().reduce((s, m) => s + m.q, 0), 671000);
  await X.empezar('Otra', 'Bs'); assert.equal(C.D.get('config/empresa').nombre, 'Otra'); assert.deepEqual([...C.D.keys()].sort(), ['config/empresa', 'libro/actual']);
});
