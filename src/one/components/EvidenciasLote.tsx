// Evidencias de un lote en pantalla: las del caficultor (sube por pasos) y las que ve un negocio aprobado.
// Quien compra para su hogar no las ve.
import React, { useEffect, useId, useState } from 'react'
import type { EvidenciaONE, FichaLoteONE, NivelEvidencia, ProductoONE } from '../types'
import { crearEvidencia, fetchEvidenciasByProducto, fetchFichaLote } from '../service'
import { problemaArchivoPrivado, subirArchivoPrivado } from '../archivosPrivados'
import { DATOS, fechaCorta, fechaValida, hoyLima, nivelDelLote, NOMBRE_NIVEL, documentosDelPaso, TIPOS, type DatoVerificado } from '../evidencias'
import { EnlaceArchivo } from './EnlaceArchivo'

const CSS = `
.ev{font:400 13px/1.5 Montserrat,sans-serif;color:var(--tw-text)}
.ev p{margin:0}.ev h3{margin:0;font:800 14px Montserrat,sans-serif}
.ev-s{color:var(--tw-text-muted);font-size:12px}
.ev-f{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ev-sello{display:inline-flex;padding:3px 10px;border-radius:99px;border:1px solid var(--tw-border);font:700 11.5px Montserrat,sans-serif;white-space:nowrap;color:var(--tw-text);background:var(--tw-card)}
.ev-sello.N2,.ev-sello.APPROVED{background:#8faf8a;border-color:#8faf8a;color:#1f3028}.ev-sello.N3{background:#3b5c37;border-color:#3b5c37;color:#fdf6ee}.ev-sello.REJECTED{border-color:#a34a2a;background:#a34a2a;color:#fdf6ee}
.ev-pasos{list-style:none;margin:14px 0 0;padding:0}.ev-pasos li{position:relative;padding:0 0 15px 40px}.ev-pasos li:last-child{padding-bottom:0}
.ev-pasos i{position:absolute;left:0;top:0;z-index:1;width:28px;height:28px;box-sizing:border-box;border-radius:50%;border:2px solid var(--tw-border);background:var(--tw-card);display:grid;place-items:center;font:700 12px Montserrat,sans-serif}
.ev-pasos li:not(:last-child)::after{content:"";position:absolute;left:13px;top:28px;bottom:0;width:2px;background:var(--tw-border)}
.ev-pasos .ok i{background:#3b5c37;border-color:#3b5c37;color:#fdf6ee}.ev-pasos .ok:not(:last-child)::after{background:#6d8e68}.ev-pasos .ya i{border-color:var(--tw-terra);color:var(--tw-terra)}
.ev-b{min-height:44px;padding:0 18px;border:1px solid var(--tw-terra);border-radius:10px;background:none;color:var(--tw-terra);font:700 13px Montserrat,sans-serif;cursor:pointer}
.ev-b.ll{background:#a34a2a;border-color:#a34a2a;color:#fff}.ev-b:disabled{opacity:.55;cursor:default}
.ev form{display:grid;gap:13px;margin-top:14px;padding-top:14px;border-top:1px solid var(--tw-border)}.ev label{display:grid;gap:5px;font-weight:600}
.ev-c{width:100%;box-sizing:border-box;min-height:46px;padding:9px 12px;border:1px solid var(--tw-border);border-radius:10px;background:var(--tw-bg);color:var(--tw-text);font:500 16px Montserrat,sans-serif}
.ev .ev-a{position:relative;place-items:center;padding:16px 12px;border:2px dashed #6d8e68;border-radius:10px;text-align:center;overflow-wrap:anywhere}.ev-a input{position:absolute;inset:0;width:100%;opacity:0;cursor:pointer}.ev-a:focus-within{outline:3px solid #6d8e68;outline-offset:2px}
.ev-d{margin-top:13px;padding-top:12px;border-top:1px solid var(--tw-border)}.ev-g{margin-top:18px}.ev-g>.ev-f{padding-bottom:2px}.ev details{margin-top:4px}.ev summary{display:inline-flex;align-items:center;min-height:36px;color:var(--tw-terra);font-weight:700;cursor:pointer}.ev details p+p{margin-top:6px}.ev-d a{display:inline-flex;align-items:center;min-height:36px;color:var(--tw-terra);font-weight:700}
.ev .ev-m{margin-top:8px;padding:9px 12px;border-left:4px solid #a34a2a;border-radius:6px;background:var(--tw-bg);overflow-wrap:anywhere}
.ev .ev-n{margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--tw-bg);border:1px solid var(--tw-border)}
.ev dl{margin:8px 0 0}.ev dl>div{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--tw-border)}.ev dt{color:var(--tw-text-muted)}.ev dd{margin:0;font-weight:700}
`
const Estilo = () => <style>{CSS}</style>
const ESTADO = { aprobado: ['APPROVED', '✓ Aprobado'], rechazado: ['REJECTED', 'Rechazado'], revision: ['', '⏳ En revisión'] } as const

