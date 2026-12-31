import React, { useState, useRef } from 'react'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { navigate } from '@/router'
import { db } from '@/shared/firebase'
import { etiquetaFormato, kgDeFormato, MAX_PESO_KG, MAX_PESOS, normalizarFormato, pesoValido, precioDeFormato } from '../../pesos'
import { useOpcionesLote } from '../../opcionesLote'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { esCafeProcesado, type NivelTuesteONE, type ProductoONE, type ProcesoONE, type StatusProductoONE, type TipoCafeONE } from '../../types'
import { subirFotoPublica } from '../../imagenes'
import { HabilitarTostadoDrawer } from './_shared/HabilitarTostadoDrawer'
import { useFeatures } from '../../features'
import { Ayuda } from '../../components/Ayuda'
import { editarLote } from '../../service'
import { cambiosDelLote, camposPorRevisar } from './_shared/edicionLote'

// ─── Estilos ──────────────────────────────────────────────────────────────────

const fi: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box',
  padding: '8px 10px', borderRadius: 8,
  border: '1px solid var(--tw-border)',
  background: 'var(--tw-bg)', color: 'var(--tw-text)',
  fontSize: 16, fontWeight: 600, fontFamily: 'Montserrat, sans-serif',
  outline: 'none',
}
const fl: React.CSSProperties = {
  fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)',
  textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5,
}
const fs: React.CSSProperties = { marginBottom: 14 }
const rCard: React.CSSProperties = {
  background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
  borderRadius: 11, padding: '14px 16px', marginBottom: 12,
}
const rCardTitle: React.CSSProperties = {
  fontSize: 11, fontWeight: 700, color: 'var(--tw-text)',
  textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12,
}

// ─── Chip genérico ────────────────────────────────────────────────────────────

function Chip({ label, selected, onToggle, sage }: { label: string; selected: boolean; onToggle: () => void; sage?: boolean }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{
        padding: '5px 11px', borderRadius: 20, fontSize: 11, fontWeight: 600,
        cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
        border: selected
          ? (sage ? '1px solid var(--tw-sage)' : '1px solid var(--tw-terra)')
          : '1px solid var(--tw-border)',
        background: selected
          ? (sage ? 'rgba(143,175,138,.15)' : 'rgba(201,110,75,.12)')
          : 'transparent',
        color: selected
          ? (sage ? 'var(--tw-sage)' : 'var(--tw-terra)')
          : 'var(--tw-text-muted)',
        transition: 'all .15s',
      }}
    >
      {label}
    </button>
  )
}

// ─── Toggle switch ────────────────────────────────────────────────────────────

function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', cursor: 'pointer', flexShrink: 0 }}>
      <input type="checkbox" checked={on} onChange={onToggle} style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }} />
      <div style={{
        width: 36, height: 20, borderRadius: 10,
        background: on ? 'var(--tw-sage)' : 'var(--tw-border)',
        position: 'relative', transition: 'background .2s',
      }}>
        <div style={{
          position: 'absolute', top: 2, left: on ? 18 : 2,
          width: 16, height: 16, borderRadius: '50%', background: '#fff',
          transition: 'left .2s', boxShadow: '0 1px 3px rgba(0,0,0,.3)',
        }} />
      </div>
    </label>
  )
}

// ─── Formulario interior ──────────────────────────────────────────────────────

/** Datos que el formulario guarda y que el tipo base no declara. */
type LoteGuardado = ProductoONE & {
  densidad?: number; humedad?: number | string; densidadGrL?: number; humedadPct?: number; criba?: string; pedidoMin?: number; modalidadVenta?: string
  formatosEmpacado?: { peso: string; precioUnd: number }[]
  empaque?: { tipo?: string; vacioVerde?: boolean; valvula?: boolean; cierre?: boolean; vencimiento?: string | null; personalizacion?: string; fechaImpresa?: boolean }
  muestras?: { on?: boolean; costo?: string; precio?: number; peso?: string; stock?: number }
}
const tipoDelFormulario = (t?: string): TipoCafeONE =>
  !t || t.includes('verde') ? 'cafe_verde' : t.includes('molido') ? 'tostado_molido' : 'tostado_grano'
const texto = (v: unknown) => (v === undefined || v === null ? '' : String(v))

