import React, { useState, useRef } from 'react'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { navigate } from '@/router'
import { db } from '@/shared/firebase'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import type { ProcesoONE, StatusProductoONE, TipoCafeONE } from '../../types'

// ─── Constantes ───────────────────────────────────────────────────────────────

const VARIEDADES = ['Gesha', 'Geisha', 'Typica', 'Bourbon', 'Caturra', 'Pacamara', 'SL28', 'Mundo Novo', 'Otro']

const NOTAS_TOSTADO = ['Durazno', 'Panela', 'Chocolate', 'Floral', 'Cítrico', 'Caramelo', 'Nuez', 'Vainilla', 'Fresa', 'Miel']
const NOTAS_VERDE   = ['Herbáceo', 'Floral', 'Cítrico', 'Tropical', 'Caña dulce', 'Nuez verde', 'Almendrado', 'Terroso']

const PRESENTACIONES_DEFAULT = ['250g', '500g', '1kg']

// ─── Estilos ──────────────────────────────────────────────────────────────────

const fi: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box',
  padding: '8px 10px', borderRadius: 8,
  border: '1px solid var(--tw-border)',
  background: 'var(--tw-bg)', color: 'var(--tw-text)',
  fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif',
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

const AgregarLoteForm: React.FC = () => {
  const { caficultor, caficultorId, estadoKyc, loading: _loading, toast } = useCaficultorContext()
  const enRevision = estadoKyc !== 'ACTIVO'

  // TRIB-01: SOLO_DNI solo puede publicar café verde (persona natural sin RUC no emite comprobante para tostado)
  const esSoloDni = (caficultor as any)?.tipoRegistroCaficultor === 'SOLO_DNI'

  // Campos principales
  const [tipoCafe, setTipoCafe] = useState<TipoCafeONE>(esSoloDni ? 'cafe_verde' : 'tostado_grano')
  const [nombre, setNombre] = useState('')
  const [variedad, setVariedad] = useState('Bourbon')
  const [proceso, setProceso] = useState<ProcesoONE>('lavado')
  const [cosecha, setCosecha] = useState('2025')
  const [notas, setNotas] = useState<string[]>([])
  const [descripcion, setDescripcion] = useState('')
  // Fotos reales
  const [fotos, setFotos] = useState<{ file: File; preview: string }[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Precio y stock
  const [precioKg, setPrecioKg] = useState('')
  const [stock, setStock] = useState('')
  const [precioModo, setPrecioModo] = useState<'fijo' | 'negociable'>('fijo')

  // Estado
  const [estadoLote, setEstadoLote] = useState<StatusProductoONE>(enRevision ? 'pausado' : 'activo')

  // Presentaciones (solo tostado_grano)
  const [presentaciones, setPresentaciones] = useState<string[]>([...PRESENTACIONES_DEFAULT])
  const [presInput, setPresInput] = useState('')

  // Café verde
  const [humedad, setHumedad] = useState('')
  const [densidad, setDensidad] = useState('')
  const [criba, setCriba] = useState('')
  const [pedidoMin, setPedidoMin] = useState('')

  // Muestras B2B
  const [muestrasOn, setMuestrasOn] = useState(false)
  const [costoMuestra, setCostoMuestra] = useState<'gratis' | 'pagada'>('gratis')
  const [pesoMuestra, setPesoMuestra] = useState('200g')
  const [precioCuMuestra, setPrecioCuMuestra] = useState('15')
  const [stockMuestras, setStockMuestras] = useState('5')

  const [guardando, setGuardando] = useState(false)
  const [subiendo, setSubiendo] = useState(0) // índice foto actual subiendo (1-based, 0 = no subiendo)

  const esVerde = tipoCafe === 'cafe_verde'
  const esTostadoMolido = tipoCafe === 'tostado_molido'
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
      URL.revokeObjectURL(prev[idx].preview)
      return prev.filter((_, i) => i !== idx)
    })
  }

  function toggleNota(n: string) {
    setNotas(prev => prev.includes(n) ? prev.filter(x => x !== n) : [...prev, n])
  }

  function addPresentacion() {
    const v = presInput.trim()
    if (v && !presentaciones.includes(v)) setPresentaciones(prev => [...prev, v])
    setPresInput('')
  }

  function removePresentacion(p: string) {
    setPresentaciones(prev => prev.filter(x => x !== p))
  }

  async function guardar(publicar: boolean) {
    if (!nombre.trim()) { toast('Escribe un nombre para el lote', 'error'); return }
    if (fotos.length < 2 && publicar && !enRevision) { toast('Sube al menos 2 fotos', 'error'); return }

    setGuardando(true)
    try {
      // Subir fotos a Cloudinary
      const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string
      const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string
      const urlsFotos: string[] = []
      for (let i = 0; i < fotos.length; i++) {
        setSubiendo(i + 1)
        const fd = new FormData()
        fd.append('file', fotos[i].file)
        fd.append('upload_preset', uploadPreset)
        fd.append('folder', `one_productos/${caficultorId}`)
        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: 'POST', body: fd })
        if (!res.ok) throw new Error(`Error subiendo foto ${i + 1}`)
        const data = await res.json() as { secure_url: string }
        urlsFotos.push(data.secure_url)
      }
      setSubiendo(0)

      const precioBaseKgCents = Math.round(precioKgNum * 100)
      const statusFinal: StatusProductoONE = enRevision ? 'pausado' : (publicar ? estadoLote : 'pausado')

      const docData: Record<string, unknown> = {
        caficultorId,
        caficultorNombre: caficultor?.nombre ?? '',
        caficultorRegion: caficultor?.region ?? '',
        nombre: nombre.trim(),
        variedad,
        proceso,
        tipoCafe,
        cosecha,
        notasSabor: notas,
        descripcion: descripcion.trim(),
        precioBaseKgCents,
        kgDisponibles: stockNum,
        kgReservados: 0,
        status: statusFinal,
        pricingMode: precioModo === 'negociable' ? 'NEGOTIABLE' : 'FIXED',
        fotos: urlsFotos,
        foto: urlsFotos[0] ?? '',
        presentacion: esTostadoMolido ? 'tostado_molido' : 'tostado_grano',
        nivelTueste: 'medio',
        altitudMsnm: caficultor ? (caficultor as CaficultorONEWithAltitud).altitudMsnm ?? 0 : 0,
        costos: { precioVerdeKgCents: 0, costoTuesteKgCents: 0, costoBolsaUndCents: 0, margenPct: 0 },
        notaReferencial: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }

      if (!esTostadoMolido && !esVerde) {
        docData.formatosDisponibles = presentaciones
      }

      if (esVerde) {
        docData.humedad = parseFloat(humedad) || null
        docData.densidad = parseFloat(densidad) || null
        docData.criba = criba
        docData.pedidoMin = parseFloat(pedidoMin) || null
      }

      if (muestrasOn) {
        docData.muestras = {
          on: true,
          costo: costoMuestra,
          precio: costoMuestra === 'pagada' ? parseFloat(precioCuMuestra) || 0 : 0,
          peso: pesoMuestra,
          stock: parseInt(stockMuestras) || 0,
        }
      }

      await addDoc(collection(db, 'one_productos'), docData)
      toast(statusFinal === 'pausado' ? 'Borrador guardado ✓' : 'Lote publicado ✓', 'ok')
      navigate('/mis-lotes')
    } catch (e) {
      console.error(e)
      toast('Error al guardar. Inténtalo de nuevo.', 'error')
    } finally {
      setGuardando(false)
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  const notasChips = esVerde ? NOTAS_VERDE : NOTAS_TOSTADO

  return (
    <div style={{ maxWidth: 980 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 24 }}>
        <button
          type="button"
          onClick={() => navigate('/mis-lotes')}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--tw-text-muted)', fontSize: 13, fontWeight: 600,
            fontFamily: 'Montserrat, sans-serif', padding: 0, whiteSpace: 'nowrap',
          }}
        >
          ← Mis Lotes
        </button>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
            Nuevo lote de café
          </div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 2 }}>
            {enRevision
              ? 'Completa todos los campos para guardar como borrador'
              : 'Completa todos los campos y sube al menos 2 fotos para publicar'}
          </div>
        </div>
      </div>

      {/* Columnas desktop */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, alignItems: 'start' }}>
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
                .filter(t => !esSoloDni || t === 'cafe_verde')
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
            {esSoloDni && (
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 6 }}>
                Con registro Solo DNI solo puedes publicar café verde. Para publicar tostado, registra tu RUC.
              </div>
            )}
          </div>

          {/* Nombre y variedad */}
          <div style={fs}>
            <div style={fl}>Nombre del lote</div>
            <input
              className="fi" style={{ ...fi, marginBottom: 10 }} type="text"
              placeholder="ej. Gesha Lavado — Finca Vista Hermosa"
              value={nombre} onChange={e => setNombre(e.target.value)}
            />
            <div style={fl}>Variedad</div>
            <select style={fi} value={variedad} onChange={e => setVariedad(e.target.value)}>
              {VARIEDADES.map(v => <option key={v}>{v}</option>)}
            </select>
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
          </div>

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
                <span>Café verde requiere especificar humedad, densidad y tamaño de criba</span>
              </div>
              <div style={fs}>
                <div style={fl}>Especificaciones del grano verde</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                  <div>
                    <div style={fl}>Humedad (%)</div>
                    <input style={fi} type="number" step="0.1" placeholder="11.5" value={humedad} onChange={e => setHumedad(e.target.value)} />
                  </div>
                  <div>
                    <div style={fl}>Densidad (g/L)</div>
                    <input style={fi} type="number" placeholder="720" value={densidad} onChange={e => setDensidad(e.target.value)} />
                  </div>
                  <div>
                    <div style={fl}>Criba / Screen</div>
                    <input style={fi} type="text" placeholder="17 mesh" value={criba} onChange={e => setCriba(e.target.value)} />
                  </div>
                  <div>
                    <div style={fl}>Pedido mínimo (kg)</div>
                    <input style={fi} type="number" placeholder="30" value={pedidoMin} onChange={e => setPedidoMin(e.target.value)} />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Cosecha */}
          <div style={fs}>
            <div style={fl}>Cosecha</div>
            <input style={fi} type="text" placeholder="2025" value={cosecha} onChange={e => setCosecha(e.target.value)} />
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

            {esVerde && (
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
                    Solo negocios verificados pueden hacer ofertas. El precio ingresado es de referencia.
                  </div>
                )}
              </>
            )}

            {!esVerde && !esTostadoMolido && (
              <>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 6, padding: '6px 8px', marginBottom: 10 }}>
                  Tostado en grano — precio fijo. El comprador elige presentación de la lista.
                </div>
                <div style={fl}>Presentaciones disponibles</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 7 }}>
                  {presentaciones.map(p => (
                    <span
                      key={p}
                      onClick={() => removePresentacion(p)}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                        padding: '3px 8px', borderRadius: 10,
                        background: 'rgba(143,175,138,.12)', border: '1px solid rgba(143,175,138,.25)',
                        color: 'var(--tw-sage)', fontSize: 10, fontWeight: 700, cursor: 'pointer',
                      }}
                    >
                      {p} ✕
                    </span>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 5, marginBottom: 12 }}>
                  <input
                    style={{ ...fi, fontSize: 10 }}
                    type="text"
                    placeholder="ej. 250g, 2kg…"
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

            {esTostadoMolido && (
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 6, padding: '6px 8px', marginBottom: 10 }}>
                Tostado y molido — solo precio fijo. El comprador elige la presentación.
              </div>
            )}

            <div style={fl}>{esVerde && precioModo === 'negociable' ? 'Precio de referencia (S/ / kg)' : 'Precio por kg (S/)'}</div>
            <input style={{ ...fi, marginBottom: 10 }} type="number" min="0" step="0.5" placeholder="50" value={precioKg} onChange={e => setPrecioKg(e.target.value)} />
            <div style={fl}>Stock disponible (kg)</div>
            <input style={{ ...fi }} type="number" min="0" placeholder="100" value={stock} onChange={e => setStock(e.target.value)} />

            {precioKgNum > 0 && stockNum > 0 && (
              <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 9, background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)' }}>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{esVerde ? 'Valor del lote (referencia)' : 'Valor del lote estimado'}</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--tw-terra)', fontFamily: 'Cormorant Garamond, serif', marginBottom: 2 }}>
                  S/ {valorLote.toLocaleString('es-PE', { maximumFractionDigits: 0 })}
                </div>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{stockNum} kg × S/ {precioKg}</div>
              </div>
            )}
          </div>

          {/* Estado del lote */}
          <div style={rCard}>
            <div style={rCardTitle}>Estado del lote</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['activo', 'pausado', 'agotado'] as StatusProductoONE[]).map(e => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEstadoLote(e)}
                  style={{
                    flex: 1, padding: '7px 4px', borderRadius: 8, fontSize: 10, fontWeight: 700,
                    cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
                    border: estadoLote === e ? '1px solid var(--tw-terra)' : '1px solid var(--tw-border)',
                    background: estadoLote === e ? 'rgba(201,110,75,.1)' : 'transparent',
                    color: estadoLote === e ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
                    transition: 'all .15s',
                  }}
                >
                  {e === 'activo' ? 'Activo' : e === 'pausado' ? 'Pausado' : 'Agotado'}
                </button>
              ))}
            </div>
          </div>

          {/* Muestras B2B */}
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

                {costoMuestra === 'gratis' ? (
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

          {/* Botón publicar / guardar */}
          {enRevision ? (
            <div>
              <div style={{
                display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 13px',
                borderRadius: 9, background: 'rgba(234,179,8,.06)', border: '1px solid rgba(234,179,8,.25)', marginBottom: 12,
              }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>⚠️</span>
                <div style={{ fontSize: 11, color: '#ca8a04', lineHeight: 1.5 }}>
                  Tu cuenta aún está en revisión. Puedes guardar tu lote como borrador y se publicará apenas validemos tu identidad.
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
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', textAlign: 'center' }}>Se publicará automáticamente al aprobar tu cuenta</div>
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
                : <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', textAlign: 'center' }}>El lote será visible en el catálogo inmediatamente</div>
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

      {/* Layout responsive mobile — una columna */}
      <style>{`
        @media (max-width: 680px) {
          .caf-agregar-cols { grid-template-columns: 1fr !important }
        }
      `}</style>
    </div>
  )
}

// helper de tipo para acceder a altitudMsnm sin agregar el campo al tipo base
interface CaficultorONEWithAltitud { altitudMsnm?: number }

// ─── Componente principal ─────────────────────────────────────────────────────

interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafAgregarLote: React.FC<Props> = ({ caficultorId, isDemo = false }) => (
  <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="productos" slim>
    <AgregarLoteForm />
  </CafLayout>
)

export default CafAgregarLote
