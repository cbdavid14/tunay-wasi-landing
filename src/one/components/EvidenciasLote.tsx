// Evidencias de un lote en pantalla: las del caficultor (sube por pasos) y las que ve un negocio aprobado.
// Quien compra para su hogar no las ve.
import React, { useEffect, useId, useState } from 'react'
import type { EvidenciaONE, FichaLoteONE, NivelEvidencia, ProductoONE } from '../types'
import { crearEvidencia, fetchEvidenciasByProducto, fetchFichaLote } from '../service'
import { problemaArchivoPrivado, subirArchivoPrivado } from '../archivosPrivados'
import { DATOS, fechaCorta, fechaValida, hoyLima, nivelDelLote, NOMBRE_NIVEL, documentosDelPaso, TIPOS, type DatoVerificado } from '../evidencias'
import { EnlaceArchivo } from './EnlaceArchivo'
import { Ayuda } from './Ayuda'

const CSS = `
.ev{font:400 13px/1.5 Montserrat,sans-serif;color:var(--tw-text)}
.ev p{margin:0}.ev h3{margin:0;font:800 14px Montserrat,sans-serif}
.ev-s{color:var(--tw-text-muted);font-size:12px}
.ev-f{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.ev-sello{display:inline-flex;padding:3px 10px;border-radius:99px;border:1px solid var(--tw-border);font:700 11.5px Montserrat,sans-serif;white-space:nowrap;color:var(--tw-text);background:var(--tw-card)}
.ev-sello.N2,.ev-sello.APPROVED{background:#8faf8a;border-color:#8faf8a;color:#1f3028}.ev-sello.N3{background:#3b5c37;border-color:#3b5c37;color:#fdf6ee}.ev-sello.REJECTED{border-color:#a34a2a;background:#a34a2a;color:#fdf6ee}
.ev-nv{list-style:none;display:flex;margin:14px 0 0;padding:0}.ev-nv li{position:relative;flex:1;display:grid;justify-items:center;gap:5px;font-size:12px;font-weight:600;color:var(--tw-text-muted);text-align:center}
.ev-nv i{position:relative;z-index:1;width:28px;height:28px;box-sizing:border-box;border-radius:50%;border:1.5px solid var(--tw-border);background:var(--tw-card);display:grid;place-items:center;font:700 12px Montserrat,sans-serif}
.ev-nv li+li::before{content:"";position:absolute;top:13px;right:50%;width:100%;height:2px;background:var(--tw-border)}
.ev-nv .ok i{background:#3b5c37;border-color:#3b5c37;color:#fdf6ee}.ev-nv li.ok+li.ok::before{background:#6d8e68}.ev-nv .ya i{border-color:var(--tw-terra);color:var(--tw-terra)}.ev-nv [aria-current]{color:var(--tw-text);font-weight:800}
.ev-fd{border-top:1px solid var(--tw-border)}.ev-fd>summary{display:flex;align-items:center;gap:8px;min-height:46px;cursor:pointer;list-style:none}.ev-fd>summary::-webkit-details-marker{display:none}
.ev-fd>summary b{flex:1}.ev-fd>summary em{font:700 12px Montserrat,sans-serif;color:var(--tw-text-muted)}.ev-fd>summary em.aprobado{color:var(--tw-ok,#3b5c37)}.ev-fd>summary em.rechazado{color:#a34a2a}.ev-fd>summary em.mas{color:var(--tw-terra)}
[data-theme=dark] .ev-fd>summary em.aprobado{color:#a8c8a3}[data-theme=dark] .ev-fd>summary em.rechazado{color:#f0a788}
.ev-fd>summary::after{content:'›';font-size:18px;color:var(--tw-text-muted);transition:transform .15s}.ev-fd[open]>summary::after{transform:rotate(90deg)}.ev-fd>summary:focus-visible{outline:3px solid #6d8e68;outline-offset:2px}
.ev-in{padding-bottom:13px}.ev-in p+p{margin-top:6px}.ev-in a{display:inline-flex;align-items:center;min-height:36px;color:var(--tw-terra);font-weight:700}
.ev-liga{min-height:40px;padding:0;border:0;background:none;color:var(--tw-terra);font:700 12.5px Montserrat,sans-serif;text-decoration:underline;cursor:pointer}
.ev-datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(70px,1fr));gap:6px;margin:12px 0 10px}.ev-datos div{padding:8px 2px;border-radius:9px;background:var(--tw-bg);text-align:center}.ev-datos b{display:block;font-size:15px}.ev-datos span{font-size:11px;color:var(--tw-text-muted)}
.ev-b{min-height:44px;padding:0 18px;border:1px solid var(--tw-terra);border-radius:10px;background:none;color:var(--tw-terra);font:700 13px Montserrat,sans-serif;cursor:pointer}
.ev-b.ll{background:#a34a2a;border-color:#a34a2a;color:#fff}.ev-b:disabled{opacity:.55;cursor:default}
.ev form{display:grid;gap:13px;margin-top:14px;padding-top:14px;border-top:1px solid var(--tw-border)}.ev label{display:grid;gap:5px;font-weight:600}
.ev-c{width:100%;box-sizing:border-box;min-height:46px;padding:9px 12px;border:1px solid var(--tw-border);border-radius:10px;background:var(--tw-bg);color:var(--tw-text);font:500 16px Montserrat,sans-serif}
.ev .ev-a{position:relative;place-items:center;padding:16px 12px;border:2px dashed #6d8e68;border-radius:10px;text-align:center;overflow-wrap:anywhere}.ev-a input{position:absolute;inset:0;width:100%;opacity:0;cursor:pointer}.ev-a:focus-within{outline:3px solid #6d8e68;outline-offset:2px}
.ev .ev-m{margin-top:8px;padding:9px 12px;border-left:4px solid #a34a2a;border-radius:6px;background:var(--tw-bg);overflow-wrap:anywhere}
.ev .ev-n{margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--tw-bg);border:1px solid var(--tw-border)}
`
const Estilo = () => <style>{CSS}</style>
const ESTADO = { aprobado: '✓ Aprobado', rechazado: 'Corregir', revision: '⏳ En revisión' } as const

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

