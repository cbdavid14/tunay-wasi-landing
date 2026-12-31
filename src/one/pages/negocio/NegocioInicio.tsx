import React, { useState, useEffect } from 'react'
import { AvisoRuc, useRucSunat } from '../../useRucSunat'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import NegocioInicioAprobado from './NegocioInicioAprobado'
import { avisoEmpresa, pasosEmpresa } from '../../estadoCuenta'
import { PanelContrato, fechaFirma } from './_shared/PanelContrato'
import {
  guardarEmpresaB2B,
  guardarBancoB2B,
  subirDocB2B,
  marcarDocsEnviadosB2B,
} from '../../service'
import type { DocsB2B, CuentaBancariaB2B } from '../../types'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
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
      disabled={!onClick}
      style={{
        padding: '6px 14px', borderRadius: 20, fontSize: 10, fontWeight: 700,
        whiteSpace: 'nowrap', cursor: !onClick ? 'default' : 'pointer',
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
  const { empresa: tieneEmpresaRegistrada, docs: tieneDocs, banco: tieneBanco, contrato: tieneContrato } = pasosEmpresa(usuario?.empresa)

  type DrawerId = 'empresa' | 'docs' | 'banco' | 'contrato' | null
  const [drawer, setDrawer] = useState<DrawerId>(null)
  const siguiente: DrawerId = !tieneEmpresaRegistrada ? 'empresa' : !tieneDocs ? 'docs' : !tieneBanco ? 'banco' : 'contrato'
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // Empresa
  const [empresaRucLocal, setEmpresaRucLocal] = useState(ruc)
  const [empresaRazonLocal, setEmpresaRazonLocal] = useState(razonSocial)
  const [empresaDirFiscal, setEmpresaDirFiscal] = useState('')
  const rucSunat = useRucSunat(empresaRucLocal, {
    prefijos: ['10', '20'], guardado: razonSocial ? ruc : null,
    onDatos: d => { setEmpresaRazonLocal(d.razonSocial); setEmpresaDirFiscal(d.direccion) },
  })
  const empresaLista = empresaRucLocal.length === 11 && !rucSunat.bloquea && empresaRazonLocal.trim().length >= 3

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

  async function handleGuardarEmpresa() {
    if (!uid || !empresaLista) return
    setGuardando(true); setErrorMsg('')
    try {
      await guardarEmpresaB2B(uid, {
        ruc: empresaRucLocal, razonSocial: empresaRazonLocal.trim(), dirFiscal: empresaDirFiscal,
        ...(rucSunat.estado === 'vacio' ? {} : { razonSocialManual: rucSunat.estado === 'manual' }),
      })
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
      const campos: (keyof DocsB2B)[] = ['fichaSunatUrl', 'poderNotarialUrl']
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
            inputMode="numeric"
            onChange={e => setEmpresaRucLocal(e.target.value.replace(/\D/g, '').slice(0, 11))}
            style={{ width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: 9, border: `1px solid ${rucSunat.estado === 'ok' ? 'rgba(37,211,102,.5)' : rucSunat.estado === 'error' ? '#c85046' : 'var(--tw-border)'}`, background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 16, fontWeight: 700, fontFamily: 'Montserrat, sans-serif' }}
          />
          <AvisoRuc estado={rucSunat.estado} mensaje={rucSunat.mensaje || 'Escribe los 11 dígitos y completamos tus datos con SUNAT'} />
        </div>
        <div style={{ marginBottom: 24 }}>
          <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>
            Razón Social <span style={{ color: 'var(--tw-terra)' }}>*</span>
          </label>
          <input
            type="text"
            placeholder="Ej. Café Luna S.R.L."
            value={empresaRazonLocal}
            readOnly={rucSunat.estado === 'ok'}
            onChange={e => setEmpresaRazonLocal(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif' }}
          />
        </div>
        {errorMsg && <div style={{ fontSize: 11, color: '#e05555', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>{errorMsg}</div>}
        <button
          onClick={handleGuardarEmpresa}
          disabled={guardando || !empresaLista}
          style={{ width: '100%', padding: '13px 0', borderRadius: 11, border: 'none', background: !empresaLista ? 'var(--tw-border)' : 'var(--tw-terra)', color: '#fff', fontSize: 16, fontWeight: 700, cursor: !empresaLista ? 'default' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}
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
        <a href="https://wa.me/51905933391" target="_blank" rel="noopener noreferrer"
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
      <DrawerDerecha open={drawer === 'contrato'} onClose={() => setDrawer(null)} titulo="🤝 Contrato de comprador">
        <PanelContrato
          uid={uid}
          empresa={usuario?.empresa}
          onRegistrarEmpresa={() => setDrawer('empresa')}
          onFirmado={async () => { await recargar(); toast('Contrato firmado', 'ok') }}
        />
      </DrawerDerecha>

      {/* Banner principal — igual que .banner-b2b del mockup */}
      {/* todoCompleto: documentación enviada, esperando aprobación del equipo */}
      {(() => {
        const aviso = avisoEmpresa(usuario?.empresa)
        if (!aviso) return null
        const todoCompleto = aviso.revision
        return (
          <div style={{
            background: todoCompleto
              ? 'rgba(232,184,75,.1)'
              : 'rgba(201,110,75,.08)',
            border: `1px solid ${todoCompleto ? 'rgba(232,184,75,.4)' : 'rgba(201,110,75,.35)'}`,
            borderRadius: 16, padding: '18px 20px', marginBottom: 24,
            display: 'flex', gap: 14, alignItems: 'center',
          }}>
            <span style={{ fontSize: 28, flexShrink: 0 }}>{aviso.ico}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: todoCompleto ? '#c9a060' : 'var(--tw-terra)', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>
                {aviso.titulo}
              </div>
              {razonSocial && ruc && (
                <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>
                  {razonSocial} · RUC {ruc}
                </div>
              )}
              <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginBottom: todoCompleto ? 0 : 12, fontFamily: 'Montserrat, sans-serif' }}>
                {aviso.texto}
              </div>
              {!todoCompleto && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    onClick={() => setDrawer(siguiente)}
                    style={{ padding: '11px 20px', borderRadius: 11, background: 'var(--tw-terra)', border: 'none', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    Continuar con el paso que falta →
                  </button>
                  <a
                    href="https://wa.me/51905933391?text=Hola,%20quiero%20información%20sobre%20el%20portal%20B2B%20de%20TunayWasi"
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
        desc="RUC y razón social"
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
        label="Contrato de comprador"
        desc={tieneContrato ? `Firmado por ${usuario?.empresa?.contrato?.nombre} · ${fechaFirma(usuario?.empresa)}` : 'Lo lees y lo firmas aquí mismo'}
        accion={tieneContrato ? 'Ver →' : 'Firmar →'}
        onClick={() => setDrawer('contrato')}
      />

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
