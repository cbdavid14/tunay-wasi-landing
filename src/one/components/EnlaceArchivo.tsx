import React from 'react'
import { useEnlaceArchivo } from '../archivosPrivados'

/** Enlace a un archivo que puede estar en Storage privado (gs://) o en una URL pública antigua. */
export const EnlaceArchivo: React.FC<{
  url: string | undefined | null
  children: React.ReactNode
  style?: React.CSSProperties
}> = ({ url, children, style }) => {
  const { enlace, cargando, error } = useEnlaceArchivo(url)
  if (!url) return null
  if (cargando) return <span style={{ ...style, opacity: 0.6 }}>cargando…</span>
  if (error || !enlace) return <span style={{ ...style, opacity: 0.6 }}>sin acceso</span>
  return <a href={enlace} target="_blank" rel="noopener noreferrer" style={style}>{children}</a>
}

/** Miniatura de una imagen privada; si es PDF o no carga, muestra un enlace. */
export const ImagenArchivo: React.FC<{
  url: string | undefined | null
  alt: string
  style?: React.CSSProperties
  className?: string
  onClick?: (enlace: string) => void
}> = ({ url, alt, style, className, onClick }) => {
  const { enlace, cargando, error } = useEnlaceArchivo(url)
  if (!url) return null
  if (cargando) return <div style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, opacity: 0.6 }}>cargando…</div>
  if (error || !enlace) return <div style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, opacity: 0.6 }}>sin acceso</div>
  const esPdf = /\.pdf$/i.test(url.split('?')[0])
  if (esPdf) return <a href={enlace} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>Ver PDF</a>
  return <img src={enlace} alt={alt} style={style} className={className} onClick={onClick ? () => onClick(enlace) : undefined} />
}