const DICE = { N1: 'Sube 1 de estos documentos para ser Verificado.', N2: 'Con 1 documento más llegas a Verificado+.', N3: 'Tu lote ya tiene el nivel más alto.' }

/** Bloque «Nivel de tu lote» de la ficha del caficultor: los tres niveles en una línea y solo los documentos que tocan. */
export const EvidenciasCaficultor: React.FC<{ producto: ProductoONE; caficultorId: string; caficultorNombre: string; isDemo?: boolean; onAviso: (t: string) => void }> =
({ producto: p, caficultorId, caficultorNombre, isDemo, onAviso }) => {
  const [lista, setLista] = useState<EvidenciaONE[] | null>(isDemo ? [] : null)
  const [falla, setFalla] = useState(false)
  const [abierto, setAbierto] = useState('')
  const [otros, setOtros] = useState(false)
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
  const publicado = ['activo', 'pausado', 'agotado'].includes(p.status)
  // Se ven los que ya subió y los del paso que sigue; los demás del nivel que ya tiene, si los pide.
  const pasos = (['N2', 'N3'] as const).filter(x => Number(x[1]) <= n + 1 || (lista ?? []).some(e => TIPOS[e.tipoDocumento ?? '']?.nivel === x))
    .flatMap(x => documentosDelPaso(p, x, lista ?? []).map(d => ({ ...d, sigue: Number(x[1]) === n + 1 })))
  const visibles = pasos.filter(d => otros || d.sigue || d.estado !== 'falta')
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
      <h3>Nivel de tu lote</h3>
      <ol className="ev-nv">{(['N1', 'N2', 'N3'] as const).map((x, i) => (
        <li key={x} className={n > i ? 'ok' : i === n ? 'ya' : ''} aria-current={n === i + 1 ? 'step' : undefined}><i aria-hidden="true">{n > i ? '✓' : i + 1}</i>{NOMBRE_NIVEL[x]}</li>
      ))}</ol>
      {falla ? <div className="ev-n" role="alert">No pudimos cargar tus documentos. <button className="ev-b" onClick={() => setVuelta(v => v + 1)}>Reintentar</button></div>
        : !lista ? <p className="ev-s" style={{ marginTop: 14 }}>Cargando tus documentos…</p> : <>
          <p style={{ margin: '12px 0 8px' }}>{!publicado ? 'Podrás subir documentos cuando tu lote esté aprobado. Mientras tanto, mira cuáles puedes conseguir.' : DICE[nivel]}</p>
          {visibles.map(({ codigo, nombre, ayuda, estado, evidencia: e, puede }) => (
            <details key={codigo} className="ev-fd">
              <summary><b>{nombre}</b><em className={estado === 'falta' ? 'mas' : estado}>{estado !== 'falta' ? ESTADO[estado] : puede ? '+ Agregar' : 'Ver'}</em></summary>
              <div className="ev-in">
                {estado === 'rechazado' && e?.motivoRechazo && <p className="ev-m" style={{ marginBottom: 8 }}><b>Motivo:</b> {e.motivoRechazo}</p>}
                <p>{ayuda.que}</p>
                <p><b>Quién lo da:</b> {ayuda.quien}</p>
                <p><b>Debe decir:</b> {ayuda.debe}</p>
                {e && <p className="ev-s">{[e.emisor, fechaCorta(e.fechaDocumento)].filter(Boolean).join(' · ')}</p>}
                {e && <EnlaceArchivo url={e.archivoUrl}>Ver archivo</EnlaceArchivo>}
                {puede && (abierto === codigo
                  ? <FormDocumento tipo={codigo} onEnviar={enviar} onCancelar={() => setAbierto('')} />
                  : <div style={{ marginTop: 10 }}><button className="ev-b" aria-label={`${estado === 'rechazado' ? 'Corregir' : 'Agregar'}: ${nombre}`} onClick={() => setAbierto(codigo)}>{estado === 'rechazado' ? 'Subir de nuevo' : '+ Subir documento'}</button></div>)}
              </div>
            </details>
          ))}
          {publicado && !otros && visibles.length < pasos.length && <button className="ev-liga" onClick={() => setOtros(true)}>+ Agregar otro documento (opcional)</button>}
          <Ayuda k="evidencias" />
        </>}
    </div>
  )
}

