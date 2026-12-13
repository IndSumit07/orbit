import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

if (process.platform === 'win32') {
  const compiler = path.join(process.env.SystemRoot, 'Microsoft.NET','Framework64','v4.0.30319','csc.exe')
  mkdirSync('dist', { recursive:true })
  execFileSync(compiler, ['/nologo','/optimize+','/platform:x64','/target:exe',
    '/reference:System.Web.Extensions.dll','/out:'+path.resolve('dist','OrbitLayout.exe'),path.resolve('electron','Layout.cs')],
    {stdio:'inherit',windowsHide:true})
}
