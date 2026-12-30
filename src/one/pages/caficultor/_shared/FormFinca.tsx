import React, { useEffect, useRef, useState } from 'react'
import { db } from '../../../../shared/firebase'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import { useCaficultorContext } from './CafLayout'
import { subirFotoPublica } from '../../../imagenes'
import { publicarFicha } from '../../../fichas'
import { GEO_FINCA } from '../../../geoFinca'
import { camposFinca, CERTS_FINCA, faltaParaPublicar, leerFinca, MAX_FINCA, PROCESOS_FINCA, VARIEDADES_FINCA, type DatosFinca } from '../../../ficha'

// Formulario «Mi Finca», con los mismos campos que Android (WasiCafScreen). Lo usan la página /mi-finca y,
// solo con la pestaña Finca, el drawer del paso «Datos de mi finca» en Inicio.

const ANIO = new Date().getFullYear()
const MAX_FOTO = 10 * 1024 * 1024
type Seccion = 'finca' | 'portada' | 'historia' | 'certificados'
const SECCIONES: [Seccion, string][] = [['finca', 'Finca'], ['portada', 'Portada'], ['historia', 'Historia'], ['certificados', 'Certificados']]

const CSS = `
.fin { font-family: Montserrat, sans-serif; color: var(--tw-text); }
.fin * { box-sizing: border-box; }
.fin-tabs { display: flex; gap: 6px; overflow-x: auto; margin-bottom: 16px; scrollbar-width: none; }
.fin-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.fin-chip { border: 1px solid var(--tw-border-dark); background: transparent; color: var(--tw-text-muted); border-radius: 999px; padding: 8px 14px; font: 600 12px Montserrat, sans-serif; cursor: pointer; white-space: nowrap; }
.fin-chip.on { background: var(--tw-terra); border-color: var(--tw-terra); color: #fff; }
.fin-campo { margin-bottom: 14px; min-width: 0; }
.fin-lbl { display: block; font-size: 11px; font-weight: 700; color: var(--tw-text-muted); margin-bottom: 5px; }
.fin-in { width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--tw-border); background: var(--tw-bg); color: var(--tw-text); font: 500 16px Montserrat, sans-serif; outline: none; resize: vertical; }
.fin-in:focus { border-color: var(--tw-terra); }
.fin-dos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.fin-nota { font-size: 11px; color: var(--tw-text-muted); line-height: 1.5; margin-top: 5px; }
.fin-portada { height: 140px; border-radius: 12px; background: var(--tw-bg-alt); position: relative; overflow: hidden; }
.fin-portada img { width: 100%; height: 100%; object-fit: cover; display: block; }
.fin-portada > div { position: absolute; right: 8px; bottom: 8px; display: flex; gap: 6px; }
.fin-portada .fin-btn { background: rgba(0,0,0,.6); color: #fff; border-color: transparent; }
.fin-vacia { border: 1.5px dashed var(--tw-border-dark); display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 13px; font-weight: 600; cursor: pointer; }
.fin-vacia small { font-size: 11px; font-weight: 500; color: var(--tw-text-muted); }
.fin-btn { display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--tw-border-dark); background: transparent; color: var(--tw-text); border-radius: 10px; padding: 9px 12px; font: 600 12px Montserrat, sans-serif; cursor: pointer; }
.fin-yo { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; background: var(--tw-bg-alt); display: flex; align-items: center; justify-content: center; font-size: 26px; }
.fin-tog { display: flex; align-items: center; gap: 12px; padding: 12px; border: 1px solid var(--tw-border); border-radius: 12px; margin-bottom: 14px; cursor: pointer; font-size: 12px; }
.fin-tog small { display: block; font-size: 11px; color: var(--tw-text-muted); margin-top: 2px; line-height: 1.45; }
.fin-tog input { width: 20px; height: 20px; accent-color: var(--tw-terra); flex-shrink: 0; }
.fin-fotos { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
.fin-fotos > * { height: 88px; border-radius: 10px; background: var(--tw-bg-alt); position: relative; overflow: hidden; }
.fin-fotos img { width: 100%; height: 100%; object-fit: cover; display: block; }
.fin-x { position: absolute; top: 4px; right: 4px; width: 28px; height: 28px; border-radius: 50%; border: none; background: rgba(0,0,0,.6); color: #fff; cursor: pointer; }
.fin-cert { display: flex; align-items: center; gap: 8px; padding: 11px 12px; font-size: 12px; border-top: 1px solid var(--tw-border); }
.fin-cert:first-child { border-top: none; }
.fin-aviso { font-size: 11px; line-height: 1.5; padding: 10px 12px; border-radius: 10px; margin: 4px 0 12px; border: 1px solid var(--tw-sage); }
.fin-aviso.mal { border-color: var(--tw-terra); }
.fin-guardar { width: 100%; padding: 13px; border: none; border-radius: 12px; background: var(--tw-terra); color: #fff; font: 700 13px Montserrat, sans-serif; cursor: pointer; }
.fin-guardar:disabled { opacity: .6; cursor: not-allowed; }
`

