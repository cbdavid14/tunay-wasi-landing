/**
 * PerfilCaficultor.tsx — Página pública del caficultor
 * Destino del QR de trazabilidad que está en las mesas de las cafeterías
 */
import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { fetchLotesPublicosDeCaficultor, crearCalificacionCafeteria } from '../service'
import { demoFetchCaficultor, demoFetchProductosByCaficultor, demoCrearCalificacionCafeteria } from '../demoService'
import type { ProductoONE } from '../types'
import { PROCESO_LABELS, calcularPrecioFinal } from '../config'
import { miniatura } from '../imagenes'
import { esCafeVerde } from '@/shared/tributario'
import { fetchFicha } from '../fichas'
import { fichaPublica, type FichaCaficultor } from '../ficha'
import { PerfilFicha, PortadaFicha } from './caficultores/PerfilFicha'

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
  const [caficultor, setCaficultor] = useState<FichaCaficultor | null>(null)
  const [productos, setProductos] = useState<ProductoONE[]>([])
  const [loading, setLoading] = useState(true)
  const [fallo, setFallo] = useState(false)
  const [mostrarFormCafeteria, setMostrarFormCafeteria] = useState(false)
  const [estrellasForm, setEstrellasForm] = useState<1|2|3|4|5>(5)
  const [comentarioForm, setComentarioForm] = useState('')
  const [nombreLocalForm, setNombreLocalForm] = useState('')
  const [enviandoForm, setEnviandoForm] = useState(false)
  const [enviado, setEnviado] = useState(false)

  useEffect(() => {
    let vivo = true
    window.scrollTo(0, 0)   // se llega desde la portada, que suele estar más abajo
    setLoading(true); setFallo(false)
    Promise.all([
      isDemo ? demoFetchCaficultor(caficultorId).then(c => c && fichaPublica(c.id, { rol: 'seller', nombre: c.nombre, caficultor: { ...c, activo: true } })) : fetchFicha(caficultorId),
      (isDemo ? demoFetchProductosByCaficultor(caficultorId) : fetchLotesPublicosDeCaficultor(caficultorId)).catch(() => []),
    ]).then(([c, p]) => { if (vivo) { setCaficultor(c); setProductos(p) } })
      .catch(e => { console.error('perfil del caficultor', e); if (vivo) setFallo(true) })
      .finally(() => { if (vivo) setLoading(false) })
    return () => { vivo = false }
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
        <p style={{ color: 'var(--tw-text-faint)', fontFamily: 'Montserrat, sans-serif', fontSize: 14 }}>{fallo ? 'No se pudo cargar el perfil. Vuelve a intentarlo en un momento.' : 'Este perfil no está disponible.'}</p>
      </div>
    )
  }

  const esAncha = window.innerWidth > 640
  // Calificar y la explicación son para quien escanea el QR de una cafetería
  const vieneDeQr = new URLSearchParams(window.location.search).has('qr')
  const primerNombre = caficultor.nombre.split(' ')[0]
  const verLotesEnCatalogo = () => navigate(`/catalogo-v2?caficultor=${encodeURIComponent(caficultorId)}`)

  const acciones = (
    <>
      {productos.length > 0 && (
          <button onClick={verLotesEnCatalogo} style={{
            width: '100%', padding: '12px 0', borderRadius: 10, border: 'none',
            background: 'var(--tw-terra)', color: 'var(--tw-text-inverse)',
            fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
          }}>
            {productos.length === 1 ? `Ver el lote de ${primerNombre} en el catálogo →` : `Ver los ${productos.length} lotes de ${primerNombre} en el catálogo →`}
          </button>
      )}
      <a href={`https://wa.me/51905933391?text=${encodeURIComponent(`Hola, me interesa el café de ${caficultor.nombre}`)}`} target="_blank" rel="noopener noreferrer" style={{
        display: 'block', textAlign: 'center', padding: '12px 0', borderRadius: 10, textDecoration: 'none',
        border: '1px solid rgba(37,211,102,.45)', background: 'rgba(37,211,102,.08)', color: '#1a9e4b', fontSize: 13, fontWeight: 700,
      }}>💬 Contactar por WhatsApp</a>
    </>
  )

  return (
    <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', fontFamily: 'Montserrat, sans-serif' }}>
      <style>{`
        .caf-perfil-lotes { scrollbar-width: none; }
        .caf-perfil-lotes::-webkit-scrollbar { display: none; }
      `}</style>

      <div style={{ maxWidth: 1280, margin: '0 auto', padding: esAncha ? '14px 0 48px' : '14px 8px 48px' }}>
        <button onClick={() => navigate('/caficultores')} style={{ background: 'none', border: 'none', padding: '4px 0 10px', cursor: 'pointer', color: 'var(--tw-terra)', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif' }}>← Todos los caficultores</button>
        <PortadaFicha ficha={caficultor} alto={esAncha ? 260 : 150} />
        <div style={{ height: 22 }} />
        <PerfilFicha ficha={caficultor} acciones={acciones}>

        {/* Sus lotes — vista previa liviana; la lista completa vive en el catálogo filtrado */}
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', margin: '0 0 12px' }}>
            <h2 style={{
              margin: 0, fontSize: 13, fontWeight: 700,
              color: 'var(--tw-text)',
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
              <div className="caf-perfil-lotes" style={{
                display: 'flex', gap: 12, overflowX: 'auto', scrollSnapType: 'x mandatory',
                paddingBottom: 6, marginBottom: 16,
              }}>
                {productos.slice(0, MAX_PREVIEW).map(p => {
                  const img = miniatura(p.foto || p.fotos?.[0], ANCHO_TARJETA)
                  const verde = esCafeVerde(p.tipoCafe)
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
                          {verde ? `${formatCents(p.precioBaseKgCents)} / kg` : `desde ${formatCents(calcularPrecioFinal(p.precioBaseKgCents, '250g'))}`}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
          )}
        </div>
        </PerfilFicha>


        {vieneDeQr && <div style={{ maxWidth: 680, margin: '40px auto 0' }}>
        {/* Calificación del cliente final */}
        <div style={{ marginBottom: 32 }}>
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
        </div>

        {/* Sello de transparencia */}
        <div style={{
          background: 'var(--tw-card)', borderRadius: 10, padding: '20px 20px',
          borderLeft: `3px solid ${"var(--tw-sage)"}`,
        }}>
          <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, color: 'var(--tw-sage)' }}>
            ¿Por qué escanear este QR?
          </p>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--tw-text-faint)', lineHeight: 1.6 }}>
            Este café fue producido por <strong style={{ color: 'var(--tw-text)' }}>{caficultor.nombre}</strong> en {[caficultor.distrito, caficultor.region].filter(Boolean).join(', ')}.
            Tunay Wasi conecta directamente al productor con la cafetería donde estás —
            sin intermediarios, con precio transparente al productor.
          </p>
        </div>
        </div>}

      </div>
    </div>
  )
}

export default PerfilCaficultor
