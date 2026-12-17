import React, { useState, useRef } from 'react'
import { CafLayout, useCaficultorContext, useDrawer } from './_shared/CafLayout'
import PrecioPergaminoWidget from '../../components/PrecioPergaminoWidget'
import { navigate } from '@/router'
import { storage, db } from '@/shared/firebase'
import { ref as storageRef, uploadBytes } from 'firebase/storage'
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { NavIcon } from '@/shared/NavIcon'
import { KYC_CONSENTIMIENTO_TEXTO, registroConsentimientoKyc } from '../../kycConsentimiento'
import { HabilitarTostadoDrawer, ctaHabilitarTostado } from './_shared/HabilitarTostadoDrawer'

// ─── Estilos comunes para formularios del drawer ──────────────────────────────
const dFi: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8,
  border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
  color: 'var(--tw-text)', fontSize: 12, fontWeight: 600,
  fontFamily: 'Montserrat, sans-serif', outline: 'none',
}
const dFl: React.CSSProperties = {
  fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)',
  textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, display: 'block',
}
const dRow: React.CSSProperties = { marginBottom: 14 }
const dBtnTerra: React.CSSProperties = {
  width: '100%', padding: '11px', borderRadius: 9, border: 'none',
  background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 800,
  cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
}
const dBtnOutline: React.CSSProperties = {
  width: '100%', marginTop: 8, padding: '8px', borderRadius: 9,
  border: '1px solid var(--tw-border)', background: 'none',
  color: 'var(--tw-text-muted)', fontSize: 11, fontWeight: 600,
  cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
}
const uploadBox: React.CSSProperties = {
  width: '100%', padding: '20px', borderRadius: 10, boxSizing: 'border-box',
  border: '1.5px dashed var(--tw-border)', background: 'var(--tw-bg)',
  display: 'flex', flexDirection: 'column', alignItems: 'center',
  cursor: 'pointer', textAlign: 'center',
}

// ─── Slot de foto individual ──────────────────────────────────────────────────
const FotoSlot: React.FC<{
  label: string
  icon: string
  hint: string
  file: { file: File; preview: string } | null
  onSelect: (f: File) => void
  onRemove: () => void
}> = ({ label, icon, hint, file, onSelect, onRemove }) => {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div style={dRow}>
      <label style={dFl}>{label}</label>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={e => { if (e.target.files?.[0]) onSelect(e.target.files[0]); e.target.value = '' }}
      />
      {file ? (
        <div style={{ position: 'relative', width: '100%', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--tw-terra)' }}>
          <img src={file.preview} alt="" style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }} />
          <button
            type="button"
            onClick={onRemove}
            style={{
              position: 'absolute', top: 6, right: 6,
              width: 24, height: 24, borderRadius: '50%',
              background: 'rgba(0,0,0,.55)', border: 'none',
              color: '#fff', fontSize: 11, fontWeight: 800,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >✕</button>
          <div
            onClick={() => inputRef.current?.click()}
            style={{ position: 'absolute', bottom: 6, right: 6, padding: '3px 8px', borderRadius: 6, background: 'rgba(0,0,0,.5)', color: '#fff', fontSize: 9, fontWeight: 700, cursor: 'pointer' }}
          >Cambiar</div>
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          style={uploadBox}
        >
          <div style={{ fontSize: 28, marginBottom: 6 }}>{icon}</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>Toca para subir</div>
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 3 }}>{hint}</div>
        </div>
      )}
    </div>
  )
}

