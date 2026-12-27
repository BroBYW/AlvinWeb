/* Photographs the board's objects. Run it from a folder that has three@0.170,
   three-mesh-bvh@0.7.8, three-gpu-pathtracer@0.0.23, puppeteer-core and
   alvin-resume.png (page one of the resume), leather-normal.png (textures.py) and fonts/*.woff2 in it:
     node <site>/tools/render.mjs <site> <out> <scale> <samples> [names...] */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const lib = process.cwd()
const puppeteer = (await import('file:///' + createRequire(lib + '/x.js').resolve('puppeteer-core').replaceAll('\\', '/'))).default
const [site, out, scale, samples, ...only] = process.argv.slice(2)
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json' }
const server = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0])
  const f = u.startsWith('/lib/') ? path.join(lib, u.slice(5)) : u.startsWith('/fonts/') ? path.join(lib, 'fonts', u.slice(7)) : u.startsWith('/site/') ? path.join(site, u.slice(6)) : null
  if (!f || !fs.existsSync(f)) return s.writeHead(404).end()
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' })
  fs.createReadStream(f).pipe(s)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, userDataDir: path.join(lib, process.env.PROFILE ?? 'profile-' + process.pid), protocolTimeout: 900000, args: ['--ignore-gpu-blocklist', '--use-angle=d3d11', '--force-high-performance-gpu'] })
fs.mkdirSync(out, { recursive: true })
const names = only.length ? only : ['hook', 'tack', 'compass', 'charts', 'badge', 'ticket', 'resume', 'envelope', 'seal-ac']
for (const name of names) {
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log(name, 'error', e.message))
  p.on('console', (m) => m.type() === 'error' && console.log(name, m.text().slice(0, 300)))
  await p.goto(`http://127.0.0.1:${server.address().port}/site/tools/studio.html`)
  await p.waitForFunction(() => window.ready, { timeout: 15000 })
  try {
    const r = await p.evaluate((o) => window.shoot(o), { name, scale: +scale, samples: +samples, limit: +(process.env.LIMIT ?? 140000) })
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.url.split(',')[1], 'base64'))
    console.log(name, `${r.w.toFixed(1)}x${r.h.toFixed(1)} units`, r.samples, 'samples', r.ms, 'ms, compile', r.compile)
  } catch (e) {
    console.log(name, 'failed', e.message.slice(0, 400))
  }
  await p.close()
}
await b.close()
server.close()
