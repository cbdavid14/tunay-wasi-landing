// Cierra lo que esté escuchando en los puertos de los emuladores antes de levantarlos
// (npm run dev:emu). Solo procesos en LISTEN: no toca navegadores conectados.
import { execSync, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'

const PUERTOS = [8181, 9099, 4400, 4500, 8996, 8998, 8999] // 8996: archivos privados; 8998-8999: Lambda y Culqi falsos

const LSOF = ['/usr/sbin/lsof', '/usr/bin/lsof'].find(f => { try { execSync(`test -x ${f}`); return true } catch { return false } }) ?? 'lsof'

function pidsEscuchando() {
  const args = ['-nP', '-t', ...PUERTOS.map(p => `-iTCP:${p}`), '-sTCP:LISTEN']
  // lsof sale con código 1 si algún puerto de la lista está libre, aunque encuentre otros: leer stdout igual
  const r = spawnSync(LSOF, args, { encoding: 'utf8' })
  return [...new Set((r.stdout || '').split('\n').map(Number).filter(Boolean))].filter(pid => pid !== process.pid)
}

const matar = (pids, senal) => pids.forEach(pid => { try { process.kill(pid, senal) } catch {} })
const esperar = ms => new Promise(r => setTimeout(r, ms))

// Comprueba de verdad que el puerto se puede abrir, como hace el emulador (lsof no ve todo).
const libre = port => new Promise(r => {
  const srv = createServer().once('error', () => r(false)).once('listening', () => srv.close(() => r(true)))
  srv.listen(port, '0.0.0.0')
})
const ocupados = async () => (await Promise.all(PUERTOS.map(async p => (await libre(p)) ? null : p))).filter(Boolean)

let pids = pidsEscuchando()
if (pids.length) {
  console.log(`Cerrando emuladores anteriores en ${PUERTOS.join(', ')} (PID ${pids.join(', ')})`)
  matar(pids, 'SIGTERM')
  for (let i = 0; i < 20 && pidsEscuchando().length; i++) await esperar(500)
  pids = pidsEscuchando()
  if (pids.length) { matar(pids, 'SIGKILL'); await esperar(1000) }
}
const siguen = await ocupados()
if (siguen.length) {
  console.error(`❌ Siguen ocupados los puertos ${siguen.join(', ')} y no pude cerrar lo que los usa.`)
  console.error(`   Mira quién es con: lsof -nP ${siguen.map(p => `-iTCP:${p}`).join(' ')} -sTCP:LISTEN`)
  process.exit(1)
}

// Vite de este mismo proyecto que quedó abierto de corridas anteriores (5173-5199): se cierra para
// que la app vuelva a abrir en http://localhost:5173. No toca servidores de otras carpetas.
const VITE = Array.from({ length: 27 }, (_, i) => 5173 + i)
const r = spawnSync(LSOF, ['-nP', '-t', ...VITE.map(p => `-iTCP:${p}`), '-sTCP:LISTEN'], { encoding: 'utf8' })
const viejos = [...new Set((r.stdout || '').split('\n').map(Number).filter(Boolean))].filter(pid => {
  const c = spawnSync(LSOF, ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8' })
  return (c.stdout || '').split('\n').some(l => l === 'n' + process.cwd())
})
if (viejos.length) {
  console.log(`Cerrando ${viejos.length} servidor(es) Vite anteriores de este proyecto (PID ${viejos.join(', ')})`)
  matar(viejos, 'SIGTERM')
  await esperar(1000)
}
