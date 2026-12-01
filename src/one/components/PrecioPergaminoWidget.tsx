import React, { useEffect, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/shared/firebase'

interface PreciosData {
  pergaminoSolKg: number
  nyCentavosLb: number
  tipoCambio: number
  actualizadoEn?: string
}

const DEFAULTS: PreciosData = {
  pergaminoSolKg: 8.50,
  nyCentavosLb: 1.84,
  tipoCambio: 3.74,
}

function tiempoRelativo(isoStr: string): string {
  const diff = Date.now() - new Date(isoStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `hace ${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs}h`
  return `hace ${Math.floor(hrs / 24)}d`
}

const PrecioPergaminoWidget: React.FC = () => {
  const [precios, setPrecios] = useState<PreciosData>(DEFAULTS)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    getDoc(doc(db, 'configuration', 'precios'))
      .then(snap => {
        if (snap.exists()) setPrecios({ ...DEFAULTS, ...snap.data() as PreciosData })
      })
      .catch(() => {})
      .finally(() => setCargando(false))
  }, [])

  if (cargando) return null

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap',
      background: 'rgba(201,110,75,0.06)', border: '1px solid rgba(201,110,75,0.18)',
      borderRadius: 10, padding: '10px 16px', marginBottom: 16,
    }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-terra)', textTransform: 'uppercase', letterSpacing: '0.08em', flexShrink: 0 }}>
        📊 Precios hoy
      </span>
      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', flex: 1 }}>
        <Stat label="Pergamino" value={`S/ ${precios.pergaminoSolKg.toFixed(2)}/kg`} color="var(--tw-terra)" />
        <Stat label="Bolsa NY" value={`$${precios.nyCentavosLb.toFixed(2)}/lb`} color="var(--tw-sage)" />
        <Stat label="Tipo cambio" value={`S/ ${precios.tipoCambio.toFixed(2)}`} />
      </div>
      {precios.actualizadoEn && (
        <span style={{ fontSize: 10, color: 'var(--tw-text-muted)', flexShrink: 0 }}>
          {tiempoRelativo(precios.actualizadoEn)}
        </span>
      )}
    </div>
  )
}

const Stat: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
    <span style={{ fontSize: 9, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</span>
    <span style={{ fontSize: 13, fontWeight: 700, color: color ?? 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{value}</span>
  </div>
)

export default PrecioPergaminoWidget
