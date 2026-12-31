import React, { useState, useEffect, useRef } from 'react'
import { pasosCaficultor } from '../../estadoCuenta'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { db } from '../../../shared/firebase'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import { subirFotoPublica } from '../../imagenes'
import type { UsuarioONE } from '../../types'
import { HabilitarTostadoDrawer } from './_shared/HabilitarTostadoDrawer'

// ─── Estilos compartidos ──────────────────────────────────────────────────────
const inpStyle: React.CSSProperties = {
  width: '100%', padding: '8px 12px', borderRadius: 8,
  border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
  color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
  boxSizing: 'border-box', outline: 'none',
}
const inpReadonly: React.CSSProperties = {
  ...inpStyle,
  background: 'var(--tw-card)', color: 'var(--tw-text-muted)', cursor: 'not-allowed',
}
const lbl: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)',
  textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 4,
}
const boxReadonly: React.CSSProperties = {
  background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', borderRadius: 9,
  padding: '10px 12px', fontSize: 12, color: 'var(--tw-text)',
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap',
}
const btnHabilitar: React.CSSProperties = {
  fontSize: 11, padding: '6px 11px', borderRadius: 8, cursor: 'pointer',
  border: '1px solid var(--tw-terra)', background: 'transparent', color: 'var(--tw-terra)',
  fontWeight: 700, fontFamily: 'Montserrat, sans-serif',
}
const sectionTitle: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700,
  color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6,
  borderBottom: '1px solid var(--tw-border)',
}

// ─── Componente: fila de estado del perfil ────────────────────────────────────
const EstadoRow: React.FC<{ ico: string; titulo: string; sub: string }> = ({ ico, titulo, sub }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
    <span style={{ fontSize: 16, flexShrink: 0 }}>{ico}</span>
    <div>
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text)' }}>{titulo}</div>
      <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{sub}</div>
    </div>
  </div>
)

// ─── Etiquetas de verificación ────────────────────────────────────────────────
type Tono = 'ok' | 'rev' | 'err'
const TONOS: Record<Tono, React.CSSProperties> = {
  ok:  { background: 'rgba(37,211,102,.12)', border: '1px solid rgba(37,211,102,.3)', color: '#25a855' },
  rev: { background: 'rgba(232,184,75,.14)', border: '1px solid rgba(232,184,75,.38)', color: '#c9a060' },
  err: { background: 'rgba(201,90,75,.1)', border: '1px solid rgba(201,90,75,.35)', color: '#c95a4b' },
}
const Badge: React.FC<{ tono: Tono; children: React.ReactNode }> = ({ tono, children }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 10, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap', ...TONOS[tono] }}>{children}</span>
)

/** Etiqueta del DNI según la verificación de identidad (KYC web: estadoKyc 'ACTIVO' / 'RECHAZADO'). */
const BadgeDni: React.FC<{ estadoKyc?: string | null; enviado: boolean }> = ({ estadoKyc, enviado }) =>
  estadoKyc === 'ACTIVO' ? <Badge tono="ok">✅ Verificado</Badge>
    : estadoKyc === 'RECHAZADO' ? <Badge tono="err">✕ Observado</Badge>
    : enviado ? <Badge tono="rev">⏳ En revisión</Badge>
    : <Badge tono="rev">📝 Falta enviar</Badge>

const LabelConBadge: React.FC<{ texto: string; badge?: React.ReactNode }> = ({ texto, badge }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 }}>
    <span style={{ ...lbl, marginBottom: 0 }}>{texto}</span>
    {badge}
  </div>
)

const notaSoporte = (
  <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 6, lineHeight: 1.5 }}>
    Para modificar datos verificados escribe a <strong style={{ color: 'var(--tw-terra)' }}>tunaywasi@gmail.com</strong>.
  </div>
)

