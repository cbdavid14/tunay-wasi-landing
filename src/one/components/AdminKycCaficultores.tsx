// Admin → KYC Sellers: historial por fecha de lo que aprobó o rechazó el job (y los admins),
// con los criterios de cada revisión y la decisión manual con mensaje de auditoría.
import { AvisoDocumento } from './DocumentosAdmin'
import React, { useCallback, useEffect, useState } from 'react'
import { auth, db } from '@/shared/firebase'
import { cargarKyc, resolverKyc, requiereMensaje, MENSAJE_MINIMO, NOMBRE_PASO, TEXTO_MOTIVO, type EstadoPaso, type ResultadoKyc, type RevisionKyc } from '../kyc'
import type { UsuarioONE } from '../types'
import { useEnlaceArchivo } from '../archivosPrivados'
import { fetchCertificaciones, verificarCertificacion, type CertPorRevisar } from '../fichas'
import { decidirHabilitacionTostado, urlCertificado } from '../habilitacionTostado'

type Filtro = 'TODOS' | ResultadoKyc
const FILTROS: { id: Filtro; label: string }[] = [
  { id: 'TODOS', label: 'Todos' }, { id: 'APROBADO', label: 'Aprobados' },
  { id: 'RECHAZADO', label: 'Rechazados' }, { id: 'PENDIENTE', label: 'En revisión' },
]
const COLOR: Record<ResultadoKyc, string> = { APROBADO: 'var(--tw-sage)', RECHAZADO: '#ef4444', PENDIENTE: '#d97706' }
const ETIQUETA: Record<ResultadoKyc, string> = { APROBADO: 'Aprobado', RECHAZADO: 'Rechazado', PENDIENTE: 'En revisión' }
const ICONO: Record<EstadoPaso, string> = { CUMPLE: '✅', NO_CUMPLE: '❌', PENDIENTE: '⏳', NO_APLICA: '➖', NO_EVALUADO: '▫️', OMITIDO: '⚠️', SIN_REGISTRAR: '▫️', REVISAR: '⚠️' }
const TEXTO_PASO: Record<EstadoPaso, string> = { CUMPLE: 'Cumple', NO_CUMPLE: 'No cumple', PENDIENTE: 'Pendiente', NO_APLICA: 'No aplica', NO_EVALUADO: 'No evaluado', OMITIDO: 'Omitido (prueba en QA)', SIN_REGISTRAR: 'Sin registrar (se exige para cobrar)', REVISAR: 'Revisar antes de pagar' }

const caja: React.CSSProperties = { background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }
const tenue: React.CSSProperties = { margin: '2px 0 0', fontSize: 11, color: 'var(--tw-text-muted)' }

