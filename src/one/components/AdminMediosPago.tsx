// Admin · Medios de pago: Yape, transferencia y Culqi, encendidos por rol, y a dónde se paga.
// Mockup: tunay-wasi-docs/static/mockups/screens/admin-medios-pago.html
import React, { useEffect, useRef, useState } from 'react'
import { CULQI_CONFIGURADO } from '@/features/checkout/adapters/culqiAdapter'
import { subirFotoPublica } from '../imagenes'
import { cambiarMedio, leerPagosDeLaTienda, usePagos } from '../mediosPago'
import { datosCompletos, errorDatoPago, MEDIOS, NOMBRE_MEDIO, NOMBRE_ROL, numeroYapeTxt, soloDigitos } from '../mediosPagoBase'
import type { ConfigPagos, MedioPago, RolPago } from '../mediosPagoBase'
import { Confirmar, CSS, Historial } from './AdminAccesos'
import type { Pregunta, Toast } from './AdminAccesos'
import { MEDIO_UI } from './MedioPago'

type Manual = 'yape' | 'transferencia'
type Valores = Record<string, string>
const ROLES = Object.keys(NOMBRE_ROL) as RolPago[]
const DETALLE: Record<MedioPago, string> = {
  yape: 'El comprador yapea y sube su captura.', transferencia: 'El comprador transfiere y sube su voucher.', culqi: 'Tarjeta en línea. El pago se confirma al instante.',
}
const CAMPOS: Record<Manual, [string, string, string][]> = {
  yape: [['numero', 'Número de Yape', ''], ['titular', 'A nombre de', 'Como aparece en Yape.'], ['tope', 'Monto máximo (S/)', 'En pedidos mayores no sale Yape. Vacío: sin máximo.']],
  transferencia: [['banco', 'Banco', ''], ['cuenta', 'Número de cuenta', ''], ['cci', 'CCI', '20 dígitos.'], ['titular', 'Titular', '']],
}
const CSS_MP = `
.mp-caja{margin-bottom:14px}
.mp-roles{display:flex;gap:8px;flex-shrink:0}
.aa .mp-rol{display:flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:8px 11px;border:1px solid var(--tw-border);border-radius:9px;background:var(--tw-bg);color:var(--tw-text);font-weight:700}
.mp-rol i{width:30px;height:17px;border-radius:9px;background:#8d8171;position:relative;flex-shrink:0}
.mp-rol i::after{content:'';position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:left .15s}
.mp-rol[aria-checked=true] i{background:#4f7449}.mp-rol[aria-checked=true] i::after{left:15px}
.mp-campos{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:2px 16px 16px 50px;font-size:12px}
.mp-campos label{font-weight:700;color:var(--tw-text-muted)}
.mp-campos input[type=text]{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:10px 12px;border:1px solid var(--tw-border);border-radius:9px;background:var(--tw-bg);color:var(--tw-text);font:500 13px Montserrat,sans-serif}
.mp-campos small{display:block;margin-top:4px;font-size:11px;font-weight:500}
.mp-campos .mal{color:#c85046;font-weight:700}
.mp-qr{display:flex;gap:10px;align-items:center;margin-top:5px;flex-wrap:wrap}
.mp-qr img{width:64px;height:64px;object-fit:contain;background:#fff;border:1px solid var(--tw-border);border-radius:8px}
.mp-pie{grid-column:1/-1;display:flex;gap:12px;align-items:center;justify-content:flex-end;flex-wrap:wrap}
.mp-solo{display:flex;gap:9px;align-items:center;padding:0 16px 16px 50px;font-size:12px;font-weight:700}
.mp-solo input{width:18px;height:18px;accent-color:#4f7449}
.mp-aviso{background:rgba(200,150,10,.14);border:1px solid rgba(200,150,10,.4);border-radius:10px;padding:11px 14px;font-size:12px;line-height:1.5;margin-bottom:12px}
@media(max-width:700px){.mp-roles{width:100%}.mp-rol{flex:1}.mp-campos{grid-template-columns:1fr;padding:2px 14px 14px}.mp-solo{padding:0 14px 14px}}
`

/** Lo guardado, como texto para el formulario. */
function aTexto(p: Pick<ConfigPagos, Manual>, m: Manual): Valores {
  if (m === 'transferencia') { const { banco, cuenta, cci, titular } = p.transferencia; return { banco, cuenta, cci, titular } }
  const y = p.yape
  return { numero: numeroYapeTxt(y.numero), titular: y.titular, tope: y.topeCents ? String(y.topeCents / 100) : '', qr: y.qrUrl }
}
const limpio = (campo: string, v: string) => campo === 'numero' || campo === 'cci' ? soloDigitos(v) : campo === 'tope' ? String(Number(v) || '') : v.trim()
function aConfig(m: Manual, v: Valores): Partial<ConfigPagos[Manual]> {
  return m === 'yape'
    ? { numero: soloDigitos(v.numero), titular: v.titular.trim(), topeCents: v.tope.trim() ? Math.round(Number(v.tope) * 100) : null, qrUrl: v.qr }
    : { banco: v.banco.trim(), cuenta: v.cuenta.trim(), cci: soloDigitos(v.cci), titular: v.titular.trim() }
}

