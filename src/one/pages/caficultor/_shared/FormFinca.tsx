import React, { useState } from 'react'
import { db } from '../../../../shared/firebase'
import { doc, updateDoc } from 'firebase/firestore'
import { useCaficultorContext } from './CafLayout'

// Formulario «Datos de mi finca». Lo usan la página /mi-finca (al pulsar «Editar datos») y el drawer
// del paso «Datos de mi finca» en Inicio, para que los dos guarden lo mismo en one_usuarios/{id}.caficultor.
// En el drawer (`colapsable`) las secciones se pliegan para que el formulario quepa en la columna derecha.

export const CERTIFICACIONES: Record<string, string> = {
  organico: 'Orgánico · SENASA',
  comercio_justo: 'Comercio Justo · FLO',
  rainforest: 'Rainforest Alliance',
  utz: 'UTZ Certified',
}

const REGIONES = ['Amazonas', 'Ayacucho', 'Cajamarca', 'Cusco', 'Huánuco', 'Junín', 'Puno', 'San Martín', 'Ucayali']

const inpStyle: React.CSSProperties = {
  width: '100%', padding: '9px 12px', borderRadius: 9,
  border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
  color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
  boxSizing: 'border-box', outline: 'none', marginBottom: 10,
}
const inpLabel: React.CSSProperties = {
  fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)',
  textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 4,
}
const selectStyle: React.CSSProperties = { ...inpStyle, cursor: 'pointer' }

// Sección plegable (en la página se muestra siempre abierta y sin cabecera clicable)
const Seccion: React.FC<{
  titulo: string; nota?: string; colapsable: boolean; abiertaInicial?: boolean; children: React.ReactNode
}> = ({ titulo, nota, colapsable, abiertaInicial = true, children }) => {
  const [abierta, setAbierta] = useState(abiertaInicial)
  if (!colapsable) return <>{children}</>
  return (
    <div style={{ border: '1px solid var(--tw-border)', borderRadius: 10, marginBottom: 10, overflow: 'hidden' }}>
      <button
        type="button"
        onClick={() => setAbierta(a => !a)}
        aria-expanded={abierta}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px',
          background: 'var(--tw-bg)', border: 'none', cursor: 'pointer', textAlign: 'left',
          fontFamily: 'Montserrat, sans-serif', color: 'var(--tw-text)',
        }}
      >
        <span style={{ flex: 1, fontSize: 12, fontWeight: 700 }}>{titulo}</span>
        {nota && <span style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontWeight: 600 }}>{nota}</span>}
        <span style={{ fontSize: 10, color: 'var(--tw-text-muted)', transform: abierta ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}>▾</span>
      </button>
      {abierta && <div style={{ padding: '12px 12px 2px' }}>{children}</div>}
    </div>
  )
}

interface Props {
  /** Secciones plegables (drawer de Inicio). */
  colapsable?: boolean
  /** Se llama después de guardar bien. */
  onGuardado?: () => void
}