// ─── Vista principal ──────────────────────────────────────────────────────────
const CuentaView: React.FC = () => {
  const { caficultor, caficultorId, perfilFiscal, estadoKyc, toast, setCaficultor } = useCaficultorContext()
  const [usuario, setUsuario] = useState<UsuarioONE | null>(null)
  const fotoInputRef = useRef<HTMLInputElement>(null)
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [hojaTostado, setHojaTostado] = useState(false)

  useEffect(() => {
    getDoc(doc(db, 'one_usuarios', caficultorId))
      .then(snap => { if (snap.exists()) setUsuario(snap.data() as UsuarioONE) })
      .catch(() => {})
  }, [caficultorId])

  // Datos personales editables
  const [fNombre,    setFNombre]    = useState('')
  const [fTelefono,  setFTelefono]  = useState('')
  const [fEmail,     setFEmail]     = useState('')
  // Datos de productor editables
  const [fRegion,    setFRegion]    = useState('')
  const [fProvincia, setFProvincia] = useState('')
  const [fHistoria,  setFHistoria]  = useState('')
  const [guardando,  setGuardando]  = useState(false)
  const [inicializado, setInicializado] = useState(false)

  // Inicializar formulario cuando lleguen los datos
  useEffect(() => {
    if (!inicializado && (caficultor || usuario)) {
      setFNombre(usuario?.nombre ?? caficultor?.nombre ?? '')
      setFTelefono(usuario?.telefono ?? '')
      setFEmail(usuario?.email ?? '')
      setFRegion(caficultor?.region ?? '')
      setFProvincia(caficultor?.distrito ?? '')
      setFHistoria(caficultor?.historia ?? '')
      setInicializado(true)
    }
  }, [caficultor, usuario, inicializado])

  // Campos inmutables
  const dni               = perfilFiscal?.dni ?? '—'
  const rucAntiguo        = perfilFiscal?.ruc ?? perfilFiscal?.rucCooperativa ?? ''
  // TRIB-01: la habilitación para vender tostado/molido es independiente de la verificación de identidad
  const tostadoStatus     = perfilFiscal?.tostadoValidationStatus ?? null
  const habilitacion      = perfilFiscal?.habilitacionTostado ?? null
  const rucTostado        = habilitacion?.ruc || rucAntiguo
  const identidadEnviada  = pasosCaficultor(usuario).identidad
  const kycActivo         = estadoKyc === 'ACTIVO'
  const telefonoVerificado = Boolean(usuario?.telefono)
  const finca             = caficultor?.nombre || ''
  const ubicacion         = [caficultor?.region, caficultor?.distrito].filter(Boolean).join(' · ')

  // Estado del perfil: en revisión incluye la cuenta de WhatsApp; aprobado resume lo verificado
  const filasEstado: { ico: string; titulo: string; sub: string; ok: boolean }[] = [
    ...(!kycActivo ? [{ ok: telefonoVerificado, ico: telefonoVerificado ? '✅' : '⚠️', titulo: 'Cuenta WhatsApp creada', sub: telefonoVerificado ? `${usuario?.telefono} verificado` : 'Falta verificar tu número' }] : []),
    kycActivo
      ? { ok: true, ico: '✅', titulo: 'Identidad verificada', sub: 'DNI y selfie validados por TunayWasi' }
      : { ok: false, ico: estadoKyc === 'RECHAZADO' ? '⚠️' : identidadEnviada ? '⏳' : '📝', titulo: estadoKyc === 'RECHAZADO' ? 'Identidad (DNI + Selfie) observada' : identidadEnviada ? 'Identidad (DNI + Selfie) en revisión' : 'Identidad (DNI + Selfie) pendiente', sub: estadoKyc === 'RECHAZADO' ? 'Revisa el motivo en Inicio y vuelve a enviar' : identidadEnviada ? 'Validación en curso por el equipo' : 'Envía tus fotos desde Inicio' },
    caficultor?.region
      ? { ok: true, ico: '✅', titulo: finca ? `Finca registrada: ${finca}` : 'Finca registrada', sub: ubicacion || 'Ubicación registrada' }
      : { ok: false, ico: '⚠️', titulo: 'Finca pendiente', sub: 'Registra tu finca en Mi Finca' },
    caficultor?.foto
      ? { ok: true, ico: '✅', titulo: 'Foto de perfil cargada', sub: 'Visible en tu perfil de productor' }
      : { ok: false, ico: '⚠️', titulo: 'Foto de perfil pendiente', sub: 'Toca el avatar para subirla' },
  ]
  const pct = Math.round((filasEstado.filter(f => f.ok).length / filasEstado.length) * 100)

  const modalidadTributaria = (() => {
    if (tostadoStatus === 'APPROVED') {
      return (
        <>
          <div style={{ ...boxReadonly, background: 'rgba(37,211,102,.06)', borderColor: 'rgba(37,211,102,.28)' }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, color: '#25a855' }}>✓ RUC {rucTostado} · Aprobado (Café Verde, Tostado y Molido)</span>
                <Badge tono="ok">RUC Aprobado</Badge>
              </div>
              <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 4 }}>
                Registro Sanitario (solo lectura): <strong style={{ color: 'var(--tw-text)' }}>{habilitacion?.registroSanitarioDigesa ?? '—'}</strong>
              </div>
            </div>
          </div>
          {notaSoporte}
        </>
      )
    }
    if (tostadoStatus === 'PENDING_REVIEW') {
      return (
        <>
          <div style={boxReadonly}>
            <div>
              <span style={{ fontWeight: 700, color: '#c9a060' }}>⏳ RUC {rucTostado} · En revisión</span>
              <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 3 }}>
                Registro Sanitario: <strong style={{ color: 'var(--tw-text)' }}>{habilitacion?.registroSanitarioDigesa ?? '—'}</strong> (Enviado)
              </div>
            </div>
          </div>
          {notaSoporte}
        </>
      )
    }
    if (tostadoStatus === 'REJECTED') {
      return (
        <div style={{ ...boxReadonly, borderColor: 'rgba(201,90,75,.35)' }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <span style={{ fontWeight: 700, color: '#c95a4b' }}>RUC {rucTostado} · Observado</span>
            {habilitacion?.motivoRechazo && (
              <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 3 }}>{habilitacion.motivoRechazo}</div>
            )}
          </div>
          <button type="button" onClick={() => setHojaTostado(true)} style={btnHabilitar}>Corregir →</button>
        </div>
      )
    }
    return (
      <div style={boxReadonly}>
        <span style={{ fontWeight: 600, color: 'var(--tw-text)' }}>
          {rucAntiguo ? `RUC ${rucAntiguo} (Habilitado para Café Verde)` : 'Solo DNI (Habilitado para Café Verde)'}
        </span>
        <button type="button" onClick={() => setHojaTostado(true)} style={btnHabilitar}>🏷️ Habilitar café tostado o molido</button>
      </div>
    )
  })()

  async function subirFotoPerfil(file: File) {
    setSubiendoFoto(true)
    try {
      const url = await subirFotoPublica(file)
      await updateDoc(doc(db, 'one_usuarios', caficultorId), { 'caficultor.foto': url })
      if (caficultor) setCaficultor({ ...caficultor, foto: url })
      toast('Foto de perfil actualizada ✓', 'ok')
    } catch {
      toast('Error al subir la foto', 'error')
    } finally {
      setSubiendoFoto(false)
    }
  }

  async function guardar() {
    setGuardando(true)
    try {
      await updateDoc(doc(db, 'one_usuarios', caficultorId), {
        nombre: fNombre || undefined,
        telefono: fTelefono || undefined,
        'caficultor.region':  fRegion,
        'caficultor.distrito': fProvincia,
        'caficultor.historia': fHistoria,
      })
      toast('Cambios guardados', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setGuardando(false)
    }
  }

  function cancelar() {
    setFNombre(usuario?.nombre ?? caficultor?.nombre ?? '')
    setFTelefono(usuario?.telefono ?? '')
    setFEmail(usuario?.email ?? '')
    setFRegion(caficultor?.region ?? '')
    setFProvincia(caficultor?.distrito ?? '')
    setFHistoria(caficultor?.historia ?? '')
  }

  return (
    <div className="po-cols" style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>

      <HabilitarTostadoDrawer open={hojaTostado} onClose={() => setHojaTostado(false)} />

      {/* ── Formulario ── */}
      <div style={{ flex: 1, maxWidth: 520 }}>

        {/* Resumen de la cuenta */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, padding: '14px 16px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14 }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', overflow: 'hidden', background: 'var(--tw-sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 17, flexShrink: 0 }}>
            {caficultor?.foto
              ? <img src={caficultor.foto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : (fNombre || '?').split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--tw-text)' }}>{fNombre || 'Tu nombre'}</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 2 }}>
              {[usuario?.telefono, ubicacion].filter(Boolean).join(' · ')}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              <BadgeDni estadoKyc={estadoKyc} enviado={identidadEnviada} />
              {tostadoStatus === 'APPROVED' && <Badge tono="ok">✓ RUC {rucTostado} Aprobado</Badge>}
              {finca && <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', color: 'var(--tw-text-muted)' }}>🌾 {finca}</span>}
            </div>
          </div>
        </div>

        {/* Datos personales */}
        <div style={{ marginBottom: 20 }}>
          <div style={sectionTitle}>Datos personales</div>

          <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label style={lbl}>Nombre completo</label>
              <input style={inpStyle} value={fNombre} onChange={e => setFNombre(e.target.value)} placeholder="Tu nombre" />
            </div>
            <div>
              <LabelConBadge texto="DNI" badge={<BadgeDni estadoKyc={estadoKyc} enviado={identidadEnviada} />} />
              <input style={inpReadonly} value={dni} readOnly tabIndex={-1} />
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={lbl}>Modalidad tributaria</label>
            {modalidadTributaria}
          </div>

          <div style={{ marginBottom: 10 }}>
            <LabelConBadge texto="Teléfono / WhatsApp" badge={telefonoVerificado ? <Badge tono="ok">Verificado</Badge> : undefined} />
            <input style={inpStyle} value={fTelefono} onChange={e => setFTelefono(e.target.value)} placeholder="+51 9xx xxx xxx" />
          </div>

          <div>
            <label style={lbl}>Correo electrónico (opcional)</label>
            <input style={inpStyle} type="email" value={fEmail} onChange={e => setFEmail(e.target.value)} placeholder="correo@ejemplo.com" />
          </div>
        </div>

        {/* Datos de productor */}
        <div style={{ marginBottom: 20 }}>
          <div style={sectionTitle}>Datos de productor</div>

          <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label style={lbl}>Región</label>
              <select
                style={{ ...inpStyle, cursor: 'pointer' } as React.CSSProperties}
                value={fRegion}
                onChange={e => setFRegion(e.target.value)}
              >
                <option value="">Seleccionar</option>
                {['Amazonas','Ayacucho','Cajamarca','Cusco','Huánuco','Junín','Puno','San Martín','Ucayali'].map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={lbl}>Provincia</label>
              <input style={inpStyle} value={fProvincia} onChange={e => setFProvincia(e.target.value)} placeholder="Provincia" />
            </div>
          </div>

          <div>
            <label style={lbl}>Descripción del productor</label>
            <textarea
              style={{ ...inpStyle, resize: 'vertical', minHeight: 72 } as React.CSSProperties}
              value={fHistoria}
              onChange={e => setFHistoria(e.target.value)}
              placeholder="Cuéntanos sobre ti y tu finca..."
              rows={3}
            />
          </div>
        </div>

        {/* Botones */}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button
            onClick={cancelar}
            style={{
              padding: '8px 16px', borderRadius: 8,
              border: '1px solid var(--tw-border)', background: 'transparent',
              color: 'var(--tw-text)', fontSize: 11, fontWeight: 600,
              cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
            }}
          >
            Cancelar
          </button>
          <button
            onClick={guardar}
            disabled={guardando}
            style={{
              padding: '8px 16px', borderRadius: 8, border: 'none',
              background: 'var(--tw-sage)', color: '#fff',
              fontSize: 11, fontWeight: 700, cursor: guardando ? 'not-allowed' : 'pointer',
              fontFamily: 'Montserrat, sans-serif', opacity: guardando ? .6 : 1,
            }}
          >
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>

      {/* ── Tarjeta: Estado del perfil ── */}
      <div style={{
        width: 240, flexShrink: 0,
        background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
        borderRadius: 14, padding: 16,
      }}>
        <div style={{
          fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontWeight: 700,
          color: 'var(--tw-text)', marginBottom: 12,
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><NavIcon name="plant" size={13} />Estado del perfil</span>
        </div>

        {/* Avatar + subir foto */}
        <input
          ref={fotoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={e => { if (e.target.files?.[0]) subirFotoPerfil(e.target.files[0]); e.target.value = '' }}
        />
        <div
          onClick={() => fotoInputRef.current?.click()}
          style={{
            width: 72, height: 72, borderRadius: '50%', margin: '0 auto 12px',
            overflow: 'hidden', cursor: 'pointer', position: 'relative',
            border: `2px solid ${caficultor?.foto ? 'var(--tw-sage)' : 'var(--tw-border)'}`,
            background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          {caficultor?.foto ? (
            <img src={caficultor.foto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <span style={{ fontSize: 28 }}>👤</span>
          )}
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            background: 'rgba(0,0,0,.45)', padding: '3px 0',
            textAlign: 'center', fontSize: 8, fontWeight: 700, color: '#fff',
          }}>{subiendoFoto ? '...' : 'Cambiar'}</div>
        </div>

        {filasEstado.map(f => <EstadoRow key={f.titulo} ico={f.ico} titulo={f.titulo} sub={f.sub} />)}

        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--tw-border)' }}>
          <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 4 }}>Progreso</div>
          <div style={{ height: 6, background: 'var(--tw-border)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--tw-sage)', borderRadius: 3, transition: 'width .3s' }} />
          </div>
          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-sage)', marginTop: 4 }}>
            {pct}% completo
          </div>
        </div>
      </div>

    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMiCuenta: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="mi_cuenta">
      <CuentaView />
    </CafLayout>
  )
}

export default CafMiCuenta