/** Crea un lote o, si recibe `lote`, lo edita. */
const AgregarLoteForm: React.FC<{ lote?: ProductoONE }> = ({ lote }) => {
  const l = lote as LoteGuardado | undefined
  const emp = l?.empaque
  const opciones = useOpcionesLote()
  const { caficultor, caficultorId, estadoKyc, estadoCuenta, perfilFiscal, loading: _loading, toast, isDemo, setProductos } = useCaficultorContext()
  const enRevision = estadoKyc !== 'ACTIVO'

  // Campos principales
  const [tipoCafe, setTipoCafe] = useState<TipoCafeONE>(l ? tipoDelFormulario(l.tipoCafe ?? l.presentacion) : 'cafe_verde')

  // TRIB-01: tostado (TYPE_B) y molido (TYPE_C) exigen RUC propio + Registro Sanitario DIGESA aprobados.
  // Sin aprobación el lote se guarda como borrador; solo se bloquea publicarlo.
  const [habilitarAbierto, setHabilitarAbierto] = useState(false)
  const statusTostado = perfilFiscal?.tostadoValidationStatus ?? null
  const bloqueoTostado = esCafeProcesado(tipoCafe) && statusTostado !== 'APPROVED'
  const soloBorrador = enRevision || bloqueoTostado
  const [nombre, setNombre] = useState(l?.nombre ?? '')
  const [variedad, setVariedad] = useState<string>(l?.variedad ?? '')
  const [otraVariedad, setOtraVariedad] = useState(false)
  const [proceso, setProceso] = useState<ProcesoONE | ''>(l?.proceso ?? '')
  const [tueste, setTueste] = useState<NivelTuesteONE | ''>(l?.nivelTueste ?? '')
  const [cosecha, setCosecha] = useState(texto(l?.cosecha))
  const [notas, setNotas] = useState<string[]>(l?.notasSabor ?? [])
  const [descripcion, setDescripcion] = useState(l?.descripcion ?? '')
  // Fotos reales
  const [fotos, setFotos] = useState<{ file?: File; url?: string; preview: string }[]>(() => (l?.fotos ?? []).map(u => ({ url: u, preview: u })))
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Precio y stock
  const [precioKg, setPrecioKg] = useState(l?.precioBaseKgCents ? String(l.precioBaseKgCents / 100) : '')
  const [stock, setStock] = useState(texto(l?.kgDisponibles))
  const [precioModoElegido, setPrecioModo] = useState<'fijo' | 'negociable'>(l?.pricingMode === 'NEGOTIABLE' ? 'negociable' : 'fijo')
  // Interruptores: sin cotizaciones no hay precio negociable; sin muestras no se ofrecen muestras.
  const features = useFeatures()
  const precioModo = features.cotizaciones ? precioModoElegido : 'fijo'

  // Estado del lote — lo determina el flujo (KYC + fotos), no el caficultor
  // DRAFT (borrador) → KYC pendiente o < 2 fotos
  // PENDING_REVIEW (en_revision) → KYC activo + ≥ 2 fotos

  // Presentaciones (solo tostado_grano a granel)
  const [presentaciones, setPresentaciones] = useState<string[]>(l?.formatosDisponibles ?? [])
  const [presInput, setPresInput] = useState('')

  // Café verde
  const [humedad, setHumedad] = useState(texto(l?.humedad ?? l?.humedadPct).replace('%', ''))
  const [densidad, setDensidad] = useState(texto(l?.densidad ?? l?.densidadGrL))
  const [criba, setCriba] = useState(texto(l?.criba))
  const [pedidoMin, setPedidoMin] = useState(texto(l?.pedidoMin))

  // Modalidad de venta (solo tostados — verde siempre es granel)
  const [modalidadVenta, setModalidadVenta] = useState<'granel' | 'empacado'>(l?.modalidadVenta === 'empacado' ? 'empacado' : 'granel')

  // Presentaciones empacado: precio por unidad
  const PRES_EMPACADO_ALL = ['100g', '250g', '500g', '1kg', '2kg'] as const
  type PresEmpacada = typeof PRES_EMPACADO_ALL[number]
  /** Precio de cada bolsa que ofrece, en soles. Las que no están, no se venden. */
  const [bolsas, setBolsas] = useState<Partial<Record<PresEmpacada, string>>>(
    () => Object.fromEntries((l?.formatosEmpacado ?? []).map(f => [f.peso, texto(f.precioUnd)]))
  )
  const bolsasActivas = PRES_EMPACADO_ALL.filter(p => bolsas[p] !== undefined)

  // Empaque y almacenamiento — verde
  const [empaqueSaco, setEmpaqueSaco] = useState<'' | 'grain-pro' | 'yute' | 'polipropileno' | 'otro'>((emp?.tipo as 'yute' | undefined) ?? '')
  /** Pesos en que se vende el verde: los define cada caficultor. */
  const [pesosVenta, setPesosVenta] = useState<number[]>(l?.pesosVentaKg ?? [])
  const [otroPeso, setOtroPeso] = useState('')
  const [empaqueVacioVerde, setEmpaqueVacioVerde] = useState(emp?.vacioVerde ?? false)

  // Empaque y almacenamiento — tostado
  const [empaqueBolsa, setEmpaqueBolsa] = useState<'' | 'kraft' | 'aluminio' | 'tela' | 'granel-sin-empaque'>((emp?.tipo as 'kraft' | undefined) ?? '')
  const [empaqueValvula, setEmpaqueValvula] = useState(emp?.valvula ?? false)
  const [empaqueCierre, setEmpaqueCierre] = useState(emp?.cierre ?? false)
  const [empaqueVencimiento, setEmpaqueVencimiento] = useState<'' | '1mes' | '3meses' | '6meses' | '12meses'>((emp?.vencimiento as '1mes' | undefined) ?? '')
  const [empaquePersonalizacion, setEmpaquePersonalizacion] = useState<'' | 'logo' | 'etiqueta' | 'sin-etiqueta'>((emp?.personalizacion as 'logo' | undefined) ?? '')
  const [empaqueFechaImpresa, setEmpaqueFechaImpresa] = useState(emp?.fechaImpresa ?? false)

  // Muestras B2B
  const [muestrasOn, setMuestrasOn] = useState(l?.muestras?.on ?? false)
  const [costoMuestra, setCostoMuestra] = useState<'' | 'gratis' | 'pagada'>(l?.muestras?.costo ?? '')
  const [pesoMuestra, setPesoMuestra] = useState(l?.muestras?.peso ?? '')
  const [precioCuMuestra, setPrecioCuMuestra] = useState(l?.muestras?.precio ? String(l.muestras.precio) : '')
  const [stockMuestras, setStockMuestras] = useState(l?.muestras?.stock !== undefined ? String(l.muestras.stock) : '')

  const [guardando, setGuardando] = useState(false)
  const [subiendo, setSubiendo] = useState(0) // índice foto actual subiendo (1-based, 0 = no subiendo)

  const esVerde = tipoCafe === 'cafe_verde'
  const esTostadoMolido = tipoCafe === 'tostado_molido'
  const esTostado = !esVerde
  const esEmpacado = esTostado && modalidadVenta === 'empacado'
  const precioKgNum = parseFloat(precioKg) || 0
  const stockNum = parseFloat(stock) || 0
  const valorLote = precioKgNum * stockNum
  const fotosCount = fotos.length

  function addFotos(files: FileList | null) {
    if (!files) return
    const nuevas = Array.from(files).slice(0, 5 - fotos.length)
    const items = nuevas.map(f => ({ file: f, preview: URL.createObjectURL(f) }))
    setFotos(prev => [...prev, ...items].slice(0, 5))
  }

  function removeFoto(idx: number) {
    setFotos(prev => {
      if (prev[idx].file) URL.revokeObjectURL(prev[idx].preview)
      return prev.filter((_, i) => i !== idx)
    })
  }

  function agregarPeso() {
    const kg = Number(otroPeso)
    if (!pesoValido(kg)) { toast(`Escribe un peso entero de 1 a ${MAX_PESO_KG} kg`, 'error'); return }
    if (!pesosVenta.includes(kg)) {
      if (pesosVenta.length >= MAX_PESOS) { toast(`Puedes ofrecer hasta ${MAX_PESOS} pesos`, 'error'); return }
      setPesosVenta(prev => [...prev, kg].sort((a, b) => a - b))
    }
    setOtroPeso('')
  }

  function togglePeso(kg: number) {
    if (!pesosVenta.includes(kg) && pesosVenta.length >= MAX_PESOS) { toast(`Puedes ofrecer hasta ${MAX_PESOS} pesos`, 'error'); return }
    setPesosVenta(prev => prev.includes(kg) ? prev.filter(x => x !== kg) : [...prev, kg].sort((a, b) => a - b))
  }

  function toggleNota(n: string) {
    setNotas(prev => prev.includes(n) ? prev.filter(x => x !== n) : [...prev, n])
  }

  function togglePresentacion(p: string) {
    setPresentaciones(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])
  }

  function addPresentacion() {
    const v = normalizarFormato(presInput)
    if (!v) { toast('Escribe el tamaño con su medida, por ejemplo 250 g o 2 kg', 'error'); return }
    if (!presentaciones.includes(v)) togglePresentacion(v)
    setPresInput('')
  }

  /** Lo que el formulario guarda. No incluye el estado: lo decide el flujo (KYC, fotos y TRIB-01). */
  function datosDelFormulario(urlsFotos: string[]): Record<string, unknown> {
    const preciosBolsas = bolsasActivas.map(p => ({ peso: p, precioUnd: parseFloat(bolsas[p]!) || 0 }))
    // Empacado: la referencia por kilo es la de su bolsa más conveniente; se cobra el precio de cada bolsa
    const precioBaseKgCents = esEmpacado
      ? Math.min(...preciosBolsas.filter(b => b.precioUnd > 0).map(b => precioDeFormato({ precioBaseKgCents: 0, modalidadVenta: 'empacado', formatosEmpacado: [b] }, b.peso) / kgDeFormato(b.peso)!), Infinity)
      : Math.round(precioKgNum * 100)
    const docData: Record<string, unknown> = {
      caficultorId,
      caficultorNombre: caficultor?.nombre ?? '',
      caficultorRegion: caficultor?.region ?? '',
      nombre: nombre.trim(),
      variedad: variedad.trim(),
      proceso,
      tipoCafe,
      cosecha,
      notasSabor: notas,
      descripcion: descripcion.trim(),
      precioBaseKgCents: Number.isFinite(precioBaseKgCents) ? Math.round(precioBaseKgCents) : 0,
      kgDisponibles: stockNum,
      pricingMode: precioModo === 'negociable' ? 'NEGOTIABLE' : 'FIXED',
      fotos: urlsFotos,
      foto: urlsFotos[0] ?? '',
      presentacion: esTostadoMolido ? 'tostado_molido' : 'tostado_grano',
      altitudMsnm: caficultor ? (caficultor as CaficultorONEWithAltitud).altitudMsnm ?? 0 : 0,
      costos: { precioVerdeKgCents: 0, costoTuesteKgCents: 0, costoBolsaUndCents: 0, margenPct: 0 },
      notaReferencial: '',
    }

    if (esTostado && tueste) docData.nivelTueste = tueste

    if (!esVerde && !esEmpacado) {
      docData.formatosDisponibles = presentaciones
    }

    if (esEmpacado) {
      docData.modalidadVenta = 'empacado'
      docData.formatosEmpacado = preciosBolsas
    } else {
      docData.modalidadVenta = 'granel'
    }

    // Empaque y almacenamiento
    if (esVerde) {
      docData.empaque = {
        tipo: empaqueSaco,
        pesoSaco: pesosVenta.length ? `${Math.max(...pesosVenta)}kg` : null,
        vacioVerde: empaqueVacioVerde,
      }
    } else {
      docData.empaque = {
        tipo: empaqueBolsa,
        valvula: empaqueBolsa !== 'granel-sin-empaque' ? empaqueValvula : false,
        cierre: empaqueBolsa !== 'granel-sin-empaque' ? empaqueCierre : false,
        vencimiento: empaqueBolsa !== 'granel-sin-empaque' && empaqueVencimiento ? empaqueVencimiento : null,
        ...(esEmpacado ? { personalizacion: empaquePersonalizacion, fechaImpresa: empaqueFechaImpresa } : {}),
      }
    }

    if (esVerde) {
      docData.pesosVentaKg = pesosVenta
      docData.humedad = parseFloat(humedad) || null
      docData.densidad = parseFloat(densidad) || null
      docData.criba = criba
      docData.pedidoMin = parseFloat(pedidoMin) || null
    }

    if (features.muestras && !muestrasOn && lote) docData.muestras = { on: false }
    if (muestrasOn && features.muestras) {
      docData.muestras = {
        on: true,
        costo: costoMuestra,
        precio: costoMuestra === 'pagada' ? parseFloat(precioCuMuestra) || 0 : 0,
        peso: pesoMuestra,
        stock: parseInt(stockMuestras) || 0,
      }
    }
    return docData
  }

  // Edición: se compara con lo que daba el formulario al abrirse
  const alAbrir = useRef<Record<string, unknown> | null>(null)
  const datosAhora = lote ? datosDelFormulario(fotos.map(f => f.url ?? f.preview)) : null
  if (datosAhora && !alAbrir.current) alAbrir.current = datosAhora
  const cambios = lote && datosAhora ? cambiosDelLote(alAbrir.current!, datosAhora, lote as unknown as Record<string, unknown>) : {}
  const hayCambios = Object.keys(cambios).length > 0
  const porRevisar = lote ? camposPorRevisar(cambios, alAbrir.current!).length > 0 : false
  /** Ya pasó revisión: está o estuvo a la venta. */
  const publicado = !!lote && ['activo', 'agotado', 'pausado'].includes(lote.status)
  const volver = lote ? `/mis-lotes/${lote.id}` : '/mis-lotes'

  async function guardar(publicar: boolean) {
    const saldraALaVenta = publicado || (publicar && !soloBorrador)
    if (!nombre.trim()) { toast('Escribe un nombre para el lote', 'error'); return }
    if (saldraALaVenta) {
      if (!variedad.trim()) { toast('Elige la variedad', 'error'); return }
      if (!proceso) { toast('Elige el proceso', 'error'); return }
      if (esVerde && pesosVenta.length === 0) { toast('Elige al menos un peso de venta', 'error'); return }
      if (esTostado && !esEmpacado && presentaciones.length === 0) { toast('Elige en qué tamaños lo vendes', 'error'); return }
      if (esEmpacado && (bolsasActivas.length === 0 || bolsasActivas.some(p => !(parseFloat(bolsas[p]!) > 0)))) { toast('Elige tus bolsas y escribe el precio de cada una', 'error'); return }
    }
    if (features.muestras && muestrasOn && (!costoMuestra || !pesoMuestra || !(parseInt(stockMuestras) >= 0) || (costoMuestra === 'pagada' && !(parseFloat(precioCuMuestra) > 0)))) {
      toast('Completa los datos de la muestra', 'error'); return
    }
    if (saldraALaVenta && !esEmpacado && precioKgNum <= 0) { toast('Escribe el precio por kg', 'error'); return }
    if (saldraALaVenta && (stockNum < 0 || (!publicado && stockNum <= 0))) { toast('Escribe los kg disponibles', 'error'); return }
    if (fotos.length < 2 && saldraALaVenta && (!publicado || 'fotos' in cambios)) { toast('Sube al menos 2 fotos', 'error'); return }

    setGuardando(true)
    try {
      // Subir a Cloudinary solo las fotos nuevas
      const urlsFotos: string[] = []
      for (let i = 0; i < fotos.length; i++) {
        const { file, url, preview } = fotos[i]
        if (!file) { urlsFotos.push(url ?? preview); continue }
        if (lote && isDemo) { urlsFotos.push(preview); continue }
        setSubiendo(i + 1)
        urlsFotos.push(await subirFotoPublica(file, `one_productos/${caficultorId}`))
      }
      setSubiendo(0)

      const datos = datosDelFormulario(urlsFotos)

      if (lote) {
        const nuevos = cambiosDelLote(alAbrir.current!, datos, lote as unknown as Record<string, unknown>)
        const destino = publicado ? (porRevisar ? 'revision' : 'venta') : (publicar && !soloBorrador ? 'revision' : 'borrador')
        const guardado = await editarLote(lote, nuevos, destino, isDemo)
        setProductos(prev => prev.map(p => (p.id === lote.id ? { ...p, ...guardado } : p)))
        toast(destino === 'revision' ? 'Enviado a revisión ✓' : destino === 'borrador' ? 'Borrador guardado ✓' : 'Cambios guardados ✓', 'ok')
        navigate(volver)
        return
      }

      const statusFinal: StatusProductoONE = soloBorrador ? 'borrador' : (publicar ? 'en_revision' : 'borrador')
      await addDoc(collection(db, 'one_productos'), {
        ...datos, kgReservados: 0, status: statusFinal, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      })
      toast(statusFinal === 'borrador' ? 'Borrador guardado ✓' : 'Enviado a revisión ✓', 'ok')
      navigate('/mis-lotes')
    } catch (e) {
      console.error(e)
      toast(e instanceof Error && e.name === 'LoteNoEditable' ? e.message : 'Error al guardar. Inténtalo de nuevo.', 'error')
    } finally {
      setGuardando(false)
      setSubiendo(0)
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  const notasBase = esVerde ? opciones.notasVerde : opciones.notasTostado
  const escribeVariedad = otraVariedad || (!!variedad && !opciones.variedades.includes(variedad))
  const notasChips = [...notasBase, ...(l?.notasSabor ?? []).filter(n => !notasBase.includes(n))]

  return (
    <div style={{ maxWidth: 980 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 24 }}>
        <button
          type="button"
          onClick={() => navigate(volver)}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--tw-text-muted)', fontSize: 13, fontWeight: 600,
            fontFamily: 'Montserrat, sans-serif', padding: 0, whiteSpace: 'nowrap',
          }}
        >
          {lote ? '← Volver al lote' : '← Mis Lotes'}
        </button>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
            {lote ? 'Editar lote' : 'Nuevo lote de café'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 2 }}>
            {publicado
              ? 'Precio, stock, pesos y muestras se guardan al instante. Lo demás pasa por revisión.'
              : enRevision
              ? 'Completa todos los campos para guardar como borrador'
              : 'Completa todos los campos y sube al menos 2 fotos para publicar'}
          </div>
        </div>
      </div>

      {/* Columnas desktop */}
      <div className="po-cols" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, alignItems: 'start' }}>
        {/* ── COLUMNA IZQUIERDA ── */}
        <div>
          {/* Fotos */}
          <div style={fs}>
            <div style={fl}>Fotos del producto <span style={{ color: 'var(--tw-terra)', fontWeight: 800 }}>{fotosCount}/5</span></div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              style={{ display: 'none' }}
              onChange={e => addFotos(e.target.files)}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              {fotos.map((f, i) => (
                <div
                  key={i}
                  style={{
                    width: 72, height: 72, borderRadius: 10, position: 'relative',
                    overflow: 'hidden', border: '1px solid var(--tw-terra)', flexShrink: 0,
                  }}
                >
                  <img
                    src={f.preview}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                  <button
                    type="button"
                    onClick={() => removeFoto(i)}
                    style={{
                      position: 'absolute', top: 2, right: 2,
                      width: 18, height: 18, borderRadius: '50%',
                      background: 'rgba(0,0,0,.55)', border: 'none',
                      color: '#fff', fontSize: 10, fontWeight: 800,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      lineHeight: 1, padding: 0,
                    }}
                  >✕</button>
                </div>
              ))}
              {fotosCount < 5 && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    width: 72, height: 72, borderRadius: 10, flexShrink: 0,
                    background: 'var(--tw-bg)', border: '1.5px dashed var(--tw-border)',
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    justifyContent: 'center', fontSize: 22, cursor: 'pointer',
                    color: 'var(--tw-text-muted)', gap: 2,
                  }}
                >
                  <span style={{ fontSize: 20, lineHeight: 1 }}>＋</span>
                  <span style={{ fontSize: 8, fontWeight: 700, color: 'var(--tw-text-muted)' }}>Foto</span>
                </div>
              )}
            </div>
            {fotosCount < 2
              ? <div style={{ fontSize: 10, color: 'var(--tw-terra)' }}>⚠ Faltan {2 - fotosCount} fotos · mínimo 2 requeridas</div>
              : <div style={{ fontSize: 10, color: 'var(--tw-sage)' }}>{fotosCount} foto{fotosCount > 1 ? 's' : ''} · JPG, PNG o WebP · máx. 5</div>
            }
          </div>

          {/* Tipo de café */}
          <div style={fs}>
            <div style={fl}>Tipo de café</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(['cafe_verde', 'tostado_grano', 'tostado_molido'] as TipoCafeONE[])
                .filter(t => !lote || t === tipoCafe)
                .map(t => (
                <Chip
                  key={t}
                  label={t === 'cafe_verde' ? '☕ Café verde' : t === 'tostado_grano' ? '🫘 Tostado en grano' : '🌟 Tostado molido'}
                  selected={tipoCafe === t}
                  onToggle={() => setTipoCafe(t)}
                  sage={t === 'cafe_verde'}
                />
              ))}
            </div>
            {bloqueoTostado && (
              <div role="status" style={{
                marginTop: 10, padding: '10px 12px', borderRadius: 9, fontSize: 11, lineHeight: 1.5,
                background: statusTostado === 'PENDING_REVIEW' ? 'rgba(232,184,75,.08)' : 'rgba(201,110,75,.06)',
                border: `1px solid ${statusTostado === 'PENDING_REVIEW' ? 'rgba(232,184,75,.35)' : 'rgba(201,110,75,.3)'}`,
                color: 'var(--tw-text)',
              }}>
                {statusTostado === 'PENDING_REVIEW' ? (
                  <>⏳ Tu RUC y Registro Sanitario están en revisión. Puedes guardar este lote como borrador; lo podrás publicar cuando estén aprobados.</>
                ) : (
                  <>
                    <div style={{ marginBottom: 8 }}>
                      🏷 Para vender café tostado o molido necesitas tu <strong>RUC propio (10 o 20)</strong> y tu <strong>Registro Sanitario DIGESA</strong>. Mientras tanto, este lote se guarda como borrador.
                      {statusTostado === 'REJECTED' && perfilFiscal?.habilitacionTostado?.motivoRechazo && (
                        <span style={{ display: 'block', color: '#c95a4b', marginTop: 4 }}>Por corregir: {perfilFiscal.habilitacionTostado.motivoRechazo}</span>
                      )}
                    </div>
                    <button type="button" onClick={() => setHabilitarAbierto(true)}
                      style={{ padding: '7px 12px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
                      Completar RUC y Registro Sanitario →
                    </button>
                  </>
                )}
              </div>
            )}
            {bloqueoTostado && <Ayuda k="tostado" />}
            <HabilitarTostadoDrawer open={habilitarAbierto} onClose={() => setHabilitarAbierto(false)} />
          </div>

          {/* ¿Cómo vendes este lote? — solo tostados */}
          {esTostado && (
            <div style={fs}>
              <div style={fl}>¿Cómo vendes este lote?</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <Chip
                  label="📦 A granel (kg)"
                  selected={modalidadVenta === 'granel'}
                  onToggle={() => setModalidadVenta('granel')}
                />
                <Chip
                  label="🏷️ Empacado con mi marca"
                  selected={modalidadVenta === 'empacado'}
                  onToggle={() => setModalidadVenta('empacado')}
                />
              </div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 7, lineHeight: 1.5 }}>
                {modalidadVenta === 'granel'
                  ? 'Vendes por kg sin empacar. El comprador puede ser una cafetería, tostadora o distribuidor.'
                  : 'Vendes bolsas terminadas con tu logo. El comprador elige la presentación del catálogo.'}
              </div>
            </div>
          )}

          {/* Nombre y variedad */}
          <div style={fs}>
            <div style={fl}>Nombre del lote</div>
            <input
              className="fi" style={{ ...fi, marginBottom: 10 }} type="text"
              placeholder="ej. Gesha Lavado — Finca Vista Hermosa"
              value={nombre} onChange={e => setNombre(e.target.value)}
            />
            <div style={fl}>Variedad</div>
            <select style={fi} aria-label="Variedad" value={escribeVariedad ? 'otra' : variedad}
              onChange={e => { const otra = e.target.value === 'otra'; setOtraVariedad(otra); setVariedad(otra ? '' : e.target.value) }}>
              <option value="">Elige la variedad</option>
              {opciones.variedades.map(v => <option key={v}>{v}</option>)}
              <option value="otra">Otra (escríbela)</option>
            </select>
            {escribeVariedad && (
              <input style={{ ...fi, marginTop: 8 }} type="text" aria-label="Escribe la variedad" placeholder="Escribe la variedad" value={variedad} onChange={e => setVariedad(e.target.value)} />
            )}
          </div>

          {/* Proceso */}
          <div style={fs}>
            <div style={fl}>Proceso</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(['lavado', 'natural', 'honey', 'anaerobico'] as ProcesoONE[]).map(p => (
                <Chip
                  key={p}
                  label={p === 'anaerobico' ? 'Anaeróbico' : p.charAt(0).toUpperCase() + p.slice(1)}
                  selected={proceso === p}
                  onToggle={() => setProceso(p)}
                />
              ))}
            </div>
            <Ayuda k="proceso" />
          </div>

          {/* Tueste — solo tostados */}
          {esTostado && (
            <div style={fs}>
              <div style={fl}>Tueste <span style={{ fontWeight: 400, color: 'var(--tw-text-muted)' }}>(opcional)</span></div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['claro', 'medio', 'oscuro'] as NivelTuesteONE[]).map(t => (
                  <Chip key={t} label={t.charAt(0).toUpperCase() + t.slice(1)} selected={tueste === t} onToggle={() => setTueste(tueste === t && !l?.nivelTueste ? '' : t)} />
                ))}
              </div>
            </div>
          )}

          {/* Banner + especificaciones café verde */}
          {esVerde && (
            <>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '8px 12px', borderRadius: 8, marginBottom: 12,
                background: 'rgba(100,149,237,.07)', border: '1px solid rgba(100,149,237,.2)',
                fontSize: 11, color: '#6495ED', fontWeight: 600,
              }}>
                <span>🫘</span>
                <span>Si mediste tu grano, escribe aquí los datos. Si no, déjalos vacíos.</span>
              </div>
              <div style={fs}>
                <div style={fl}>Datos del grano verde (opcional)</div>
                <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                  <div>
                    <div style={fl}>Humedad (%)</div>
                    <input style={fi} type="number" step="0.1" placeholder="Si la mediste" value={humedad} onChange={e => setHumedad(e.target.value)} />
                  </div>
                  <div>
                    <div style={fl}>Densidad (g/L)</div>
                    <input style={fi} type="number" placeholder="Si la mediste" value={densidad} onChange={e => setDensidad(e.target.value)} />
                  </div>
                  <div>
                    <div style={fl}>Tamaño del grano (malla)</div>
                    <input style={fi} type="text" placeholder="Si la mediste" value={criba} onChange={e => setCriba(e.target.value)} />
                  </div>
                  <div>
                    <div style={fl}>Pedido mínimo (kg)</div>
                    <input style={fi} type="number" placeholder="Escribe los kilos" value={pedidoMin} onChange={e => setPedidoMin(e.target.value)} />
                  </div>
                </div>
                <Ayuda k="grano" />
              </div>
            </>
          )}

          {/* Cosecha */}
          <div style={fs}>
            <div style={fl}>Cosecha</div>
            <input style={fi} type="text" placeholder="ej. mes y año" value={cosecha} onChange={e => setCosecha(e.target.value)} />
          </div>

          {/* Notas de sabor */}
          <div style={fs}>
            <div style={fl}>{esVerde ? 'Notas potenciales en taza' : 'Notas de sabor'}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              {notasChips.map(n => (
                <Chip key={n} label={n} selected={notas.includes(n)} onToggle={() => toggleNota(n)} />
              ))}
            </div>
            {notas.filter(n => !notasChips.includes(n)).length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {notas.filter(n => !notasChips.includes(n)).map(n => (
                  <span
                    key={n}
                    onClick={() => toggleNota(n)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: '3px 8px', borderRadius: 10,
                      background: 'rgba(201,110,75,.1)', border: '1px solid rgba(201,110,75,.2)',
                      color: 'var(--tw-terra)', fontSize: 10, fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    {n} ✕
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* ── Empaque y almacenamiento ── */}
          <div style={fs}>
            <div style={fl}>📦 Empaque y almacenamiento</div>

            {esVerde && (
              <>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 10, lineHeight: 1.5 }}>
                  El comprador (tostadora / empresa) necesita saber cómo viene el grano.
                </div>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>Tipo de saco</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                  {(['grain-pro', 'yute', 'polipropileno', 'otro'] as const).map(s => (
                    <Chip key={s} label={s === 'grain-pro' ? 'GrainPro' : s === 'polipropileno' ? 'Polipropileno' : s.charAt(0).toUpperCase() + s.slice(1)}
                      selected={empaqueSaco === s} onToggle={() => setEmpaqueSaco(s)} sage />
                  ))}
                </div>
                <div style={{ margin: '-8px 0 10px' }}><Ayuda k="saco" /></div>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>¿En qué pesos lo vendes?</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  {[...new Set([...opciones.pesosVerdeKg, ...pesosVenta])].sort((a, b) => a - b).map(kg => (
                    <Chip key={kg} label={`${kg} kg`} selected={pesosVenta.includes(kg)} onToggle={() => togglePeso(kg)} sage />
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 5, marginBottom: 6 }}>
                  <input style={{ ...fi, maxWidth: 150 }} type="number" min="1" max={MAX_PESO_KG} step="1" placeholder="Otro, ej. 45" aria-label="Otro peso en kg" value={otroPeso}
                    onChange={e => setOtroPeso(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); agregarPeso() } }} />
                  <button type="button" onClick={agregarPeso} style={{ padding: '0 14px', borderRadius: 7, border: '1px solid var(--tw-border)', background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Agregar</button>
                </div>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 12, lineHeight: 1.5 }}>
                  El comprador elige uno de estos pesos. El precio sale de tu precio por kg.
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={empaqueVacioVerde} onChange={() => setEmpaqueVacioVerde(v => !v)}
                    style={{ width: 13, height: 13, accentColor: 'var(--tw-sage)' }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>Sellado al vacío</span>
                </label>
              </>
            )}

            {!esVerde && (
              <>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>Tipo de empaque</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                  {(['kraft', 'aluminio', 'tela', 'granel-sin-empaque'] as const).map(b => (
                    <Chip key={b}
                      label={b === 'granel-sin-empaque' ? 'Sin empaque' : b === 'kraft' ? 'Bolsa kraft' : b === 'aluminio' ? 'Bolsa aluminio' : 'Bolsa tela'}
                      selected={empaqueBolsa === b} onToggle={() => setEmpaqueBolsa(b)} />
                  ))}
                </div>

                {empaqueBolsa !== 'granel-sin-empaque' && (
                  <>
                    <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
                        <input type="checkbox" checked={empaqueValvula} onChange={() => setEmpaqueValvula(v => !v)}
                          style={{ width: 13, height: 13, accentColor: 'var(--tw-terra)' }} />
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>Válvula</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
                        <input type="checkbox" checked={empaqueCierre} onChange={() => setEmpaqueCierre(v => !v)}
                          style={{ width: 13, height: 13, accentColor: 'var(--tw-terra)' }} />
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>Cierre hermético</span>
                      </label>
                    </div>
                    <div style={{ margin: '-8px 0 10px' }}><Ayuda k="valvula" /></div>
                    <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>Vencimiento desde tueste</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                      {(['1mes', '3meses', '6meses', '12meses'] as const).map(v => (
                        <Chip key={v} label={v === '1mes' ? '1 mes' : v === '3meses' ? '3 meses' : v === '6meses' ? '6 meses' : '12 meses'}
                          selected={empaqueVencimiento === v} onToggle={() => setEmpaqueVencimiento(v)} />
                      ))}
                    </div>

                    {esEmpacado && (
                      <>
                        <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>Personalización del empaque</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                          {(['logo', 'etiqueta', 'sin-etiqueta'] as const).map(p => (
                            <Chip key={p}
                              label={p === 'logo' ? 'Con logo' : p === 'etiqueta' ? 'Con etiqueta' : 'Sin etiqueta'}
                              selected={empaquePersonalizacion === p} onToggle={() => setEmpaquePersonalizacion(p)} />
                          ))}
                        </div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                          <input type="checkbox" checked={empaqueFechaImpresa} onChange={() => setEmpaqueFechaImpresa(v => !v)}
                            style={{ width: 13, height: 13, accentColor: 'var(--tw-terra)' }} />
                          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>Fecha de vencimiento impresa en bolsa</span>
                        </label>
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </div>

          {/* Descripción */}
          <div style={fs}>
            <div style={fl}>Descripción <span style={{ fontWeight: 400, color: 'var(--tw-text-muted)' }}>(opcional)</span></div>
            <textarea
              style={{ ...fi, resize: 'vertical' }}
              rows={3}
              placeholder="Describe el origen, proceso o características especiales del lote..."
              value={descripcion}
              onChange={e => setDescripcion(e.target.value)}
            />
          </div>
        </div>

        {/* ── COLUMNA DERECHA (sticky) ── */}
        <div style={{ position: 'sticky', top: 16 }}>
          {/* Precio y disponibilidad */}
          <div style={rCard}>
            <div style={rCardTitle}>Precio y disponibilidad</div>

            {esVerde && features.cotizaciones && (
              <>
                <div style={fl}>Modalidad de precio</div>
                <div style={{ display: 'flex', border: '1px solid var(--tw-border)', borderRadius: 9, overflow: 'hidden', marginBottom: 10 }}>
                  {(['fijo', 'negociable'] as const).map(m => (
                    <div
                      key={m}
                      onClick={() => setPrecioModo(m)}
                      style={{
                        flex: 1, textAlign: 'center', padding: '8px 4px',
                        fontSize: 10, fontWeight: 700, cursor: 'pointer',
                        background: precioModo === m ? 'var(--tw-terra)' : 'transparent',
                        color: precioModo === m ? '#fff' : 'var(--tw-text-muted)',
                        transition: 'all .15s',
                      }}
                    >
                      {m === 'fijo' ? 'Precio fijo' : 'Negociable'}
                    </div>
                  ))}
                </div>
                {precioModo === 'negociable' && (
                  <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 10, padding: '6px 8px', background: 'rgba(201,110,75,.06)', borderRadius: 6 }}>
                    Tu precio se publica igual. Los negocios verificados además pueden hacerte ofertas.
                  </div>
                )}
              </>
            )}

            {!esVerde && !esEmpacado && (
              <>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 6, padding: '6px 8px', marginBottom: 10 }}>
                  {esTostadoMolido ? 'Tostado y molido' : 'Tostado en grano'} · a granel — precio fijo por kg.
                </div>
                <div style={fl}>¿En qué tamaños lo vendes?</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 7 }}>
                  {[...new Set([...opciones.presentaciones, ...presentaciones])].map(p => (
                    <Chip key={p} label={etiquetaFormato(p)} selected={presentaciones.includes(p)} onToggle={() => togglePresentacion(p)} />
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 5, marginBottom: 12 }}>
                  <input
                    style={{ ...fi, fontSize: 16 }}
                    type="text"
                    placeholder="Otro, ej. 2 kg"
                    value={presInput}
                    onChange={e => setPresInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPresentacion() } }}
                  />
                  <button
                    type="button"
                    onClick={addPresentacion}
                    style={{
                      padding: '0 11px', height: 34, borderRadius: 7,
                      border: '1px solid var(--tw-border)', background: 'var(--tw-card)',
                      color: 'var(--tw-text)', fontSize: 11, fontWeight: 600,
                      cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'Montserrat, sans-serif',
                    }}
                  >
                    + Agregar
                  </button>
                </div>
              </>
            )}

            {/* Modo empacado: precio por presentación */}
            {esEmpacado && (
              <>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 6, padding: '6px 8px', marginBottom: 12 }}>
                  Empacado con tu marca — precio fijo por presentación. El comprador elige la presentación.
                </div>
                <div style={fl}>Presentaciones y precios</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                  {PRES_EMPACADO_ALL.map(p => {
                    const on = bolsas[p] !== undefined
                    return (
                      <div
                        key={p}
                        onClick={() => setBolsas(({ [p]: _, ...resto }) => on ? resto : { ...resto, [p]: '' })}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          padding: '8px 11px', borderRadius: 9, cursor: 'pointer',
                          border: on ? '1px solid var(--tw-terra)' : '1px solid var(--tw-border)',
                          background: on ? 'rgba(201,110,75,.06)' : 'transparent',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: on ? 'var(--tw-terra)' : 'var(--tw-text-muted)' }}>{p}</span>
                          {on && <span style={{ fontSize: 9, color: 'var(--tw-sage)' }}>✓ activa</span>}
                        </div>
                        {on ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} onClick={e => e.stopPropagation()}>
                            <span style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>S/</span>
                            <input
                              type="number" min="1"
                              value={bolsas[p]} placeholder="Precio" aria-label={`Precio de la bolsa de ${p}`}
                              onChange={e => setBolsas(prev => ({ ...prev, [p]: e.target.value }))}
                              style={{ ...fi, width: 84, padding: '4px 6px', fontSize: 16 }}
                            />
                          </div>
                        ) : (
                          <span style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>— no disponible</span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            )}

            {!esEmpacado && (
              <>
                <div style={fl}>Precio por kg (S/)</div>
                <input style={{ ...fi, marginBottom: 10 }} type="number" min="0" step="0.5" placeholder="Escribe tu precio" value={precioKg} onChange={e => setPrecioKg(e.target.value)} />
              </>
            )}
            <div style={fl}>Stock disponible (kg)</div>
            <input style={{ ...fi }} type="number" min="0" placeholder="Escribe los kilos" value={stock} onChange={e => setStock(e.target.value)} />

            {precioKgNum > 0 && stockNum > 0 && !esEmpacado && (
              <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 9, background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)' }}>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{esVerde ? 'Valor del lote (referencia)' : 'Valor del lote estimado'}</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--tw-terra)', fontFamily: 'Cormorant Garamond, serif', marginBottom: 2 }}>
                  S/ {valorLote.toLocaleString('es-PE', { maximumFractionDigits: 0 })}
                </div>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{stockNum} kg × S/ {precioKg}</div>
              </div>
            )}
          </div>

          {/* Estado del lote — read-only, el estado lo determina el flujo */}
          <div style={rCard}>
            <div style={rCardTitle}>Estado del lote</div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '5px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700,
              border: '1px solid',
              ...(soloBorrador
                ? { background: 'rgba(201,110,75,.08)', borderColor: 'rgba(201,110,75,.35)', color: 'var(--tw-terra)' }
                : { background: 'rgba(143,175,138,.12)', borderColor: 'var(--tw-sage)', color: 'var(--tw-sage)' }),
              marginBottom: 8,
            }}>
              {publicado ? (porRevisar ? '🔍 Pasará a revisión' : lote.status === 'pausado' ? '⏸ Sigue pausado' : '✓ Sigue a la venta') : soloBorrador ? '📋 Borrador' : '🔍 En revisión tras publicar'}
            </div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.5 }}>
              {publicado
                ? (porRevisar
                  ? 'Este cambio retirará temporalmente tu lote del catálogo para revisión (1–2 días hábiles).'
                  : 'Estos cambios no necesitan revisión.')
                : enRevision
                ? 'Tu cuenta está en revisión. El lote se guardará como borrador hasta que se apruebe tu identidad.'
                : bloqueoTostado
                ? 'El lote se guardará como borrador hasta que aprobemos tu RUC y Registro Sanitario DIGESA.'
                : 'Al publicar, el equipo TunayWasi revisará el lote antes de que sea visible en el catálogo (1–2 días hábiles).'}
            </div>
          </div>

          {/* Muestras B2B (interruptor muestras) */}
          {features.muestras && (
          <div style={rCard}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: muestrasOn ? 14 : 0 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 1 }}>🧪 Muestras para empresas (B2B)</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', lineHeight: 1.4 }}>Permite que tostadurías y cafeterías soliciten una muestra antes de comprar.</div>
              </div>
              <Toggle on={muestrasOn} onToggle={() => setMuestrasOn(v => !v)} />
            </div>

            {muestrasOn && (
              <div style={{ borderTop: '1px solid var(--tw-border)', paddingTop: 12 }}>
                <div style={fl}>Costo de la muestra</div>
                <div style={{ display: 'flex', border: '1px solid var(--tw-border)', borderRadius: 9, overflow: 'hidden', marginBottom: 10 }}>
                  {(['gratis', 'pagada'] as const).map(c => (
                    <div
                      key={c}
                      onClick={() => setCostoMuestra(c)}
                      style={{
                        flex: 1, textAlign: 'center', padding: '8px 4px',
                        fontSize: 10, fontWeight: 700, cursor: 'pointer',
                        background: costoMuestra === c ? (c === 'gratis' ? 'var(--tw-sage)' : 'var(--tw-terra)') : 'transparent',
                        color: costoMuestra === c ? (c === 'gratis' ? '#111' : '#fff') : 'var(--tw-text-muted)',
                        transition: 'all .15s',
                      }}
                    >
                      {c === 'gratis' ? 'Gratis' : 'Con costo'}
                    </div>
                  ))}
                </div>

                {costoMuestra === '' ? null : costoMuestra === 'gratis' ? (
                  <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', padding: '6px 8px', background: 'rgba(143,175,138,.06)', border: '1px solid rgba(143,175,138,.2)', borderRadius: 7, marginBottom: 12 }}>
                    El comprador cubre el envío. No pagas nada por la muestra.
                  </div>
                ) : (
                  <div style={{ marginBottom: 12 }}>
                    <div style={fl}>Precio por muestra (S/)</div>
                    <input style={fi} type="number" min="0" value={precioCuMuestra} onChange={e => setPrecioCuMuestra(e.target.value)} />
                  </div>
                )}

                <div style={fl}>Peso por muestra</div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                  {['200g', '300g', '500g'].map(p => (
                    <div
                      key={p}
                      onClick={() => setPesoMuestra(p)}
                      style={{
                        flex: 1, textAlign: 'center', padding: '7px 0', borderRadius: 9,
                        border: `1px solid ${pesoMuestra === p ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
                        background: pesoMuestra === p ? 'rgba(201,110,75,.08)' : 'transparent',
                        fontSize: 11, fontWeight: 700,
                        color: pesoMuestra === p ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
                        cursor: 'pointer', transition: 'all .15s',
                      }}
                    >
                      {p}
                    </div>
                  ))}
                </div>

                <div style={fl}>¿Cuántas muestras tienes listas?</div>
                <input style={fi} type="number" min="1" value={stockMuestras} onChange={e => setStockMuestras(e.target.value)} />
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 5, lineHeight: 1.4 }}>
                  Cuando llegue a 0, el botón «Pedir muestra» se ocultará del catálogo
                </div>
              </div>
            )}
          </div>
          )}

          {/* Botón publicar / guardar */}
          {publicado ? (
            <button
              type="button"
              onClick={() => guardar(true)}
              disabled={guardando || !hayCambios}
              style={{
                width: '100%', padding: '12px', borderRadius: 9, border: 'none',
                background: hayCambios ? 'var(--tw-terra)' : 'var(--tw-border)',
                color: hayCambios ? '#fff' : 'var(--tw-text-muted)',
                fontSize: 13, fontWeight: 800, cursor: guardando || !hayCambios ? 'not-allowed' : 'pointer',
                fontFamily: 'Montserrat, sans-serif', opacity: guardando ? .7 : 1,
              }}
            >
              {guardando ? (subiendo > 0 ? `Subiendo foto ${subiendo}/${fotosCount}...` : 'Guardando...')
                : !hayCambios ? 'Sin cambios por guardar' : porRevisar ? '📋 Guardar y enviar a revisión' : '💾 Guardar cambios'}
            </button>
          ) : soloBorrador ? (
            <div>
              <div style={{
                display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 13px',
                borderRadius: 9, background: 'rgba(234,179,8,.06)', border: '1px solid rgba(234,179,8,.25)', marginBottom: 12,
              }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>⚠️</span>
                <div style={{ fontSize: 11, color: '#ca8a04', lineHeight: 1.5 }}>
                  {enRevision
                    ? estadoCuenta === 'EN_REVISION'
                      ? 'Tu cuenta está en revisión. Puedes guardar tu lote como borrador y publicarlo cuando la aprobemos.'
                      : 'Te faltan datos. Puedes guardar tu lote como borrador; para publicarlo, completa los 3 pasos de Inicio y espera la aprobación.'
                    : 'Puedes guardar este lote como borrador. Podrás enviarlo a revisión cuando aprobemos tu RUC y Registro Sanitario DIGESA.'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => guardar(false)}
                disabled={guardando}
                style={{
                  width: '100%', padding: '12px', borderRadius: 9, border: 'none',
                  background: 'var(--tw-terra)', color: '#fff',
                  fontSize: 13, fontWeight: 800, cursor: guardando ? 'not-allowed' : 'pointer',
                  fontFamily: 'Montserrat, sans-serif', marginBottom: 6,
                  opacity: guardando ? .7 : 1,
                }}
              >
                {guardando ? (subiendo > 0 ? `Subiendo foto ${subiendo}/${fotosCount}...` : 'Guardando...') : '💾 Guardar lote en borrador'}
              </button>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', textAlign: 'center' }}>{enRevision ? 'Lo encontrarás en Mis lotes como borrador' : 'Lo encontrarás en Mis lotes como borrador'}</div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => guardar(true)}
                disabled={guardando || fotosCount < 2}
                style={{
                  width: '100%', padding: '12px', borderRadius: 9, border: 'none',
                  background: fotosCount >= 2 ? 'var(--tw-terra)' : 'var(--tw-border)',
                  color: fotosCount >= 2 ? '#fff' : 'var(--tw-text-muted)',
                  fontSize: 13, fontWeight: 800,
                  cursor: (guardando || fotosCount < 2) ? 'not-allowed' : 'pointer',
                  fontFamily: 'Montserrat, sans-serif', marginBottom: 6,
                  opacity: guardando ? .7 : 1,
                }}
              >
                {guardando ? (subiendo > 0 ? `Subiendo foto ${subiendo}/${fotosCount}...` : 'Enviando a revisión...') : '📋 Enviar a revisión'}
              </button>
              {fotosCount < 2
                ? <div style={{ fontSize: 10, color: 'var(--tw-terra)', textAlign: 'center' }}>⚠ Faltan {2 - fotosCount} fotos obligatorias</div>
                : <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', textAlign: 'center' }}>Nuestro equipo revisará el lote en 1–2 días hábiles · te notificamos el resultado</div>
              }
              <button
                type="button"
                onClick={() => guardar(false)}
                disabled={guardando}
                style={{
                  width: '100%', marginTop: 8, padding: '8px', borderRadius: 9,
                  border: '1px solid var(--tw-border)', background: 'transparent',
                  color: 'var(--tw-text-muted)', fontSize: 11, fontWeight: 700,
                  cursor: guardando ? 'not-allowed' : 'pointer',
                  fontFamily: 'Montserrat, sans-serif',
                }}
              >
                💾 Guardar como borrador
              </button>
            </div>
          )}
        </div>
      </div>

    </div>
  )
}

// helper de tipo para acceder a altitudMsnm sin agregar el campo al tipo base
interface CaficultorONEWithAltitud { altitudMsnm?: number }

// ─── Componente principal ─────────────────────────────────────────────────────

interface Props {
  caficultorId: string
  /** Lote a editar; sin él se crea uno nuevo. */
  productoId?: string
  isDemo?: boolean
}

/** Espera al lote y abre el formulario con sus datos. En revisión no se edita. */
const EditarLote: React.FC<{ productoId: string }> = ({ productoId }) => {
  const { productos, loading } = useCaficultorContext()
  const [lote, setLote] = useState<ProductoONE | null>(null)
  const actual = productos.find(p => p.id === productoId)
  // Se queda con el lote del momento en que se abrió: así guardar no reinicia el formulario
  if (!lote && !loading && actual) setLote(actual)
  if (lote && lote.status !== 'en_revision') return <AgregarLoteForm lote={lote} />
  return (
    <div style={{ padding: '48px 20px', textAlign: 'center', fontSize: 14, color: 'var(--tw-text)' }}>
      {loading ? 'Cargando...' : lote ? 'Tu lote está en revisión. Podrás editarlo cuando terminemos.' : 'Lote no encontrado'}
      {!loading && (
        <div style={{ marginTop: 14 }}>
          <button type="button" onClick={() => navigate('/mis-lotes')} style={{ padding: '9px 16px', borderRadius: 9, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>← Volver a Mis Lotes</button>
        </div>
      )}
    </div>
  )
}

const CafAgregarLote: React.FC<Props> = ({ caficultorId, productoId, isDemo = false }) => (
  <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="productos" slim={!productoId}>
    {productoId ? <EditarLote key={productoId} productoId={productoId} /> : <AgregarLoteForm />}
  </CafLayout>
)

export default CafAgregarLote