// ─── Contenido drawer: Validar identidad ─────────────────────────────────────
const DrawerIdentidad: React.FC<{ onDone: () => void; caficultorId: string }> = ({ onDone, caficultorId }) => {
  const { setEstadoKyc } = useCaficultorContext()
  const [dni, setDni] = useState('')
  const [anverso, setAnverso] = useState<{ file: File; preview: string } | null>(null)
  const [reverso, setReverso] = useState<{ file: File; preview: string } | null>(null)
  const [selfie, setSelfie]   = useState<{ file: File; preview: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [subiendo, setSubiendo] = useState('')
  const [acepta, setAcepta] = useState(false)
  const [error, setError] = useState('')

  function makeSlot(f: File) { return { file: f, preview: URL.createObjectURL(f) } }
  function clearSlot(s: { file: File; preview: string } | null) { if (s) URL.revokeObjectURL(s.preview) }

  const listo = dni.length === 8 && anverso && reverso && selfie && acepta

  async function enviar() {
    if (!listo) return
    setEnviando(true)
    try {
      const base = `kyc/${caficultorId}/${Date.now()}`
      const uploads: [string, { file: File; preview: string }][] = [
        [`${base}_anverso`, anverso!],
        [`${base}_reverso`, reverso!],
        [`${base}_selfie`,  selfie!],
      ]
      // Se guarda la ruta gs:// (privada), no un enlace de descarga: así las fotos solo las abre quien
      // tiene permiso en las reglas de Storage (el dueño y el admin), aunque alguien vea el documento.
      const rutas: Record<string, string> = {}
      setError('')
      for (const [path, slot] of uploads) {
        setSubiendo(path.includes('anverso') ? 'DNI anverso...' : path.includes('reverso') ? 'DNI reverso...' : 'Selfie...')
        const snap = await uploadBytes(storageRef(storage, path), slot.file, { contentType: slot.file.type || 'image/jpeg' })
        const parts = path.split('_'); rutas[parts[parts.length - 1]] = snap.ref.toString()
      }
      // Escribir kycDocs + estadoKyc = PENDING_REVIEW en Firestore. fotoDniUrl/fotoSelfieUrl son los campos
      // que leen el admin y el job de KYC (igual que la app Android).
      await updateDoc(doc(db, 'one_usuarios', caficultorId), {
        estadoKyc: 'PENDING_REVIEW',
        'caficultor.dni': dni,
        fotoDniUrl: rutas['anverso'],
        fotoSelfieUrl: rutas['selfie'],
        kycDocs: { anverso: rutas['anverso'], reverso: rutas['reverso'], selfie: rutas['selfie'], submittedAt: serverTimestamp() },
        kycConsentimiento: registroConsentimientoKyc('web', serverTimestamp()),
        updatedAt: serverTimestamp(),
      })
      setEstadoKyc('PENDING_REVIEW')
      onDone()
    } catch (e) {
      console.error(e)
      setError('No pudimos enviar tus fotos. Revisa tu conexión e intenta de nuevo.')
    } finally {
      setEnviando(false)
      setSubiendo('')
    }
  }

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
        Necesitamos verificar tu identidad para activar tu cuenta. Las fotos se revisan en menos de 24 horas.
      </div>
      <div style={dRow}>
        <label style={dFl}>Número de DNI</label>
        <input
          style={dFi} type="text" placeholder="12345678" maxLength={8}
          value={dni} onChange={e => setDni(e.target.value.replace(/\D/g, ''))}
        />
      </div>
      <FotoSlot
        label="Foto DNI — anverso"
        icon="📷" hint="JPG o PNG · máx 5 MB"
        file={anverso}
        onSelect={f => { clearSlot(anverso); setAnverso(makeSlot(f)) }}
        onRemove={() => { clearSlot(anverso); setAnverso(null) }}
      />
      <FotoSlot
        label="Foto DNI — reverso"
        icon="📷" hint="JPG o PNG · máx 5 MB"
        file={reverso}
        onSelect={f => { clearSlot(reverso); setReverso(makeSlot(f)) }}
        onRemove={() => { clearSlot(reverso); setReverso(null) }}
      />
      <FotoSlot
        label="Selfie con DNI en mano"
        icon="🤳" hint="Foto clara con tu rostro y el DNI"
        file={selfie}
        onSelect={f => { clearSlot(selfie); setSelfie(makeSlot(f)) }}
        onRemove={() => { clearSlot(selfie); setSelfie(null) }}
      />
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 11, color: 'var(--tw-text)', lineHeight: 1.5, margin: '4px 0 12px', cursor: 'pointer' }}>
        <input type="checkbox" checked={acepta} onChange={e => setAcepta(e.target.checked)} style={{ marginTop: 3 }} />
        <span>{KYC_CONSENTIMIENTO_TEXTO}</span>
      </label>
      {!listo && (
        <div style={{ fontSize: 10, color: 'var(--tw-terra)', marginBottom: 10 }}>
          {!dni || dni.length < 8 ? '⚠ Ingresa tu DNI (8 dígitos)' : !anverso ? '⚠ Falta foto anverso DNI' : !reverso ? '⚠ Falta foto reverso DNI' : !selfie ? '⚠ Falta selfie con DNI' : '⚠ Marca la autorización para usar tus fotos'}
        </div>
      )}
      {error && <div style={{ fontSize: 11, color: 'var(--tw-terra)', marginBottom: 10 }}>{error}</div>}
      <button
        style={{ ...dBtnTerra, opacity: (!listo || enviando) ? .6 : 1, cursor: (!listo || enviando) ? 'not-allowed' : 'pointer' }}
        onClick={enviar}
        disabled={!listo || enviando}
      >
        {enviando ? (subiendo ? `Subiendo ${subiendo}` : 'Enviando...') : 'Enviar para revisión'}
      </button>
      <button style={dBtnOutline} onClick={() => navigate('/mi-cuenta')}>Ir a Mi Cuenta (vista completa) →</button>
    </div>
  )
}

