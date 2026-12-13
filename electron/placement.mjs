import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

// A single worker serializes capture -> launch -> place for each selected
// window. It receives executable identities and bounds, never website URLs.
export function placementWorker() {
  const script = fileURLToPath(new URL('./layout.ps1', import.meta.url))
    .replace(/app\.asar([\\/])/, 'app.asar.unpacked$1')
  const ps = path.join(process.env.SystemRoot || 'C:\\Windows',
    'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const child = spawn(ps, ['-NoLogo','-NoProfile','-NonInteractive',
    '-ExecutionPolicy','Bypass','-File',script], {windowsHide:true,stdio:['pipe','pipe','ignore']})
  const lines = createInterface({input:child.stdout})
  let stopped = false, reply
  function stop() {
    stopped = true
    reply?.(false)
  }
  child.on('error',stop)
  child.stdin.on('error',stop)
  child.on('exit',stop)
  lines.on('line',line => reply?.(line.trim()==='1'))
  function send(request) {
    if (stopped) return Promise.resolve(false)
    return new Promise(resolve => {
      const timeout = setTimeout(() => {stop(); child.kill()}, 12000)
      reply = value => {
        clearTimeout(timeout)
        reply = undefined
        resolve(value)
      }
      child.stdin.write(JSON.stringify(request)+'\n')
    })
  }
  return {
    capture: () => send({action:'capture'}),
    place: (identity, placement) => send({
      action:'place', ...identity,
      zone:placement === 'maximize' ? {x:0,y:0,w:1000,h:1000} : placement,
    }),
    async finish() {
      await send({action:'finish'})
      child.stdin.end()
    },
  }
}
