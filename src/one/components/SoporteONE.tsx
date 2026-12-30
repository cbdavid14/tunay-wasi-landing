// /soporte · Mockup: tunay-wasi-docs/static/mockups/screens/landing-soporte.html
import React, { useState } from 'react'
import { useEnLista } from '../features'
import { Ir, Marco, Preguntas } from '../publicas/Marco'
import { CORREO, enlaceCorreo, enlaceWhatsapp } from '../publicas/sesion'

type Quien = 'todos' | 'caficultor' | 'comprador'
/** `lista`: solo se muestra mientras se entra por lista de espera. */
const PREGUNTAS: { q: Quien; p: string; r: string; lista?: boolean }[] = [
  { q: 'todos', lista: true, p: '¿Por qué estoy en la lista de espera?', r: 'Estamos abriendo por etapas: primero 20 caficultores y luego los compradores. Te avisaremos por WhatsApp cuando puedas entrar.' },
  { q: 'todos', p: '¿Cómo ingreso?', r: 'Con Google o con WhatsApp, sin contraseña. Con WhatsApp confirmas tu número con un código.' },
  { q: 'todos', p: 'No puedo ingresar con WhatsApp. ¿Qué hago?', r: 'Usa el mismo número que escribiste y confirma antes de 3 minutos. Si no funciona, entra con Google o escríbenos.' },
  { q: 'todos', p: '¿Hay app para celular?', r: 'La página funciona bien desde cualquier celular, también en iPhone. Además, los caficultores aprobados pueden pedir una invitación para probar la app Android. Todavía no está en Play Store.' },
  { q: 'caficultor', p: '¿Cuánto cuesta vender?', r: 'Nada durante esta etapa: 0% de comisión. Después será 5% + IGV por venta completada y avisaremos con 30 días de anticipación.' },
  { q: 'caficultor', p: '¿Cuándo me pagan?', r: 'Cuando el comprador confirma que recibió el café. Las ventas a personas se pagan el viernes (corte el miércoles) y las ventas a empresas, al día hábil siguiente. Si nadie confirma ni reclama, se libera 7 días después de llegar a la agencia.' },
  { q: 'caficultor', p: '¿Qué necesito para vender?', r: 'Tu DNI, una selfie y fotos de tu finca. Para café tostado o molido, también RUC y Registro Sanitario de DIGESA.' },
  { q: 'caficultor', p: '¿Qué pesos puedo vender?', r: 'Los que tú decidas, por ejemplo 5, 10, 30, 45 o 60 kg.' },
  { q: 'comprador', p: '¿Cómo pago?', r: 'Las personas pagan con Yape o transferencia; las empresas, por transferencia. Subes tu comprobante y lo revisamos.' },
  { q: 'comprador', p: '¿Es seguro pagar aquí?', r: 'Sí. Guardamos tu pago hasta que confirmes que recibiste el café. No pagues fuera de TunayWasi: esas compras no están protegidas.' },
  { q: 'comprador', p: '¿Cuánto cuesta el envío?', r: 'Hasta 5 kg lo pagas al comprar. Con más peso, lo pagas en la agencia al recoger. Es gratis si llegas a los kilos que indica el caficultor.' },
  { q: 'comprador', p: '¿Puedo cancelar un pedido?', r: 'Sí, antes de que el caficultor registre la guía de envío. Te devolvemos todo en 3 a 5 días hábiles.' },
  { q: 'comprador', p: 'Mi café llegó mal. ¿Qué hago?', r: 'Tómale fotos y repórtalo desde tu pedido: tienes 48 horas si compraste como persona y 72 como empresa. Guardamos el pago mientras lo resolvemos.' },
  { q: 'comprador', p: 'El caficultor no responde. ¿Qué hago?', r: 'Escríbenos por WhatsApp con tu número de pedido y lo vemos contigo.' },
]
const FILTROS: [Quien, string][] = [['todos', 'Todas'], ['caficultor', 'Quiero vender'], ['comprador', 'Quiero comprar']]
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const Whatsapp: React.FC<{ children: React.ReactNode; texto?: string; ancho?: boolean }> = ({ children, texto, ancho }) => <a className="cta wa" style={ancho ? undefined : { maxWidth: 300 }} href={enlaceWhatsapp(texto)} target="_blank" rel="noopener noreferrer">{children}</a>

const SoporteONE: React.FC = () => {
  const enLista = useEnLista()
  const [quien, setQuien] = useState<Quien>('todos')
  const [busca, setBusca] = useState('')
  const b = simple(busca.trim())
  const lista = PREGUNTAS.filter(x => (!x.lista || enLista) && (quien === 'todos' || x.q === quien || x.q === 'todos') && (!b || simple(x.p + x.r).includes(b)))
  return (
    <Marco volver>
      <header className="cab"><h2 role="heading" aria-level={1}>¿En qué podemos <em>ayudarte?</em></h2><p>Busca tu pregunta o escríbenos. Atendemos por WhatsApp de lunes a sábado, de 9 a. m. a 6 p. m.</p>
        <div className="cont4">
          <div className="tarj"><h3>💬 WhatsApp</h3><p>+51 905 933 391<br />La forma más rápida.</p><Whatsapp ancho>Escribir</Whatsapp></div>
          <div className="tarj"><h3>✉️ Correo</h3><p>{CORREO}<br />Para enviar documentos.</p><a className="cta lin" href={enlaceCorreo('Consulta')}>Enviar correo</a></div>
          <div className="tarj"><h3>📖 Guías</h3><p>Paso a paso para vender o comprar.</p><Ir className="cta lin" href="/docs">Ver guías</Ir></div>
          <div className="tarj"><h3>📋 Reclamos</h3><p>Libro de Reclamaciones, conforme a ley.</p><Ir className="cta lin" href="/reclamaciones">Abrir libro</Ir></div>
        </div></header>
      <section className="sec"><h2>Preguntas frecuentes</h2>
        <div style={{ maxWidth: 820 }}>
          <div className="fil" role="group" aria-label="¿Quién eres?">{FILTROS.map(([v, t]) => <button key={v} type="button" aria-pressed={quien === v} onClick={() => setQuien(v)}>{t}</button>)}</div>
          <input className="busca-l" type="search" placeholder="Buscar, por ejemplo: envío" aria-label="Buscar una pregunta" value={busca} onChange={e => setBusca(e.target.value)} style={{ marginTop: 12 }} />
        </div>
        <div className="faq" aria-live="polite">{lista.length ? <Preguntas lista={lista.map(x => [x.p, x.r])} /> : <><p style={{ padding: '20px 0' }}>No encontramos esa pregunta.</p><Whatsapp>Preguntar por WhatsApp</Whatsapp></>}</div>
      </section>
      <section className="fin"><h2>¿No encontraste tu respuesta?</h2><p>Escríbenos y lo vemos contigo.</p><Whatsapp>Escribir por WhatsApp</Whatsapp></section>
    </Marco>
  )
}

export default SoporteONE
