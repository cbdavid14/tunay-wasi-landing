// /docs y /docs/:guia · Mockup: tunay-wasi-docs/static/mockups/screens/landing-docs.html
import React, { useContext, useRef } from 'react'
import { useEnLista } from '../features'
import { BotonIngreso, Ir, Marco } from '../publicas/Marco'
import { SesionPublica, enlaceWhatsapp } from '../publicas/sesion'

interface Guia {
  grupo: 'Para caficultores' | 'Para compradores'
  id: string
  titulo: string
  sub: string
  pasos: [string, string][]
  /** Se usa cuando las compras están abiertas. */
  compras?: boolean
  /** Pantalla de la web donde se hace, para quien ya tiene ese rol. */
  pantalla?: [string, string]
}

const CAFICULTORES: Guia[] = [
  { grupo: 'Para caficultores', id: 'crear-caf', titulo: 'Crear tu cuenta', sub: 'Entras a la lista de los primeros 20 caficultores.', pasos: [['Abre la página para caficultores', 'Toca «Quiero vender mi café».'], ['Entra con Google o WhatsApp', 'Sin contraseña. Con WhatsApp confirmas tu número con un código.'], ['Espera tu aprobación', 'Déjanos tu celular y te avisamos cuando puedas continuar.']] },
  { grupo: 'Para caficultores', id: 'finca', titulo: 'Completar Mi Finca', sub: 'Es lo que verá el comprador.', pantalla: ['seller', '/mi-finca'], pasos: [['Abre «Mi Finca»', 'Escribe el nombre, la ubicación y la altitud.'], ['Cuenta tu historia', 'Una frase corta y cómo empezó tu finca.'], ['Sube fotos', 'De la finca y de tu café. Que sean tuyas.'], ['Configura tus envíos', 'Elige desde qué agencia despachas.']] },
  { grupo: 'Para caficultores', id: 'identidad', titulo: 'Validar tu identidad', sub: 'Así protegemos a compradores y caficultores.', pantalla: ['seller', '/mi-cuenta'], pasos: [['Ten tu DNI a la mano', 'Busca un lugar con buena luz.'], ['Toma las fotos', 'Una de tu DNI y una selfie. Son privadas.'], ['Espera la revisión', 'Te avisamos cuando tu cuenta esté validada.']] },
  { grupo: 'Para caficultores', id: 'lote', titulo: 'Publicar un lote', sub: 'Tú pones el precio y los pesos.', pantalla: ['seller', '/mis-lotes'], pasos: [['Abre «Mis lotes» y toca agregar', 'Elige verde, tostado o molido.'], ['Completa los datos', 'Variedad, proceso, altitud y cosecha.'], ['Pon precio, stock y pesos', 'Por ejemplo 5, 10 o 45 kg.'], ['Sube fotos y envía a revisión', 'Lo revisamos antes de mostrarlo en el catálogo.']] },
  { grupo: 'Para caficultores', id: 'despachar', titulo: 'Despachar y cobrar', sub: 'Desde el pedido hasta tu pago.', compras: true, pantalla: ['seller', '/mis-pedidos'], pasos: [['Recibe el aviso', 'El pago ya está confirmado cuando te toca despachar.'], ['Prepara el paquete', 'Bolsa hermética y saco o caja sellada.'], ['Despacha en 48 horas hábiles', 'Registra la guía y sube su foto.'], ['Cobra', 'Cuando el comprador confirma: el viernes en ventas a personas y al día hábil siguiente en ventas a empresas.']] },
  { grupo: 'Para caficultores', id: 'app', titulo: 'Probar la app Android', sub: 'Es opcional. En la web tienes lo mismo.', pantalla: ['seller', '/probar-app'], pasos: [['Pide tu invitación', 'Cuando aprobemos tu registro, toca «Quiero probarla» en tu portal y escribe el correo de Google de tu celular.'], ['Abre el correo', 'Hazlo en tu celular Android y entra con ese mismo correo.'], ['Instala la app', 'Tu celular te pedirá permiso porque está en prueba y aún no está en Play Store.'], ['Entra con tu misma cuenta', 'Verás tu finca y tus lotes.']] },
]
const COMPRADORES: Guia[] = [
  { grupo: 'Para compradores', id: 'crear-com', titulo: 'Crear tu cuenta', sub: 'Entra y elige tu café.', pasos: [['Elige cómo compras', 'Para tu hogar o para tu negocio.'], ['Entra con Google o WhatsApp', 'Sin contraseña.'], ['Mira el catálogo', 'Conoce los lotes y las fincas.']] },
  { grupo: 'Para compradores', id: 'pedido', titulo: 'Hacer un pedido', sub: 'Elige, paga y sube tu comprobante.', compras: true, pantalla: ['buyer', '/'], pasos: [['Elige tu café', 'Revisa la finca, el proceso y los pesos.'], ['Elige el envío', 'Hasta 5 kg lo pagas al comprar. Con más peso, al recoger en la agencia.'], ['Paga', 'Personas: Yape o transferencia. Empresas: transferencia.'], ['Sube tu comprobante', 'Lo revisamos y avisamos al caficultor.']] },
  { grupo: 'Para compradores', id: 'seguir', titulo: 'Seguir y confirmar', sub: 'Tu pago está guardado hasta que confirmes.', compras: true, pasos: [['Abre «Mis pedidos»', 'Verás en qué paso está.'], ['Revisa la guía', 'Úsala para seguir el envío en la agencia.'], ['Revisa el paquete', 'Si llegó mal, toma fotos antes de abrirlo.'], ['Confirma o reporta', 'Tienes 48 horas como persona y 72 como empresa para reclamar.']] },
  { grupo: 'Para compradores', id: 'empresa', titulo: 'Validar tu empresa', sub: 'Se hace en tu primer pedido.', compras: true, pasos: [['Ten tu RUC activo', 'Y la Ficha RUC en PDF o foto.'], ['Envíala al hacer tu pedido', 'Queda por validar mientras la revisamos.'], ['Sigue comprando', 'Con tu empresa aprobada, los siguientes pedidos no se detienen.']] },
]
/** Mientras las compras no abren, solo lo que un comprador necesita saber ahora. */
const COMPRADORES_EN_LISTA: Guia[] = [
  { grupo: 'Para compradores', id: 'crear-com', titulo: 'Unirte a la lista', sub: 'Te avisamos apenas puedas comprar.', pasos: [['Elige cómo compras', 'Para tu hogar o para tu negocio.'], ['Entra con Google o WhatsApp', 'Sin contraseña.'], ['Mira el catálogo', 'Mientras esperas, puedes conocer los lotes y las fincas. Si compras para tu negocio, ten listo tu RUC activo y tu Ficha RUC.']] },
  { grupo: 'Para compradores', id: 'pedido', titulo: 'Cómo será comprar', sub: 'Así funcionará cuando abramos las compras.', compras: true, pasos: [['Eliges tu café', 'Conoces la finca, el proceso y los pesos.'], ['Pagas', 'Con Yape o transferencia. Las empresas, solo por transferencia.'], ['Guardamos tu pago', 'El caficultor cobra cuando confirmas que recibiste el café.'], ['Si llega mal, lo reportas', 'Guardamos el pago mientras lo resolvemos.']] },
]

