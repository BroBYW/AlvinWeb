/* Draws what is stamped in silver on the cover, as a black and white picture. Run it in the
   same folder as render.mjs, then textures.py makes the skin and render.mjs the photograph:
     node <site>/tools/stamp.mjs <site>
     python <site>/tools/textures.py binding atlas 620 732 1 .
     node <site>/tools/render.mjs <site> <out> 20 400 atlas */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { milky, sky } from './sky.mjs'
import { COVERS, plan } from './cover-plan.js'

const TAU = Math.PI * 2
const n = (v) => +v.toFixed(2)
/** a star with `p` points, first one up; `q`: how deep it is cut */
export const starPath = (x, y, r, p = 8, q = 0.36, a0 = -Math.PI / 2) =>
  'M' + Array.from({ length: p * 2 }, (_, i) => {
    const a = a0 + (i / (p * 2)) * TAU
    const s = i % 2 ? r * q : r
    return `${n(x + Math.cos(a) * s)} ${n(y + Math.sin(a) * s)}`
  }).join('L') + 'Z'
/** the border of a sea chart: a scale of dark and light pieces between two lines */
export function neatline(x, y, w, h, band, piece, line) {
  const rect = (a, b, c, d) => `<rect x="${n(a)}" y="${n(b)}" width="${n(c)}" height="${n(d)}"/>`
  const box = (o, s) => `<rect x="${n(x + o)}" y="${n(y + o)}" width="${n(w - o * 2)}" height="${n(h - o * 2)}" fill="none" stroke="currentColor" stroke-width="${n(s)}"/>`
  let out = box(0, line * 2.2) + box(band * 0.42, line * 0.8) + box(band, line * 0.8) + box(band + line * 3.4, line * 1.7)
  const [a, b] = [band * 0.42, band]
  const cells = (len) => { let c = Math.max(3, Math.round((len - b * 2) / piece)); if (c % 2 === 0) c++; return c }
  const [cx, cy] = [cells(w), cells(h)]
  const [sx, sy] = [(w - b * 2) / cx, (h - b * 2) / cy]
  for (let i = 0; i < cx; i++) if (i % 2 === 0) for (const t of [y + a, y + h - b]) out += rect(x + b + i * sx, t, sx, b - a)
  for (let i = 0; i < cy; i++) if (i % 2 === 0) for (const l of [x + a, x + w - b]) out += rect(l, y + b + i * sy, b - a, sy)
  // fine ticks in the outer half
  for (let i = 0; i <= cx * 2; i++) for (const t of [y + line, y + h - a]) out += rect(x + b + (i * sx) / 2 - line * 0.4, t, line * 0.8, a - line)
  for (let i = 0; i <= cy * 2; i++) for (const l of [x + line, x + w - a]) out += rect(l, y + b + (i * sy) / 2 - line * 0.4, a - line, line * 0.8)
  return out
}
/** the four small pictures round the disc */
const tools = {
  sun(r) {
    let d = ''
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU
      const l = i % 2 ? r * 0.78 : r
      const s = 0.13
      d += `M${n(Math.cos(a - s) * r * 0.5)} ${n(Math.sin(a - s) * r * 0.5)}L${n(Math.cos(a) * l)} ${n(Math.sin(a) * l)}L${n(Math.cos(a + s) * r * 0.5)} ${n(Math.sin(a + s) * r * 0.5)}Z`
    }
    return `<path d="${d}"/><circle r="${n(r * 0.4)}" fill="none" stroke="currentColor" stroke-width="${n(r * 0.07)}"/><circle r="${n(r * 0.2)}"/>`
  },
  moon(r) {
    const s = r * 0.74
    return `<path d="M${n(s * 0.35)} ${n(-s * 0.94)}A${n(s)} ${n(s)} 0 1 0 ${n(s * 0.35)} ${n(s * 0.94)}A${n(s * 0.76)} ${n(s * 0.76)} 0 1 1 ${n(s * 0.35)} ${n(-s * 0.94)}Z"/>${[-0.62, 0, 0.62].map((t, i) => `<circle cx="${n(s * (i === 1 ? 0.62 : 0.5))}" cy="${n(s * t)}" r="${n(r * (i === 1 ? 0.075 : 0.05))}"/>`).join('')}`
  },
  ship(r) {
    return `<g transform="scale(${n(r / 30)})"><path d="M-25 13H25L19 23H-18Z"/><path d="M-1 11V-25L-20 8H-1Z"/><path d="M2 11V-20Q20 -8 21 8H2Z" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M-28 28q7 -4 14 0t14 0t14 0t14 0" fill="none" stroke="currentColor" stroke-width="2"/></g>`
  },
  rose(r) {
    return `<path d="${starPath(0, 0, r, 4, 0.2)}"/><path d="${starPath(0, 0, r * 0.62, 4, 0.3, -Math.PI / 4)}"/><circle r="${n(r * 0.74)}" fill="none" stroke="currentColor" stroke-width="${n(r * 0.05)}"/>`
  },
}