const Datos: React.FC<{ medio: Manual; pagos: ConfigPagos; onPreguntar: (p: Pregunta) => void; onToast: Toast }> = ({ medio, pagos, onPreguntar, onToast }) => {
  const antes = aTexto(pagos, medio)
  const publicado = datosCompletos(pagos, medio)
  const [escrito, setEscrito] = useState<Valores>({})
  const [tienda, setTienda] = useState<Valores | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const archivo = useRef<HTMLInputElement>(null)
  // Todavía sin datos: se proponen los de la tienda anterior. No se publican hasta que el admin los guarde.
  useEffect(() => {
    if (publicado) return
    let sigue = true
    leerPagosDeLaTienda().then(p => { if (sigue) setTienda(aTexto(p, medio)) }).catch(e => console.warn('[AdminMediosPago] tienda', e))
    return () => { sigue = false }
  }, [publicado, medio])

  const base = publicado || !tienda ? antes : tienda
  const v: Valores = { ...base, ...escrito }
  const campos = CAMPOS[medio]
  // Un QR cobra a un solo número: si el número cambia, el QR anterior ya no vale.
  const numeroNuevo = medio === 'yape' && soloDigitos(v.numero) !== soloDigitos(base.numero)
  if (numeroNuevo && v.qr === base.qr) v.qr = ''
  const errores = Object.fromEntries(campos.map(([k]) => [k, errorDatoPago(k, v[k])]))
  const cambiados = [...campos.map(([k, n]) => [k, n]), ...(medio === 'yape' ? [['qr', 'Código QR']] : [])].filter(([k]) => limpio(k, v[k]) !== limpio(k, antes[k]))
  const valido = campos.every(([k]) => !errores[k])

  function guardar() {
    const ver = (k: string, x: string) => k === 'qr' ? (x ? 'con QR' : 'sin QR') : x.trim() || 'vacío'
    const lista = cambiados.map(([k, n]) => k === 'qr' && antes.qr && v.qr ? 'Código QR: imagen nueva' : `${n}: ${ver(k, antes[k])} → ${ver(k, v[k])}`)
    onPreguntar({
      titulo: publicado ? '¿Cambiar a dónde te pagan?' : '¿Publicar estos datos?',
      detalle: `${lista.join('\n')}\n\nRevísalo bien: los próximos pagos irán a estos datos.`,
      boton: publicado ? 'Sí, cambiar' : 'Sí, publicar',
      hacer: async () => { await cambiarMedio(medio, aConfig(medio, v), lista.map(t => `${NOMBRE_MEDIO[medio]} · ${t}`)); setEscrito({}) },
    })
  }
  async function subirQr(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { onToast('Sube una imagen del QR.', 'error'); return }
    setSubiendo(true)
    try { const url = await subirFotoPublica(f, 'one_pagos'); setEscrito(x => ({ ...x, qr: url })) } catch (err) {
      console.error('[AdminMediosPago] QR', err)
      onToast('No se pudo subir el QR. Inténtalo de nuevo.', 'error')
    } finally { setSubiendo(false) }
  }

  return (
    <div className="mp-campos">
      {campos.map(([k, n, ayuda]) => {
        const id = `mp-${medio}-${k}`, error = (v[k] || publicado || escrito[k] !== undefined) ? errores[k] : ''
        return (
          <label key={k} htmlFor={id}>{n}
            <input id={id} type="text" inputMode={['banco', 'titular'].includes(k) ? undefined : k === 'tope' ? 'decimal' : 'numeric'} maxLength={k === 'titular' ? 100 : 40} value={v[k]}
              aria-invalid={!!error} aria-describedby={`${id}-a`} onChange={e => setEscrito(x => ({ ...x, [k]: e.target.value }))} />
            <small id={`${id}-a`} className={error ? 'mal' : undefined}>{error || ayuda}</small>
          </label>
        )
      })}
      {medio === 'yape' && (
        <div><b style={{ color: 'var(--tw-text-muted)' }}>Código QR (opcional)</b>
          <div className="mp-qr">
            {v.qr && <img src={v.qr} alt="QR de Yape que verá el comprador" />}
            <button type="button" className="aa-btn" disabled={subiendo} onClick={() => archivo.current?.click()}>{subiendo ? 'Subiendo…' : v.qr ? 'Cambiar' : 'Subir imagen'}</button>
            {v.qr && <button type="button" className="aa-btn no" onClick={() => setEscrito(x => ({ ...x, qr: '' }))}>Quitar</button>}
            <input ref={archivo} type="file" accept="image/*" aria-label="Imagen del QR de Yape" style={{ display: 'none' }} onChange={e => void subirQr(e)} />
          </div>
          {numeroNuevo && !v.qr && base.qr && <small className="mal">Cambiaste el número: sube su QR nuevo.</small>}
        </div>
      )}
      <div className="mp-pie">
        {!publicado && <span style={{ color: 'var(--tw-text-muted)' }}>{tienda && valido ? 'Son los datos de la tienda anterior. Revísalos y guárdalos.' : 'Faltan datos: todavía no le aparece a nadie.'}</span>}
        <button type="button" className="aa-btn ok" disabled={!valido || !cambiados.length || subiendo} onClick={guardar}>{publicado ? 'Guardar cambios' : 'Guardar y publicar'}</button>
      </div>
    </div>
  )
}

