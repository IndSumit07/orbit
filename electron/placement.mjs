import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

export const helperPath = fileURLToPath(new URL('../dist/OrbitLayout.exe', import.meta.url))
  .replace(/app\.asar([\\/])/, 'app.asar.unpacked$1')

// Correlate replies by request ID. Slow windows must not hold up other launches.
export function placementWorker() {
  const child = spawn(helperPath, [], {windowsHide:true,stdio:['pipe','pipe','ignore']})
  const pending = new Map()
  let stopped = false, serial = 0
  function stop() {
    if (stopped) return
    stopped = true
    for (const done of pending.values()) done('unavailable')
    child.stdin.end()
  }
  child.on('error',stop)
  child.stdin.on('error',stop)
  child.on('exit',stop)
  createInterface({input:child.stdout}).on('line',line => {
    const [id, result]=line.trim().split(' ')
    pending.get(Number(id))?.(result)
  })
  function send(data) {
    const id=++serial
    if (stopped) return Promise.resolve('unavailable')
    return new Promise(resolve => {
      const timeout = setTimeout(() => {stop(); child.kill()}, 9000)
      pending.set(id,result => {
        clearTimeout(timeout)
        pending.delete(id)
        resolve(result)
      })
      child.stdin.write(JSON.stringify({...data,id})+'\n')
    })
  }
  return {
    inspect: target => send({action:'inspect',...target}),
    async capture() {
      const result=send({action:'capture'})
      const snapshot=serial
      return await result === 'ok' ? snapshot : 0
    },
    place: (snapshot,identity,placement) => send({
      action:'place',snapshot,...identity,
      zone:placement === 'maximize' ? {x:0,y:0,w:1000,h:1000} : placement,
    }),
    async finish() {
      await send({action:'finish'})
      stop()
    },
  }
}

// Dispatch in workspace order. Only wait for the preceding placement when
// another launch could be mistaken for it (same executable or Store identity).
export function placementQueue(worker, report) {
  const jobs=new Map()
  return {
    async launch(entry, target, placement, start) {
      const key=(target.store || target.path).toLowerCase()
      if (jobs.has(key)) await jobs.get(key)
      const snapshot=placement && await worker.capture()
      await start()
      if (!placement) return
      const result=snapshot ? worker.place(snapshot,target,placement) : Promise.resolve('unavailable')
      jobs.set(key,result.then(status=>report(entry,status,placement)))
    },
    async finish() {
      await Promise.all(jobs.values())
      await worker.finish()
    },
  }
}