export function stampArt(name) {
  const [W, H, k] = COVERS[name]
  const P = plan(W, H, k)
  const s = sky({ R: P.R * 0.965, max: 0.985, mag: 5.1, size: 0.98 * k ** 0.6, gap: 3.4 * k })
  const clip = `<clipPath id="disc"><circle r="${n(P.R * 0.99)}"/></clipPath>`
  const stars = s.star.map((q) => (q.m < 1.7 ? `<path d="${starPath(q.x, q.y, q.r * 1.75, q.m < 0.3 ? 8 : 6, 0.4)}"/>` : `<circle cx="${q.x}" cy="${q.y}" r="${n(q.r)}"/>`)).join('')
  // the Milky Way is stippled: more points where it is brighter
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const step = 2.15 * k ** 0.5
  let dust = ''
  for (let y = -P.R; y < P.R; y += step)
    for (let x = -P.R; x < P.R; x += step) {
      const [px, py] = [x + (rnd() - 0.5) * step * 1.5, y + (rnd() - 0.5) * step * 1.5]
      const keep = rnd()
      if (Math.hypot(px, py) > P.R * 0.95) continue
      const v = milky(px / P.R / 0.965, py / P.R / 0.965)
      if (keep < v * 0.8) dust += `<circle cx="${n(px)}" cy="${n(py)}" r="${n((0.36 + 0.34 * v) * k ** 0.4)}"/>`
    }
  const small = [['sun', -1, -1], ['moon', 1, -1], ['ship', -1, 1], ['rose', 1, 1]]
  const tool = small.map(([t, sx, sy]) => `<g transform="translate(${n(P.cx + sx * P.tool.x)} ${n(P.cy + sy * P.tool.y)})">${tools[t](P.tool.r)}</g>`).join('')
  const title = `<g text-anchor="middle" style="font-family:'IM FELL Double Pica SC','Fell SC'">
    <text x="${n(P.cx + P.size * 0.045)}" y="${n(P.title)}" style="font-size:${n(P.size)}px;letter-spacing:${n(P.size * 0.09)}px">Portfolio</text></g>
    <g transform="translate(${n(P.cx)} ${n(P.rule)})"><path d="${starPath(0, 0, 8 * k, 8, 0.38)}"/>
      ${[1, -1].map((m) => `<path d="M${n(m * 15 * k)} ${n(-1 * k)}L${n(m * 118 * k)} 0L${n(m * 15 * k)} ${n(1 * k)}Z"/><circle cx="${n(m * 124 * k)}" r="${n(1.7 * k)}"/>`).join('')}</g>
    <text x="${n(P.cx + 4 * k)}" y="${n(P.year)}" text-anchor="middle" style="font-family:'IM FELL Double Pica','Fell';font-size:${n(29 * k)}px;letter-spacing:${n(8 * k)}px">2027</text>`
  return {
    W, H, k, P,
    svg: `<defs>${clip}</defs>
      ${neatline(P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0, 17 * k, 23 * k, 1 * k)}
      <g transform="translate(${n(P.cx)} ${n(P.cy)})"><g clip-path="url(#disc)">
        <g fill="none" stroke="currentColor"><path d="${s.equator}" stroke-width="${n(0.7 * k)}"/><path d="${s.ecliptic}" stroke-width="${n(0.9 * k)}" stroke-dasharray="${n(5 * k)} ${n(3 * k)}"/>
        <path d="${s.lines}" stroke-width="${n(1.15 * k)}"/></g>${dust}${stars}</g></g>
      ${tool}${title}`,
  }
}

if (process.argv[1]?.endsWith('stamp.mjs')) {
  const lib = process.cwd()
  const site = process.argv[2]
  const puppeteer = (await import('file:///' + createRequire(lib + '/x.js').resolve('puppeteer-core').replaceAll('\\', '/'))).default
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
  const font = (n, f) => `@font-face{font-family:'${n}';src:url(data:font/woff2;base64,${fs.readFileSync(path.join(site, 'node_modules/@fontsource', f)).toString('base64')})}`
  const css = font('Fell', 'im-fell-double-pica/files/im-fell-double-pica-latin-400-normal.woff2') + font('Fell SC', 'im-fell-english-sc/files/im-fell-english-sc-latin-400-normal.woff2')
  for (const name of Object.keys(COVERS)) {
    const a = stampArt(name)
    const p = await b.newPage()
    await p.setViewport({ width: a.W, height: a.H, deviceScaleFactor: a.W > 500 ? 3 : 4 })
    await p.setContent(`<style>${css}</style><body style="margin:0;background:#000"><svg width="${a.W}" height="${a.H}" style="display:block;color:#fff;-webkit-font-smoothing:antialiased"><g fill="#fff">${a.svg}</g></svg>`)
    await p.evaluate(() => Promise.all(['20px Fell', '20px "Fell SC"'].map((f) => document.fonts.load(f))))
    await new Promise((r) => setTimeout(r, 300))
    await p.screenshot({ path: path.join(lib, name + '-gold.png') })
    await p.close()
    console.log(name)
  }
  await b.close()
}
