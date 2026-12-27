/**
 * PerfilCaficultor.tsx — Página pública del caficultor
 * Destino del QR de trazabilidad que está en las mesas de las cafeterías
 */
import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { fetchCaficultor, fetchLotesPublicosDeCaficultor, crearCalificacionCafeteria } from '../service'
import { demoFetchCaficultor, demoFetchProductosByCaficultor, demoCrearCalificacionCafeteria } from '../demoService'
import type { CaficultorONE, ProductoONE } from '../types'
import { PROCESO_LABELS, calcularPrecioFinal } from '../config'
import { miniatura } from '../imagenes'
import seedCaficultores from '../seed/one_caficultores.json'
import seedProductos from '../seed/one_productos.json'

/** Tarjetas visibles en el carrusel del perfil; el resto se ve en el catálogo filtrado. */
const MAX_PREVIEW = 4
const ANCHO_TARJETA = 160

function formatCents(cents: number): string {
  const val = cents / 100
  return `S/ ${Number.isInteger(val) ? val.toString() : val.toFixed(2)}`
}

interface Props {
  caficultorId: string
  isDemo?: boolean
}

const PerfilCaficultor: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  const [caficultor, setCaficultor] = useState<CaficultorONE | null>(null)
  const [productos, setProductos] = useState<ProductoONE[]>([])
  const [loading, setLoading] = useState(true)
  const [mostrarFormCafeteria, setMostrarFormCafeteria] = useState(false)
  const [estrellasForm, setEstrellasForm] = useState<1|2|3|4|5>(5)
  const [comentarioForm, setComentarioForm] = useState('')
  const [nombreLocalForm, setNombreLocalForm] = useState('')
  const [enviandoForm, setEnviandoForm] = useState(false)
  const [enviado, setEnviado] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      // Fallback al seed si Firestore no responde
      const c = (seedCaficultores as CaficultorONE[]).find(x => x.id === caficultorId) ?? null
      const p = (seedProductos as ProductoONE[]).filter(x => x.caficultorId === caficultorId)
      setCaficultor(c)
      setProductos(p)
      setLoading(false)
    }, 3000)

    async function cargar() {
      try {
        const [c, p] = await Promise.all([
          isDemo
            ? demoFetchCaficultor(caficultorId)
            : fetchCaficultor(caficultorId).catch(() => null),
          isDemo
            ? demoFetchProductosByCaficultor(caficultorId)
            : fetchLotesPublicosDeCaficultor(caficultorId),
        ])
        clearTimeout(timer)
        setCaficultor(c)
        setProductos(p)
      } catch {
        clearTimeout(timer)
        const c = (seedCaficultores as CaficultorONE[]).find(x => x.id === caficultorId) ?? null
        const p = (seedProductos as ProductoONE[]).filter(x => x.caficultorId === caficultorId)
        setCaficultor(c)
        setProductos(p)
      } finally {
        setLoading(false)
      }
    }
    cargar()
    return () => clearTimeout(timer)
  }, [caficultorId, isDemo])

  async function enviarCalificacionCafeteria() {
    if (!caficultor || !nombreLocalForm.trim()) return
    setEnviandoForm(true)
    try {
      const input = {
        caficultorId,
        nombreLocal: nombreLocalForm.trim(),
        distritoLocal: '',
        estrellas: estrellasForm,
        comentario: comentarioForm.trim() || undefined,
      }
      if (isDemo) {
        await demoCrearCalificacionCafeteria(input)
      } else {
        await crearCalificacionCafeteria(input)
      }
      setEnviado(true)
      setMostrarFormCafeteria(false)
    } finally {
      setEnviandoForm(false)
    }
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--tw-text-faint)', fontFamily: 'Montserrat, sans-serif', fontSize: 14 }}>Cargando...</p>
      </div>
    )
  }

  if (!caficultor) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--tw-text-faint)', fontFamily: 'Montserrat, sans-serif', fontSize: 14 }}>Caficultor no encontrado.</p>
      </div>
    )
  }

  const primerNombre = caficultor.nombre.split(' ')[0]
  const verLotesEnCatalogo = () => navigate(`/catalogo-v2?caficultor=${encodeURIComponent(caficultorId)}`)

  return (
    <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', fontFamily: 'Montserrat, sans-serif' }}>
      <style>{`
        @media (max-width: 480px) {
          .caf-perfil-stats { grid-template-columns: 1fr !important; }
        }
        .caf-perfil-lotes { scrollbar-width: none; }
        .caf-perfil-lotes::-webkit-scrollbar { display: none; }
      `}</style>

      {/* Header */}
      <header style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        padding: '14px 4%',
        background: 'linear-gradient(to bottom, rgba(0,0,0,0.9) 0%, transparent 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <a href="/" onClick={(e) => { e.preventDefault(); navigate('/') }} style={{ textDecoration: 'none' }}>
          <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--tw-terra)', fontFamily: 'Cormorant Garamond, serif', letterSpacing: '0.08em' }}>
            TUNAY WASI
          </span>
        </a>
        <a href="/" onClick={(e) => { e.preventDefault(); navigate('/') }} style={{
          color: 'var(--tw-text)', fontSize: 12, textDecoration: 'none',
          fontFamily: 'Montserrat, sans-serif', fontWeight: 600,
          padding: '6px 16px', borderRadius: 4, background: 'var(--tw-terra)',
        }}>
          Ver catálogo
        </a>
      </header>

      {/* Hero — foto de fondo */}
      <div style={{
        position: 'relative',
        height: '60vw', maxHeight: 480, minHeight: 260,
        background: 'var(--tw-card)', overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', inset: 0,
          background: 'url(https://images.unsplash.com/photo-1611348524140-53c9a25263d6?w=1400&q=80) center/cover no-repeat',
          filter: 'brightness(0.4)',
        }} />
        <div style={{
          position: 'absolute', inset: 0,
          background: `linear-gradient(to bottom, transparent 30%, ${"var(--tw-bg)"} 100%)`,
        }} />
        <div style={{
          position: 'absolute', bottom: '10%', left: '5%', zIndex: 2,
        }}>
          <p style={{
            margin: '0 0 6px', fontSize: 11, fontWeight: 700,
            color: 'var(--tw-terra)', letterSpacing: '0.18em', textTransform: 'uppercase',
          }}>
            {caficultor.region} · {caficultor.altitudMsnm.toLocaleString()} msnm
          </p>
          <h1 style={{
            margin: 0,
            fontSize: 'clamp(28px, 5vw, 48px)',
            fontFamily: 'Cormorant Garamond, serif',
            fontWeight: 700, color: 'var(--tw-text-inverse)', lineHeight: 1.1,
          }}>
            {caficultor.nombre}
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--tw-text-faint)' }}>
            {caficultor.distrito}
          </p>
          {/* Score de confianza */}
          {caficultor.scoreConfianza && caficultor.totalCalificaciones ? (
            <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: '#f39c12', fontSize: 14 }}>
                {'★'.repeat(Math.round(caficultor.scoreConfianza))}{'☆'.repeat(5 - Math.round(caficultor.scoreConfianza))}
              </span>
              <span style={{ fontSize: 12, color: 'var(--tw-text)', fontWeight: 700 }}>
                {caficultor.scoreConfianza.toFixed(1)}
              </span>
              <span style={{ fontSize: 11, color: 'var(--tw-text-faint)' }}>
                ({caficultor.totalCalificaciones} pedidos)
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Contenido */}
      <div style={{ maxWidth: 680, margin: '0 auto', padding: '32px 5% 80px' }}>

        {/* Historia */}
        <section style={{ marginBottom: 40 }}>
          <p style={{
            fontSize: 'clamp(15px, 2vw, 17px)',
            color: 'var(--tw-text)' + 'dd',
            lineHeight: 1.8,
            fontFamily: 'Cormorant Garamond, serif',
            fontStyle: 'italic',
          }}>
            "{caficultor.historia}"
          </p>
        </section>

        {/* Datos de la finca */}
        <section style={{ marginBottom: 40 }}>
          <div className="caf-perfil-stats" style={{
            display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12,
          }}>
            {[
              { label: 'Región', value: caficultor.region },
              { label: 'Altitud', value: `${caficultor.altitudMsnm.toLocaleString()} msnm` },
              { label: 'Distrito', value: caficultor.distrito },
            ].map(({ label, value }) => (
              <div key={label} style={{
                background: 'var(--tw-card)', borderRadius: 8, padding: '14px 16px',
                borderLeft: `3px solid ${"var(--tw-terra)"}`,
              }}>
                <p style={{ margin: '0 0 4px', fontSize: 10, color: 'var(--tw-text-faint)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {label}
                </p>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--tw-text)' }}>
                  {value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Sus lotes — vista previa liviana; la lista completa vive en el catálogo filtrado */}
        <section style={{ marginBottom: 40 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', margin: '0 0 12px' }}>
            <h2 style={{
              margin: 0, fontSize: 13, fontWeight: 700,
              color: 'var(--tw-text-faint)', textTransform: 'uppercase', letterSpacing: '0.1em',
            }}>
              Sus lotes{productos.length > 0 ? ` · ${productos.length}` : ''}
            </h2>
            {productos.length > MAX_PREVIEW && (
              <button onClick={verLotesEnCatalogo} style={{
                background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                color: 'var(--tw-terra)', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif',
              }}>
                Ver todos →
              </button>
            )}
          </div>

          {productos.length === 0 ? (
            <p style={{
              margin: 0, padding: '16px', borderRadius: 10, textAlign: 'center',
              border: '1px dashed var(--tw-text-faint)', color: 'var(--tw-text-faint)', fontSize: 13,
            }}>
              🌱 {primerNombre} aún no tiene lotes publicados.
            </p>
          ) : (
            <>
              <div className="caf-perfil-lotes" style={{
                display: 'flex', gap: 12, overflowX: 'auto', scrollSnapType: 'x mandatory',
                paddingBottom: 6, marginBottom: 16,
              }}>
                {productos.slice(0, MAX_PREVIEW).map(p => {
                  const img = miniatura(p.foto || p.fotos?.[0], ANCHO_TARJETA)
                  const verde = p.tipoCafe === 'verde'
                  const ev = p.evidenciaStatus === 'APPROVED' ? p.evidenciaNivel : undefined
                  return (
                    <button key={p.id} onClick={() => navigate(`/catalogo-v2?detalle=${encodeURIComponent(p.id)}`)} style={{
                      flex: `0 0 ${ANCHO_TARJETA}px`, scrollSnapAlign: 'start', textAlign: 'left',
                      background: 'var(--tw-card)', border: 'none', borderRadius: 12, padding: 0,
                      overflow: 'hidden', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
                    }}>
                      <div style={{ position: 'relative', height: 96, background: verde ? 'var(--tw-sage)' : 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>
                        {verde ? '🌿' : '☕'}
                        {img && (
                          <img src={img} alt="" loading="lazy" decoding="async" width={ANCHO_TARJETA} height={96}
                            onError={e => { e.currentTarget.style.display = 'none' }}
                            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        )}
                        {ev && (
                          <span style={{
                            position: 'absolute', top: 6, left: 6, padding: '2px 6px', borderRadius: 6,
                            background: 'rgba(0,0,0,.65)', color: '#fff', fontSize: 9, fontWeight: 700,
                          }}>{ev}</span>
                        )}
                      </div>
                      <div style={{ padding: '8px 10px 10px' }}>
                        <p style={{
                          margin: '0 0 3px', fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', lineHeight: 1.3,
                          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: 31,
                        }}>
                          {p.nombre}
                        </p>
                        <p style={{ margin: '0 0 5px', fontSize: 10, color: 'var(--tw-text-faint)' }}>
                          {[verde ? 'Verde' : null, PROCESO_LABELS[p.proceso] ?? p.proceso, p.puntajeReferencial ? `~${p.puntajeReferencial} pts` : null].filter(Boolean).join(' · ')}
                        </p>
                        <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--tw-terra)' }}>
                          desde {formatCents(calcularPrecioFinal(p.precioBaseKgCents, '1kg'))}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
              <button onClick={verLotesEnCatalogo} style={{
                width: '100%', padding: '12px 0', borderRadius: 10, border: 'none',
                background: 'var(--tw-terra)', color: 'var(--tw-text-inverse)',
                fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
              }}>
                {productos.length === 1 ? `Ver el lote de ${primerNombre} en el catálogo →` : `Ver los ${productos.length} lotes de ${primerNombre} en el catálogo →`}
              </button>
            </>
          )}
        </section>

        {/* Calificación del cliente final */}
        <section style={{ marginBottom: 32 }}>
          {enviado ? (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <p style={{ fontSize: 28, marginBottom: 8 }}>★</p>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--tw-text)', fontWeight: 700, fontFamily: 'Cormorant Garamond, serif' }}>
                ¡Gracias por tu calificación!
              </p>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--tw-text-faint)' }}>
                Ayuda a otros cafés a conocer este productor.
              </p>
            </div>
          ) : !mostrarFormCafeteria ? (
            <div style={{ textAlign: 'center' }}>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--tw-text-faint)' }}>
                ¿Cómo estuvo el café en esta cafetería?
              </p>
              <button
                onClick={() => setMostrarFormCafeteria(true)}
                style={{
                  padding: '10px 24px', borderRadius: 8,
                  border: `1px solid ${"var(--tw-sage)"}`, background: 'none',
                  fontSize: 13, fontWeight: 600, color: 'var(--tw-sage)',
                  cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
                }}>
                Calificar mi experiencia
              </button>
            </div>
          ) : (
            <div style={{ background: 'var(--tw-card)', borderRadius: 12, padding: '20px 18px' }}>
              <p style={{ margin: '0 0 14px', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
                ¿Cómo estuvo el café?
              </p>
              {/* Estrellas */}
              <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
                {([1,2,3,4,5] as const).map(n => (
                  <button key={n} onClick={() => setEstrellasForm(n)} style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontSize: 28, padding: 0, color: '#f39c12',
                    opacity: n <= estrellasForm ? 1 : 0.3,
                  }}>★</button>
                ))}
              </div>
              {/* Nombre del local */}
              <input
                type="text"
                placeholder="¿En qué cafetería estás?"
                value={nombreLocalForm}
                onChange={e => setNombreLocalForm(e.target.value)}
                style={{
                  width: '100%', padding: '8px 12px', borderRadius: 8,
                  border: `1px solid ${'var(--tw-text-faint)' + '66'}`, background: 'transparent',
                  fontSize: 13, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif',
                  marginBottom: 10, boxSizing: 'border-box', outline: 'none',
                }}
              />
              {/* Comentario */}
              <textarea
                placeholder="Comentario opcional..."
                value={comentarioForm}
                onChange={e => setComentarioForm(e.target.value)}
                maxLength={150}
                style={{
                  width: '100%', minHeight: 60, padding: '8px 12px',
                  borderRadius: 8, border: `1px solid ${'var(--tw-text-faint)' + '66'}`,
                  background: 'transparent', fontSize: 13, color: 'var(--tw-text)',
                  fontFamily: 'Montserrat, sans-serif', resize: 'vertical',
                  marginBottom: 14, boxSizing: 'border-box', outline: 'none',
                }}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => setMostrarFormCafeteria(false)} style={{
                  flex: 1, padding: '10px 0', borderRadius: 8,
                  border: `1px solid ${'var(--tw-text-faint)'}`, background: 'none',
                  fontSize: 13, color: 'var(--tw-text-faint)', cursor: 'pointer',
                }}>Cancelar</button>
                <button
                  onClick={enviarCalificacionCafeteria}
                  disabled={enviandoForm || !nombreLocalForm.trim()}
                  style={{
                    flex: 2, padding: '10px 0', borderRadius: 8,
                    border: 'none', background: 'var(--tw-terra)',
                    fontSize: 13, fontWeight: 700, color: 'var(--tw-text-inverse)',
                    cursor: enviandoForm || !nombreLocalForm.trim() ? 'not-allowed' : 'pointer',
                    opacity: enviandoForm || !nombreLocalForm.trim() ? 0.6 : 1,
                  }}>
                  {enviandoForm ? 'Enviando...' : 'Enviar →'}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Sello de transparencia */}
        <div style={{
          background: 'var(--tw-card)', borderRadius: 10, padding: '20px 20px',
          borderLeft: `3px solid ${"var(--tw-sage)"}`,
        }}>
          <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, color: 'var(--tw-sage)' }}>
            ¿Por qué escanear este QR?
          </p>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--tw-text-faint)', lineHeight: 1.6 }}>
            Este café fue producido por <strong style={{ color: 'var(--tw-text)' }}>{caficultor.nombre}</strong> en {caficultor.distrito}, {caficultor.region}.
            Tunay Wasi conecta directamente al productor con la cafetería donde estás —
            sin intermediarios, con precio transparente al productor.
          </p>
        </div>

      </div>
    </div>
  )
}

export default PerfilCaficultor
