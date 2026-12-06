import React, { useState, useRef, useEffect } from 'react'
import { navigate } from '@/router'
import { db } from '../../../../shared/firebase'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import { cerrarSesion } from '../../../authService'
import type { UsuarioONE } from '../../../types'

interface Props {
  usuarioId: string
  inicial: string
  rol: 'seller' | 'buyer_b2c'
  avatarBadge?: number
}

const inputSt: React.CSSProperties = {
  width: '100%', background: 'var(--tw-bg)', border: '1px solid var(--tw-border)',
  borderRadius: 7, padding: '6px 9px', fontSize: 11, color: 'var(--tw-text)',
  fontFamily: 'Montserrat, sans-serif', outline: 'none', boxSizing: 'border-box',
}
const lbl: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3, display: 'block',
}

const CuentaDropdownGenerico: React.FC<Props> = ({ usuarioId, inicial, rol, avatarBadge = 0 }) => {
  const [abierto, setAbierto]     = useState(false)
  const [usuario, setUsuario]     = useState<UsuarioONE | null>(null)
  const [nombre, setNombre]       = useState('')
  const [telefono, setTelefono]   = useState('')
  const [guardando, setGuardando] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto || usuario) return
    getDoc(doc(db, 'one_usuarios', usuarioId)).then(snap => {
      if (!snap.exists()) return
      const u = snap.data() as UsuarioONE
      setUsuario(u)
      setNombre(u.nombre ?? '')
      setTelefono((u as any)?.telefono ?? (u as any)?.negocio?.telefono ?? '')
    })
  }, [abierto, usuario, usuarioId])

  useEffect(() => {
    if (!abierto) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [abierto])

  const guardar = async () => {
    setGuardando(true)
    try {
      await updateDoc(doc(db, 'one_usuarios', usuarioId), {
        nombre: nombre.trim(),
        telefono: telefono.trim(),
      })
      setUsuario(u => u ? { ...u, nombre: nombre.trim() } : u)
    } catch { /* silent */ }
    finally { setGuardando(false) }
  }

  const perfilRuta = rol === 'seller' ? '/inicio' : '/consumo/mi-cuenta'
  const rolLabel   = rol === 'seller' ? '🌱 Caficultor' : '🛍️ Consumidor B2C'

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      {/* Avatar button */}
      <div
        onClick={() => setAbierto(o => !o)}
        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', position: 'relative' }}
      >
        <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
          {inicial}
        </div>
        {avatarBadge > 0 && (
          <span style={{ position: 'absolute', top: -4, right: -4, minWidth: 14, height: 14, borderRadius: 7, background: '#ef4444', border: '2px solid var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, fontWeight: 700, color: '#fff', padding: '0 2px' }}>
            {avatarBadge > 9 ? '9+' : avatarBadge}
          </span>
        )}
      </div>

      {/* Dropdown */}
      {abierto && (
        <div style={{
          position: 'fixed', top: 56, right: 12, width: 320, maxWidth: 'calc(100vw - 24px)',
          background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', borderRadius: 14,
          boxShadow: '0 8px 32px rgba(0,0,0,.18)', zIndex: 500,
          display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 72px)', overflow: 'hidden',
          fontFamily: 'Montserrat, sans-serif',
        }}>
          {/* Header */}
          <div style={{ padding: '14px 16px 12px', borderBottom: '1px solid var(--tw-border)', flexShrink: 0 }}>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10 }}>👤 Mi Cuenta</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 800, color: '#fff', flexShrink: 0 }}>
                {inicial}
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', textTransform: 'uppercase' }}>{nombre || '—'}</div>
                <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: 'rgba(143,175,138,.12)', color: 'var(--tw-sage)', border: '1px solid rgba(143,175,138,.2)', display: 'inline-block', marginTop: 4 }}>{rolLabel}</span>
              </div>
            </div>
          </div>

          {/* Body */}
          <div style={{ overflowY: 'auto', flex: 1, padding: 16 }}>
            {!usuario ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '30px 0' }}>
                <div style={{ width: 20, height: 20, border: '2px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
              </div>
            ) : (
              <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: 14, marginBottom: 12 }}>
                <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6, borderBottom: '1px solid var(--tw-border)' }}>Datos personales</div>
                <div style={{ marginBottom: 8 }}>
                  <label style={lbl}>Nombre completo</label>
                  <input style={inputSt} value={nombre} onChange={e => setNombre(e.target.value)} />
                </div>
                <div style={{ marginBottom: 8 }}>
                  <label style={lbl}>WhatsApp</label>
                  <input style={inputSt} type="tel" value={telefono} onChange={e => setTelefono(e.target.value)} placeholder="+51 9xx xxx xxx" />
                </div>
                <div style={{ marginBottom: 8 }}>
                  <label style={lbl}>Email</label>
                  <input style={{ ...inputSt, opacity: 0.6 }} value={usuario?.email ?? ''} readOnly />
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <button onClick={() => { setNombre(usuario?.nombre ?? ''); setTelefono((usuario as any)?.telefono ?? '') }} style={{ flex: 1, padding: '7px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 10, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Cancelar</button>
                  <button onClick={guardar} disabled={guardando} style={{ flex: 1, padding: '7px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: guardando ? 'not-allowed' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}>{guardando ? 'Guardando…' : 'Guardar'}</button>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div style={{ padding: '10px 16px 12px', borderTop: '1px solid var(--tw-border)', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button onClick={() => { setAbierto(false); navigate(perfilRuta) }} style={{ width: '100%', padding: '7px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 10, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              👤 Ver mi perfil completo →
            </button>
            <button onClick={() => { void cerrarSesion() }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '7px 12px', borderRadius: 10, border: '1px solid rgba(239,68,68,.2)', background: 'rgba(239,68,68,.04)', color: '#e74c3c', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 11, fontWeight: 600, width: '100%' }}>
              <span>🚪</span><span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default CuentaDropdownGenerico
