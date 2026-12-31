import React, { useState } from 'react'
import { navigate } from '@/router'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { FormFinca } from './_shared/FormFinca'
import { TarjetaCaficultor } from '../../components/caficultores/TarjetaCaficultor'
import { faltaParaPublicar, fichaPublica, type FichaCaficultor } from '../../ficha'

const FincaView: React.FC = () => {
  const { caficultor, caficultorId, productos, estadoKyc, isDemo } = useCaficultorContext()
  const [vista, setVista] = useState<{ ficha: FichaCaficultor | null; motivo: string }>({ ficha: null, motivo: '' })
  const lotes = productos.filter(p => p.status === 'activo').length
  const aprobado = isDemo || estadoKyc === 'ACTIVO'
  const verPerfil = () => navigate(`/caficultor/${encodeURIComponent(caficultorId)}`)

  return (
    <div className="po-cols" style={{ display: 'flex', gap: 28, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={{ flex: '1 1 320px', maxWidth: 560, minWidth: 0 }}>
        <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>Mi Finca</h2>
        <FormFinca onCambio={(d, certs) => {
          const falta = faltaParaPublicar(d)
          setVista({
            // Vista previa con lo que se está escribiendo, aunque todavía no esté guardado ni aprobado
            ficha: fichaPublica(caficultorId, {
              rol: 'seller', nombre: caficultor?.nombre ?? '',
              caficultor: { ...d, proceso: d.procesos, activo: true, scoreConfianza: caficultor?.scoreConfianza, totalCalificaciones: caficultor?.totalCalificaciones },
            }, certs),
            motivo: !d.perfilVisible ? 'Perfil oculto: los compradores no ven tu tarjeta.' : falta.length ? `Tu tarjeta aparecerá cuando completes: ${falta.join(', ')}.` : '',
          })
        }} />
        {aprobado && (
          <button type="button" onClick={verPerfil} style={{ display: 'block', margin: '12px auto 0', border: 'none', background: 'none', color: 'var(--tw-terra)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
            Ver mi perfil público →
          </button>
        )}
      </div>
      <aside style={{ flex: '0 1 280px', minWidth: 240, fontFamily: 'Montserrat, sans-serif' }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 12 }}>Así te ven los compradores</div>
        {vista.motivo
          ? <div style={{ padding: 16, border: '1px dashed var(--tw-border-dark)', borderRadius: 12, fontSize: 12, lineHeight: 1.5, color: 'var(--tw-text-muted)' }}>{vista.motivo}</div>
          : vista.ficha && <TarjetaCaficultor ficha={vista.ficha} lotes={lotes} />}
        <p style={{ fontSize: 11, lineHeight: 1.5, color: 'var(--tw-text-muted)' }}>
          {!aprobado && 'Se publicará cuando TunayWasi apruebe tu cuenta. '}Tu nombre, las reseñas y los lotes los pone TunayWasi: no se editan aquí.
        </p>
      </aside>
    </div>
  )
}

interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMiFinca: React.FC<Props> = ({ caficultorId, isDemo = false }) => (
  <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="perfil">
    <FincaView />
  </CafLayout>
)

export default CafMiFinca