// Fecha local en formato AAAA-MM-DD, igual que el valor del selector de fecha
const dia = (r: RevisionKyc) => r.fecha ? r.fecha.toDate().toLocaleDateString('sv-SE') : ''
const diaLargo = (d: string) => d ? new Date(`${d}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Sin fecha'

// Las fotos KYC son privadas: el enlace se pide al abrir la ficha y vence.
const Foto: React.FC<{ url?: string; titulo: string }> = ({ url, titulo }) => {
  const { enlace: src, error: fallo } = useEnlaceArchivo(url)
  if (!url) return null
  if (fallo) return <span style={{ fontSize: 10, color: '#ef4444' }}>{titulo}: no se pudo abrir</span>
  if (!src) return <span style={{ fontSize: 10, color: 'var(--tw-text-faint)' }}>{titulo}: cargando…</span>
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" style={{ fontSize: 10, color: 'var(--tw-text-faint)' }}>
      <img src={src} alt={titulo} style={{ width: 130, height: 84, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--tw-border)', display: 'block' }} />
      {titulo}
    </a>
  )
}

const Decision: React.FC<{
  caficultor: UsuarioONE
  base?: RevisionKyc
  ocupado: boolean
  onDecidir: (resultado: 'APROBADO' | 'RECHAZADO', mensaje: string) => void
}> = ({ caficultor, base, ocupado, onDecidir }) => {
  const [mensaje, setMensaje] = useState('')
  const corto = mensaje.trim().length < MENSAJE_MINIMO
  const boton = (resultado: 'APROBADO' | 'RECHAZADO', label: string) => {
    const bloqueado = ocupado || (requiereMensaje(resultado, base) && corto)
    return (
      <button onClick={() => onDecidir(resultado, mensaje)} disabled={bloqueado}
        style={{ padding: '7px 16px', borderRadius: 8, border: `1px solid ${COLOR[resultado]}`, background: resultado === 'APROBADO' ? COLOR[resultado] : 'none', color: resultado === 'APROBADO' ? '#fff' : COLOR[resultado], fontSize: 12, fontWeight: 700, cursor: bloqueado ? 'not-allowed' : 'pointer', opacity: bloqueado ? 0.5 : 1 }}>
        {label}
      </button>
    )
  }
  return (
    <div style={{ marginTop: 12, borderTop: '1px solid var(--tw-border)', paddingTop: 12 }}>
      <label style={{ display: 'block', fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 4 }}>
        {requiereMensaje('APROBADO', base)
          ? `Mensaje de auditoría: explica por qué lo apruebas sin cumplir todos los criterios (mínimo ${MENSAJE_MINIMO} caracteres)`
          : 'Mensaje de auditoría (opcional para aprobar: cumple todos los criterios)'}
      </label>
      <textarea aria-label={`Mensaje de auditoría para ${caficultor.nombre}`} value={mensaje} onChange={e => setMensaje(e.target.value)} rows={2}
        style={{ width: '100%', boxSizing: 'border-box', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', padding: 8, fontSize: 12, fontFamily: 'inherit', marginBottom: 8 }} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {boton('APROBADO', 'Aprobar manualmente')}
        {caficultor.estadoKyc !== 'RECHAZADO' && boton('RECHAZADO', 'Rechazar')}
      </div>
    </div>
  )
}

// TRIB-01: habilitación para vender café tostado o molido (RUC propio + Registro Sanitario DIGESA)
const HabilitacionTostado: React.FC<{
  caficultor: UsuarioONE
  onToast: (t: string, tipo?: 'ok' | 'error' | 'info') => void
  onHecho: () => void
}> = ({ caficultor, onToast, onHecho }) => {
  const h = caficultor.caficultor?.habilitacionTostado
  const [motivo, setMotivo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  if (!h) return null

  async function verCertificado() {
    try { window.open(await urlCertificado(h!.certificadoPath), '_blank', 'noopener,noreferrer') }
    catch (e) { console.error(e); onToast('No se pudo abrir el certificado', 'error') }
  }
  async function decidir(resultado: 'APPROVED' | 'REJECTED') {
    const admin = auth.currentUser
    if (!admin?.email) { onToast('Inicia sesión como admin', 'error'); return }
    setOcupado(true)
    try {
      await decidirHabilitacionTostado(db, { uid: caficultor.uid, habilitacion: h!, resultado, motivo, adminEmail: admin.email })
      onToast(resultado === 'APPROVED' ? 'Venta de tostado habilitada' : 'Rechazo registrado', resultado === 'APPROVED' ? 'ok' : 'info')
      onHecho()
    } catch (e) {
      console.error(e)
      onToast(e instanceof Error ? e.message : 'No se pudo guardar la decisión', 'error')
    } finally {
      setOcupado(false)
    }
  }
  const rucDni = h.ruc.startsWith('10') && caficultor.caficultor?.dni && h.ruc.slice(2, 10) !== caficultor.caficultor.dni
  return (
    <article style={caja} data-uid={caficultor.uid}>
      <p style={{ margin: 0, fontWeight: 700, color: 'var(--tw-text)', fontSize: 14 }}>{caficultor.nombre}</p>
      <p style={tenue}>
        RUC: {h.ruc} · {h.razonSocial} · DIGESA: {h.registroSanitarioDigesa}
        {h.sunatEstado ? ` · SUNAT: ${h.sunatEstado}${h.sunatCondicion ? ` / ${h.sunatCondicion}` : ''}` : ' · SUNAT sin consultar (verificar en el padrón)'}
      </p>
      {h.revisionRuc?.resultado === 'RUC_OK' && <p style={{ ...tenue, color: COLOR.APROBADO }}>✓ El job revisó el RUC: formato, DNI y padrón de SUNAT. Falta revisar el Registro Sanitario DIGESA.</p>}
      {!h.revisionRuc && <p style={tenue}>El job aún no revisa este RUC (corre cada noche).</p>}
      {caficultor.estadoKyc !== 'ACTIVO' && <p style={{ ...tenue, color: '#f59e0b' }}>La identidad (alta) aún no está aprobada.</p>}
      <AvisoDocumento uid={caficultor.uid} ruc={h.ruc} />
      {rucDni && <p style={{ ...tenue, color: '#ef4444' }}>El RUC 10 no coincide con el DNI registrado ({caficultor.caficultor?.dni}).</p>}
      <button onClick={verCertificado} style={{ marginTop: 8, background: 'none', border: '1px solid var(--tw-border)', borderRadius: 8, padding: '5px 10px', fontSize: 11, color: 'var(--tw-text)', cursor: 'pointer' }}>
        Ver certificado DIGESA
      </button>
      <label style={{ display: 'block', fontSize: 11, color: 'var(--tw-text-muted)', margin: '10px 0 4px' }}>Motivo (obligatorio para rechazar; el caficultor lo verá)</label>
      <textarea aria-label={`Motivo para ${caficultor.nombre}`} value={motivo} onChange={e => setMotivo(e.target.value)} rows={2}
        style={{ width: '100%', boxSizing: 'border-box', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', padding: 8, fontSize: 12, fontFamily: 'inherit', marginBottom: 8 }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button disabled={ocupado} onClick={() => decidir('APPROVED')}
          style={{ padding: '7px 16px', borderRadius: 8, border: 'none', background: COLOR.APROBADO, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', opacity: ocupado ? .5 : 1 }}>Habilitar tostado</button>
        <button disabled={ocupado || motivo.trim().length < 10} onClick={() => decidir('REJECTED')}
          style={{ padding: '7px 16px', borderRadius: 8, border: `1px solid ${COLOR.RECHAZADO}`, background: 'none', color: COLOR.RECHAZADO, fontSize: 12, fontWeight: 700, cursor: 'pointer', opacity: ocupado || motivo.trim().length < 10 ? .5 : 1 }}>Rechazar</button>
      </div>
    </article>
  )
}

// Certificaciones que el caficultor subió en Mi Finca: solo las verificadas salen en su perfil público.
const Certificaciones: React.FC<{ caficultores: UsuarioONE[]; onToast: (t: string, tipo?: 'ok' | 'error' | 'info') => void }> = ({ caficultores, onToast }) => {
  const [certs, setCerts] = useState<CertPorRevisar[]>([])
  const [ocupado, setOcupado] = useState('')
  useEffect(() => {
    fetchCertificaciones(caficultores).then(setCerts).catch(e => { console.error(e); onToast('No se pudieron cargar las certificaciones', 'error') })
  }, [caficultores]) // eslint-disable-line react-hooks/exhaustive-deps

  async function cambiar(c: CertPorRevisar) {
    setOcupado(c.uid + c.nombre)
    try {
      await verificarCertificacion(c.uid, c.nombre, !c.verificada)
      setCerts(l => l.map(x => x === c ? { ...c, verificada: !c.verificada } : x))
      onToast(c.verificada ? 'Certificación retirada del perfil' : 'Certificación verificada', c.verificada ? 'info' : 'ok')
    } catch (e) {
      console.error(e)
      onToast('No se pudo guardar', 'error')
    } finally { setOcupado('') }
  }
  if (!certs.length) return null
  const pendientes = certs.filter(c => !c.verificada && c.url).length
  return (
    <section>
      <h3 style={{ fontSize: 13, color: 'var(--tw-text)' }}>🏅 Certificaciones de la finca{pendientes ? ` por revisar (${pendientes})` : ''}</h3>
      <div style={caja}>
        {[...certs].sort((a, b) => Number(a.verificada) - Number(b.verificada)).map(c => (
          <div key={c.uid + c.nombre} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '6px 0', fontSize: 13, color: 'var(--tw-text)' }}>
            <span style={{ flex: '1 1 180px' }}><b>{c.nombre}</b> · {c.caficultor}</span>
            {/^https:\/\//.test(c.url) ? <a href={c.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: 'var(--tw-terra)' }}>Ver documento</a> : <span style={tenue}>Sin documento</span>}
            <button onClick={() => cambiar(c)} disabled={ocupado !== '' || (!c.verificada && !c.url)}
              style={{ padding: '6px 14px', borderRadius: 8, cursor: 'pointer', fontSize: 12, border: '1px solid var(--tw-sage)', background: c.verificada ? 'none' : 'var(--tw-sage)', color: c.verificada ? 'var(--tw-text)' : '#fff', opacity: ocupado || (!c.verificada && !c.url) ? .5 : 1 }}>
              {c.verificada ? '✓ Verificada · Quitar' : 'Verificar'}
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}

export const AdminKycCaficultores: React.FC<{ onToast: (t: string, tipo?: 'ok' | 'error' | 'info') => void }> = ({ onToast }) => {
  const [revisiones, setRevisiones] = useState<RevisionKyc[]>([])
  const [caficultores, setCaficultores] = useState<UsuarioONE[]>([])
  const [filtro, setFiltro] = useState<Filtro>('TODOS')
  const [fecha, setFecha] = useState('')
  const [loading, setLoading] = useState(true)
  const [accionando, setAccionando] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    setLoading(true)
    try {
      const datos = await cargarKyc(db)
      setRevisiones(datos.revisiones)
      setCaficultores(datos.caficultores)
    } catch (e) {
      console.error(e)
      onToast('No se pudo cargar la validación de caficultores', 'error')
    } finally {
      setLoading(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { cargar() }, [cargar])

  async function decidir(caficultor: UsuarioONE, base: RevisionKyc | undefined, resultado: 'APROBADO' | 'RECHAZADO', mensaje: string) {
    const admin = auth.currentUser
    if (!admin?.email) { onToast('Inicia sesión como admin', 'error'); return }
    setAccionando(caficultor.uid)
    try {
      await resolverKyc(db, { caficultor, resultado, mensaje, base, admin: { uid: admin.uid, email: admin.email } })
      onToast(resultado === 'APROBADO' ? 'Caficultor aprobado y registrado' : 'Rechazo registrado', resultado === 'APROBADO' ? 'ok' : 'info')
      await cargar()
    } catch (e) {
      console.error(e)
      onToast('No se pudo guardar la decisión', 'error')
    } finally {
      setAccionando(null)
    }
  }

  const porUid = new Map(caficultores.map(c => [c.uid, c]))
  const ultima = new Map<string, RevisionKyc>()
  for (const r of revisiones) if (!ultima.has(r.uid)) ultima.set(r.uid, r)   // vienen de la más nueva a la más antigua
  const tostadoPendientes = caficultores.filter(c => c.caficultor?.tostadoValidationStatus === 'PENDING_REVIEW')
  const sinRevision = caficultores.filter(c => c.estadoKyc === 'PENDING_REVIEW' && !ultima.has(c.uid))
  const visibles = revisiones.filter(r => (filtro === 'TODOS' || r.resultado === filtro) && (!fecha || dia(r) === fecha))
  const dias = [...new Set(visibles.map(dia))]

  const fotos = (c?: UsuarioONE) => c && (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
      <Foto url={c.fotoDniUrl} titulo="Foto DNI" />
      <Foto url={c.kycDocs?.reverso} titulo="DNI reverso" />
      <Foto url={c.fotoSelfieUrl} titulo="Selfie con DNI" />
    </div>
  )
  const datos = (c?: UsuarioONE) => c?.caficultor && (<>
    <p style={tenue}>
      DNI: {c.caficultor.dni ?? '—'} · Modalidad: {c.caficultor.tipoRegistroCaficultor ?? '—'}
      {c.caficultor.ruc ? ` · RUC: ${c.caficultor.ruc}` : ''}
      {c.caficultor.rucCooperativa ? ` · RUC cooperativa: ${c.caficultor.rucCooperativa}` : ''}
      {` · CCI: ${c.caficultor.cci ?? '—'}`}{c.email ? ` · ${c.email}` : ''}
    </p>
    <AvisoDocumento uid={c.uid} dni={c.caficultor.dni} />
  </>)

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <p style={{ margin: 0, fontSize: 10, color: 'var(--tw-text-muted)', letterSpacing: '.1em', textTransform: 'uppercase' }}>Verificación de identidad</p>
          <p style={{ margin: '2px 0 0', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>KYC Caficultores</p>
        </div>
        <button onClick={cargar} aria-label="Actualizar" style={{ background: 'none', border: '1px solid var(--tw-border)', color: 'var(--tw-text-muted)', borderRadius: 6, padding: '6px 12px', cursor: 'pointer', fontSize: 12 }}>↻</button>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
        {FILTROS.map(f => (
          <button key={f.id} onClick={() => setFiltro(f.id)} aria-pressed={filtro === f.id}
            style={{ padding: '6px 12px', borderRadius: 99, fontSize: 12, cursor: 'pointer', border: '1px solid var(--tw-border)', background: filtro === f.id ? 'var(--tw-terra)' : 'none', color: filtro === f.id ? '#fff' : 'var(--tw-text-muted)' }}>
            {f.label}
          </button>
        ))}
        <input type="date" aria-label="Filtrar por fecha" value={fecha} onChange={e => setFecha(e.target.value)}
          style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12 }} />
        {fecha && <button onClick={() => setFecha('')} style={{ background: 'none', border: 'none', color: 'var(--tw-text-muted)', cursor: 'pointer', fontSize: 12 }}>Quitar fecha</button>}
      </div>

      {loading && <p style={{ color: 'var(--tw-text-muted)', fontSize: 13 }}>Cargando...</p>}

      {!loading && tostadoPendientes.length > 0 && (
        <section>
          <h3 style={{ fontSize: 13, color: 'var(--tw-text)' }}>🏷 Venta de café tostado y molido por revisar ({tostadoPendientes.length})</h3>
          {tostadoPendientes.map(c => <HabilitacionTostado key={c.uid} caficultor={c} onToast={onToast} onHecho={cargar} />)}
        </section>
      )}

      {!loading && <Certificaciones caficultores={caficultores} onToast={onToast} />}

      {!loading && !fecha && (filtro === 'TODOS' || filtro === 'PENDIENTE') && sinRevision.length > 0 && (
        <section>
          <h3 style={{ fontSize: 13, color: 'var(--tw-text)' }}>Esperando la revisión automática ({sinRevision.length})</h3>
          {sinRevision.map(c => (
            <article key={c.uid} style={caja} data-uid={c.uid}>
              <p style={{ margin: 0, fontWeight: 700, color: 'var(--tw-text)', fontSize: 14 }}>{c.nombre}</p>
              {datos(c)}
              {fotos(c)}
              <Decision caficultor={c} ocupado={accionando === c.uid} onDecidir={(r, m) => decidir(c, undefined, r, m)} />
            </article>
          ))}
        </section>
      )}

      {!loading && visibles.length === 0 && (
        <p style={{ color: 'var(--tw-text-muted)', fontSize: 13 }}>No hay revisiones registradas con este filtro.</p>
      )}

      {!loading && dias.map(d => (
        <section key={d}>
          <h3 style={{ fontSize: 13, color: 'var(--tw-text)', textTransform: 'capitalize' }}>{diaLargo(d)}</h3>
          {visibles.filter(r => dia(r) === d).map(r => {
            const c = porUid.get(r.uid)
            const vigente = ultima.get(r.uid)?.id === r.id
            return (
              <article key={r.id} style={caja} data-uid={r.uid}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, color: 'var(--tw-text)', fontSize: 14 }}>{r.nombre || c?.nombre}</p>
                    {datos(c)}
                    <p style={tenue}>
                      {r.fecha?.toDate().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })} · {r.origen === 'JOB' ? 'Revisión automática' : `Admin: ${r.adminEmail}`}
                      {r.rostroOmitido ? ' · ⚠️ Sin verificación facial (prueba)' : ''}
                      {typeof r.similitud === 'number' ? ` · Parecido del rostro: ${r.similitud.toFixed(1)}%` : ''}
                      {!vigente ? ' · Reemplazada por una revisión posterior' : ''}
                    </p>
                  </div>
                  <span style={{ alignSelf: 'flex-start', padding: '3px 10px', borderRadius: 99, border: `1px solid ${COLOR[r.resultado]}`, color: COLOR[r.resultado], fontSize: 11, fontWeight: 700 }}>{ETIQUETA[r.resultado]}</span>
                </div>
                {r.pasos.length > 0 && (
                  <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
                    {r.pasos.map(p => (
                      <li key={p.id} style={{ fontSize: 12, color: 'var(--tw-text)', marginBottom: 3 }}>
                        <span aria-hidden="true">{ICONO[p.estado]}</span> {NOMBRE_PASO[p.id] ?? p.id}: {TEXTO_PASO[p.estado]}
                        {p.motivos.map(m => <span key={m} style={{ display: 'block', marginLeft: 22, color: 'var(--tw-text-muted)' }}>{TEXTO_MOTIVO[m] ?? m}</span>)}
                      </li>
                    ))}
                  </ul>
                )}
                {r.mensaje && <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--tw-text)', borderLeft: `3px solid ${COLOR[r.resultado]}`, paddingLeft: 8 }}>“{r.mensaje}”</p>}
                {vigente && c && c.estadoKyc !== 'ACTIVO' && (
                  <>
                    {fotos(c)}
                    <Decision caficultor={c} base={r} ocupado={accionando === c.uid} onDecidir={(res, m) => decidir(c, r, res, m)} />
                  </>
                )}
              </article>
            )
          })}
        </section>
      ))}
    </div>
  )
}