// ─── Contenido drawer: Datos de finca ────────────────────────────────────────
const DrawerFinca: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const REGIONES = ['Cajamarca', 'Cusco', 'Junín', 'Puno', 'San Martín', 'Amazonas', 'Huánuco', 'Loreto']
  return (
    <div>
      <div style={dRow}>
        <label style={dFl}>Nombre de la finca</label>
        <input style={dFi} type="text" placeholder="ej. Finca Vista Hermosa" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
        <div>
          <label style={dFl}>Región</label>
          <select style={dFi}>{REGIONES.map(r => <option key={r}>{r}</option>)}</select>
        </div>
        <div>
          <label style={dFl}>Altitud (msnm)</label>
          <input style={dFi} type="number" placeholder="1800" />
        </div>
      </div>
      <div style={dRow}>
        <label style={dFl}>Área cultivada (hectáreas)</label>
        <input style={dFi} type="number" placeholder="4.5" step="0.1" />
      </div>
      <div style={dRow}>
        <label style={dFl}>Variedades principales</label>
        <input style={dFi} type="text" placeholder="ej. Caturra, Bourbon, Geisha" />
      </div>
      <div style={{ marginBottom: 16 }}>
        <label style={dFl}>Descripción breve (para tu perfil)</label>
        <textarea style={{ ...dFi, resize: 'vertical' }} rows={3} placeholder="Cuéntale a los compradores sobre tu finca y tu café..." />
      </div>
      <button style={dBtnTerra} onClick={onDone}>Guardar datos de finca</button>
      <button style={dBtnOutline} onClick={() => navigate('/mi-finca')}>Ir a Mi Finca (vista completa) →</button>
    </div>
  )
}

