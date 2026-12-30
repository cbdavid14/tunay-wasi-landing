// /para-caficultores · Mockup: tunay-wasi-docs/static/mockups/screens/landing-para-caficultores.html
import React, { useState } from 'react'
import { navigate } from '@/router'
import { CUPOS_CAFICULTORES, useEnLista } from '../features'
import { cuposLibres, useLandingCifras } from '../landingCifras'
import { BotonIngreso, Marco, Preguntas, Ventana } from '../publicas/Marco'
import { Regalo } from '../publicas/Regalo'

const ACOPIO = 16 // S/ por kg, promedio 2026 según la Junta Nacional del Café
const soles = (n: number) => `S/ ${n.toLocaleString('es-PE')}`

const FINCAS = [
  { finca: 'Finca Vista Hermosa', nombre: 'Aydee Rojas Saldívar', lugar: 'Jaén, Cajamarca', variedades: 'Caturra y Geisha', foto: 'https://res.cloudinary.com/dtc9meqbc/image/upload/v1778767831/aydeFinca_rm5arr.jpg' },
  { finca: 'Finca Bello Horizonte', nombre: 'Darlyn John Sánchez Hilario', lugar: 'Oxapampa, Pasco', variedades: 'Geisha', foto: 'https://res.cloudinary.com/dtc9meqbc/image/upload/v1796967194/nsvpy2bcmkcrzoulk4z6.png' },
  { finca: 'Finca Don Pancho', nombre: 'Jose Antonio Rever Cruz', lugar: 'Chanchamayo, Junín', variedades: 'Geisha', foto: null },
]
const FotoFinca: React.FC<{ f: typeof FINCAS[number] }> = ({ f }) => f.foto
  ? <div className="foto-f" role="img" aria-label={`Foto de ${f.finca}`} style={{ background: `url(${f.foto}) center/cover` }} />
  : <div className="foto-f" aria-hidden="true">🌿</div>

const Calculadora: React.FC = () => {
  const [kg, setKg] = useState(50)
  const [precio, setPrecio] = useState(25)
  const total = kg * precio
  const mas = total - kg * ACOPIO
  return (
    <>
      <div className="calc">
        <div>
          <label htmlFor="ckg">Kilos que vendes: <output>{kg} kg</output></label><input type="range" id="ckg" min={5} max={500} step={5} value={kg} onChange={e => setKg(+e.target.value)} />
          <label htmlFor="cpr">Tu precio por kilo: <output>S/ {precio}</output></label><input type="range" id="cpr" min={10} max={80} value={precio} onChange={e => setPrecio(+e.target.value)} />
        </div>
        <div className="tarj res" aria-live="polite"><span>Recibes</span><b>{soles(total)}</b>
          <span>{mas > 0 ? `${soles(mas)} más que al precio de acopio` : mas < 0 ? `${soles(-mas)} menos que al precio de acopio` : 'Igual que al precio de acopio'} (S/ {ACOPIO} por kg).</span></div>
      </div>
      <p className="mini">Es un ejemplo, no una promesa de venta. No incluye el envío ni cargos del banco.</p>
    </>
  )
}