export const SelloNivel: React.FC<{ nivel: NivelEvidencia }> = ({ nivel }) =>
  <><Estilo /><span className={`ev-sello ${nivel}`}>{nivel === 'N1' ? '' : '✓ '}{NOMBRE_NIVEL[nivel]}</span></>

// ─── Caficultor ──────────────────────────────────────────────────────────────

const FormDocumento: React.FC<{ tipo: string; onEnviar: (d: { tipo: string; emisor: string; fecha: string; archivo: File }) => Promise<void>; onCancelar: () => void }> = ({ tipo, onEnviar, onCancelar }) => {
  const [d, setD] = useState({ emisor: '', fecha: '' })
  const [archivo, setArchivo] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const cambia = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value })

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    const emisor = d.emisor.trim()
    const problema = emisor.length < 2 ? 'Escribe quién emitió el documento.' : !fechaValida(d.fecha) ? 'Revisa la fecha del documento.' : !archivo ? 'Falta el archivo.' : problemaArchivoPrivado(archivo)
    if (problema || !archivo) { setError(problema ?? ''); return }
    setError(''); setEnviando(true)
    try { await onEnviar({ tipo, fecha: d.fecha, emisor, archivo }) } catch (err) {
      console.error('[Evidencias] envío', err)
      setError('No pudimos enviar tu documento. Revisa tu conexión y vuelve a intentar.'); setEnviando(false)
    }
  }
  return (
    <form onSubmit={enviar} noValidate>
      <p><b>Revisa que se lea:</b> {TIPOS[tipo].ayuda?.debe}</p>
      <label>¿Quién te lo dio?<input className="ev-c" value={d.emisor} maxLength={80} placeholder="ej. laboratorio o cooperativa" onChange={cambia('emisor')} /></label>
      <label>Fecha del documento<input className="ev-c" type="date" value={d.fecha} max={hoyLima()} onChange={cambia('fecha')} /></label>
      <label className="ev-a">{archivo ? `✓ ${archivo.name} · Cambiar` : '📎 Toma una foto o elige un PDF'}
        <input type="file" accept="image/*,application/pdf" onChange={e => { const f = e.target.files?.[0]; if (f) { setArchivo(f); setError(problemaArchivoPrivado(f) ?? '') } }} /></label>
      {error && <p className="ev-m" role="alert">{error}</p>}
      <p className="ev-s">Solo tú y TunayWasi ven el archivo. Los negocios aprobados ven el tipo, quién lo emitió, la fecha y los datos que confirma.</p>
      <div className="ev-f">
        <button type="button" className="ev-b" disabled={enviando} onClick={onCancelar}>Cancelar</button>
        <button className="ev-b ll" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar a revisión'}</button>
      </div>
    </form>
  )
}

