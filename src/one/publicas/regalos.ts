// Los regalos de las landings: una sola lista para la ventana que los entrega y la página donde se ven.
// Los archivos están en public/recursos.
export type TipoRegalo = 'caficultor' | 'b2c' | 'b2b'
export interface DatosRegalo {
  /** Último tramo del enlace: /recursos/{id}. Los correos ya lo usan. */
  id: string
  para: string
  cosa: 'guía' | 'plantilla'
  titulo: string
  detalle: string
  archivo: string
  formato: string
  /** Imagen y nombre de cada página; la primera es la portada. */
  hojas: [string, string][]
}

const paginas = (nombre: string, n: number) => Array.from({ length: n }, (_, i): [string, string] => [`/recursos/${nombre}-${i + 1}.webp`, `Página ${i + 1}`])

export const REGALOS: Record<TipoRegalo, DatosRegalo> = {
  caficultor: {
    id: 'guia-caficultor', para: 'Para caficultores', cosa: 'guía', titulo: 'De la Cosecha al Concurso', detalle: 'Cómo preparar tu mejor lote y qué te van a pedir para presentarlo.',
    archivo: '/recursos/guia-caficultor.pdf', formato: 'PDF · 11 páginas', hojas: paginas('caficultor', 11),
  },
  b2c: {
    id: 'guia-preparacion', para: 'Para tu hogar', cosa: 'guía', titulo: 'Guía para preparar café en casa', detalle: 'V60, prensa francesa, AeroPress y espresso, paso a paso.',
    archivo: '/recursos/guia-preparacion.pdf', formato: 'PDF · 10 páginas', hojas: paginas('preparacion', 10),
  },
  b2b: {
    id: 'plantilla-costos-b2b', para: 'Para tu negocio', cosa: 'plantilla', titulo: 'Plantilla de costos', detalle: 'Compara tres proveedores y calcula cuánto te cuesta cada taza.',
    archivo: '/recursos/plantilla-costos-b2b.xlsx', formato: 'Excel · también abre en Google Sheets',
    hojas: [['/recursos/plantilla-prov.png', 'Compara tres proveedores'], ['/recursos/plantilla-taza.png', 'Costo por taza']],
  },
}

export const regaloDeRuta = (ruta: string): DatosRegalo | undefined =>
  Object.values(REGALOS).find(r => ruta === `/recursos/${r.id}` || ruta === `/${r.id}`)
