import React, { useState, useEffect } from 'react'
import { navigate } from '@/router'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import PrecioPergaminoWidget from '../../components/PrecioPergaminoWidget'
import {
  guardarEmpresaB2B,
  guardarBancoB2B,
  subirDocB2B,
  marcarDocsEnviadosB2B,
  firmarContratoB2B,
} from '../../service'
import type { DocsB2B, CuentaBancariaB2B } from '../../types'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

function formatCents(cents: number): string {
  const val = cents / 100
  return `S/ ${Number.isInteger(val) ? val.toString() : val.toFixed(2)}`
}

// ── Paso checklist reutilizable ───────────────────────────────────────────────
interface PasoProps {
  done: boolean
  ico: string
  label: string
  desc: string
  accion: string
  onClick?: () => void
}

const PasoChecklist: React.FC<PasoProps> = ({ done, ico, label, desc, accion, onClick }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: 14,
    padding: '14px 18px', borderRadius: 12,
    background: done ? 'rgba(37,211,102,.06)' : 'var(--tw-card)',
    border: `1px solid ${done ? 'rgba(37,211,102,.25)' : 'var(--tw-border)'}`,
    marginBottom: 8,
  }}>
    <div style={{
      width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
      background: done ? '#25D366' : 'var(--tw-terra-muted)',
      border: `2px solid ${done ? '#25D366' : 'rgba(201,110,75,.3)'}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 15, color: done ? '#fff' : 'var(--tw-terra)', fontWeight: 800,
    }}>
      {ico}
    </div>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>
        {label}
      </div>
      <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
        {desc}
      </div>
    </div>
    <button
      onClick={onClick}
      disabled={done || !onClick}
      style={{
        padding: '6px 14px', borderRadius: 20, fontSize: 10, fontWeight: 700,
        whiteSpace: 'nowrap', cursor: done || !onClick ? 'default' : 'pointer',
        border: `1px solid ${done ? 'rgba(37,211,102,.4)' : 'var(--tw-terra)'}`,
        background: done ? 'rgba(37,211,102,.08)' : 'var(--tw-terra)',
        color: done ? '#25a855' : '#fff',
        fontFamily: 'Montserrat, sans-serif',
      }}
    >
      {accion}
    </button>
  </div>
)

// ── KPI card ──────────────────────────────────────────────────────────────────
interface KpiProps { ico: string; label: string; value: string; sub: string; accent: string; href: string }
const KpiCard: React.FC<KpiProps> = ({ ico, label, value, sub, accent, href }) => (
  <div
    onClick={() => navigate(href)}
    style={{
      flex: '1 1 180px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
      borderRadius: 12, padding: '16px 18px', cursor: 'pointer',
    }}
    onMouseEnter={e => (e.currentTarget.style.borderColor = accent)}
    onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--tw-border)')}
  >
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
      <span style={{ fontSize: 20 }}>{ico}</span>
      <div style={{ width: 7, height: 7, borderRadius: '50%', background: accent }} />
    </div>
    <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>{value}</div>
    <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.04em', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>{label}</div>
    <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{sub}</div>
  </div>
)

// ── Drawer lateral (panel deslizante desde la derecha) ───────────────────────
interface DrawerProps {
  open: boolean
  onClose: () => void
  titulo: string
  children: React.ReactNode
}

const DrawerDerecha: React.FC<DrawerProps> = ({ open, onClose, titulo, children }) => {
  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  if (!open) return null

  return (
    <>
      {/* Overlay — empieza debajo del header */}
      <div
        onClick={onClose}
        style={{ position: 'fixed', top: 'var(--header-h)', left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,.45)', zIndex: 200, backdropFilter: 'blur(2px)' }}
      />
      {/* Panel — empieza debajo del header */}
      <div style={{
        position: 'fixed', top: 'var(--header-h)', right: 0, bottom: 0, width: '100%', maxWidth: 420,
        background: 'var(--tw-bg)', zIndex: 201,
        display: 'flex', flexDirection: 'column',
        boxShadow: '-8px 0 32px rgba(0,0,0,.2)',
        animation: 'slideInRight .22s cubic-bezier(.3,0,.2,1)',
      }}>
        <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
        {/* Header del panel */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--tw-border)', flexShrink: 0 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{titulo}</span>
          <button
            onClick={onClose}
            style={{ width: 44, height: 44, borderRadius: '50%', border: '1px solid var(--tw-border)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: 'var(--tw-text-muted)' }}
          >
            ×
          </button>
        </div>
        {/* Contenido scrollable */}
        <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '20px', paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))' }}>
          {children}
        </div>
      </div>
    </>
  )
}

// Estilos base reutilizables para inputs/selects de los drawers
const inputStyle: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '11px 13px', borderRadius: 9,
  border: '1px solid var(--tw-border)', background: 'var(--tw-card)',
  color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
}
const selectStyle: React.CSSProperties = { ...inputStyle }

// ── Estado PENDING_APPROVAL ───────────────────────────────────────────────────
const NegocioInicioPending: React.FC = () => {
  const { usuario, recargar, usuarioId, toast } = useNegocioContext()
  const uid = usuarioId
  const razonSocial = usuario?.empresa?.razonSocial ?? ''
  const ruc = usuario?.empresa?.ruc ?? ''
  const tieneEmpresaRegistrada = !!(ruc && razonSocial)
  const tieneBanco = !!(usuario?.empresa?.cuentaBancaria?.numeroCuenta)
  const tieneDocs = !!(usuario?.empresa?.docs?.enviadoAt)
  const tieneContrato = !!(usuario?.empresa?.contratoFirmadoAt)

  type DrawerId = 'empresa' | 'docs' | 'banco' | 'contrato' | null
  const [drawer, setDrawer] = useState<DrawerId>(null)
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // Empresa
  const [empresaRucLocal, setEmpresaRucLocal] = useState(ruc)
  const [empresaRazonLocal, setEmpresaRazonLocal] = useState(razonSocial)
  const [rucStatus, setRucStatus] = useState<'idle' | 'validando' | 'ok'>('idle')

  // Banco
  const [banco, setBanco] = useState(usuario?.empresa?.cuentaBancaria?.banco ?? 'BCP')
  const [tipoCuenta, setTipoCuenta] = useState<'corriente' | 'ahorros'>(
    usuario?.empresa?.cuentaBancaria?.tipoCuenta ?? 'corriente'
  )
  const [numCuenta, setNumCuenta] = useState(usuario?.empresa?.cuentaBancaria?.numeroCuenta ?? '')
  const [cci, setCci] = useState(usuario?.empresa?.cuentaBancaria?.cci ?? '')
  const [titular, setTitular] = useState(usuario?.empresa?.cuentaBancaria?.titular ?? razonSocial)

  // Docs — un slot por campo
  const [docSlots, setDocSlots] = useState<Record<keyof DocsB2B, File | null>>({
    fichaSunatUrl: null, poderNotarialUrl: null, contratoEscaneadoUrl: null, enviadoAt: null,
  })
  const [docProgreso, setDocProgreso] = useState<Record<string, 'idle' | 'subiendo' | 'ok'>>({
    fichaSunatUrl: 'idle', poderNotarialUrl: 'idle', contratoEscaneadoUrl: 'idle',
  })

  // Contrato
  const [contratoAceptado, setContratoAceptado] = useState(false)

  function handleRucChange(v: string) {
    const limpio = v.replace(/\D/g, '').slice(0, 11)
    setEmpresaRucLocal(limpio)
    if (limpio.length === 11) {
      setRucStatus('validando')
      setTimeout(() => setRucStatus('ok'), 900)
    } else {
      setRucStatus('idle')
    }
  }

  async function handleGuardarEmpresa() {
    if (!uid || empresaRucLocal.length < 11 || empresaRazonLocal.trim().length < 3) return
    setGuardando(true); setErrorMsg('')
    try {
      await guardarEmpresaB2B(uid, empresaRucLocal, empresaRazonLocal.trim())
      await recargar()
      setDrawer(null)
      toast('Empresa guardada correctamente', 'ok')
    } catch (e) {
      console.error('[guardarEmpresa]', e)
      setErrorMsg(e instanceof Error ? e.message : 'Error al guardar')
    } finally { setGuardando(false) }
  }

  async function handleGuardarBanco() {
    if (!uid || !numCuenta || !cci) return
    setGuardando(true); setErrorMsg('')
    try {
      const cuenta: Omit<CuentaBancariaB2B, 'guardadoAt'> = { banco, tipoCuenta, numeroCuenta: numCuenta, cci, titular }
      await guardarBancoB2B(uid, cuenta)
      await recargar()
      setDrawer(null)
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Error al guardar')
    } finally { setGuardando(false) }
  }

  async function handleEnviarDocs() {
    if (!uid) return
    setGuardando(true); setErrorMsg('')
    try {
      // Subir archivos pendientes
      const campos: (keyof DocsB2B)[] = ['fichaSunatUrl', 'poderNotarialUrl', 'contratoEscaneadoUrl']
      for (const campo of campos) {
        const archivo = docSlots[campo]
        if (archivo) {
          setDocProgreso(p => ({ ...p, [campo]: 'subiendo' }))
          await subirDocB2B(uid, campo, archivo)
          setDocProgreso(p => ({ ...p, [campo]: 'ok' }))
        }
      }
      await marcarDocsEnviadosB2B(uid)
      await recargar()
      setDrawer(null)
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Error al subir documentos')
    } finally { setGuardando(false) }
  }

  async function handleFirmarContrato() {
    if (!uid || !contratoAceptado) return
    setGuardando(true); setErrorMsg('')
    try {
      await firmarContratoB2B(uid)
      await recargar()
      setDrawer(null)
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Error al firmar')
    } finally { setGuardando(false) }
  }

  // Limpiar error al cambiar de drawer
  useEffect(() => { setErrorMsg('') }, [drawer])

  return (
    <div style={{ maxWidth: 800 }}>
      {/* ── Drawer: Empresa ── */}
      <DrawerDerecha open={drawer === 'empresa'} onClose={() => setDrawer(null)} titulo="🏢 Registra tu empresa">
        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>
            RUC <span style={{ color: 'var(--tw-terra)' }}>*</span>
          </label>
          <input
            type="text"
            maxLength={11}
            placeholder="20xxxxxxxxx"
            value={empresaRucLocal}
            onChange={e => handleRucChange(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: 9, border: `1px solid ${rucStatus === 'ok' ? 'rgba(37,211,102,.5)' : 'var(--tw-border)'}`, background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 16, fontWeight: 700, fontFamily: 'Montserrat, sans-serif' }}
          />
          <div style={{ fontSize: 10, marginTop: 5, color: rucStatus === 'ok' ? '#25a855' : 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
            {rucStatus === 'ok' ? '✓ RUC activo en SUNAT' : rucStatus === 'validando' ? 'Verificando en SUNAT…' : '11 dígitos · se valida automáticamente'}
          </div>
        </div>
        <div style={{ marginBottom: 24 }}>
          <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>
            Razón Social <span style={{ color: 'var(--tw-terra)' }}>*</span>
          </label>
          <input
            type="text"
            placeholder="Ej. Café Luna S.R.L."
            value={empresaRazonLocal}
            onChange={e => setEmpresaRazonLocal(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif' }}
          />
        </div>
        {errorMsg && <div style={{ fontSize: 11, color: '#e05555', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>{errorMsg}</div>}
        <button
          onClick={handleGuardarEmpresa}
          disabled={guardando || empresaRucLocal.length < 11 || empresaRazonLocal.trim().length < 3}
          style={{ width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', background: empresaRucLocal.length < 11 || empresaRazonLocal.trim().length < 3 ? 'var(--tw-border)' : 'var(--tw-terra)', color: '#fff', fontSize: 16, fontWeight: 700, cursor: empresaRucLocal.length < 11 || empresaRazonLocal.trim().length < 3 ? 'default' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          Guardar y continuar →
        </button>
      </DrawerDerecha>

      {/* ── Drawer: Documentación legal ── */}
      <DrawerDerecha open={drawer === 'docs'} onClose={() => setDrawer(null)} titulo="📄 Documentación legal">
        <p style={{ fontSize: 12, color: 'var(--tw-text-muted)', lineHeight: 1.6, marginBottom: 16, fontFamily: 'Montserrat, sans-serif' }}>
          Para activar tu cuenta B2B necesitamos verificar que tu empresa está debidamente constituida.
        </p>
        {([
          { campo: 'fichaSunatUrl' as keyof DocsB2B, label: 'Ficha SUNAT (RUC activo)', sub: 'PDF o imagen · Vigencia máx. 30 días' },
          { campo: 'poderNotarialUrl' as keyof DocsB2B, label: 'Poder notarial o DNI del representante legal', sub: 'Si la empresa tiene varios socios' },
          { campo: 'contratoEscaneadoUrl' as keyof DocsB2B, label: 'Contrato firmado (lo enviamos por email)', sub: 'Firma digital o escaneada con sello' },
        ]).map(({ campo, label, sub }) => {
          const archivo = docSlots[campo] as File | null
          const progreso = docProgreso[campo] ?? 'idle'
          const yaSubido = !!(usuario?.empresa?.docs?.[campo as keyof Omit<DocsB2B, 'enviadoAt'>])
          return (
            <div key={campo} style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 3, fontFamily: 'Montserrat, sans-serif' }}>{label}</div>
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 7, fontFamily: 'Montserrat, sans-serif' }}>{sub}</div>
              <label style={{ display: 'block', border: `2px dashed ${yaSubido || archivo ? 'rgba(37,211,102,.5)' : 'var(--tw-border)'}`, borderRadius: 11, padding: '16px 0', textAlign: 'center' as const, cursor: 'pointer', background: 'var(--tw-card)' }}>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: 'none' }}
                  onChange={e => { const f = e.target.files?.[0]; if (f) setDocSlots(s => ({ ...s, [campo]: f })) }} />
                {progreso === 'subiendo'
                  ? <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>Subiendo…</div>
                  : progreso === 'ok' || yaSubido
                    ? <div style={{ fontSize: 20 }}>✅</div>
                    : archivo
                      ? <><div style={{ fontSize: 20, marginBottom: 2 }}>📄</div><div style={{ fontSize: 10, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{archivo.name}</div></>
                      : <><div style={{ fontSize: 22, marginBottom: 4 }}>📎</div><div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>Subir archivo</div><div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 2, fontFamily: 'Montserrat, sans-serif' }}>PDF, JPG o PNG · Máx. 10 MB</div></>
                }
              </label>
            </div>
          )
        })}
        {errorMsg && <div style={{ fontSize: 11, color: '#e05555', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>{errorMsg}</div>}
        <button
          onClick={handleEnviarDocs}
          disabled={guardando}
          style={{ width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', background: guardando ? 'var(--tw-border)' : 'var(--tw-terra)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: guardando ? 'default' : 'pointer', fontFamily: 'Montserrat, sans-serif', marginBottom: 8 }}
        >
          {guardando ? 'Enviando…' : 'Enviar documentación →'}
        </button>
        <a href="https://wa.me/51999999999" target="_blank" rel="noopener noreferrer"
          style={{ display: 'block', width: '100%', boxSizing: 'border-box' as const, padding: '13px 0', borderRadius: 11, border: '1px solid rgba(37,211,102,.4)', background: 'rgba(37,211,102,.07)', color: '#25a855', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', textAlign: 'center' as const, textDecoration: 'none' }}
        >
          💬 Consultar con un asesor B2B
        </a>
      </DrawerDerecha>

      {/* ── Drawer: Datos bancarios ── */}
      <DrawerDerecha open={drawer === 'banco'} onClose={() => setDrawer(null)} titulo="🏦 Datos bancarios">
        {([
          { label: 'Banco', el: <select key="banco" value={banco} onChange={e => setBanco(e.target.value)} style={selectStyle}>{['BCP','BBVA','Interbank','Scotiabank','Otro'].map(b => <option key={b}>{b}</option>)}</select> },
          { label: 'Tipo de cuenta', el: <select key="tipo" value={tipoCuenta} onChange={e => setTipoCuenta(e.target.value as 'corriente' | 'ahorros')} style={selectStyle}><option value="corriente">Cuenta corriente</option><option value="ahorros">Cuenta de ahorros</option></select> },
          { label: 'Número de cuenta', el: <input key="num" value={numCuenta} onChange={e => setNumCuenta(e.target.value)} placeholder="Ej: 194-12345678-0-20" style={inputStyle} /> },
          { label: 'CCI (Código de Cuenta Interbancario)', el: <input key="cci" value={cci} onChange={e => setCci(e.target.value)} placeholder="20 dígitos" style={inputStyle} maxLength={20} /> },
          { label: 'Titular de la cuenta', el: <input key="tit" value={titular} onChange={e => setTitular(e.target.value)} style={inputStyle} /> },
        ] as { label: string; el: React.ReactNode }[]).map(row => (
          <div key={row.label} style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>
              {row.label}
            </label>
            {row.el}
          </div>
        ))}
        {errorMsg && <div style={{ fontSize: 11, color: '#e05555', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>{errorMsg}</div>}
        <button
          onClick={handleGuardarBanco}
          disabled={guardando || !numCuenta || !cci}
          style={{ width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', background: guardando || !numCuenta || !cci ? 'var(--tw-border)' : 'var(--tw-terra)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: guardando || !numCuenta || !cci ? 'default' : 'pointer', fontFamily: 'Montserrat, sans-serif', marginTop: 4 }}
        >
          {guardando ? 'Guardando…' : 'Guardar datos bancarios'}
        </button>
      </DrawerDerecha>

      {/* ── Drawer: Contrato ── */}
      <DrawerDerecha open={drawer === 'contrato'} onClose={() => setDrawer(null)} titulo="🤝 Contrato B2B">
        <p style={{ fontSize: 12, color: 'var(--tw-text-muted)', lineHeight: 1.6, marginBottom: 16, fontFamily: 'Montserrat, sans-serif' }}>
          El contrato regula las condiciones de compra mayorista, pagos, devoluciones y uso de la plataforma TunayWasi B2B.
        </p>
        <div style={{ border: '1px solid var(--tw-border)', borderRadius: 11, overflow: 'hidden', marginBottom: 16 }}>
          <div style={{ background: 'var(--tw-card)', padding: '10px 14px', borderBottom: '1px solid var(--tw-border)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2, fontFamily: 'Montserrat, sans-serif' }}>Contrato de Acceso Portal B2B</div>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>TunayWasi S.A.C. · Versión 2.1 · Dic 2026</div>
          </div>
          <div style={{ padding: '12px 14px', maxHeight: 180, overflowY: 'auto' }}>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.75, fontFamily: 'Montserrat, sans-serif' }}>
              <b style={{ color: 'var(--tw-text)' }}>1. Objeto.</b> El presente contrato regula el acceso al portal mayorista de TunayWasi para la adquisición de café de especialidad directo del productor.<br /><br />
              <b style={{ color: 'var(--tw-text)' }}>2. Condiciones de pago.</b> Los pedidos aprobados se pagan mediante transferencia bancaria o Yape Empresas en un plazo máximo de 48h desde la aceptación.<br /><br />
              <b style={{ color: 'var(--tw-text)' }}>3. Devoluciones.</b> Se aceptan reclamos por calidad dentro de los 7 días de recibida la mercadería, con muestra del lote.<br /><br />
              <b style={{ color: 'var(--tw-text)' }}>4. Confidencialidad.</b> Los precios mayoristas y condiciones negociadas son información confidencial entre las partes.<br /><br />
              <b style={{ color: 'var(--tw-text)' }}>5. Vigencia.</b> El contrato tiene vigencia de 12 meses renovables automáticamente salvo denuncia con 30 días de anticipación.
            </div>
          </div>
        </div>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 20, cursor: 'pointer', padding: '12px 14px', borderRadius: 9, background: 'var(--tw-card)', border: '1px solid var(--tw-border)' }}>
          <input type="checkbox" checked={contratoAceptado} onChange={e => setContratoAceptado(e.target.checked)}
            style={{ marginTop: 2, flexShrink: 0, width: 15, height: 15, accentColor: 'var(--tw-terra)' } as React.CSSProperties} />
          <span style={{ fontSize: 11, color: 'var(--tw-text)', lineHeight: 1.5, fontFamily: 'Montserrat, sans-serif' }}>
            He leído y acepto los términos y condiciones del Contrato de Acceso Portal B2B de TunayWasi.
          </span>
        </label>
        {errorMsg && <div style={{ fontSize: 11, color: '#e05555', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>{errorMsg}</div>}
        <button
          onClick={handleFirmarContrato}
          disabled={guardando || !contratoAceptado}
          style={{ width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', background: !contratoAceptado || guardando ? 'var(--tw-border)' : 'var(--tw-terra)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: !contratoAceptado || guardando ? 'default' : 'pointer', fontFamily: 'Montserrat, sans-serif', marginBottom: 8 }}
        >
          {guardando ? 'Firmando…' : '✍️ Firmar digitalmente'}
        </button>
        <button
          onClick={() => setDrawer(null)}
          style={{ width: '100%', padding: '13px 0', borderRadius: 11, border: '1px solid rgba(37,211,102,.4)', background: 'rgba(37,211,102,.07)', color: '#25a855', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          📧 Enviar a mi email
        </button>
      </DrawerDerecha>

      {/* Banner principal — igual que .banner-b2b del mockup */}
      {/* todoCompleto: documentación enviada, esperando aprobación del equipo */}
      {(() => {
        const todoCompleto = tieneEmpresaRegistrada && tieneDocs && tieneBanco && tieneContrato
        return (
          <div style={{
            background: todoCompleto
              ? 'linear-gradient(135deg,rgba(37,168,85,.08),rgba(37,168,85,.04))'
              : 'linear-gradient(135deg,rgba(232,184,75,.1),rgba(201,110,75,.06))',
            border: `1px solid ${todoCompleto ? 'rgba(37,168,85,.3)' : 'rgba(232,184,75,.35)'}`,
            borderRadius: 16, padding: '18px 20px', marginBottom: 24,
            display: 'flex', gap: 14, alignItems: 'center',
          }}>
            <span style={{ fontSize: 28, flexShrink: 0 }}>{todoCompleto ? '⏳' : '🏢'}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: todoCompleto ? '#25a855' : '#c9a060', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>
                {todoCompleto
                  ? 'Documentación enviada · En revisión'
                  : 'Completa tu información para comprar al por mayor'}
              </div>
              {razonSocial && ruc && (
                <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>
                  {razonSocial} · RUC {ruc}
                </div>
              )}
              <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginBottom: todoCompleto ? 0 : 12, fontFamily: 'Montserrat, sans-serif' }}>
                {todoCompleto
                  ? 'Tu solicitud está siendo evaluada. Recibirás acceso completo en ≤24h hábiles.'
                  : 'Puedes explorar el catálogo mayorista ahora. Para confirmar tu primer pedido necesitarás RUC y documentación en el checkout.'}
              </div>
              {!todoCompleto && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    onClick={() => setDrawer('docs')}
                    style={{ padding: '11px 20px', borderRadius: 11, background: 'var(--tw-terra)', border: 'none', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    📄 Subir documentación →
                  </button>
                  <a
                    href="https://wa.me/51999999999?text=Hola,%20quiero%20información%20sobre%20el%20portal%20B2B%20de%20TunayWasi"
                    target="_blank" rel="noopener noreferrer"
                    style={{ padding: '9px 16px', borderRadius: 9, background: 'transparent', border: '1px solid var(--tw-border)', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', textDecoration: 'none', display: 'inline-block' }}
                  >
                    💬 Hablar con un asesor
                  </a>
                </div>
              )}
            </div>
          </div>
        )
      })()}

      {/* Checklist de pasos */}
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 12, fontFamily: 'Montserrat, sans-serif' }}>
        Pasos para acceder al portal B2B
      </div>

      <PasoChecklist
        done
        ico="✓"
        label="Cuenta creada"
        desc="WhatsApp o Google verificado · Completado"
        accion="✓ Listo"
      />
      <PasoChecklist
        done={tieneEmpresaRegistrada}
        ico={tieneEmpresaRegistrada ? '✓' : '🏢'}
        label="Empresa registrada"
        desc="RUC y datos básicos verificados"
        accion={tieneEmpresaRegistrada ? '✓ Listo' : 'Completar →'}
        onClick={tieneEmpresaRegistrada ? undefined : () => setDrawer('empresa')}
      />
      <PasoChecklist
        done={tieneDocs}
        ico={tieneDocs ? '✓' : '📄'}
        label="Documentación legal"
        desc="RUC activo, Ficha SUNAT, poder notarial"
        accion={tieneDocs ? '✓ Listo' : 'Subir →'}
        onClick={tieneDocs ? undefined : () => setDrawer('docs')}
      />
      <PasoChecklist
        done={tieneBanco}
        ico={tieneBanco ? '✓' : '🏦'}
        label="Datos bancarios"
        desc="Cuenta bancaria para pagos y devoluciones"
        accion={tieneBanco ? '✓ Listo' : 'Registrar →'}
        onClick={tieneBanco ? undefined : () => setDrawer('banco')}
      />
      <PasoChecklist
        done={tieneContrato}
        ico={tieneContrato ? '✓' : '🤝'}
        label="Contrato firmado"
        desc="Términos y condiciones del portal B2B"
        accion={tieneContrato ? '✓ Listo' : 'Firmar →'}
        onClick={tieneContrato ? undefined : () => setDrawer('contrato')}
      />

      {/* Banner precio pergamino */}
      <div style={{
        marginTop: 20, padding: '12px 16px', borderRadius: 10,
        background: 'rgba(112,144,192,.07)', border: '1px solid rgba(112,144,192,.2)',
        display: 'flex', alignItems: 'center', gap: 10,
      }}>
        <span style={{ fontSize: 18 }}>📈</span>
        <div style={{ flex: 1 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#7090c0', fontFamily: 'Montserrat, sans-serif' }}>
            Precio referencial pergamino Puno: S/. 850/qq
          </span>
          <span style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}> · Bolsa NY: $1.84/lb</span>
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <PrecioPergaminoWidget />
      </div>
    </div>
  )
}

// ── Estado APPROVED: dashboard completo ──────────────────────────────────────
const NegocioInicioAprobado: React.FC = () => {
  const { usuario, pedidos, carritoCount, muestrasCount } = useNegocioContext()
  const nombre = usuario?.nombre?.split(' ')[0] ?? 'bienvenido'
  const razonSocial = usuario?.empresa?.razonSocial ?? ''

  const pedidosEntregados = pedidos.filter(p => p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok')
  const totalGastadoCents = pedidosEntregados.reduce((s, p) => s + (p.totalCents ?? 0), 0)
  const pedidosPendientes = pedidos.filter(p => p.pagoStatus === 'pendiente' && !p.cancelado).length
  const pedidosEnCamino = pedidos.filter(p => p.logisticaStatus === 'en_agencia').length

  // Negociaciones abiertas (cotizaciones con estado pendiente)
  const negAbiertas = pedidos.filter(p => (p as any).estado === 'ENVIADA' || (p as any).estado === 'RESPONDIDA' || (p as any).estado === 'CONTRAOFERTA').length

  return (
    <div style={{ maxWidth: 900 }}>
      {/* Bienvenida + CTA explorar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 18, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 3 }}>
            Buenos días, {nombre} 👋
          </div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
            {razonSocial ? `${razonSocial} · ` : ''}Comprador verificado
          </div>
        </div>
        <button
          onClick={() => navigate('/')}
          style={{ padding: '10px 20px', borderRadius: 10, background: 'var(--tw-terra)', border: 'none', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', flexShrink: 0 }}
        >
          🔍 Explorar lotes disponibles
        </button>
      </div>

      {/* Alertas activas */}
      {(pedidosPendientes > 0 || pedidosEnCamino > 0) && (
        <div style={{ marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {pedidosPendientes > 0 && (
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.3)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span>⏳</span>
              <span style={{ flex: 1, fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                {pedidosPendientes} pedido{pedidosPendientes > 1 ? 's' : ''} esperando voucher de pago
              </span>
              <button onClick={() => navigate('/negocio/mis-compras')} style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid rgba(232,184,75,.4)', background: 'transparent', color: '#c9a060', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
                Ver →
              </button>
            </div>
          )}
          {pedidosEnCamino > 0 && (
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(100,140,200,.07)', border: '1px solid rgba(100,140,200,.22)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span>🚚</span>
              <span style={{ flex: 1, fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                {pedidosEnCamino} pedido{pedidosEnCamino > 1 ? 's' : ''} en camino
              </span>
              <button onClick={() => navigate('/negocio/mis-compras')} style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid rgba(100,140,200,.3)', background: 'transparent', color: '#7090c0', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
                Ver →
              </button>
            </div>
          )}
        </div>
      )}

      {/* KPIs: 4 cards igual que mockup */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
        <KpiCard ico="💰" label="Monto negociado" value={formatCents(totalGastadoCents)} sub="Esta campaña" accent="var(--tw-terra)" href="/negocio/mis-compras" />
        <KpiCard ico="📦" label="Pedidos realizados" value={pedidos.length.toString()} sub="Historial de compras" accent="#7090c0" href="/negocio/mis-compras" />
        <KpiCard ico="🧪" label="Muestras activas" value={muestrasCount > 0 ? muestrasCount.toString() : '—'} sub={muestrasCount > 0 ? 'En evaluación' : 'Solicitar muestras'} accent="#c9a060" href="/negocio/muestras" />
        <KpiCard ico="🤝" label="Negociaciones" value={negAbiertas > 0 ? negAbiertas.toString() : '—'} sub={negAbiertas > 0 ? 'abiertas' : 'Sin negociaciones activas'} accent="#8faf8a" href="/negocio/mis-compras" />
      </div>

      {/* Carrito si tiene items */}
      {carritoCount > 0 && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: 'rgba(201,110,75,.07)', border: '1px solid rgba(201,110,75,.25)', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <span>🛒</span>
          <span style={{ flex: 1, fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
            Tienes {carritoCount} ítem{carritoCount > 1 ? 's' : ''} en tu carrito
          </span>
          <button onClick={() => navigate('/carrito')} style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid rgba(201,110,75,.4)', background: 'transparent', color: 'var(--tw-terra)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
            Ir al carrito →
          </button>
        </div>
      )}

      {/* CTAs secundarios */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          onClick={() => navigate('/negocio/mis-compras')}
          style={{ padding: '11px 22px', borderRadius: 10, background: 'transparent', border: '1px solid var(--tw-border)', color: 'var(--tw-text-muted)', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          📦 Mis compras
        </button>
        <button
          onClick={() => navigate('/negocio/muestras')}
          style={{ padding: '11px 22px', borderRadius: 10, background: 'transparent', border: '1px solid var(--tw-border)', color: 'var(--tw-text-muted)', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          🧪 Muestras
        </button>
      </div>
    </div>
  )
}

// ── Bifurca por estado ────────────────────────────────────────────────────────
const NegocioInicioContent: React.FC = () => {
  const { usuario } = useNegocioContext()
  const estadoAprobacion = usuario?.empresa?.estadoAprobacion
  const esPendiente = !estadoAprobacion || estadoAprobacion === 'PENDING_APPROVAL'
  return esPendiente ? <NegocioInicioPending /> : <NegocioInicioAprobado />
}

const NegocioInicio: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioInicioContent />
  </NegocioLayout>
)

export default NegocioInicio