const LandingCaficultores: React.FC = () => {
  const enLista = useEnLista()
  const libres = cuposLibres(useLandingCifras())
  const hay = libres !== 0
  // Sin dato publicado no se muestra ningún número
  const quedan = libres === null ? `Primera etapa: ${CUPOS_CAFICULTORES} cupos` : libres === 1 ? `Queda 1 de ${CUPOS_CAFICULTORES} cupos` : `Quedan ${libres} de ${CUPOS_CAFICULTORES} cupos`
  const [finca, setFinca] = useState<number | null>(null)
  const [regalo, setRegalo] = useState(false)
  const f = finca === null ? null : FINCAS[finca]
  return (
    <Marco accion={[hay ? 'Quiero mi cupo' : 'Anotarme', 'productor']}>
      <header className="hero"><div>
        <span className="cupo">🌱 {hay ? quedan : 'Primera etapa completa'}</span>
        <h2 role="heading" aria-level={1}>Tu café llega al comprador <em>como lo produces en tu finca.</em></h2>
        <p>{hay ? 'Publica tu café verde, tostado o molido y fija tu precio. El comprador paga antes de que despaches.' : `Ya tenemos a los primeros ${CUPOS_CAFICULTORES} caficultores. Anótate y te avisamos cuando abramos la segunda etapa.`}</p>
        <BotonIngreso rol="productor">{hay ? 'Quiero vender mi café' : 'Anotarme para la segunda etapa'}</BotonIngreso>
        <span className="nota-l">Gratis · Sin comisión en esta etapa · Sin mínimo de stock</span>
      </div>
      <div className="tarj"><h3>Guía gratis: lleva tu cosecha a concursos</h3><p>Déjanos tu WhatsApp y ábrela aquí mismo.</p>
        <ul><li>Cómo preparar tu lote para concursos</li><li>Perfiles de taza que buscan los jueces</li><li>Qué muestra y papeles te van a pedir</li><li>Pasos para inscribirte</li></ul>
        <button type="button" className="cta" onClick={() => setRegalo(true)}>Ver la guía gratis</button></div></header>
      <div className="datos">
        <div><b>{libres === null ? CUPOS_CAFICULTORES : `${hay ? libres : CUPOS_CAFICULTORES} de ${CUPOS_CAFICULTORES}`}</b><span>{libres === null ? 'cupos en la primera etapa' : hay ? 'cupos libres' : 'cupos completos'}</span></div>
        <div><b>0%</b><span>comisión en esta etapa</span></div>
        <div><b>S/ {ACOPIO} por kg</b><span>promedio de acopio 2026, según la JNC</span></div>
      </div>
      <section className="sec osc"><h2>Tu café vale más que el precio de acopio.</h2><p>Aquí el comprador ve tu finca, tu variedad y tu proceso. El precio lo pones tú. Mueve las barras y mira cuánto recibirías.</p><Calculadora /></section>
      <section className="sec"><h2>Cinco pasos para empezar a vender</h2><ol className="pasos-l">
        <li><b>Regístrate</b>Con Google o WhatsApp, sin contraseña.</li>
        <li><b>Espera tu aprobación</b>Revisamos tu registro y te avisamos por WhatsApp.</li>
        <li><b>Completa tu finca</b>En la web o en la app Android, que podrás probar. Luego valida tu DNI con una selfie.</li>
        <li><b>Publica tu primer lote</b>Pon tu precio y los pesos que vendes. Lo revisamos antes de mostrarlo.</li>
        <li><b>Vende y cobra</b>{enLista ? 'Cuando abramos las compras, recibes el pedido, despachas y te pagamos.' : 'Recibes el pedido, despachas y te pagamos.'}</li></ol></section>
      <section className="sec osc"><h2>Lo que ganas</h2><div className="rej dos">
        <div className="tarj"><h3>💰 Tú fijas el precio</h3><p>Nadie te impone un tope. El comprador paga antes de que despaches.</p></div>
        <div className="tarj"><h3>🌐 Llegas a todo el Perú</h3><p>Cafeterías, tostadurías y hogares ven tu finca y tu café.</p></div>
        <div className="tarj"><h3>🤝 Sin comisión en esta etapa</h3><p>No te descontamos nada por vender. Puede haber cargos del banco. Te avisaremos antes de cualquier cambio.</p></div>
        <div className="tarj"><h3>🏔️ Tu origen tiene valor</h3><p>Muestra tu región, altitud, variedad y proceso. Eso hace único a tu café.</p></div></div></section>
      <section className="sec"><h2>Lo que puedes hacer en TunayWasi</h2><div className="rej">
        <div className="tarj"><h3>🌿 Mostrar tu finca</h3><p>Una página pública con fotos, región y variedades.</p></div>
        <div className="tarj"><h3>📦 Manejar tus lotes</h3><p>Cambia fotos, stock, pesos y precio desde el celular.</p></div>
        <div className="tarj"><h3>🔔 Recibir avisos</h3><p>Te avisamos cuando llega un pedido.</p></div>
        <div className="tarj"><h3>💳 Seguir tus pagos</h3><p>Ves cuándo pagó el comprador y cuándo te pagamos.</p></div>
        <div className="tarj"><h3>💬 Conversar por pedido</h3><p>Habla con el comprador sin salir de TunayWasi.</p></div>
        <div className="tarj"><h3>⭐ Ganar reputación</h3><p>Quienes compran califican tu café.</p></div></div></section>
      <section className="sec osc"><h2>Conoce a los primeros caficultores</h2><p>Ya tienen su lugar en la primera etapa.</p><div className="rej">
        {FINCAS.map((x, i) => <button key={x.finca} type="button" className="tarj toca" onClick={() => setFinca(i)}><FotoFinca f={x} /><h3>{x.finca}</h3><p><b>{x.nombre}</b><br />{x.lugar}<br />{x.variedades}</p><span className="ver-l">Conocer la finca →</span></button>)}</div></section>
      <section className="sec"><h2>Preguntas frecuentes</h2><div className="faq"><Preguntas lista={[
        ['¿Cuándo puedo empezar a vender?', enLista ? 'Cuando aprobemos tu registro puedes completar tu finca y publicar tu lote. Abriremos las compras cuando haya suficientes caficultores con café publicado, y te avisaremos.' : 'Cuando completes tu finca, valides tu DNI y revisemos tu primer lote.'],
        ['¿Cómo cobro y cuándo me llega el dinero?', 'El comprador paga antes de que despaches y TunayWasi guarda ese pago seguro. Cuando confirma que recibió el café, te pagamos a tu cuenta. Si no confirma ni reclama, el pago se libera 7 días después de llegar a la agencia. Pagamos las ventas a consumidores el viernes (corte el miércoles) y las ventas a empresas al día hábil siguiente.'],
        ['¿Qué pasa si el comprador reclama?', 'Guardamos el pago hasta resolver el caso. Si el reclamo no procede, te pagamos normalmente.'],
        ['¿Necesito instalar una app?', 'No. Todo funciona en la web, desde cualquier celular o computadora. También tenemos una app Android en prueba: cuando aprobemos tu registro, podrás pedir tu invitación. Tendrás la misma finca y los mismos lotes en las dos.'],
        ['¿Cuánto café necesito para publicar?', 'No hay mínimo. Tú decides los pesos que vendes: por ejemplo 5, 10, 30, 45 o 60 kg.'],
        ['¿Puedo vender café verde?', 'Sí, solo con tu DNI. Para vender tostado o molido necesitas RUC activo y Registro Sanitario de DIGESA. Te guiamos al crear el lote.'],
        ['¿Qué pasa si se llenan los cupos?', 'Te registras igual y quedas en la lista de la segunda etapa. Te avisaremos cuando abra.'],
      ]} /></div></section>
      <section className="fin"><h2>Tu finca. Tu precio. Tu comprador.</h2><p>{!hay ? `Los primeros ${CUPOS_CAFICULTORES} cupos están completos. Guarda tu lugar en la siguiente etapa.` : libres === null ? 'Regístrate y te avisamos por WhatsApp.' : `${quedan} en la primera etapa.`}</p><BotonIngreso rol="productor">{hay ? 'Registrar mi finca' : 'Anotarme para la segunda etapa'}</BotonIngreso></section>
      {regalo && <Regalo tipo="caficultor" onCerrar={() => setRegalo(false)} />}
      {f && <Ventana titulo={f.finca} onCerrar={() => setFinca(null)}>
        <FotoFinca f={f} /><h2>{f.finca}</h2><p><b>{f.nombre}</b></p>
        <dl className="dl-p"><dt>Lugar</dt><dd>{f.lugar}</dd><dt>Variedades</dt><dd>{f.variedades}</dd></dl>
        <button type="button" className="cta" onClick={() => navigate('/caficultores')}>Ver a los caficultores</button>
        <div className="nav-p"><button type="button" onClick={() => setFinca((finca! + FINCAS.length - 1) % FINCAS.length)}>← Anterior</button><button type="button" onClick={() => setFinca((finca! + 1) % FINCAS.length)}>Siguiente →</button></div>
      </Ventana>}
    </Marco>
  )
}

export default LandingCaficultores