// ─── Contenido drawer: Configurar envíos ─────────────────────────────────────
const DrawerEnvios: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [agencias, setAgencias] = useState({ olva: true, shalom: false, grt: true })
  const toggle = (k: keyof typeof agencias) => setAgencias(p => ({ ...p, [k]: !p[k] }))

  return (
    <div>
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 10 }}>Distrito de origen</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
        <div>
          <label style={dFl}>Departamento</label>
          <select style={dFi}><option>Cajamarca</option><option>Cusco</option><option>Puno</option><option>San Martín</option><option>Junín</option></select>
        </div>
        <div>
          <label style={dFl}>Provincia</label>
          <select style={dFi}><option>Jaén</option><option>San Ignacio</option><option>Cajamarca</option></select>
        </div>
      </div>
      <div style={{ marginBottom: 16 }}>
        <label style={dFl}>Distrito</label>
        <select style={dFi}><option>Jaén</option><option>Bellavista</option><option>Colasay</option></select>
      </div>

      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 10 }}>Agencias disponibles</div>
      {([
        { k: 'olva', nombre: 'OLVA Courier', dir: 'Av. Principal 234 · Lun–Sáb 8am–6pm' },
        { k: 'shalom', nombre: 'Shalom', dir: 'Jr. Comercio 56 · Lun–Dom 7am–8pm' },
        { k: 'grt', nombre: 'GRT Express', dir: 'Jr. Bolívar 89 · Lun–Dom 7am–8pm' },
      ] as { k: keyof typeof agencias; nombre: string; dir: string }[]).map(a => (
        <div
          key={a.k}
          onClick={() => toggle(a.k)}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 12px', borderRadius: 9, marginBottom: 8, cursor: 'pointer',
            border: `1px solid ${agencias[a.k] ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
            background: agencias[a.k] ? 'rgba(201,110,75,.05)' : 'var(--tw-bg)',
            transition: 'all .15s',
          }}
        >
          <div style={{
            width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
            border: `1.5px solid ${agencias[a.k] ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 10, color: 'var(--tw-terra)', fontWeight: 800,
          }}>{agencias[a.k] ? '✓' : ''}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>{a.nombre}</div>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{a.dir}</div>
          </div>
        </div>
      ))}

      <div style={{ padding: '10px 12px', borderRadius: 9, background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)', marginTop: 4, marginBottom: 16 }}>
        <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-terra)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>Qué desbloquea este paso</div>
        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>
          <div style={{ marginBottom: 3 }}><strong style={{ color: 'var(--tw-text)' }}>Precio por lote</strong> — asocia cada lote a estas agencias</div>
          <div style={{ marginBottom: 3 }}><strong style={{ color: 'var(--tw-text)' }}>Courier y modalidad</strong> — el negocio verá exactamente tus opciones</div>
          <div><strong style={{ color: 'var(--tw-text)' }}>Umbrales gratis</strong> — reglas aplican por cada agencia activa</div>
        </div>
      </div>
      <button style={dBtnTerra} onClick={onDone}>Guardar y continuar →</button>
      <button style={dBtnOutline} onClick={() => navigate('/mi-configuracion')}>Configuración completa →</button>
    </div>
  )
}

// ─── 5.º paso opcional: vender café tostado o molido (TRIB-01) ───────────────
const PasoTostado: React.FC = () => {
  const { perfilFiscal } = useCaficultorContext()
  const [abierto, setAbierto] = useState(false)
  const status = perfilFiscal?.tostadoValidationStatus ?? null
  const aprobado = status === 'APPROVED'
  const enRevision = status === 'PENDING_REVIEW'
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '18px 0 10px' }}>
        <div style={{ flex: 1, borderTop: '1px dashed var(--tw-border)' }} />
        <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Opcional</span>
        <div style={{ flex: 1, borderTop: '1px dashed var(--tw-border)' }} />
      </div>
      <div
        onClick={() => setAbierto(true)}
        style={{
          display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderRadius: 12, marginBottom: 10,
          background: aprobado ? 'rgba(143,175,138,.08)' : 'var(--tw-card)',
          border: `1px dashed ${aprobado ? 'var(--tw-sage)' : 'var(--tw-border)'}`, cursor: 'pointer',
        }}
      >
        <div style={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, background: 'var(--tw-border)' }}>🏷</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>
            Vender café tostado o molido <span style={{ fontWeight: 500, color: 'var(--tw-text-muted)', fontSize: 11 }}>(Opcional — solo si vendes procesado)</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>
            Registra tu RUC propio (10 o 20) y Registro Sanitario DIGESA. (Para café verde basta con tu DNI).
          </div>
          {status === 'REJECTED' && perfilFiscal?.habilitacionTostado?.motivoRechazo && (
            <div style={{ fontSize: 11, color: '#c95a4b', marginTop: 4 }}>Por corregir: {perfilFiscal.habilitacionTostado.motivoRechazo}</div>
          )}
        </div>
        <button
          onClick={e => { e.stopPropagation(); setAbierto(true) }}
          style={{
            padding: '8px 14px', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer',
            fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
            border: aprobado || enRevision ? '1px solid var(--tw-border)' : 'none',
            background: aprobado || enRevision ? 'transparent' : 'var(--tw-terra)',
            color: aprobado ? 'var(--tw-sage)' : enRevision ? '#c9a060' : '#fff',
          }}
        >{ctaHabilitarTostado(status)}</button>
      </div>
      <HabilitarTostadoDrawer open={abierto} onClose={() => setAbierto(false)} />
    </>
  )
}