/** Bloque «Evidencias del lote» de la ficha del caficultor. */
export const EvidenciasCaficultor: React.FC<{ producto: ProductoONE; caficultorId: string; caficultorNombre: string; isDemo?: boolean; onAviso: (t: string) => void }> =
({ producto: p, caficultorId, caficultorNombre, isDemo, onAviso }) => {
  const [lista, setLista] = useState<EvidenciaONE[] | null>(isDemo ? [] : null)
  const [falla, setFalla] = useState(false)
  const [abierto, setAbierto] = useState('')
  const [vuelta, setVuelta] = useState(0)
  useEffect(() => {
    if (isDemo) return
    let vigente = true
    setFalla(false)
    fetchEvidenciasByProducto(p.id, caficultorId).then(l => { if (vigente) setLista(l) })
      .catch(e => { console.error('[Evidencias] carga', e); if (vigente) setFalla(true) })
    return () => { vigente = false }
  }, [p.id, caficultorId, isDemo, vuelta])

  const nivel = nivelDelLote(p)
  const n = Number(nivel[1])
  const pasos = [['Sin verificar', 'Tu foto y lo que declaras. Todo lote empieza aquí.'], ['Verificado', 'Basta 1 documento aprobado.'], ['Verificado+', 'Basta 1 documento más.']]
  const publicado = ['activo', 'pausado', 'agotado'].includes(p.status)
  async function enviar({ tipo, emisor, fecha, archivo }: { tipo: string; emisor: string; fecha: string; archivo: File }) {
    if (isDemo) { setAbierto(''); onAviso('En la demostración no se envían documentos'); return }
    const archivoUrl = await subirArchivoPrivado(archivo, 'evidencias', caficultorId)
    await crearEvidencia({
      productoId: p.id, productoNombre: p.nombre, caficultorId, caficultorNombre, nivel: TIPOS[tipo].nivel, tipoDocumento: tipo,
      emisor, fechaDocumento: fecha, titulo: `${TIPOS[tipo].nombre} — ${p.nombre}`, archivoUrl, archivoTipo: archivo.type === 'application/pdf' ? 'pdf' : 'imagen',
    })
    setAbierto(''); setVuelta(v => v + 1); onAviso('Documento enviado a revisión')
  }
  return (
    <div className="ev" style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: 14, marginBottom: 16 }}>
      <Estilo />
      <div className="ev-f"><h3>Evidencias del lote</h3><SelloNivel nivel={nivel} /></div>
      <p className="ev-s" style={{ marginTop: 5 }}>Una evidencia es un papel que prueba lo que dices de tu café. Es opcional: puedes vender sin documentos. Con ellos, los negocios confían más en tu lote.</p>
      <ol className="ev-pasos">{pasos.map(([t, x], i) => (
        <li key={t} className={n > i ? 'ok' : i === n ? 'ya' : ''}><i aria-hidden="true">{n > i ? '✓' : i === n ? i + 1 : '🔒'}</i><b>{t}</b><p className="ev-s">{x}</p></li>
      ))}</ol>
      {falla ? <div className="ev-n" role="alert">No pudimos cargar tus documentos. <button className="ev-b" onClick={() => setVuelta(v => v + 1)}>Reintentar</button></div>
        : !lista ? <p className="ev-s" style={{ marginTop: 14 }}>Cargando tus documentos…</p> : <>
          {!publicado && <p className="ev-n">Podrás subir documentos cuando tu lote esté aprobado. Mientras tanto, mira cuáles puedes conseguir.</p>}
          {(['N2', 'N3'] as const).map(paso => (
            <div key={paso} className="ev-g">
              <h3>Documentos para {NOMBRE_NIVEL[paso]}</h3>
              <p className="ev-s">{paso === 'N3' && nivel === 'N1' ? '🔒 Se abre cuando tu lote sea Verificado.' : 'Con 1 aprobado subes de nivel. Si tienes el otro, agrégalo cuando quieras.'}</p>
              {documentosDelPaso(p, paso, lista).map(({ codigo, nombre, ayuda, estado, evidencia: e, puede }) => (
                <div key={codigo} className="ev-d">
                  <div className="ev-f"><b>{nombre}</b>{estado !== 'falta' && <span className={`ev-sello ${ESTADO[estado][0]}`}>{ESTADO[estado][1]}</span>}</div>
                  <p>{ayuda.que}</p>
                  <details><summary>¿Dónde lo consigo y qué debe decir?</summary><p><b>Quién lo da:</b> {ayuda.quien}</p><p><b>Debe decir:</b> {ayuda.debe}</p></details>
                  {e && <p className="ev-s">{[e.emisor, fechaCorta(e.fechaDocumento)].filter(Boolean).join(' · ')}</p>}
                  {estado === 'rechazado' && e?.motivoRechazo && <p className="ev-m"><b>Motivo:</b> {e.motivoRechazo}</p>}
                  {e && <EnlaceArchivo url={e.archivoUrl}>Ver archivo</EnlaceArchivo>}
                  {puede && (abierto === codigo
                    ? <FormDocumento tipo={codigo} onEnviar={enviar} onCancelar={() => setAbierto('')} />
                    : <div style={{ marginTop: 6 }}><button className="ev-b" aria-label={`${estado === 'rechazado' ? 'Corregir' : 'Agregar'}: ${nombre}`} onClick={() => setAbierto(codigo)}>{estado === 'rechazado' ? 'Subir de nuevo' : '+ Agregar'}</button></div>)}
                </div>
              ))}
            </div>
          ))}
        </>}
    </div>
  )
}