export const FormFinca: React.FC<Props> = ({ colapsable = false, onGuardado }) => {
  const { caficultor, setCaficultor, caficultorId, toast } = useCaficultorContext()

  const [fNombre,      setFNombre]      = useState(caficultor?.nombreFinca ?? '')
  const [fRegion,      setFRegion]      = useState(caficultor?.region ?? '')
  const [fDistrito,    setFDistrito]    = useState(caficultor?.distrito ?? '')
  const [fAltitud,     setFAltitud]     = useState(caficultor?.altitudMsnm ? String(caficultor.altitudMsnm) : '')
  const [fVariedades,  setFVariedades]  = useState(caficultor?.variedades ?? '')
  const [fHectareas,   setFHectareas]   = useState(caficultor?.hectareas ? String(caficultor.hectareas) : '')
  const [fCertif,      setFCertif]      = useState(caficultor?.certificacion ?? '')
  const [fDescripcion, setFDescripcion] = useState(caficultor?.historia ?? '')
  const [guardando,    setGuardando]    = useState(false)

  // El paso de Inicio se marca con región y altitud (lo mínimo para publicar); en el drawer se avisa si faltan.
  const faltaMinimo = colapsable && (!fRegion || !(Number(fAltitud) > 0))

  async function guardarFinca() {
    setGuardando(true)
    try {
      // El nombre de la finca va en caficultor.nombreFinca: antes sobrescribía el nombre de la persona
      // y, si quedaba vacío, Firestore rechazaba el guardado por el valor undefined.
      const cambios = {
        region: fRegion,
        distrito: fDistrito.trim(),
        altitudMsnm: Number(fAltitud) || 0,
        historia: fDescripcion.trim(),
        nombreFinca: fNombre.trim(),
        variedades: fVariedades.trim(),
        hectareas: Number(fHectareas) || 0,
        certificacion: fCertif,
      }
      await updateDoc(doc(db, 'one_usuarios', caficultorId), Object.fromEntries(
        Object.entries(cambios).map(([k, v]) => [`caficultor.${k}`, v])))
      setCaficultor(prev => prev ? { ...prev, ...cambios } : prev)
      toast('Datos de la finca guardados', 'ok')
      onGuardado?.()
    } catch (e) {
      console.error('guardarFinca', e)
      toast('No se pudieron guardar los datos de la finca', 'error')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div>
      <Seccion titulo="📍 Ubicación de la finca" nota="Obligatorio" colapsable={colapsable}>
        <label style={inpLabel} htmlFor="finca-nombre">Nombre de la finca</label>
        <input id="finca-nombre" style={inpStyle} value={fNombre} onChange={e => setFNombre(e.target.value)} placeholder="Ej: Finca El Mirador" />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label style={inpLabel} htmlFor="finca-region">Región</label>
            <select id="finca-region" style={selectStyle} value={fRegion} onChange={e => setFRegion(e.target.value)}>
              <option value="">Seleccionar</option>
              {REGIONES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label style={inpLabel} htmlFor="finca-altitud">Altitud (msnm)</label>
            <input id="finca-altitud" style={inpStyle} type="number" value={fAltitud} onChange={e => setFAltitud(e.target.value)} placeholder="Ej: 1900" />
          </div>
        </div>

        <label style={inpLabel} htmlFor="finca-distrito">Distrito</label>
        <input id="finca-distrito" style={inpStyle} value={fDistrito} onChange={e => setFDistrito(e.target.value)} placeholder="Ej: San Gabán" />
      </Seccion>

      <Seccion titulo="🌱 Cultivo" nota="Opcional" colapsable={colapsable} abiertaInicial={false}>
        <label style={inpLabel} htmlFor="finca-hectareas">Área cultivada (hectáreas)</label>
        <input id="finca-hectareas" style={inpStyle} type="number" step="0.1" value={fHectareas} onChange={e => setFHectareas(e.target.value)} placeholder="Ej: 4.5" />

        <label style={inpLabel} htmlFor="finca-variedades">Variedades principales</label>
        <input id="finca-variedades" style={inpStyle} value={fVariedades} onChange={e => setFVariedades(e.target.value)} placeholder="Ej: Caturra, Bourbon, Geisha" />

        <label style={inpLabel} htmlFor="finca-certif">Certificaciones (opcional)</label>
        <select id="finca-certif" style={selectStyle} value={fCertif} onChange={e => setFCertif(e.target.value)}>
          <option value="">Sin certificación aún</option>
          {Object.entries(CERTIFICACIONES).map(([id, txt]) => <option key={id} value={id}>{txt}</option>)}
        </select>
      </Seccion>

      <Seccion titulo="📖 Tu historia" nota="Opcional" colapsable={colapsable} abiertaInicial={false}>
        <label style={inpLabel} htmlFor="finca-historia">Descripción breve (para tu perfil)</label>
        <textarea
          id="finca-historia"
          style={{ ...inpStyle, resize: 'vertical', minHeight: 70 } as React.CSSProperties}
          value={fDescripcion}
          onChange={e => setFDescripcion(e.target.value)}
          placeholder="Cuéntale a los compradores sobre tu finca y tu café..."
          rows={3}
        />
      </Seccion>

      {faltaMinimo && (
        <div style={{ fontSize: 10, color: 'var(--tw-terra)', margin: '2px 0 8px' }}>
          Para completar este paso indica al menos la región y la altitud.
        </div>
      )}

      <button
        onClick={guardarFinca}
        disabled={guardando}
        style={{
          width: '100%', padding: '11px 20px', borderRadius: 11, border: 'none',
          background: 'var(--tw-terra)', color: '#fff',
          fontSize: 12, fontWeight: 700, cursor: guardando ? 'not-allowed' : 'pointer',
          fontFamily: 'Montserrat, sans-serif', opacity: guardando ? .6 : 1, marginTop: 4,
        }}
      >
        {guardando ? 'Guardando...' : 'Guardar datos de finca'}
      </button>
    </div>
  )
}

export default FormFinca