const DocsONE: React.FC<{ path: string }> = ({ path }) => {
  const enLista = useEnLista()
  const rol = useContext(SesionPublica)?.rol
  const cuerpo = useRef<HTMLDivElement>(null)
  const guias = [...CAFICULTORES, ...(enLista ? COMPRADORES_EN_LISTA : COMPRADORES)]
  const id = path.split('?')[0].split('/')[2]
  const n = Math.max(0, guias.findIndex(g => g.id === id))
  const g = guias[n]
  // Cambiar de guía no llena el historial: «Volver» sale de la documentación al primer toque
  const ir = (x: Guia) => {
    window.history.replaceState(window.history.state, '', `/docs/${x.id}`)
    window.dispatchEvent(new PopStateEvent('popstate'))
    if ((cuerpo.current?.getBoundingClientRect().top ?? 0) < 60 || window.innerWidth <= 760) cuerpo.current?.scrollIntoView()
  }
  const suya = g.pantalla && (rol === g.pantalla[0] || (g.pantalla[0] === 'buyer' && rol?.startsWith('buyer'))) ? g.pantalla[1] : null
  return (
    <Marco volver>
      <header className="cab"><h2 role="heading" aria-level={1}>Guías <em>paso a paso</em></h2><p>Lo que necesitas para vender o comprar café, explicado en pocos pasos.</p></header>
      <div className="dos-c">
        <nav className="indice guias" aria-label="Guías">{guias.map((x, i) => <React.Fragment key={x.id}>
          {x.grupo !== guias[i - 1]?.grupo && <b>{x.grupo}</b>}
          <button type="button" aria-current={i === n || undefined} onClick={() => ir(x)}>{x.titulo}{enLista && x.compras ? ' · Pronto' : ''}</button>
        </React.Fragment>)}</nav>
        <div className="txt-l" ref={cuerpo} style={{ scrollMarginTop: 80 }}>
          <span className="cupo">{g.grupo}</span><h3 style={{ fontSize: 36 }}>{g.titulo}</h3><p>{g.sub}</p>
          {enLista && g.compras && <div className="aviso">🔔 Todavía no abrimos las compras. Te avisaremos cuando puedas usar esta parte.</div>}
          <ol className="guia-p">{g.pasos.map(([a, d]) => <li key={a}><b>{a}</b>{d}</li>)}</ol>
          {suya && <p style={{ margin: '0 0 18px' }}><Ir href={suya}>Abrir esta pantalla →</Ir></p>}
          {!rol && (g.id === 'crear-caf' || g.grupo === 'Para compradores') && <p style={{ margin: '0 0 22px' }}><BotonIngreso rol={g.id === 'crear-caf' ? 'productor' : 'buyer_b2c'}>{g.id === 'crear-caf' ? 'Quiero vender mi café' : enLista ? 'Unirme a la lista' : 'Crear mi cuenta'}</BotonIngreso></p>}
          <div className="guia-n">{n ? <button type="button" className="cta lin" onClick={() => ir(guias[n - 1])}>← {guias[n - 1].titulo}</button> : <span />}{n < guias.length - 1 && <button type="button" className="cta" onClick={() => ir(guias[n + 1])}>{guias[n + 1].titulo} →</button>}</div>
          <p style={{ marginTop: 28 }}>¿Te quedaste en un paso? <a href={enlaceWhatsapp(`Hola, necesito ayuda con la guía: ${g.titulo}`)} target="_blank" rel="noopener noreferrer">Pide ayuda por WhatsApp</a></p>
        </div>
      </div>
    </Marco>
  )
}

export default DocsONE