const Campo: React.FC<{ label: string; id?: string; nota?: string; children: React.ReactNode }> = ({ label, id, nota, children }) => (
  <div className="fin-campo">
    <label className="fin-lbl" htmlFor={id}>{label}</label>
    {children}
    {nota && <div className="fin-nota">{nota}</div>}
  </div>
)

const Archivo: React.FC<{ className: string; acepta?: string; disabled?: boolean; onArchivo: (f: File) => void; children: React.ReactNode }> = ({ className, acepta = 'image/*', disabled, onArchivo, children }) => (
  <label className={className} style={disabled ? { opacity: .6, pointerEvents: 'none' } : undefined}>
    {children}
    <input type="file" accept={acepta} hidden disabled={disabled} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onArchivo(f) }} />
  </label>
)

interface Props {
  /** Solo la pestaña Finca, sin las demás (drawer de Inicio). */
  soloFinca?: boolean
  /** Se llama después de guardar bien. */
  onGuardado?: () => void
  /** Cada cambio, para la vista previa. */
  onCambio?: (d: DatosFinca, certsVerificadas: string[]) => void
}

export const FormFinca: React.FC<Props> = ({ soloFinca = false, onGuardado, onCambio }) => {
  const { caficultor, setCaficultor, caficultorId, toast, isDemo } = useCaficultorContext()
  const [d, setD] = useState<DatosFinca | null>(null)
  const [verificadas, setVerificadas] = useState<string[]>([])
  const [seccion, setSeccion] = useState<Seccion>('finca')
  const [ocupado, setOcupado] = useState<'' | 'guardando' | 'subiendo'>('')
  const [cert, setCert] = useState(CERTS_FINCA[0])
  const [error, setError] = useState(false)
  const avisar = useRef(onCambio)
  avisar.current = onCambio

  useEffect(() => {
    let vivo = true
    if (isDemo) { if (caficultor) setD(x => x ?? leerFinca({ caficultor })); return }
    setError(false)
    Promise.all([
      getDoc(doc(db, 'one_usuarios', caficultorId)),
      getDoc(doc(db, 'one_caficultores', caficultorId)).catch(() => null),
    ]).then(([u, f]) => {
      if (!vivo) return
      setD(leerFinca(u.data()))
      setVerificadas(f?.data()?.certsVerificadas ?? [])
    }).catch(e => { console.error('Mi Finca', e); if (vivo) setError(true) })
    return () => { vivo = false }
  }, [caficultorId, isDemo, isDemo ? caficultor : null]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (d) avisar.current?.(d, verificadas) }, [d, verificadas])

  if (error) return <p style={{ fontSize: 13, color: 'var(--tw-error)' }}>No se pudieron cargar los datos de tu finca. Vuelve a abrir esta pantalla.</p>
  if (!d) return <p style={{ fontSize: 13, color: 'var(--tw-text-muted)' }}>Cargando…</p>

  const cambia = (x: Partial<DatosFinca>) => setD(p => p && ({ ...p, ...x }))
  const alterna = (k: 'variedades' | 'procesos', v: string) => cambia({ [k]: d[k].includes(v) ? d[k].filter(x => x !== v) : [...d[k], v] })

  async function subir(f: File, listo: (url: string) => void) {
    if (f.size > MAX_FOTO) { toast('El archivo pesa más de 10 MB', 'error'); return }
    setOcupado('subiendo')
    try { listo(await subirFotoPublica(f)) } catch (e) {
      console.error('Mi Finca · subir', e)
      toast('No se pudo subir el archivo', 'error')
    } finally { setOcupado('') }
  }

  async function guardar() {
    if (!d) return
    if (d.cultivaDesde && (d.cultivaDesde < 1930 || d.cultivaDesde > ANIO)) { toast(`Revisa el año: debe estar entre 1930 y ${ANIO}`, 'error'); return }
    if (d.altitudMsnm > 5000) { toast('Revisa la altitud', 'error'); return }
    setOcupado('guardando')
    try {
      if (!isDemo) {
        await updateDoc(doc(db, 'one_usuarios', caficultorId), camposFinca(d))
        // Si la copia pública falla se reintenta sola al volver a entrar
        await publicarFicha(caficultorId).catch(e => console.warn('Ficha pública', e))
      }
      setCaficultor(p => p ? {
        ...p, nombreFinca: d.nombreFinca.trim(), region: d.region, distrito: d.distrito, altitudMsnm: d.altitudMsnm,
        hectareas: d.hectareas, variedades: d.variedades.join(', '), historia: d.historia.trim(), foto: d.foto || p.foto,
      } : p)
      toast('Mi Finca guardada', 'ok')
      onGuardado?.()
    } catch (e) {
      console.error('guardarFinca', e)
      toast('No se pudieron guardar los datos de la finca', 'error')
    } finally { setOcupado('') }
  }

  const numero = (k: 'altitudMsnm' | 'hectareas' | 'cultivaDesde', ph: string, paso: number) => (
    <input id={`finca-${k}`} className="fin-in" type="number" inputMode="decimal" min={0} step={paso} placeholder={ph}
      value={d[k] || ''} onChange={e => cambia({ [k]: Math.max(0, Number(e.target.value) || 0) })} />
  )
  const area = (k: 'frase' | 'historia' | 'impacto', ph: string, filas: number) => (
    <>
      <textarea id={`finca-${k}`} className="fin-in" rows={filas} maxLength={MAX_FINCA[k]} placeholder={ph} value={d[k]} onChange={e => cambia({ [k]: e.target.value })} />
      <div className="fin-nota" style={{ textAlign: 'right', marginTop: 2 }}>{d[k].length}/{MAX_FINCA[k]}</div>
    </>
  )
  const lugar = (k: 'region' | 'provincia' | 'distrito', opciones: string[], alElegir: (v: string) => void) => (
    <select id={`finca-${k}`} className="fin-in" value={d[k]} onChange={e => alElegir(e.target.value)}>
      <option value="">Seleccionar</option>
      {(d[k] && !opciones.includes(d[k]) ? [d[k], ...opciones] : opciones).map(o => <option key={o}>{o}</option>)}
    </select>
  )
  const chips = (k: 'variedades' | 'procesos', ops: string[]) => (
    <div className="fin-chips">
      {[...ops, ...d[k].filter(x => !ops.includes(x))].map(o => (
        <button key={o} type="button" aria-pressed={d[k].includes(o)} className={`fin-chip${d[k].includes(o) ? ' on' : ''}`} onClick={() => alterna(k, o)}>{o}</button>
      ))}
    </div>
  )
  const provincias = GEO_FINCA[d.region] ?? {}
  const falta = faltaParaPublicar(d)

  return (
    <div className="fin">
      <style>{CSS}</style>
      {!soloFinca && (
        <div className="fin-tabs" role="tablist">
          {SECCIONES.map(([id, t]) => (
            <button key={id} type="button" role="tab" aria-selected={seccion === id} className={`fin-chip${seccion === id ? ' on' : ''}`} onClick={() => setSeccion(id)}>{t}</button>
          ))}
        </div>
      )}

      {seccion === 'finca' && <>
        <Campo label="Nombre de la finca *" id="finca-nombre">
          <input id="finca-nombre" className="fin-in" maxLength={MAX_FINCA.nombreFinca} value={d.nombreFinca} onChange={e => cambia({ nombreFinca: e.target.value })} placeholder="Ej: Finca Lomas Altas" />
        </Campo>
        <Campo label="Departamento *" id="finca-region">
          {lugar('region', Object.keys(GEO_FINCA), region => cambia({ region, provincia: '', distrito: '' }))}
        </Campo>
        <div className="fin-dos">
          <Campo label="Provincia *" id="finca-provincia">{lugar('provincia', Object.keys(provincias), provincia => cambia({ provincia, distrito: '' }))}</Campo>
          <Campo label="Distrito *" id="finca-distrito">{lugar('distrito', provincias[d.provincia] ?? [], distrito => cambia({ distrito }))}</Campo>
        </div>
        <div className="fin-dos">
          <Campo label="Altitud (msnm) *" id="finca-altitudMsnm">{numero('altitudMsnm', 'Ej: 1850', 1)}</Campo>
          <Campo label="Área cultivada (ha)" id="finca-hectareas">{numero('hectareas', 'Ej: 4.5', 0.1)}</Campo>
        </div>
        <Campo label="¿Desde qué año cultivas café?" id="finca-cultivaDesde" nota="Con esto calculamos tus años de experiencia.">{numero('cultivaDesde', 'Ej: 2010', 1)}</Campo>
        <Campo label="Variedades que cultivas *">{chips('variedades', VARIEDADES_FINCA)}</Campo>
        <Campo label="Procesos que trabajas">{chips('procesos', PROCESOS_FINCA)}</Campo>
      </>}

      {seccion === 'portada' && <>
        <Campo label="Foto de portada">
          {d.portadaUrl ? (
            <div className="fin-portada">
              <img src={d.portadaUrl} alt="Portada de tu finca" />
              <div>
                <Archivo className="fin-btn" disabled={!!ocupado} onArchivo={f => subir(f, portadaUrl => cambia({ portadaUrl }))}>Cambiar</Archivo>
                <button type="button" className="fin-btn" onClick={() => cambia({ portadaUrl: '' })}>Quitar</button>
              </div>
            </div>
          ) : (
            <Archivo className="fin-portada fin-vacia" disabled={!!ocupado} onArchivo={f => subir(f, portadaUrl => cambia({ portadaUrl }))}>📷 Agregar foto<small>Tu finca, el paisaje o la cosecha</small></Archivo>
          )}
        </Campo>
        <Campo label="Tu foto">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {d.foto ? <img className="fin-yo" src={d.foto} alt="Tu foto" /> : <div className="fin-yo">🧑‍🌾</div>}
            <Archivo className="fin-btn" disabled={!!ocupado} onArchivo={f => subir(f, foto => cambia({ foto }))}>{d.foto ? 'Cambiar foto' : '📷 Subir foto'}</Archivo>
          </div>
        </Campo>
        <Campo label="Frase de presentación" id="finca-frase" nota="Una o dos líneas. Sale en tu tarjeta de la portada y arriba en tu perfil.">
          {area('frase', 'Ej: Mi proceso Honey logra notas de durazno y caramelo', 3)}
        </Campo>
        <label className="fin-tog">
          <span style={{ flex: 1 }}><b>Perfil visible para compradores</b><small>Si lo apagas, tu perfil y tu tarjeta se ocultan. Tus lotes siguen en venta.</small></span>
          <input type="checkbox" role="switch" checked={d.perfilVisible} onChange={e => cambia({ perfilVisible: e.target.checked })} />
        </label>
      </>}

      {seccion === 'historia' && <>
        <Campo label="Historia de la finca" id="finca-historia" nota="Más larga: solo se lee dentro de tu perfil.">
          {area('historia', '¿Cómo empezó tu finca? ¿Cómo cultivas y procesas tu café?', 6)}
        </Campo>
        <Campo label="Impacto en tu comunidad (opcional)" id="finca-impacto" nota="Escribe solo lo que puedas sustentar: los compradores lo leerán.">
          {area('impacto', 'Ej: con mis ventas apoyo la educación de mis hijos', 3)}
        </Campo>
        <Campo label={`Fotos de la finca (${d.fotosFinca.length}/${MAX_FINCA.fotos})`}>
          <div className="fin-fotos">
            {d.fotosFinca.map((f, i) => (
              <div key={f}><img src={f} alt={`Foto ${i + 1} de tu finca`} /><button type="button" className="fin-x" aria-label={`Quitar foto ${i + 1}`} onClick={() => cambia({ fotosFinca: d.fotosFinca.filter(x => x !== f) })}>✕</button></div>
            ))}
            {d.fotosFinca.length < MAX_FINCA.fotos && (
              <Archivo className="fin-vacia" disabled={!!ocupado} onArchivo={f => subir(f, u => setD(p => p && ({ ...p, fotosFinca: [...p.fotosFinca, u] })))}>＋<small>Agregar</small></Archivo>
            )}
          </div>
        </Campo>
      </>}

      {seccion === 'certificados' && <>
        <div style={{ border: '1px solid var(--tw-border)', borderRadius: 12, marginBottom: 14 }}>
          {d.certificaciones.length === 0 && <div style={{ padding: 16, textAlign: 'center', fontSize: 12, color: 'var(--tw-text-muted)' }}>Aún no agregas certificaciones.</div>}
          {d.certificaciones.map(c => (
            <div key={c.nombre} className="fin-cert">
              <span>🏅</span><b style={{ flex: 1 }}>{c.nombre}</b>
              <span style={{ fontSize: 11, fontWeight: 700, color: verificadas.includes(c.nombre) ? 'var(--tw-sage-d)' : 'var(--tw-text-muted)' }}>
                {verificadas.includes(c.nombre) ? '✓ Verificado' : c.url ? '⏳ En revisión' : 'Falta el documento'}
              </span>
              <button type="button" aria-label={`Quitar ${c.nombre}`} style={{ border: 'none', background: 'none', color: 'var(--tw-text-muted)', cursor: 'pointer', padding: 6 }}
                onClick={() => cambia({ certificaciones: d.certificaciones.filter(x => x !== c) })}>✕</button>
            </div>
          ))}
        </div>
        {d.certificaciones.length < MAX_FINCA.certs && (
          <Campo label="Agregar certificación" id="finca-cert" nota="TunayWasi revisa el documento. Solo las verificadas salen en tu perfil.">
            <div className="fin-dos">
              <select id="finca-cert" className="fin-in" value={cert} onChange={e => setCert(e.target.value)}>{CERTS_FINCA.map(c => <option key={c}>{c}</option>)}</select>
              <Archivo className="fin-btn" acepta="image/*,application/pdf" disabled={!!ocupado}
                onArchivo={f => subir(f, url => setD(p => p && ({ ...p, certificaciones: [...p.certificaciones.filter(x => x.nombre !== cert), { nombre: cert, url }] })))}>📎 Subir documento</Archivo>
            </div>
          </Campo>
        )}
        <div className="fin-nota" style={{ marginBottom: 12 }}>El puntaje SCA no se pone aquí: es de cada lote y sale de su evidencia.</div>
      </>}

      <div className={`fin-aviso${falta.length ? ' mal' : ''}`}>
        {falta.length ? `Para aparecer ante los compradores te falta: ${falta.join(', ')}.`
          : d.perfilVisible ? '✓ Tu perfil tiene lo necesario para que te vean los compradores.' : 'Tu perfil está oculto: los compradores no lo ven.'}
      </div>
      <button type="button" className="fin-guardar" onClick={guardar} disabled={!!ocupado}>
        {ocupado === 'guardando' ? 'Guardando…' : ocupado === 'subiendo' ? 'Subiendo archivo…' : 'Guardar cambios'}
      </button>
    </div>
  )
}

export default FormFinca