// ─── Vista onboarding (PENDING_REVIEW) ───────────────────────────────────────
const InicioRevision: React.FC = () => {
  const { caficultor, caficultorId } = useCaficultorContext()
  const { openDrawer, closeDrawer } = useDrawer()
  const nombre = caficultor?.nombre ?? 'Hola'

  const chkItem = (
    ico: string, titulo: string, sub: string,
    onOpen: () => void, btnLabel: string, terra: boolean
  ) => (
    <div
      onClick={onOpen}
      style={{
        display: 'flex', alignItems: 'center', gap: 14,
        padding: '14px 16px', borderRadius: 12, marginBottom: 10,
        background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
        cursor: 'pointer', transition: 'border-color .15s',
      }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
      onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--tw-border)')}
    >
      <div style={{
        width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 14, background: 'var(--tw-border)', color: 'var(--tw-text-muted)',
      }}>{ico}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>{titulo}</div>
        <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>{sub}</div>
      </div>
      <button
        onClick={e => { e.stopPropagation(); onOpen() }}
        style={{
          padding: '8px 14px', borderRadius: 8, fontSize: 11, fontWeight: 700,
          cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
          border: terra ? 'none' : '1px solid var(--tw-border)',
          background: terra ? 'var(--tw-terra)' : 'transparent',
          color: terra ? '#fff' : 'var(--tw-text-muted)',
        }}
      >{btnLabel}</button>
    </div>
  )

  return (
    <div style={{ maxWidth: 720 }}>
      {/* Banner bienvenida */}
      <div style={{
        display: 'flex', gap: 14, padding: '16px 18px', borderRadius: 14,
        background: 'rgba(232,184,75,.1)', border: '1px solid rgba(232,184,75,.4)',
        marginBottom: 24,
      }}>
        <div style={{ fontSize: 28, lineHeight: 1, flexShrink: 0 }}>👋</div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#c9a060', marginBottom: 4 }}>¡Hola, {nombre}! Tu cuenta está en revisión.</div>
          <div style={{ fontSize: 12, color: 'var(--tw-text-muted)' }}>Completa los siguientes pasos para publicar tus lotes en TunayWasi.</div>
        </div>
      </div>

      {/* Checklist */}
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12 }}>
        Pasos para publicar
      </div>

      {/* Paso 1: done */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderRadius: 12, marginBottom: 10, background: 'rgba(37,211,102,.06)', border: '1px solid rgba(37,211,102,.2)' }}>
        <div style={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, background: '#25D366', color: '#fff' }}>✓</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>Cuenta creada</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>WhatsApp o Google verificado · Completado</div>
        </div>
        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-sage)', background: 'rgba(143,175,138,.12)', border: '1px solid rgba(143,175,138,.3)', borderRadius: 6, padding: '2px 8px' }}>✓ Listo</span>
      </div>

      {chkItem('🪪', 'Validar mi identidad', 'Foto de DNI (anverso + reverso) y selfie con DNI', () => openDrawer(<DrawerIdentidad onDone={closeDrawer} caficultorId={caficultorId} />, '🪪 Validar identidad', 'Paso 2 de 3'), 'Subir fotos →', true)}
      {chkItem('🌾', 'Datos de mi finca', 'Nombre, región, altitud y variedades · Obligatorio para publicar', () => openDrawer(<DrawerFinca onDone={closeDrawer} />, '🌾 Datos de mi finca'), 'Registrar →', true)}
      {chkItem('🚚', 'Configurar envíos', 'Agencia(s) de salida, cobertura y tarifas · Obligatorio para despachar', () => openDrawer(<DrawerEnvios onDone={closeDrawer} />, '🚚 Configurar envíos', 'Origen · Agencias · Modalidades'), 'Configurar →', false)}
      <PasoTostado />

      {/* Mientras esperas */}
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12, marginTop: 24 }}>
        Mientras esperas
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div>
          <button
            onClick={() => navigate('/mis-lotes/nuevo')}
            style={{ display: 'block', width: '100%', padding: '13px', borderRadius: 11, border: 'none', background: '#25D366', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', marginBottom: 6, textAlign: 'center', boxSizing: 'border-box' }}
          >
            + Crear mi primer lote (Borrador)
          </button>
          <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', textAlign: 'center', marginBottom: 12 }}>
            Puedes preparar tu lote ahora · Se publicará al aprobar
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 13px', borderRadius: 9, background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)' }}>
            <span style={{ flexShrink: 0, color: 'var(--tw-terra)' }}><NavIcon name="lock" size={14} /></span>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.5 }}>
              Para publicar en el catálogo, primero completa <strong style={{ color: 'var(--tw-text)' }}>Identidad</strong> y obtén aprobación del Admin.
            </div>
          </div>
        </div>
        <PrecioPergaminoWidget />
      </div>
    </div>
  )
}

