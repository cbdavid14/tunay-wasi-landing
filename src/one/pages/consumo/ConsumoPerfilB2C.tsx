import React, { useState } from 'react'
import { navigate } from '@/router'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'
import { cerrarSesion } from '../../authService'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

// Contacto de soporte (mismo que /soporte).
const SOPORTE_WHATSAPP = 'https://wa.me/51905933391'
const SOPORTE_EMAIL = 'tunaywasi@gmail.com'
const ENLACES_AYUDA: { etiqueta: string; ruta: string }[] = [
  { etiqueta: 'Centro de ayuda', ruta: '/soporte' },
  { etiqueta: 'Términos y condiciones', ruta: '/terminos' },
  { etiqueta: 'Política de privacidad', ruta: '/privacidad' },
  { etiqueta: 'Libro de Reclamaciones', ruta: '/reclamaciones' },
]

const inputSt: React.CSSProperties = {
  width: '100%', background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
  borderRadius: 7, padding: '8px 11px', fontSize: 12, color: 'var(--tw-text)',
  fontFamily: 'Montserrat, sans-serif', outline: 'none', boxSizing: 'border-box',
}
const lbl: React.CSSProperties = { fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3, display: 'block' }
const sTitle: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700,
  color: 'var(--tw-text)', marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid var(--tw-border)',
}

const ConsumoPerfilB2CContent: React.FC = () => {
  const { usuario, pedidos, toast } = useConsumoContext()

  const cons = (usuario as any)?.consumidor as { nombre?: string; dni?: string; telefono?: string } | undefined
  const nombreInicial = cons?.nombre ?? usuario?.nombre ?? ''
  const [nombre, setNombre]     = useState(nombreInicial)
  const [telefono, setTelefono] = useState(cons?.telefono ?? '')
  const [guardando, setGuardando] = useState(false)

  const inicial = nombre.charAt(0).toUpperCase() || '?'
  const pedidosRealizados = pedidos.length
  const email = (usuario as any)?.email ?? ''
  const solicitarEliminacion = () => {
    const asunto = encodeURIComponent('Eliminar mi cuenta de TunayWasi')
    const cuerpo = encodeURIComponent(`Hola, quiero eliminar mi cuenta de TunayWasi.\nCorreo de la cuenta: ${email || '—'}`)
    window.location.href = `mailto:${SOPORTE_EMAIL}?subject=${asunto}&body=${cuerpo}`
  }

  const guardar = async () => {
    setGuardando(true)
    try {
      const { db } = await import('@/shared/firebase')
      const { doc, updateDoc } = await import('firebase/firestore')
      await updateDoc(doc(db, 'one_usuarios', (usuario as any)?.uid ?? ''), {
        nombre: nombre.trim(),
        'consumidor.nombre': nombre.trim(),
        'consumidor.telefono': telefono.trim(),
      })
      toast('Perfil actualizado', 'ok')
    } catch { toast('Error al guardar', 'error') }
    finally { setGuardando(false) }
  }

  return (
    <div style={{ maxWidth: 820 }}>
      {/* ── Hero ── */}
      <div className="po-fila" style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 20, background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: '18px 20px' }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 800, color: '#fff', flexShrink: 0 }}>
          {inicial}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>👤 Mi Perfil</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>{nombre || '—'}</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>
            {telefono || '+51 —'}
          </div>
        </div>
        <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 10, background: 'rgba(37,168,85,.1)', color: '#25a855', border: '1px solid rgba(37,168,85,.2)', flexShrink: 0 }}>✅ Cuenta activa</span>
      </div>

      {/* ── 2 columnas ── */}
      <div className="po-cols" style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>

        {/* Izquierda: formulario */}
        <div style={{ flex: 1, minWidth: 260 }}>
          {/* Datos personales */}
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '18px 16px', marginBottom: 16 }}>
            <div style={sTitle}>Datos personales</div>
            <div style={{ marginBottom: 10 }}>
              <label style={lbl}>Nombre completo</label>
              <input style={inputSt} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Tu nombre" />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={lbl}>Teléfono</label>
              <input style={inputSt} type="tel" value={telefono} onChange={e => setTelefono(e.target.value)} placeholder="+51 912 345 678" />
            </div>
            <div style={{ marginBottom: 0 }}>
              <label style={lbl}>Correo electrónico</label>
              <input style={{ ...inputSt, opacity: 0.6 }} value={email} readOnly />
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={lbl}>DNI o RUC</label>
              <input style={{ ...inputSt, opacity: 0.6 }} value={cons?.dni ?? ''} readOnly placeholder="Se registra en tu primera compra" />
            </div>
          </div>

          {/* Acciones */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button
              onClick={() => { setNombre(nombreInicial); setTelefono(cons?.telefono ?? '') }}
              style={{ flex: 1, padding: '8px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
            >Cancelar</button>
            <button
              onClick={guardar}
              disabled={guardando}
              style={{ flex: 2, padding: '8px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: guardando ? 'not-allowed' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}
            >{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
          </div>

          <button
            onClick={() => { void cerrarSesion() }}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 10, border: '1px solid rgba(239,68,68,.25)', background: 'rgba(239,68,68,.04)', color: '#e74c3c', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 600 }}
          >
            <span>🚪</span><span>Cerrar sesión</span>
          </button>
        </div>

        {/* Derecha: pedidos, ayuda y cuenta */}
        <div style={{ width: 240, flexShrink: 0 }}>
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '18px 16px', marginBottom: 16 }}>
            <div style={sTitle}>📦 Mis pedidos</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12 }}>{pedidosRealizados} {pedidosRealizados === 1 ? 'pedido realizado' : 'pedidos realizados'}</div>
            <button
              onClick={() => navigate('/consumo/mis-pedidos')}
              style={{ width: '100%', padding: '8px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
            >Ver mis pedidos →</button>
          </div>

          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '18px 16px', marginBottom: 16 }}>
            <div style={sTitle}>Ayuda y legal</div>
            {ENLACES_AYUDA.map(e => (
              <button
                key={e.ruta}
                onClick={() => navigate(e.ruta)}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 0', border: 'none', background: 'none', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
              >{e.etiqueta} →</button>
            ))}
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 10, lineHeight: 1.6 }}>
              Soporte: <a href={SOPORTE_WHATSAPP} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--tw-terra)' }}>WhatsApp +51 905 933 391</a><br />
              <a href={`mailto:${SOPORTE_EMAIL}`} style={{ color: 'var(--tw-terra)' }}>{SOPORTE_EMAIL}</a>
            </div>
          </div>

          <div style={{ background: 'var(--tw-card)', border: '1px solid rgba(239,68,68,.25)', borderRadius: 12, padding: '18px 16px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>Eliminar cuenta</div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', margin: '2px 0 10px', lineHeight: 1.5 }}>Esta acción es permanente. Te escribiremos para confirmar la solicitud.</div>
            <button
              onClick={solicitarEliminacion}
              style={{ width: '100%', padding: '7px 14px', borderRadius: 8, border: '1px solid rgba(239,68,68,.3)', background: 'rgba(239,68,68,.05)', color: '#ef4444', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
            >Solicitar eliminación</button>
          </div>
        </div>
      </div>
    </div>
  )
}

const ConsumoPerfilB2C: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <ConsumoPerfilB2CContent />
  </ConsumoLayout>
)

export default ConsumoPerfilB2C