// ─── Negocio aprobado ────────────────────────────────────────────────────────

/** Dice qué se revisó, para que el sello no prometa de más. */
function resumen(nivel: NivelEvidencia, ficha: FichaLoteONE | null): string {
  if (nivel === 'N1') return 'La información la declara el caficultor. Este lote todavía no tiene documentos verificados.'
  const nombres = [...new Set(ficha?.documentos.map(d => (TIPOS[d.tipo]?.nombre ?? 'documento').toLowerCase()))]
  if (!nombres.length) return 'TunayWasi revisó documentos de este lote.'
  const soloOrigen = ficha!.documentos.every(d => d.tipo === 'TRACEABILITY_DOCUMENT')
  return `TunayWasi revisó: ${nombres.join(', ')}.${soloOrigen ? ' Prueba de dónde viene el café, no su calidad.' : ''}`
}
/** Lo que ve un negocio aprobado: documentos revisados y solo los datos que esos documentos confirman. */
export const EvidenciasNegocio: React.FC<{ producto: ProductoONE; sinTitulo?: boolean }> = ({ producto: p, sinTitulo }) => {
  const id = useId()
  const nivel = nivelDelLote(p)
  const [ficha, setFicha] = useState<FichaLoteONE | null>(null)
  const [falla, setFalla] = useState(false)
  useEffect(() => {
    let vigente = true
    setFicha(null); setFalla(false)
    if (nivel !== 'N1') fetchFichaLote(p.id).then(f => { if (vigente) { setFicha(f); setFalla(!f) } })
      .catch(e => { console.error('[Evidencias] ficha', e); if (vigente) setFalla(true) })
    return () => { vigente = false }
  }, [p.id, nivel])
  const datos = (Object.keys(DATOS) as DatoVerificado[]).filter(k => ficha?.datos?.[k])
  return (
    <div role="region" className="ev" aria-labelledby={sinTitulo ? undefined : id}>
      <Estilo />
      <div className="ev-f">{!sinTitulo && <h3 id={id}>Evidencias del lote</h3>}<SelloNivel nivel={nivel} /></div>
      <p style={{ marginTop: 8 }}>{resumen(nivel, ficha)}</p>
      {falla && <p className="ev-n">No pudimos cargar los documentos. Vuelve a abrir el lote.</p>}
      {!!datos.length && <dl>{datos.map(k => <div key={k}><dt>{DATOS[k].nombre}</dt><dd>{ficha!.datos[k]}{DATOS[k].unidad}</dd></div>)}</dl>}
      {ficha?.documentos.map(d => (
        <div key={d.evidenciaId} className="ev-d"><b>{TIPOS[d.tipo]?.nombre ?? 'Documento'}</b><p className="ev-s">{d.emisor} · {fechaCorta(d.fecha)}</p></div>
      ))}
      {!!ficha && <p className="ev-s" style={{ marginTop: 12 }}>TunayWasi revisa que el documento sea auténtico; no hizo el análisis.</p>}
    </div>
  )
}
