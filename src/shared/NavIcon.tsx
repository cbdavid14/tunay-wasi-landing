import React from 'react'

type NavIconName =
  | 'home' | 'coffee' | 'cart' | 'package' | 'person'
  | 'settings' | 'plant' | 'wheat' | 'building' | 'handshake'
  | 'lab' | 'chat' | 'book' | 'door' | 'logout' | 'star' | 'lightning'
  | 'bell' | 'lock' | 'card' | 'truck' | 'pin' | 'mountain' | 'store' | 'clipboard'

const paths: Record<NavIconName, React.ReactElement> = {
  home: (
    <>
      <path d="M3 12L12 4l9 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M5 10.5V20a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-9.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </>
  ),
  coffee: (
    <>
      <path d="M6 6h12l-1.5 11a2 2 0 0 1-2 1.8H7.5a2 2 0 0 1-2-1.8L4 6Z" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M16 9h2a2 2 0 0 1 0 4h-2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M8 2v2M11 2v2M14 2v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </>
  ),
  cart: (
    <>
      <path d="M2 3h2.5l2.8 12h9.7L19.5 7H6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="9.5" cy="20" r="1.6" fill="currentColor"/>
      <circle cx="17" cy="20" r="1.6" fill="currentColor"/>
    </>
  ),
  package: (
    <>
      <path d="M3 9l9-6 9 6v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9Z" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M9 22V12h6v10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
      <path d="M9 9l3-2 3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
    </>
  ),
  plant: (
    <>
      <path d="M12 22V10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M12 10C12 10 6 7 4 2c3 0 8 3 8 8Z" fill="currentColor"/>
      <path d="M12 16C12 16 18 13 20 8c-3 0-8 3-8 8Z" fill="currentColor" opacity=".6"/>
    </>
  ),
  wheat: (
    <>
      <path d="M12 22V8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M12 16l-3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M12 16l3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M12 12l-3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M12 12l3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M12 8l-2-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
      <path d="M12 8l2-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </>
  ),
  building: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="1" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M9 4V2.5h6V4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none"/>
      <rect x="9" y="13" width="6" height="9" rx=".5" fill="currentColor" opacity=".35"/>
      <rect x="6" y="8" width="3" height="3" rx=".4" fill="currentColor" opacity=".5"/>
      <rect x="15" y="8" width="3" height="3" rx=".4" fill="currentColor" opacity=".5"/>
      <rect x="6" y="13" width="3" height="3" rx=".4" fill="currentColor" opacity=".4"/>
      <rect x="15" y="13" width="3" height="3" rx=".4" fill="currentColor" opacity=".4"/>
    </>
  ),
  handshake: (
    <>
      <path d="M4 7l3-3 3.5 2.5L14 4l4 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M4 17l3 3 3.5-2.5 3.5 2.5 4-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M4 7v10M20 7v10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </>
  ),
  lab: (
    <>
      <path d="M9 2v8L4 18a1 1 0 0 0 .9 1.5h14.2A1 1 0 0 0 20 18l-5-8V2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M8 2h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M7 15h4M13 17h2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".5"/>
    </>
  ),
  chat: (
    <>
      <path d="M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7l-4 3V5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round"/>
      <path d="M8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".6"/>
    </>
  ),
  book: (
    <>
      <path d="M4 4a1 1 0 0 1 1-1h9l5 5v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4Z" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M13 3v5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M8 12h8M8 15h5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".5"/>
    </>
  ),
  door: (
    <>
      <rect x="4" y="2" width="16" height="20" rx="1" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <circle cx="15" cy="12" r="1.2" fill="currentColor"/>
    </>
  ),
  logout: (
    <>
      <path d="M15 3h4a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
      <path d="M10 17l5-5-5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M15 12H3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
    </>
  ),
  star: (
    <>
      <path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round"/>
    </>
  ),
  lightning: (
    <>
      <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8Z" fill="currentColor" opacity=".85"/>
    </>
  ),
  bell: (
    <>
      <path d="M6 10a6 6 0 0 1 12 0v5l2 2H4l2-2v-5Z" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
      <circle cx="12" cy="16" r="1.5" fill="currentColor"/>
    </>
  ),
  card: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M2 10h20" stroke="currentColor" strokeWidth="1.8"/>
      <path d="M6 15h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".6"/>
    </>
  ),
  truck: (
    <>
      <path d="M1 3h13v12H1Z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round"/>
      <path d="M14 7h4l3 4v4h-7V7Z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round"/>
      <circle cx="5.5" cy="17.5" r="1.8" fill="currentColor"/>
      <circle cx="17.5" cy="17.5" r="1.8" fill="currentColor"/>
    </>
  ),
  pin: (
    <>
      <path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7Z" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <circle cx="12" cy="9" r="2.5" fill="currentColor" opacity=".7"/>
    </>
  ),
  mountain: (
    <>
      <path d="M3 20L9 8l4 7 3-4 5 9H3Z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round"/>
      <path d="M16 4l1.5 3h-3L16 4Z" fill="currentColor" opacity=".5"/>
    </>
  ),
  store: (
    <>
      <path d="M3 7l2-4h14l2 4v2a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0V7Z" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M5 11v9h14v-9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
      <rect x="9" y="15" width="6" height="5" rx=".5" fill="currentColor" opacity=".35"/>
    </>
  ),
  clipboard: (
    <>
      <rect x="6" y="3" width="12" height="17" rx="1" stroke="currentColor" strokeWidth="1.8" fill="none"/>
      <path d="M9 3V2h6v1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none"/>
      <path d="M9 9h6M9 12h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".5"/>
    </>
  ),
}

interface NavIconProps {
  name: NavIconName
  size?: number
  style?: React.CSSProperties
}

export function NavIcon({ name, size = 16, style }: NavIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={{ display: 'block', flexShrink: 0, ...style }}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

export default NavIcon
