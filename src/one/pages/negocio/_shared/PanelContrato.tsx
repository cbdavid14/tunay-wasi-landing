// Panel «Contrato de comprador» · Mockup: tunay-wasi-docs/static/mockups/screens/portal-b2b.html
import React, { useState } from 'react'
import { CARGOS_FIRMANTE, CONTRATO_RESUMEN, CONTRATO_VERSION, problemaFirma } from '../../../contratoComprador'
import { pasosEmpresa } from '../../../estadoCuenta'
import { firmarContratoB2B } from '../../../service'
import type { EmpresaB2B } from '../../../types'

const fuente = 'Montserrat, sans-serif'
const campo: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '11px 13px', borderRadius: 9, border: '1px solid var(--tw-border)',
  background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 16, fontFamily: fuente,
}
const etiqueta: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--tw-text-muted)', margin: '0 0 5px' }

/** Fecha de la firma: recién guardada puede no tener todavía la hora del servidor. */
export function fechaFirma(empresa?: EmpresaB2B): string {
  const f = empresa?.contrato?.firmadoAt
  return (f?.toDate?.() ?? new Date()).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })
}

export const PanelContrato: React.FC<{ uid: string; empresa?: EmpresaB2B; onFirmado: () => Promise<void>; onRegistrarEmpresa: () => void }> = ({ uid, empresa, onFirmado, onRegistrarEmpresa }) => {
  const [firmante, setFirmante] = useState({
    nombre: empresa?.encargado?.nombre ?? '', dni: empresa?.encargado?.dni ?? '', cargo: CARGOS_FIRMANTE[0] as string,
  })
  const [acepta, setAcepta] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const pasos = pasosEmpresa(empresa)
  const listo = pasos.empresa && !problemaFirma(firmante, acepta) && !guardando

  async function firmar() {
    if (!listo || !empresa) return
    setGuardando(true); setError('')
    try {
      await firmarContratoB2B(uid, empresa, firmante)
      await onFirmado()
    } catch (e) {
      console.error('[firmarContrato]', e)
      setError('No se pudo guardar la firma. Revisa tu conexión e inténtalo otra vez.')
    } finally { setGuardando(false) }
  }

  const leer = (
    <a href="/contrato" target="_blank" rel="noopener noreferrer" style={{ display: 'block', textAlign: 'center', padding: '12px 0', borderRadius: 11, border: '1px solid var(--tw-border)', color: 'var(--tw-text)', fontSize: 13, fontWeight: 700, textDecoration: 'none', marginBottom: 18 }}>
      📄 Leer el contrato completo
    </a>
  )

  if (pasos.contrato && empresa?.contrato) {
    const c = empresa.contrato
    return (
      <div style={{ fontFamily: fuente }}>
        <div style={{ border: '1px solid rgba(37,168,85,.3)', background: 'rgba(37,168,85,.06)', borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#25a855', marginBottom: 12 }}>✅ Contrato firmado</div>
          {[
            ['Empresa', `${c.razonSocial} · RUC ${c.ruc}`],
            ['Firmó', `${c.nombre} · ${c.cargo}`],
            ['Fecha', fechaFirma(empresa)],
            ['Versión', c.version],
          ].map(([t, v]) => (
            <div key={t} style={{ display: 'flex', gap: 12, fontSize: 13, padding: '5px 0' }}>
              <span style={{ width: 70, flexShrink: 0, color: 'var(--tw-text-muted)' }}>{t}</span>
              <span style={{ color: 'var(--tw-text)', fontWeight: 600 }}>{v}</span>
            </div>
          ))}
        </div>
        {leer}
      </div>
    )
  }

  return (
    <div style={{ fontFamily: fuente }}>
      <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginBottom: 12 }}>Entre tu empresa y ALPASO LIVE COMMERCE S.A.C. (TunayWasi) · Versión {CONTRATO_VERSION}</div>
      <div style={{ border: '1px solid var(--tw-border)', background: 'var(--tw-card)', borderRadius: 12, padding: '6px 14px', marginBottom: 12 }}>
        {CONTRATO_RESUMEN.map(r => (
          <div key={r.titulo} style={{ display: 'flex', gap: 10, padding: '9px 0' }}>
            <span style={{ fontSize: 18, flexShrink: 0 }}>{r.ico}</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>{r.titulo}</div>
              <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', lineHeight: 1.5 }}>{r.texto}</div>
            </div>
          </div>
        ))}
      </div>
      {leer}
      {!pasos.empresa ? (
        <>
          <p style={{ fontSize: 13, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>Para firmar, primero registra el RUC y la razón social de tu empresa.</p>
          <button onClick={onRegistrarEmpresa} style={{ width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: fuente }}>Registrar mi empresa →</button>
        </>
      ) : (
        <>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 4 }}>Quién firma por la empresa</div>
          <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginBottom: 12 }}>{empresa?.razonSocial} · RUC {empresa?.ruc}</div>
          <label style={etiqueta} htmlFor="ctr-nombre">Nombre completo</label>
          <input id="ctr-nombre" value={firmante.nombre} maxLength={100} autoComplete="name" onChange={e => setFirmante(f => ({ ...f, nombre: e.target.value }))} style={{ ...campo, marginBottom: 12 }} />
          <label style={etiqueta} htmlFor="ctr-dni">DNI</label>
          <input id="ctr-dni" value={firmante.dni} inputMode="numeric" maxLength={8} placeholder="8 números" onChange={e => setFirmante(f => ({ ...f, dni: e.target.value.replace(/\D/g, '').slice(0, 8) }))} style={{ ...campo, marginBottom: 12 }} />
          <label style={etiqueta} htmlFor="ctr-cargo">Cargo</label>
          <select id="ctr-cargo" value={firmante.cargo} onChange={e => setFirmante(f => ({ ...f, cargo: e.target.value }))} style={{ ...campo, marginBottom: 14 }}>
            {CARGOS_FIRMANTE.map(c => <option key={c}>{c}</option>)}
          </select>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 16, cursor: 'pointer', padding: '12px 14px', borderRadius: 9, background: 'var(--tw-card)', border: '1px solid var(--tw-border)' }}>
            <input type="checkbox" checked={acepta} onChange={e => setAcepta(e.target.checked)} style={{ marginTop: 2, flexShrink: 0, width: 18, height: 18, accentColor: 'var(--tw-terra)' }} />
            <span style={{ fontSize: 13, color: 'var(--tw-text)', lineHeight: 1.5 }}>Leí el contrato, lo acepto y puedo firmar por la empresa.</span>
          </label>
          {error && <div role="alert" style={{ fontSize: 12, color: '#e05555', marginBottom: 10 }}>{error}</div>}
          <button onClick={firmar} disabled={!listo} style={{ width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', background: listo ? 'var(--tw-terra)' : 'var(--tw-border)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: listo ? 'pointer' : 'default', fontFamily: fuente }}>
            {guardando ? 'Firmando…' : '✍️ Firmar contrato'}
          </button>
        </>
      )}
    </div>
  )
}
