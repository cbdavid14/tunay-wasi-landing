'use strict'
// Cálculo de la cotización de envío de un caficultor. Sin red ni base de datos, para poder probarlo.

const MAX_KG_COBRO = 5            // = MAX_KG_COBRO en src/one/envio.ts
const MAX_KG_DOMICILIO = 15       // = MAX_KG_DOMICILIO en src/one/envio.ts
const KG = { '250g': 0.25, '500g': 0.5, '1kg': 1, '5kg': 5, '10kg': 10, '20kg': 20, '1quintal': 46, '1saco': 60 } // = src/one/envio.ts

class Rechazo extends Error {
  constructor(statusCode, message) { super(message); this.statusCode = statusCode }
}

/** Valida lo que manda el navegador. Nunca se aceptan precios ni pesos: solo productos y cantidades. */
function leerPedido(body) {
  const { caficultorId, destinoUbigeo, items } = body || {}
  const id = v => typeof v === 'string' && v.length > 0 && v.length <= 128 && !v.includes('/')
  if (!id(caficultorId)) throw new Rechazo(400, 'caficultorId inválido')
  if (!/^\d{6}$/.test(destinoUbigeo || '')) throw new Rechazo(400, 'destinoUbigeo inválido')
  if (!Array.isArray(items) || !items.length || items.length > 10) throw new Rechazo(400, 'items inválidos')
  // Muestra B2B: una sola, y su peso sale del lote (kgMuestra)
  if (items.length === 1 && items[0]?.presentacion === 'muestra' && items[0].qty === 1 && id(items[0].productoId)) return { caficultorId, destinoUbigeo, items, kg: 0, muestra: true }
  for (const it of items) {
    if (!id(it?.productoId) || !Object.hasOwn(KG, it.presentacion) || !Number.isInteger(it.qty) || it.qty < 1 || it.qty > 1000) throw new Rechazo(400, 'items inválidos')
  }
  const kg = Math.round(items.reduce((a, it) => a + KG[it.presentacion] * it.qty, 0) * 1000) / 1000
  if (kg > 1500) throw new Rechazo(422, 'El pedido supera los 1500 kg')
  return { caficultorId, destinoUbigeo, items, kg }
}

/** Peso de la muestra que ofrece el lote (MUE-03). */
function kgMuestra(producto) {
  const m = producto.muestras
  const g = parseInt(String(m?.peso ?? ''), 10)
  if (!m?.on || ![200, 300, 500].includes(g)) throw new Rechazo(422, 'Ese lote no ofrece muestras')
  return g / 1000
}

const esVerde = p => String(p.tipoCafe || '').includes('verde') || p.presentacion === 'verde'   // = cafeDe en src/one/envio.ts

/** Tipo de café para estimar el volumen: el que más ocupa entre los lotes del pedido. */
function tipoCafeDe(productos) {
  if (productos.every(esVerde)) return 'verde'
  return productos.every(p => esVerde(p) || p.tipoCafe === 'molido' || p.tipoCafe === 'tostado_molido' || p.presentacion === 'tostado_molido') ? 'tostado_molido' : 'tostado_grano'
}

/** Peso que se pide a la agencia. En bolsas, la caja y el relleno suman cerca del 5 % y pueden cambiar de tramo. */
const pesoConEmpaque = kg => (kg <= MAX_KG_DOMICILIO + 1e-9 ? Math.round(kg * 1.05 * 100) / 100 : kg)

/** Courier con precio en la API, o null si es una agencia sin precio (Movil Carga, Civa…). */
function courierDe(id, nombre) {
  const es = k => id.toLowerCase().startsWith(k) || String(nombre || '').trim().toLowerCase().startsWith(k)
  return es('shalom') ? 'shalom' : es('olva') ? 'olva' : null
}

const lugar = a => (a ? { nombre: a.name, direccion: a.address, ...(a.ubigeo && { ubigeo: a.ubigeo }) } : undefined)
const sinVacios = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

/**
 * Opciones para las agencias activas del caficultor.
 * estado: 'precio' (precio real) | 'similar' (agencia sin precio: se muestra el de la misma ruta en Shalom u Olva)
 *       | 'sin_cobertura' (no llega a ese distrito) | 'sin_precio' (el courier no respondió)
 * cobrarCents solo existe con precio real y hasta MAX_KG_COBRO kg en agencia o MAX_KG_DOMICILIO a domicilio: es lo que se suma al total.
 */