export const AdminMediosPago: React.FC<{ onToast: Toast }> = ({ onToast }) => {
  const { pagos, cargado } = usePagos()
  const [pregunta, setPregunta] = useState<Pregunta | null>(null)
  const listo = (m: MedioPago) => datosCompletos(pagos, m) && (m !== 'culqi' || CULQI_CONFIGURADO)
  const sirve = (m: MedioPago, r: RolPago) => pagos[m][r] && listo(m)

  function preguntarRol(m: MedioPago, r: RolPago) {
    const on = !pagos[m][r], quienes = NOMBRE_ROL[r].toLowerCase(), n = NOMBRE_MEDIO[m]
    const ultimo = !on && !MEDIOS.some(o => o !== m && sirve(o, r) && (o !== 'culqi' || !pagos.culqi.piloto))
    setPregunta({
      titulo: `${on ? '¿Encender' : '¿Apagar'} ${n} para ${quienes}?`,
      detalle: on ? (listo(m) ? 'Podrán elegirlo desde ahora.' : 'Les aparecerá cuando guardes sus datos.')
        : ultimo ? `Es el único medio disponible: ${quienes} no podrán pagar. Los pedidos en curso siguen igual.` : 'No podrán elegirlo en pedidos nuevos. Los pedidos en curso siguen igual.',
      boton: on ? 'Encender' : 'Apagar',
      hacer: () => cambiarMedio(m, { [r]: on }, [`${n} · ${NOMBRE_ROL[r]}: ${on ? 'encendido' : 'apagado'}`]),
    })
  }
  function preguntarPiloto(piloto: boolean) {
    setPregunta({
      titulo: piloto ? '¿Mostrar Culqi solo a los pilotos?' : '¿Mostrar Culqi a todos?',
      detalle: piloto ? 'Solo la verán las personas marcadas como piloto en Accesos.' : 'La verán todas las personas de los roles encendidos.',
      boton: 'Confirmar',
      hacer: () => cambiarMedio('culqi', { piloto }, [`${NOMBRE_MEDIO.culqi}: ${piloto ? 'solo piloto' : 'para todos'}`]),
    })
  }

  return (
    <div className="aa">
      <style>{CSS + CSS_MP}</style>
      <h2>Medios de pago</h2>
      <p className="sub">A dónde paga el comprador. Los cambios llegan a la web y a la app en segundos.</p>
      {!cargado ? <div className="aa-caja"><div className="aa-vacio">Cargando…</div></div> : <>
        {ROLES.filter(r => !MEDIOS.some(m => sirve(m, r))).map(r => <div key={r} className="mp-aviso" role="alert">⚠️ {NOMBRE_ROL[r]}: no hay ningún medio listo, así que no pueden pagar.</div>)}
        {MEDIOS.map(m => (
          <section key={m} className="aa-caja mp-caja" aria-label={NOMBRE_MEDIO[m]}>
            <div className="aa-fila">
              <span aria-hidden="true" style={{ fontSize: 20 }}>{MEDIO_UI[m].ico}</span>
              <div className="aa-txt"><b>{NOMBRE_MEDIO[m]}</b>{m === 'culqi' && !CULQI_CONFIGURADO ? 'Falta configurar las llaves de Culqi en esta web.' : DETALLE[m]}</div>
              <div className="mp-roles">
                {ROLES.map(r => <button key={r} type="button" role="switch" className="mp-rol" aria-checked={pagos[m][r]} aria-label={`${NOMBRE_MEDIO[m]} para ${NOMBRE_ROL[r].toLowerCase()}`}
                  disabled={m === 'culqi' && !CULQI_CONFIGURADO && !pagos[m][r]} onClick={() => preguntarRol(m, r)}><i />{NOMBRE_ROL[r]}</button>)}
              </div>
            </div>
            {m === 'culqi'
              ? <label className="mp-solo"><input type="checkbox" checked={pagos.culqi.piloto} onChange={e => preguntarPiloto(e.target.checked)} /> Mostrarla solo a las personas piloto, para probarla antes</label>
              : <Datos medio={m} pagos={pagos} onPreguntar={setPregunta} onToast={onToast} />}
          </section>
        ))}
      </>}
      <Historial />
      {pregunta && <Confirmar p={pregunta} onCerrar={() => setPregunta(null)} onToast={onToast} />}
    </div>
  )
}