// ─── Negocio aprobado ────────────────────────────────────────────────────────

/** Solo cuando hace falta aclarar, para que el sello no prometa de más. */
function aclaracion(nivel: NivelEvidencia, ficha: FichaLoteONE | null): string {
  if (nivel === 'N1') return 'Este lote todavía no tiene documentos revisados. La información la declara el caficultor.'
  return ficha?.documentos.length && ficha.documentos.every(d => d.tipo === 'TRACEABILITY_DOCUMENT') ? 'Prueba de dónde viene el café, no su calidad.' : ''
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
  const dice = aclaracion(nivel, ficha)
  const datos = (Object.keys(DATOS) as DatoVerificado[]).filter(k => ficha?.datos?.[k])
  return (
    <div role="region" className="ev" aria-labelledby={sinTitulo ? undefined : id}>
      <Estilo />
      <div className="ev-f">{!sinTitulo && <h3 id={id}>Nivel del lote</h3>}<SelloNivel nivel={nivel} /></div>
      {falla && <p className="ev-n">No pudimos cargar los documentos. Vuelve a abrir el lote.</p>}
      {!!datos.length && <div className="ev-datos">{datos.map(k => <div key={k}><b>{ficha!.datos[k]}{DATOS[k].unidad.trim() === '%' ? '%' : ''}</b><span>{DATOS[k].corto}</span></div>)}</div>}
      {!!ficha?.documentos.length && <div style={{ marginTop: datos.length ? 0 : 10 }}>{ficha.documentos.map(d => (
        <details key={d.evidenciaId} className="ev-fd">
          <summary><b>{TIPOS[d.tipo]?.nombre ?? 'Documento'}</b><em className="aprobado">✓ Revisado</em></summary>
          <div className="ev-in ev-s"><p>Lo emitió: {d.emisor} · {fechaCorta(d.fecha)}</p><p>TunayWasi comprobó que el documento es auténtico. No hizo el análisis.</p></div>
        </details>
      ))}</div>}
      {dice && <p className="ev-s" style={{ marginTop: 8 }}>{dice}</p>}
    </div>
  )
}
