// Cierra lo que esté escuchando en los puertos de los emuladores antes de levantarlos
// (npm run dev:emu). Solo procesos en LISTEN: no toca navegadores conectados.
import { execSync } from 'node:child_process'

const PUERTOS = [8181, 9099, 4400, 4500, 8998, 8999] // 8998-8999: Lambda y Culqi falsos

function pidsEscuchando() {
  const args = PUERTOS.map(p => `-iTCP:${p}`).join(' ')
  try {
    return [...new Set(execSync(`lsof -nP -t ${args} -sTCP:LISTEN`, { encoding: 'utf8' }).split('\n').map(Number).filter(Boolean))]
      .filter(pid => pid !== process.pid)
  } catch {
    return [] // lsof sale con código 1 cuando no encuentra nada
  }
}

const matar = (pids, senal) => pids.forEach(pid => { try { process.kill(pid, senal) } catch {} })
const esperar = ms => new Promise(r => setTimeout(r, ms))

let pids = pidsEscuchando()
if (pids.length === 0) process.exit(0)
console.log(`Cerrando emuladores anteriores en ${PUERTOS.join(', ')} (PID ${pids.join(', ')})`)
matar(pids, 'SIGTERM')
for (let i = 0; i < 20 && pidsEscuchando().length; i++) await esperar(500)
pids = pidsEscuchando()
if (pids.length) { matar(pids, 'SIGKILL'); await esperar(1000) }
if (pidsEscuchando().length) { console.error('No se pudieron liberar los puertos de los emuladores.'); process.exit(1) }
