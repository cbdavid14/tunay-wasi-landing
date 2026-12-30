// /para-compradores · Mockup: tunay-wasi-docs/static/mockups/screens/landing-para-compradores.html
import React, { useState } from 'react'
import { useEnLista, useFeatures } from '../features'
import { BotonIngreso, Ir, Marco } from '../publicas/Marco'
import { Regalo } from '../publicas/Regalo'

type Tipo = 'b2c' | 'b2b'

const SelectorComprador: React.FC = () => {
  const lista = useEnLista()
  const { b2b } = useFeatures()
  const [regalo, setRegalo] = useState<Tipo | null>(null)
  // Viene de las tarjetas del catálogo (?para=): esa opción va primero y marcada; la otra queda a la mano
  const pedido = new URLSearchParams(window.location.search).get('para')
  const para: Tipo | null = pedido === 'b2c' ? 'b2c' : pedido === 'b2b' && b2b ? 'b2b' : null
  const tarjeta = (tipo: Tipo) => {
    const negocio = tipo === 'b2b'
    return (
      <div key={tipo} className={`tarj${tipo === para ? ' elegida' : ''}`}>
        {tipo === para && <span className="cupo">✓ Tu elección</span>}
        <h3>{negocio ? '🏪 Para mi negocio' : '☕ Para mí o mi hogar'}</h3>
        <p>{negocio ? 'Café verde y tostado por kilo para cafeterías y tostadurías.' : 'Café tostado, molido o verde en los pesos que ofrece cada caficultor.'}</p>
        {negocio ? <ul><li>{lista ? 'Plantilla gratis para calcular tus costos' : 'Pago seguro por transferencia'}</li><li>Validamos tu RUC</li></ul>
          : <ul><li>{lista ? 'Guía gratis para preparar café en casa' : 'Pago seguro con Yape o transferencia'}</li><li>Envío a Lima y provincias</li></ul>}
        <button type="button" className="ver-b" onClick={() => setRegalo(tipo)}>{negocio ? 'Pedir la plantilla gratis' : 'Pedir la guía gratis'}</button>
        <BotonIngreso rol={negocio ? 'negocio' : 'buyer_b2c'} className={(para ?? 'b2c') === tipo ? 'cta' : 'cta lin'}>
          {negocio ? (lista ? 'Unirme como empresa' : 'Comprar para mi negocio') : lista ? 'Unirme a la lista' : 'Comprar para mí'}</BotonIngreso>
      </div>
    )
  }
  const orden: Tipo[] = !b2b ? ['b2c'] : para === 'b2b' ? ['b2b', 'b2c'] : ['b2c', 'b2b']
  return (
    <Marco>
      <section className="sec" style={{ textAlign: 'center' }}>
        <span className="cupo">{lista ? '🔔 Abriremos las compras pronto' : '☕ Ya puedes comprar'}</span>
        <h2 role="heading" aria-level={1} style={{ margin: '0 auto' }}>{para === 'b2c' ? 'Café para ti y tu hogar' : para === 'b2b' ? 'Café para tu negocio' : '¿Cómo compras café?'}</h2>
        <p style={{ margin: '14px auto 0' }}>{lista ? 'Estamos sumando a los primeros caficultores. Únete a la lista y te avisamos cuando puedas comprar.' : 'Café peruano directo de la finca, para tu casa o tu negocio.'}</p>
        <div className="elige" style={b2b ? undefined : { gridTemplateColumns: '1fr', maxWidth: 440 }}>{orden.map(tarjeta)}</div>
        <p style={{ margin: '28px auto 0' }}>{lista ? '¿Solo quieres mirar?' : '¿Prefieres ver primero?'} <Ir href="/" style={{ color: 'var(--l-acento)' }}>Ver el catálogo</Ir></p>
      </section>
      {regalo && <Regalo tipo={regalo} onCerrar={() => setRegalo(null)} />}
    </Marco>
  )
}

export default SelectorComprador
