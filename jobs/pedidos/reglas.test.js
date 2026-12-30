'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('./reglas');

const ahora = new Date('2026-12-17T12:00:00Z');
const hace = (h) => new Date(ahora.getTime() - h * 3600_000).toISOString();

test('vence pedido sin pago pasado expiresAt', () => {
  assert.ok(R.debeVencer({ pagoStatus: 'pendiente', expiresAt: hace(1) }, ahora));
  assert.ok(!R.debeVencer({ pagoStatus: 'pendiente', expiresAt: hace(-1) }, ahora));
  assert.ok(!R.debeVencer({ pagoStatus: 'voucher_subido', expiresAt: hace(1) }, ahora));
  assert.ok(!R.debeVencer({ pagoStatus: 'pendiente', expiresAt: hace(1), cancelado: true }, ahora));
  assert.ok(!R.debeVencer({ pagoStatus: 'pendiente', expiresAt: hace(1), validacionB2b: 'PENDIENTE_VALIDACION' }, ahora));
});

test('kg a devolver por lote', () => {
  const p = { items: [
    { productoId: 'a', presentacion: '250g', qty: 4 },
    { productoId: 'a', presentacion: '1kg', qty: 2 },
    { productoId: 'b', presentacion: '1quintal', qty: 1 },
  ] };
  assert.deepStrictEqual(R.kgPorLote(p), { a: 3, b: 46 });
  assert.ok(R.debeLiberarStock({ cancelado: true }));
  assert.ok(!R.debeLiberarStock({ cancelado: true, stockLiberado: true }));
});

test('confirma solo a los 7 días en agencia', () => {
  assert.ok(R.debeAutoConfirmar({ logisticaStatus: 'en_agencia', enAgenciaAt: hace(24 * 7 + 1) }, ahora));
  assert.ok(!R.debeAutoConfirmar({ logisticaStatus: 'en_agencia', enAgenciaAt: hace(24 * 6) }, ahora));
  assert.ok(!R.debeAutoConfirmar({ logisticaStatus: 'en_agencia', enAgenciaAt: hace(24 * 8), disputaId: 'r1' }, ahora));
  assert.ok(!R.debeAutoConfirmar({ logisticaStatus: 'en_disputa', enAgenciaAt: hace(24 * 8) }, ahora));
});

test('varios caficultores: espera a que todos despachen', () => {
  const base = { logisticaStatus: 'en_agencia', items: [{ caficultorId: 'x' }, { caficultorId: 'y' }] };
  assert.ok(!R.debeAutoConfirmar({ ...base, enviosCaficultor: { x: { logisticaStatus: 'en_agencia', enAgenciaAt: hace(24 * 9) } } }, ahora));
  assert.ok(!R.debeAutoConfirmar({ ...base, enviosCaficultor: {
    x: { logisticaStatus: 'en_agencia', enAgenciaAt: hace(24 * 9) },
    y: { logisticaStatus: 'en_agencia', enAgenciaAt: hace(24 * 2) } } }, ahora));
  assert.ok(R.debeAutoConfirmar({ ...base, enviosCaficultor: {
    x: { logisticaStatus: 'en_agencia', enAgenciaAt: hace(24 * 9) },
    y: { logisticaStatus: 'entregado', enAgenciaAt: hace(24 * 8) } } }, ahora));
});

test('cierra la muestra sin respuesta del caficultor en 48 h (MUE-06)', () => {
  assert.ok(R.debeExpirarMuestra({ estado: 'pendiente', fechaSolicitud: hace(49) }, ahora));
  assert.ok(R.debeExpirarMuestra({ estado: 'solicitada', createdAt: hace(48) }, ahora));
  assert.ok(!R.debeExpirarMuestra({ estado: 'pendiente', fechaSolicitud: hace(47) }, ahora));
  assert.ok(!R.debeExpirarMuestra({ estado: 'por_pagar', fechaSolicitud: hace(100) }, ahora));
  assert.ok(!R.debeExpirarMuestra({ estado: 'pendiente' }, ahora));
  assert.equal(R.vencimientoMuestra({ estado: 'pendiente', fechaSolicitud: hace(49) }, ahora).estado, 'declinada');
});

test('descarta la muestra recibida hace 15 días sin catar (MUE-05)', () => {
  assert.equal(R.vencimientoMuestra({ estado: 'recibida', fechaRecibida: hace(24 * 15) }, ahora).estado, 'descartada');
  assert.equal(R.vencimientoMuestra({ estado: 'recibida', fechaRecibida: hace(24 * 15 - 1) }, ahora), null);
  assert.equal(R.vencimientoMuestra({ estado: 'catada', fechaRecibida: hace(24 * 60) }, ahora), null);
});

test('cifras de landing: solo lotes en venta, regiones sin repetir y cupos con tope', () => {
  const productos = [
    { caficultorId: 'a', status: 'activo' }, { caficultorId: 'a', status: 'activo' },
    { caficultorId: 'b', status: 'active' }, { caficultorId: 'c', status: 'pausado' },
  ];
  const regionDe = new Map([['a', 'Junín'], ['b', 'Cajamarca'], ['c', 'Cusco']]);
  const c = R.armarCifras(productos, regionDe, { caficultores: 60, negociosAprobados: 3 });
  assert.equal(c.caficultoresEnCatalogo, 2);
  assert.deepEqual(c.regiones, ['Cajamarca', 'Junín']);
  assert.equal(c.cuposTomadosCaficultores, 20);
  assert.equal(c.cuposTomadosNegocios, 3);
});

test('cupos: los invitados ocupan el suyo y nadie cuenta dos veces', () => {
  const inv = [{ correo: 'A@x.pe', celular: '900000001' }, { correo: 'b@x.pe', celular: '900000002' }, { correo: '', celular: '900000003' }, { correo: 'd@x.pe', celular: '' }];
  assert.equal(R.cuposOcupados([], inv), 4);
  assert.equal(R.cuposOcupados([{ email: 'a@x.pe' }], inv), 4);
  assert.equal(R.cuposOcupados([{ telefono: '+51 900 000 003' }], inv), 4);
  assert.equal(R.cuposOcupados([{ email: 'nuevo@x.pe', telefono: '911111111' }], inv), 5);
  assert.equal(R.cuposOcupados([{}, {}], [{ correo: '', celular: '' }]), 3);
});
