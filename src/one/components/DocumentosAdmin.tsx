// Admin — quién tiene cada DNI o RUC (REG-01/02). Solo el admin puede leer one_documentos.
import { useEffect, useState } from 'react'
import { deleteDoc, doc, getDoc } from 'firebase/firestore'
import { db } from '../../shared/firebase'
import { esDniValido, esRucValido } from '../documentos'
import { claveDni, clavesDe, claveRuc } from '../documentosBase'

const ROL: Record<string, string> = { seller: 'Caficultor', buyer_b2b: 'Empresa', buyer_b2c: 'Consumidor' }
const duenoDe = async (clave: string) => (await getDoc(doc(db, 'one_documentos', clave))).data()?.uid as string | undefined

/** Antes de aprobar: avisa si el DNI o el RUC es de otra cuenta. */
export function AvisoDocumento({ uid, dni, ruc }: { uid: string; dni?: string | null; ruc?: string | null }) {
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null)
  useEffect(() => {
    let vigente = true
    const claves = clavesDe({ dni, ruc })
    setEstado(null)
    if (!claves.length) return
    Promise.all(claves.map(async c => ({ c, dueno: await duenoDe(c) }))).then(l => {
      if (!vigente) return
      const nombre = (c: string) => c.replace('_', ' ')
      const ajeno = l.find(x => x.dueno && x.dueno !== uid)
      const suelto = l.find(x => !x.dueno)
      setEstado(ajeno ? { ok: false, texto: `⚠ ${nombre(ajeno.c)} está registrado en otra cuenta. No apruebes hasta aclararlo.` }
        : suelto ? { ok: false, texto: `⚠ ${nombre(suelto.c)} todavía no está registrado a esta cuenta. Pide que lo vuelva a enviar.` }
        : { ok: true, texto: '✓ Documento único: ninguna otra cuenta lo usa' })
    }).catch(e => { console.error('[AvisoDocumento]', e); if (vigente) setEstado({ ok: false, texto: 'No se pudo revisar si el documento está repetido.' }) })
    return () => { vigente = false }
  }, [uid, dni, ruc])
  if (!estado) return null
  return <p role={estado.ok ? 'status' : 'alert'} style={{ margin: '6px 0 0', fontSize: 12, fontWeight: 600, color: estado.ok ? '#4f7449' : '#c85046' }}>{estado.texto}</p>
}

/** Accesos: busca a quién pertenece un número y, si se registró por error, lo libera. */
export function BuscarDocumento({ onToast, onPregunta }: {
  onToast: (t: string, tipo?: 'ok' | 'error' | 'info') => void
  onPregunta: (p: { titulo: string; detalle: string; boton: string; hacer: () => Promise<void> }) => void
}) {
  const [numero, setNumero] = useState('')
  const [r, setR] = useState<{ clave: string; nombre?: string; detalle: string } | null>(null)
  const [buscando, setBuscando] = useState(false)
  const valido = esDniValido(numero) || esRucValido(numero)

  async function buscar(e: React.FormEvent) {
    e.preventDefault()
    if (!valido) return
    setBuscando(true); setR(null)
    try {
      const clave = numero.length === 8 ? claveDni(numero) : claveRuc(numero)
      const uid = await duenoDe(clave)
      if (!uid) { setR({ clave, detalle: 'Ninguna cuenta lo usa.' }); return }
      const u = (await getDoc(doc(db, 'one_usuarios', uid))).data()
      setR({ clave, nombre: u?.nombre || 'Sin nombre', detalle: [ROL[u?.rol] ?? 'Sin tipo de cuenta', u?.email, u?.telefono].filter(Boolean).join(' · ') })
    } catch (err) {
      console.error('[BuscarDocumento]', err)
      onToast('No se pudo buscar. Inténtalo de nuevo.', 'error')
    } finally { setBuscando(false) }
  }

  return (
    <>
      <h3>DNI o RUC repetido</h3>
      <div className="aa-caja">
        <form className="aa-fila" onSubmit={buscar}>
          <input className="aa-busca" style={{ margin: 0 }} inputMode="numeric" maxLength={11} aria-label="DNI o RUC" placeholder="Escribe un DNI o RUC"
            value={numero} onChange={e => { setNumero(e.target.value.replace(/\D/g, '')); setR(null) }} />
          <button type="submit" className="aa-btn" disabled={!valido || buscando}>{buscando ? 'Buscando…' : 'Buscar'}</button>
        </form>
        {r && <div className="aa-fila">
          <div className="aa-txt" role="status"><b>{r.nombre ?? 'Libre'}</b>{r.detalle}</div>
          {r.nombre && <button type="button" className="aa-btn no" onClick={() => onPregunta({
            titulo: `¿Liberar el ${r.clave.replace('_', ' ')}?`,
            detalle: `Hoy es de ${r.nombre}. Otra cuenta podrá registrarlo. Hazlo solo si se escribió por error.`,
            boton: 'Liberar',
            hacer: async () => { await deleteDoc(doc(db, 'one_documentos', r.clave)); setR({ clave: r.clave, detalle: 'Ninguna cuenta lo usa.' }) },
          })}>Liberar</button>}
        </div>}
      </div>
    </>
  )
}