// ─── Vista inicio ACTIVO — resumen del portal ─────────────────────────────────
const InicioActivo: React.FC = () => {
  const { caficultor, productos, pedidos, perfilFiscal } = useCaficultorContext()
  const pedidosActivos = pedidos.filter(p => p.logisticaStatus === 'preparando' || p.logisticaStatus === 'en_agencia')
  const nombre = caficultor?.nombre?.split(' ')[0] ?? 'Caficultor'

  return (
    <div style={{ maxWidth: 720 }}>
      {/* Bienvenida */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 22, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)', fontWeight: 700 }}>
          Hola, {nombre} 👋
        </h1>
        <div style={{ fontSize: 12, color: 'var(--tw-text-muted)' }}>
          Bienvenido a tu portal de ventas · {caficultor?.region ?? ''}
        </div>
      </div>

      {/* Tarjetas resumen */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 24 }}>
        <a href="/mis-lotes" style={{ textDecoration: 'none', display: 'block', padding: '14px 16px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, cursor: 'pointer' }}>
          <div style={{ marginBottom: 6, color: 'var(--tw-terra)' }}><NavIcon name="coffee" size={20} /></div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>{productos.length}</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Lotes publicados</div>
        </a>
        <a href="/mis-pedidos" style={{ textDecoration: 'none', display: 'block', padding: '14px 16px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, cursor: 'pointer' }}>
          <div style={{ marginBottom: 6, color: 'var(--tw-terra)' }}><NavIcon name="package" size={20} /></div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>{pedidosActivos.length}</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Pedidos activos</div>
        </a>
        <a href="/mis-pedidos" style={{ textDecoration: 'none', display: 'block', padding: '14px 16px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, cursor: 'pointer' }}>
          <div style={{ fontSize: 20, marginBottom: 6 }}>💰</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>{pedidos.length}</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Total ventas</div>
        </a>
      </div>

      {perfilFiscal?.tostadoValidationStatus !== 'APPROVED' && (
        <div style={{ marginBottom: 24 }}><PasoTostado /></div>
      )}

      {/* Widget precio */}
      <div style={{ maxWidth: 300 }}>
        <PrecioPergaminoWidget />
      </div>
    </div>
  )
}

// ─── Spinner de carga ─────────────────────────────────────────────────────────
const CargandoSpinner: React.FC = () => (
  <div style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ textAlign: 'center' }}>
      <div style={{ width: 40, height: 40, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', margin: '0 auto 16px', animation: 'spin 0.8s linear infinite' }} />
      <p style={{ color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 13 }}>Cargando...</p>
    </div>
    <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
  </div>
)

// ─── Componente principal ─────────────────────────────────────────────────────
interface CafInicioInnerProps {}

const CafInicioInner: React.FC<CafInicioInnerProps> = () => {
  const { loading, estadoKyc } = useCaficultorContext()

  if (loading) return <CargandoSpinner />

  if (estadoKyc === 'PENDING_REVIEW') return <InicioRevision />

  return <InicioActivo />
}

// ─── Página pública exportable ────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafInicio: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="inicio">
      <CafInicioInner />
    </CafLayout>
  )
}

export default CafInicio
