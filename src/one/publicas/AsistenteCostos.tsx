// Dos formas de usar la plantilla de costos: con una IA, pegando estas instrucciones, o llenando el Excel.
// La conversación ocurre en la cuenta de IA de cada persona: aquí no se envía ni se guarda nada.
// Mockup: tunay-wasi-docs/static/mockups/screens/landing-regalos.html#plantilla
import React, { useState } from 'react'
import { Ventana } from './Marco'
import type { DatosRegalo } from './regalos'

const INSTRUCCIONES = `Actúa como un experto en costos de cafeterías y tostadurías en Perú. Ayúdame a entender mis costos y a crear mi propia plantilla. Háblame simple, sin términos contables.

CÓMO TRABAJAR
- Hazme UNA pregunta a la vez y espera mi respuesta.
- Primero pregunta qué negocio tengo: cafetería, tostaduría, restaurante, oficina u otro. Salta lo que no me sirva.
- Si no sé un dato, dime cómo averiguarlo o propón un valor y márcalo «estimado».
- No inventes precios de mercado. Muestra cada cálculo, en soles.
- Pregunta si mis precios incluyen IGV y no mezcles precios con IGV y sin IGV.

QUÉ AVERIGUAR
1. Café: si compro verde o tostado, precio por kilo, kilos por compra, flete y kilos que uso al mes.
2. Pérdidas: peso que pierdo al tostar, costo de tostar y café que se desperdicia al preparar.
3. Taza: gramos de café, leche, vaso, filtro y otros insumos de cada bebida.
4. Gastos del mes: local, sueldos, luz, agua, gas y comisiones de cobro.
5. Ventas: tazas o kilos que vendo al mes y a qué precio.

QUÉ ENTREGARME
- Costo real por kilo tostado y por taza.
- Lo que gano por taza y cuántas debo vender al mes para cubrir mis gastos.
- Comparación de hasta tres proveedores por costo real, no solo por precio por kilo.
- Qué pasa si el café sube 10 %.
- Las tres mejoras que más me ayudarían.
- Mi plantilla: una tabla con fórmulas para copiar en Excel o Google Sheets.

Antes de terminar, revisa las sumas y haz una lista de los datos estimados. Recuérdame confirmar los impuestos con mi contador.

Empieza con la primera pregunta.`

const ASISTENTES = [['ChatGPT', 'https://chatgpt.com/'], ['Claude', 'https://claude.ai/new'], ['Gemini', 'https://gemini.google.com/app']]

export const AsistenteCostos: React.FC<{ regalo: DatosRegalo }> = ({ regalo }) => {
  const [copiado, setCopiado] = useState(false)
  const [leer, setLeer] = useState(false)
  const [fallo, setFallo] = useState(false)
  async function copiar() {
    try {
      await navigator.clipboard.writeText(INSTRUCCIONES)
      setCopiado(true); setFallo(false); setLeer(false)
    } catch {
      // Algunos navegadores dentro de otras apps no dejan copiar: se muestra el texto para hacerlo a mano
      setFallo(true); setLeer(true)
    }
  }
  return <>
    <div className="asis">
      <div className="tarj uno">
        <span className="cupo">Nuevo</span><h4>Arma tu plantilla con un experto en costos</h4>
        <p>Convierte tu inteligencia artificial en un asesor que te pregunta, te explica y calcula con los números de tu negocio.</p>
        <ol><li>Copia las instrucciones.</li><li>Pégalas en ChatGPT, Claude o Gemini.</li><li>Responde sus preguntas y pide tu tabla para Excel.</li></ol>
        <div className="asis-b"><button type="button" className="cta" onClick={() => void copiar()}>{copiado ? '✓ Copiadas' : 'Copiar instrucciones'}</button><button type="button" className="cta lin" onClick={() => { setFallo(false); setLeer(true) }}>Leerlas primero</button></div>
        <div role="status">{copiado && <div className="asis-ok"><b>Listo. Ahora pégalas en tu asistente:</b><br />{ASISTENTES.map(([nombre, url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{nombre} ↗</a>)}</div>}</div>
      </div>
      <div className="tarj">
        <h4>Llena la plantilla tú mismo</h4><p>Completa las celdas crema y lo demás se calcula solo.</p>
        <ol><li>Compara tres proveedores.</li><li>Calcula cuánto te cuesta cada taza.</li></ol>
        <a className="cta" href={regalo.archivo} download>Descargar la plantilla</a><span className="nota-l">{regalo.formato}</span>
      </div>
    </div>
    <div className="asis-x">
      <b>Ejemplo de cómo te ayuda</b>
      <p>¿A cuánto compras el kilo de café y cuánto pagas de flete?</p>
      <p className="yo">Verde a S/ 28. Compro 60 kg y el flete me sale S/ 90.</p>
      <p>Entonces cada kilo te llega a S/ 29.50. Si pierdes 16 % al tostar y gastas S/ 6 en tostar cada kilo (ambos estimados), <b>tu café tostado cuesta S/ 42.26 por kilo</b>. ¿Quieres que lo compare con otro proveedor?</p>
      <span className="nota-l">La inteligencia artificial puede equivocarse: revisa los números. No pegues datos personales ni bancarios.</span>
    </div>
    <h4 className="asis-h">Así es la plantilla</h4>
    {leer && <Ventana titulo="Instrucciones para tu asistente" onCerrar={() => setLeer(false)}>
      <h2>Instrucciones para tu asistente</h2>
      {fallo && <p className="err-p" role="alert">Tu navegador no permitió copiar. Mantén presionado el texto para seleccionarlo todo y cópialo.</p>}
      <div className="asis-t" tabIndex={0}>{INSTRUCCIONES}</div>
      <button type="button" className="cta" onClick={() => void copiar()}>Copiar instrucciones</button>
    </Ventana>}
  </>
}