function armarCotizacion({ logistica, kg, api, margenCents }) {
  const busca = (carrier, serviceType) => (api.options || []).find(o => o.carrier === carrier && o.serviceType === serviceType && o.source === 'LIVE' && o.priceCents > 0)
  const falta = carrier => ((api.unavailable || []).find(u => u.carrier === carrier)?.code === 'OUT_OF_COVERAGE' ? 'sin_cobertura' : 'sin_precio')
  const conCobro = (precioCents, maxKg) => (kg <= maxKg + 1e-9 ? { cobrarCents: precioCents + margenCents } : {})
  const parecido = busca('shalom', 'AGENCY') || busca('olva', 'AGENCY')

  const activas = Object.entries(logistica.agenciasActivas || {}).filter(([, on]) => on).map(([id]) => id)
  const agencias = {}
  for (const id of activas) {
    const carrier = courierDe(id, logistica.agenciasMap?.[id])
    if (!carrier) { agencias[id] = parecido ? { estado: 'similar', precioCents: parecido.priceCents } : { estado: 'sin_precio' }; continue }
    const o = busca(carrier, 'AGENCY')
    agencias[id] = o
      ? sinVacios({ estado: 'precio', precioCents: o.priceCents, ...conCobro(o.priceCents, MAX_KG_COBRO), origen: lugar(o.originAgency), destino: lugar(o.destinationAgency) })
      : { estado: falta(carrier) }
  }
  let domicilio = null
  // Con más peso solo va a domicilio si el caficultor lo ofrece gratis desde esos kg
  const gratis = logistica.gratisDomicilioActivo === true && kg + 1e-9 >= logistica.gratisDomicilioKg
  if ((kg <= MAX_KG_DOMICILIO + 1e-9 || gratis) && activas.some(id => courierDe(id, logistica.agenciasMap?.[id]) === 'olva')) {
    const o = busca('olva', 'HOME')
    domicilio = o ? { estado: 'precio', precioCents: o.priceCents, ...conCobro(o.priceCents, MAX_KG_DOMICILIO) } : { estado: falta('olva') }
  }
  return { agencias, domicilio }
}

/** Lo que usa calcularEnvio de la configuración: se guarda con la cotización, para que un cambio posterior no altere el pedido. */
const CAMPOS_REGLAS = ['agenciasActivas', 'agenciasMap', 'agenciasPermiteDomicilio', 'gratisTostadoActivo', 'gratisTostadoKg', 'gratisVerdeActivo', 'gratisVerdeKg', 'gratisAgenciaActivo', 'gratisAgenciaKg', 'gratisDomicilioActivo', 'gratisDomicilioKg', 'tarifaFijaAgenciaSoles', 'tarifaFijaDomicilioSoles']
function reglasDe(logistica) {
  const reglas = Object.fromEntries(CAMPOS_REGLAS.filter(k => logistica[k] !== undefined && logistica[k] !== null).map(k => [k, logistica[k]]))
  const precios = Object.entries(logistica.agenciasDetalle || {}).filter(([, a]) => a?.precioDomicilioSoles > 0)
    .map(([id, a]) => [id, { id, nombre: a.nombre || id, precioDomicilioSoles: a.precioDomicilioSoles }])
  return { ...reglas, ...(precios.length && { agenciasDetalle: Object.fromEntries(precios) }) }
}

/** Solo QA: nunca responde precios inventados si el proyecto no es el de pruebas. */
const esSimulada = env => env.LOGISTICA_SIMULADA === '1' && env.FIREBASE_PROJECT_ID === 'alpaso-app'

/**
 * Respuesta de prueba con la forma de /v1/rates/quote. Siempre da lo mismo para la misma ruta y peso.
 * Loreto (16) no tiene cobertura en Shalom y Ucayali (25) no responde en Olva, para poder ver esos dos casos.
 */
function preciosSimulados({ origin, destination, weightKg }) {
  const [de, a] = [origin.ubigeo.slice(0, 2), destination.ubigeo.slice(0, 2)]
  const precio = base => (base + (de === a ? 0 : 500) + Math.max(0, Math.ceil(weightKg) - 1) * 150)
  const agencia = (courier, ubigeo) => ({ name: `${courier} de prueba ${ubigeo}`, address: 'Dirección de prueba 123', ubigeo })
  const op = (carrier, nombre, serviceType, base) => ({
    carrier, serviceType, priceCents: precio(base), source: 'LIVE',
    ...(serviceType === 'AGENCY' && { originAgency: agencia(nombre, origin.ubigeo), destinationAgency: agencia(nombre, destination.ubigeo) }),
  })
  const options = [], unavailable = []
  if (a === '16') unavailable.push({ carrier: 'shalom', code: 'OUT_OF_COVERAGE' })
  else options.push(op('shalom', 'Shalom', 'AGENCY', 900))
  if (a === '25') unavailable.push({ carrier: 'olva', code: 'CARRIER_ERROR' })
  else options.push(op('olva', 'Olva', 'AGENCY', 1100), op('olva', 'Olva', 'HOME', 1600))
  return { options, unavailable }
}

module.exports = { esSimulada, preciosSimulados, reglasDe, MAX_KG_COBRO, MAX_KG_DOMICILIO, KG, Rechazo, leerPedido, kgMuestra, pesoConEmpaque, tipoCafeDe, courierDe, armarCotizacion }
