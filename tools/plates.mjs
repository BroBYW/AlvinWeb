/* The drawn plates of the atlas: three full pages, two small drawings, a vignette, the
   night sky behind the first page and the frames of the pages. All of them are illustrations, none is a screenshot.
   Run where puppeteer-core and qrcode are installed:
     node <site>/tools/plates.mjs <site> <folder for the PNGs> [names...]
     python <site>/tools/pack.py plates <that folder> */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { milky, sky } from './sky.mjs'
import { starPath } from './stamp.mjs'

const [site, out, ...only] = process.argv.slice(2)
const need = createRequire(path.join(process.cwd(), 'x.js'))
const TAU = Math.PI * 2
const n = (v) => +v.toFixed(2)
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647
const P = (pts, close = true) => 'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + (close ? 'Z' : '')
const INK = '#16233a', RED = '#b03a21', CREAM = '#f1ead8'

/** a wind rose: every point half dark, half light */
function rose(x, y, r, dark, light, w = 0.8) {
  let s = ''
  const point = (a, len, wide) => {
    const tip = [x + Math.cos(a) * len, y + Math.sin(a) * len]
    for (const q of [1, -1]) s += `<path d="${P([[x, y], [x + Math.cos(a + q * wide) * r * 0.24, y + Math.sin(a + q * wide) * r * 0.24], tip])}" fill="${q > 0 ? dark : light}" stroke="${dark}" stroke-width="${w}"/>`
  }
  for (let i = 0; i < 8; i++) point((i / 8) * TAU + TAU / 16, r * 0.5, TAU / 16)
  for (let i = 0; i < 4; i++) point((i / 4) * TAU + TAU / 8, r * 0.74, TAU / 8)
  for (let i = 0; i < 4; i++) point((i / 4) * TAU, r, TAU / 8)
  return s
}
/** rhumb lines: sixteen straight lines through a point, as on a portolan chart */
const rhumb = (x, y, color, w = 0.7) => Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * TAU
  return `<path d="M${n(x - Math.cos(a) * 1400)} ${n(y - Math.sin(a) * 1400)}L${n(x + Math.cos(a) * 1400)} ${n(y + Math.sin(a) * 1400)}" stroke="${color}" stroke-width="${w}"/>`
}).join('')
/** an engraved ball: curved lines that get heavier on the dark side */
let ids = 0
function ball(x, y, r, base, dark, { light = '#fff', bands = 0, gap = 3.2, tilt = -0.4 } = {}) {
  const id = 'b' + ids++
  let lines = ''
  for (let t = -r; t < r; t += gap) {
    const half = Math.sqrt(Math.max(0, r * r - t * t))
    const pts = []
    const w = []
    for (let i = 0; i <= 26; i++) {
      const q = -half + (2 * half * i) / 26
      const [ux, uy] = [q / r, t / r]
      const uz = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy))
      const lit = -0.55 * ux - 0.6 * uy + 0.58 * uz
      pts.push([q, t + uz * r * 0.09])
      w.push(Math.max(0, 0.62 - lit) * gap * 0.95)
    }
    lines += `<path d="${P([...pts.map(([a, b], i) => [a, b - w[i] / 2]), ...pts.map(([a, b], i) => [a, b + w[i] / 2]).reverse()])}"/>`
  }
  let stripe = ''
  for (let i = 0; i < bands; i++) stripe += `<ellipse cx="0" cy="${n(-r + (2 * r * (i + 0.6)) / bands)}" rx="${n(r * 1.1)}" ry="${n((r / bands) * (0.3 + 0.35 * ((i * 7) % 3)))}" fill="${dark}" opacity=".2"/>`
  return `<g transform="translate(${x} ${y})"><clipPath id="${id}"><circle r="${r}"/></clipPath><g clip-path="url(#${id})"><circle r="${r}" fill="${base}"/><g transform="rotate(${n((tilt * 180) / Math.PI)})">${stripe}</g><circle cx="${n(-r * 0.34)}" cy="${n(-r * 0.38)}" r="${n(r * 0.5)}" fill="${light}" opacity=".26" filter="url(#soft)"/><g transform="rotate(${n((tilt * 180) / Math.PI)})" fill="${dark}">${lines}</g></g><circle r="${r}" fill="none" stroke="${dark}" stroke-width="1.5"/></g>`
}
const DEFS = `<filter id="soft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="soft3" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="hand" x="-0.05" y="-0.05" width="1.1" height="1.1"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.7" xChannelSelector="R" yChannelSelector="G"/></filter>`

/* ------------------------------------------------- I. the attendance app */

function town(W, H) {
  const rnd = seeded(23)
  // the river comes from the top left and leaves at the right
  const river = (t) => [-60 + t * 760, 150 + 330 * t + 95 * Math.sin(t * 5.2 + 0.4)]
  const bank = (o) => Array.from({ length: 61 }, (_, i) => {
    const [x, y] = river(i / 60)
    const [qx, qy] = river(i / 60 + 0.004)
    const k = Math.hypot(qx - x, qy - y)
    return [x - ((qy - y) / k) * o, y + ((qx - x) / k) * o]
  })
  const wide = 47
  const band = (o) => P([...bank(-o), ...bank(o).reverse()])
  const near = (x, y) => Math.min(...Array.from({ length: 121 }, (_, i) => { const q = river(i / 120); return Math.hypot(q[0] - x, q[1] - y) }))
  // blocks: a field is cut in two again and again, and every cut is a street
  const blocks = []
  const area = (p) => Math.abs(p.reduce((a, [x, y], i) => { const [q, r] = p[(i + 1) % p.length]; return a + x * r - q * y }, 0) / 2)
  const split = (p, deep) => {
    const len = p.map((a, i) => Math.hypot(a[0] - p[(i + 1) % 4][0], a[1] - p[(i + 1) % 4][1]))
    const A = area(p)
    if (A < 1250 + rnd() * 1900 || deep > 9) return blocks.push(p)
    const i = len[0] + len[2] > len[1] + len[3] ? 0 : 1
    const t = 0.38 + rnd() * 0.24
    const t2 = t + (rnd() - 0.5) * 0.08
    const at = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
    const [a, b, c, d] = [p[i], p[(i + 1) % 4], p[(i + 2) % 4], p[(i + 3) % 4]]
    const [m, o] = [at(a, b, t), at(d, c, t2)]
    split([a, m, o, d], deep + 1)
    split([m, b, c, o], deep + 1)
  }
  split([[-180, -200], [700, -330], [820, 620], [-90, 700]], 0)
  split([[-90, 700], [820, 620], [760, 1230], [-160, 1240]], 0)
  const inset = (p, d) => {
    const [cx, cy] = [p.reduce((a, q) => a + q[0], 0) / 4, p.reduce((a, q) => a + q[1], 0) / 4]
    return p.map(([x, y]) => { const k = Math.hypot(x - cx, y - cy); return [cx + ((x - cx) * (k - d)) / k, cy + ((y - cy) * (k - d)) / k] })
  }
  let land = ''
  let trees = ''
  blocks.forEach((b) => {
    const q = inset(b, 6.4)
    const [cx, cy] = [q.reduce((a, r) => a + r[0], 0) / 4, q.reduce((a, r) => a + r[1], 0) / 4]
    const clear = Math.min(near(cx, cy), ...q.map(([x, y]) => near(x, y)))
    if (clear < wide + 7) return
    const kind = rnd()
    if (kind < 0.16) {
      // a green with trees
      land += `<path d="${P(q)}" fill="#b9bf8e" stroke="${INK}" stroke-width=".9"/>`
      for (let i = 0; i < 16; i++) {
        const [u, v] = [rnd(), rnd()]
        const a = [q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[1][1] - q[0][1]) * u]
        const c = [q[3][0] + (q[2][0] - q[3][0]) * u, q[3][1] + (q[2][1] - q[3][1]) * u]
        const [x, y] = [a[0] + (c[0] - a[0]) * (0.12 + v * 0.76), a[1] + (c[1] - a[1]) * (0.12 + v * 0.76)]
        trees += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(2 + rnd() * 1.6)}" fill="#7f8f63" stroke="${INK}" stroke-width=".6"/>`
      }
      return
    }
    land += `<path d="${P(q)}" fill="${['#d8a98a', '#dcb795', '#d3a184', '#e0c39c'][Math.floor(rnd() * 4)]}" stroke="${INK}" stroke-width="1.1"/>`
    // yards inside the block, and the houses' walls
    const yard = inset(q, Math.min(11, Math.sqrt(area(q)) * 0.24))
    land += `<path d="${P(yard)}" fill="#eaddb9" stroke="${INK}" stroke-width=".6"/>`
    for (let e = 0; e < 4; e++) {
      const [a, b2, c, d] = [q[e], q[(e + 1) % 4], yard[e], yard[(e + 1) % 4]]
      const k = Math.max(1, Math.round(Math.hypot(a[0] - b2[0], a[1] - b2[1]) / 13))
      for (let i = 1; i < k; i++) {
        const t = i / k
        land += `<path d="M${n(a[0] + (b2[0] - a[0]) * t)} ${n(a[1] + (b2[1] - a[1]) * t)}L${n(c[0] + (d[0] - c[0]) * t)} ${n(c[1] + (d[1] - c[1]) * t)}" stroke="${INK}" stroke-width=".55"/>`
      }
    }
  })
  let water = `<path d="${band(wide)}" fill="#8fb1b5" stroke="${INK}" stroke-width="1.6"/>`
  for (const [o, w] of [[wide - 5, 0.9], [wide - 11, 0.7], [wide - 19, 0.55], [wide - 29, 0.45]]) for (const s of [1, -1]) water += `<path d="${P(bank(s * o), false)}" fill="none" stroke="${INK}" stroke-width="${w}" opacity=".62"/>`
  // two bridges
  for (const t of [0.24, 0.72]) {
    const [x, y] = river(t)
    const [qx, qy] = river(t + 0.01)
    const a = (Math.atan2(qy - y, qx - x) * 180) / Math.PI
    water += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})"><rect x="-8" y="${-wide - 9}" width="16" height="${wide * 2 + 18}" fill="#eaddb9" stroke="${INK}" stroke-width="1.3"/>${Array.from({ length: 13 }, (_, i) => `<path d="M-8 ${-wide - 2 + i * 8}H8" stroke="${INK}" stroke-width=".6"/>`).join('')}</g>`
  }
  return { land: land + trees, water }
}
/** a field worker's mark on the map */
const mark = (x, y, on) => `<g transform="translate(${x} ${y})"><path d="M0 0C-4 -8 -10.5 -12.5 -10.5 -20A10.5 10.5 0 1 1 10.5 -20C10.5 -12.5 4 -8 0 0Z" fill="${on ? RED : '#5d6b7f'}" stroke="${CREAM}" stroke-width="1.6"/><circle cy="-20" r="4" fill="${CREAM}"/></g>`

async function attendance() {
  const [W, H] = [588, 960]
  const { land, water } = town(W, H)
  const [cx, cy, R] = [286, 432, 196]
  const inside = [[352, 276], [178, 440], [340, 466], [416, 448], [246, 542], [348, 566], [226, 488], [262, 268]]
  const outside = [[96, 206], [500, 208], [96, 690]]
  const qr = need('qrcode').create('Checked in.', { errorCorrectionLevel: 'M' }).modules
  const m = 132 / qr.size
  let code = ''
  for (let r = 0; r < qr.size; r++) for (let c = 0; c < qr.size; c++) if (qr.data[r * qr.size + c]) code += `M${n(c * m)} ${n(r * m)}h${n(m + 0.15)}v${n(m + 0.15)}h${n(-m - 0.15)}Z`
  return [W, H, `<rect width="${W}" height="${H}" fill="#e9dcb6"/><g filter="url(#hand)">${land}${water}</g>
    <path d="M0 0H${W}V${H}H0ZM${cx + R} ${cy}A${R} ${R} 0 1 0 ${cx - R} ${cy}A${R} ${R} 0 1 0 ${cx + R} ${cy}Z" fill="#1a2c49" fill-rule="evenodd" opacity=".5"/>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="#fff6dc" opacity=".16"/>
    <circle cx="${cx}" cy="${cy}" r="${R + 5}" fill="none" stroke="${CREAM}" stroke-width="12"/>
    ${Array.from({ length: 72 }, (_, i) => i % 2 ? '' : `<path d="M${n(cx + Math.cos((i / 72) * TAU) * (R + 5))} ${n(cy + Math.sin((i / 72) * TAU) * (R + 5))}A${R + 5} ${R + 5} 0 0 1 ${n(cx + Math.cos(((i + 1) / 72) * TAU) * (R + 5))} ${n(cy + Math.sin(((i + 1) / 72) * TAU) * (R + 5))}" fill="none" stroke="${RED}" stroke-width="7"/>`).join('')}
    <circle cx="${cx}" cy="${cy}" r="${R + 11}" fill="none" stroke="${INK}" stroke-width="1.4"/><circle cx="${cx}" cy="${cy}" r="${R - 1}" fill="none" stroke="${INK}" stroke-width="1.4"/>
    <g>${rose(cx, cy, 40, INK, CREAM, 1)}</g>
    ${outside.map(([x, y]) => mark(x, y, false)).join('')}${inside.map(([x, y]) => mark(x, y, true)).join('')}
    <g transform="translate(338 612) rotate(4)"><rect x="4" y="8" width="172" height="172" rx="3" fill="#0b1322" opacity=".42" filter="url(#soft3)"/><rect width="172" height="172" rx="3" fill="${CREAM}"/><rect x="6" y="6" width="160" height="160" fill="none" stroke="${INK}" stroke-width="1.4"/><g transform="translate(20 20)"><path d="${code}" fill="${INK}"/></g></g>`]
}

/* ------------------------------------------------------------ II. MindTrack */

function mindtrack() {
  const [W, H] = [588, 960]
  const rnd = seeded(5)
  const G = '#f3e3b6'
  let s = `<defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#112b3c"/><stop offset=".42" stop-color="#2a5f6a"/><stop offset=".6" stop-color="#6fa095"/><stop offset=".66" stop-color="#d9c08c"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#dusk)"/>`
  // engraved sky: level lines, closer together towards the horizon
  for (let y = 10, d = 13; y < 640; y += d, d = Math.max(4.2, d * 0.985)) s += `<path d="M0 ${n(y)}H${W}" stroke="#0d2433" stroke-width="${n(0.5 + (1 - y / 640) * 0.8)}" opacity=".38"/>`
  for (let i = 0; i < 70; i++) { const [x, y] = [rnd() * W, rnd() * 420]; s += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.6 + rnd() * 1.1)}" fill="${G}" opacity="${n(0.35 + rnd() * 0.6)}"/>` }
  // seven moons for the seven days of a week
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + ((i - 3) / 3) * 0.8
    const [x, y] = [294 + Math.cos(a) * 268, 492 + Math.sin(a) * 268]
    const r = 25
    const k = [-0.62, -0.2, 0.3, 1, 0.45, -0.1, 0.6][i]
    const right = i > 3
    const id = 'm' + i
    s += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(((a + Math.PI / 2) * 180) / Math.PI)})"><clipPath id="${id}"><circle r="${r}"/></clipPath><circle r="${r + 6}" fill="${G}" opacity=".13"/><circle r="${r}" fill="#17384a" stroke="${G}" stroke-width="1.6"/><g clip-path="url(#${id})"><g transform="scale(${right ? -1 : 1} 1)"><path d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${n(Math.abs(k) * r + 0.01)} ${r} 0 0 ${k > 0 ? 1 : 0} 0 ${-r}Z" fill="${G}"/></g>${Array.from({ length: 5 }, (_, j) => `<circle cx="${n((rnd() - 0.5) * r * 1.4)}" cy="${n((rnd() - 0.5) * r * 1.4)}" r="${n(1.5 + rnd() * 3)}" fill="#c9b27c" opacity=".55"/>`).join('')}</g></g>`
  }
  // the lighthouse on its rock
  s += `<g transform="translate(462 604)"><path d="M0 -196L-560 -300L-560 -92Z" fill="${G}" opacity=".17"/><path d="M0 -196L-560 -240L-560 -152Z" fill="${G}" opacity=".16"/>
    <path d="M-92 62Q-70 22 -40 14Q-30 -8 0 -6Q38 -10 52 14Q92 22 128 66Z" fill="#23404a" stroke="${INK}" stroke-width="2"/>${Array.from({ length: 16 }, (_, i) => `<path d="M${-70 + i * 11} ${40 + ((i * 13) % 17)}q8 -6 16 0" fill="none" stroke="#0f2430" stroke-width="1.3"/>`).join('')}
    <path d="M-25 2L-16 -160H16L25 2Z" fill="${CREAM}" stroke="${INK}" stroke-width="2.2"/>
    ${[[-23.4, -28, -20.6, -78], [-19, -108, -16.6, -150]].map(([a, y0, b, y1]) => `<path d="M${a} ${y0}L${b} ${y1}H${-b}L${-a} ${y0}Z" fill="${RED}"/>`).join('')}
    ${Array.from({ length: 9 }, (_, i) => `<path d="M${6 + i * 2} ${2 - i * 0.4}L${3.6 + i * 1.35} -160" stroke="${INK}" stroke-width=".8" opacity=".5"/>`).join('')}
    <path d="M-22 -160H22V-168H-22Z" fill="${INK}"/><rect x="-13" y="-196" width="26" height="28" fill="#ffe9a8" stroke="${INK}" stroke-width="2"/><path d="M0 -196V-168M-13 -182H13" stroke="${INK}" stroke-width="1.3"/><path d="M-18 -196H18L0 -218Z" fill="${INK}"/><circle cy="-221" r="3" fill="${INK}"/>
    <path d="M-7 2V-18A7 7 0 0 1 7 -18V2Z" fill="${INK}"/></g>`
  // the sea: rows of waves, the nearest are the darkest
  const sea = ['#86aca2', '#6c9a96', '#528388', '#3c6d77', '#2b5766', '#1f4557', '#183849', '#122c3d']
  sea.forEach((c, j) => {
    const y = 636 + j * 34 + j * j * 1.7
    const amp = 5 + j * 1.9
    const len = 60 + j * 14
    const off = (j * 37) % len
    const crest = []
    for (let x = -len; x < W + len; x += 3) { const t = (((x + off) % len) + len) % len / len; crest.push([x, y - amp * (1 - Math.abs(2 * t - 1)) ** 1.7]) }
    s += `<path d="${P([...crest, [W + 90, H + 10], [-90, H + 10]])}" fill="${c}" stroke="#0e2635" stroke-width="1.5"/>`
    for (let l = 1; l < 5; l++) s += `<path d="${P(crest.map(([x, q]) => [x, q + l * (4.4 + j * 0.7)]), false)}" fill="none" stroke="#0e2635" stroke-width="${n(1.05 - l * 0.16)}" opacity="${n(0.62 - l * 0.1)}"/>`
    if (j === 3) {
      // the little boat, and its way to the light
      s += `<path d="M196 700C250 672 282 700 326 676S400 640 424 634" fill="none" stroke="${CREAM}" stroke-width="3.6" stroke-dasharray="3 10" stroke-linecap="round"/>
        <g transform="translate(146 722) rotate(-5)"><path d="M-46 0H48Q42 24 26 26H-26Q-42 22 -46 0Z" fill="${RED}" stroke="${INK}" stroke-width="2"/><path d="M-42 8H45" stroke="${CREAM}" stroke-width="2"/><path d="M0 0V-104" stroke="${INK}" stroke-width="3"/><path d="M-5 -8V-98Q-46 -56 -40 -8Z" fill="${CREAM}" stroke="${INK}" stroke-width="1.8"/><path d="M5 -8V-90Q40 -50 38 -8Z" fill="#e7d6a6" stroke="${INK}" stroke-width="1.8"/>${[0, 1, 2, 3].map((i) => `<path d="M-7 ${-24 - i * 17}q-15 4 -29 ${3 + i}" fill="none" stroke="${INK}" stroke-width=".9" opacity="${n(0.7 - i * 0.12)}"/>`).join('')}<path d="M0 -104L20 -98L0 -91Z" fill="${RED}"/></g>`
    }
  })
  return [W, H, s]
}

/* ----------------------------------------------------------- III. Space Apps */

function space() {
  const [W, H] = [588, 960]
  const rnd = seeded(41)
  const G = '#ecdcae'
  let s = `<defs><radialGradient id="deep" cx=".5" cy=".42" r=".8"><stop offset="0" stop-color="#22406b"/><stop offset=".55" stop-color="#142746"/><stop offset="1" stop-color="#0b1629"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#deep)"/>`
  for (let i = 0; i < 420; i++) {
    const [x, y, q] = [rnd() * W, rnd() * H, rnd()]
    s += q > 0.965 ? `<path d="${starPath(x, y, 5 + rnd() * 4, 4, 0.2)}" fill="${G}"/>` : `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.4 + q * q * 1.3)}" fill="${G}" opacity="${n(0.35 + q * 0.6)}"/>`
  }
  const [cx, cy] = [294, 378]
  // orbits, drawn like the plates of an old astronomy book
  for (const [r, w, dash] of [[150, 1, ''], [196, 1.2, '2 7'], [246, 1, ''], [300, 1, '10 6'], [366, 1.1, ''], [440, 0.9, '2 8'], [520, 1, '']]) s += `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${n(r * 0.92)}" fill="none" stroke="${G}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round" opacity=".62"/>`
  for (let i = 0; i < 120; i++) { const a = (i / 120) * TAU; const l = i % 10 ? 5 : 11; s += `<path d="M${n(cx + Math.cos(a) * 246)} ${n(cy + Math.sin(a) * 226.3)}L${n(cx + Math.cos(a) * (246 - l))} ${n(cy + Math.sin(a) * (226.3 - l))}" stroke="${G}" stroke-width=".9" opacity=".7"/>` }
  // light from the phone up to the planet
  s += `<defs><linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#bfe0ec" stop-opacity=".62"/><stop offset="1" stop-color="#bfe0ec" stop-opacity="0"/></linearGradient></defs>
    <path d="M214 668L132 372H456L374 668Z" fill="url(#beam)"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${n(222 + i * 24)} 662L${n(150 + i * 48)} 400" stroke="#d5edf4" stroke-width="1" stroke-dasharray="2 7" opacity=".75"/>`).join('')}`
  // Saturn: the far half of the rings, the ball, the near half
  const ring = (half) => {
    let q = ''
    for (const [r0, r1, c] of [[1.32, 1.5, '#a98a52'], [1.53, 1.88, '#e3c98c'], [1.95, 2.16, '#c6a566']]) {
      const [a, b] = [96 * r0, 96 * r1]
      const f = half > 0 ? 1 : 0
      q += `<path d="M${-b} 0A${b} ${n(b * 0.3)} 0 0 ${1 - f} ${b} 0L${a} 0A${a} ${n(a * 0.3)} 0 0 ${f} ${-a} 0Z" fill="${c}" stroke="${INK}" stroke-width="1"/>`
      for (let i = 1; i < 5; i++) { const r = a + ((b - a) * i) / 5; q += `<path d="M${n(-r)} 0A${n(r)} ${n(r * 0.3)} 0 0 ${1 - f} ${n(r)} 0" fill="none" stroke="${INK}" stroke-width=".55" opacity=".7"/>` }
    }
    return `<g transform="translate(${cx} ${cy}) rotate(-17)">${q}</g>`
  }
  s += ring(-1) + ball(cx, cy, 96, '#dfbf83', '#4b3318', { bands: 6, gap: 3.6, tilt: -0.3 }) + ring(1)
  // the camera has found it
  const [bx, by, bw, bh] = [76, 214, 436, 326]
  for (const [x, y, sx, sy] of [[bx, by, 1, 1], [bx + bw, by, -1, 1], [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1]]) s += `<path d="M${x} ${y + sy * 40}V${y}H${x + sx * 40}" fill="none" stroke="${CREAM}" stroke-width="5"/>`
  // companions
  s += ball(120, 594, 27, '#7fb0b8', '#143040', { gap: 2.6 }) + ball(502, 150, 20, '#c9674a', '#431a10', { gap: 2.4 }) + ball(96, 128, 13, '#e6dcc2', '#3b3526', { gap: 2.2 }) + ball(470, 592, 15, '#d9b56d', '#4b3318', { gap: 2.2 })
  // the phone, lying on the table
  s += `<path d="M160 800L212 652H376L428 800Q430 812 418 812H170Q158 812 160 800Z" fill="#060c18" opacity=".6" filter="url(#soft)"/>
    <path d="M168 786L214 654Q217 646 226 646H362Q371 646 374 654L420 786Q423 798 410 798H178Q165 798 168 786Z" fill="${CREAM}" stroke="${INK}" stroke-width="2.4"/><path d="M184 780L222 662H366L404 780Z" fill="#0f2140" stroke="${INK}" stroke-width="2"/>
    ${[0.25, 0.5, 0.75].map((t) => `<path d="M${n(184 + 38 * t)} ${n(780 - 118 * t)}H${n(404 - 38 * t)}" stroke="#8fc0d0" stroke-width="1" opacity=".8"/>`).join('')}${[0.2, 0.4, 0.6, 0.8].map((t) => `<path d="M${n(184 + 220 * t)} 780L${n(222 + 144 * t)} 662" stroke="#8fc0d0" stroke-width="1" opacity=".8"/>`).join('')}
    <ellipse cx="294" cy="712" rx="46" ry="13" fill="none" stroke="#d5edf4" stroke-width="2.4"/><ellipse cx="294" cy="712" rx="24" ry="6.6" fill="#d5edf4" opacity=".7"/>`
  return [W, H, s]
}

/* ------------------------------------------------------- the small drawings */

function mural() {
  const [W, H] = [480, 262]
  const rnd = seeded(9)
  let wall = `<rect width="${W}" height="${H}" fill="#d9c49c"/>`
  for (let r = 0; r < 14; r++) for (let c = -1; c < 14; c++) { const [x, y] = [c * 38 + (r % 2) * 19, r * 18]; wall += `<rect x="${x + 1}" y="${y + 1}" width="36" height="16" fill="${['#cf9f7c', '#d6aa86', '#c99470', '#dbb591'][Math.floor(rnd() * 4)]}" stroke="#8a5a3c" stroke-width=".7"/>` }
  // the painting on the wall: a hornbill over the river
  const bird = (o = '') => `<g ${o}>
    <path d="M150 178C120 196 92 214 62 224L74 196Q104 184 126 158Z" fill="${CREAM}" stroke="${INK}" stroke-width="2.2"/><path d="M96 190L84 214L98 208L112 180Z" fill="${INK}"/>
    <path d="M124 160C132 112 176 84 218 92C246 98 252 122 238 142C216 176 168 192 136 184Q122 178 124 160Z" fill="#1c3354" stroke="${INK}" stroke-width="2.4"/>
    <path d="M132 158Q158 112 208 128Q190 172 140 178Z" fill="#2f5d80" stroke="${INK}" stroke-width="1.8"/>${[0, 1, 2, 3].map((i) => `<path d="M${140 + i * 12} ${172 - i * 3}Q${164 + i * 10} ${152 - i * 5} ${196 + i * 2} ${132 + i * 2}" fill="none" stroke="${CREAM}" stroke-width="1.3" opacity=".85"/>`).join('')}
    <path d="M206 98C206 66 238 50 260 64C274 74 272 98 254 108C238 116 212 116 206 98Z" fill="#1c3354" stroke="${INK}" stroke-width="2.2"/>
    <path d="M262 70C300 62 336 82 346 112C318 98 290 98 262 100Z" fill="#edc35c" stroke="${INK}" stroke-width="2.2"/><path d="M260 98C288 96 312 104 330 118C304 116 280 112 258 108Z" fill="#e3b04a" stroke="${INK}" stroke-width="2"/>
    <path d="M244 60C258 34 296 30 314 50C296 50 282 58 276 70Q258 60 244 60Z" fill="${RED}" stroke="${INK}" stroke-width="2.2"/><circle cx="246" cy="82" r="7.5" fill="${CREAM}" stroke="${INK}" stroke-width="1.6"/><circle cx="247.5" cy="82" r="3.4" fill="${INK}"/></g>`
  const scene = `<path d="M20 208C80 188 120 216 170 202S260 186 310 204S420 208 462 192V238H20Z" fill="#5fa3a8" stroke="${INK}" stroke-width="1.6"/>${[0, 1].map((i) => `<path d="M34 ${218 + i * 9}${'q12 -7 24 0t24 0'.repeat(1)}${'t24 0'.repeat(15)}" fill="none" stroke="${CREAM}" stroke-width="1.5" opacity=".9"/>`).join('')}
    <circle cx="388" cy="66" r="24" fill="#ef8a3f" stroke="${INK}" stroke-width="1.8"/>` + bird('transform="translate(12 26) scale(.9)"')
  const grout = Array.from({ length: 14 }, (_, r) => `<path d="M0 ${r * 18}H${W}" stroke="#7b4e33" stroke-width="1"/>`).join('')
  const street = `<path d="M0 238H${W}V${H}H0Z" fill="#8d8f8c"/><path d="M0 238H${W}" stroke="${INK}" stroke-width="2"/>`
  // on the wall the paint has faded and the bricks show through
  let s = `<filter id="old"><feColorMatrix type="saturate" values=".42"/><feComponentTransfer><feFuncR type="linear" slope=".72" intercept=".2"/><feFuncG type="linear" slope=".72" intercept=".18"/><feFuncB type="linear" slope=".72" intercept=".15"/></feComponentTransfer></filter><g filter="url(#old)">${wall}${scene}<g opacity=".4">${grout}</g></g>${street}`
  // through the phone it is new again, and it moves
  s += `<rect x="176" y="14" width="262" height="222" rx="18" fill="#0c1526" opacity=".45" filter="url(#soft3)" transform="translate(3 6)"/><rect x="176" y="12" width="262" height="222" rx="18" fill="${INK}"/><rect x="176.8" y="12.8" width="260.4" height="220.4" rx="17.2" fill="none" stroke="#7f8ca0" stroke-width="1.2"/>
    <clipPath id="scr"><rect x="188" y="24" width="238" height="198" rx="7"/></clipPath><g clip-path="url(#scr)"><rect x="188" y="24" width="238" height="198" fill="#ffe7b8"/>${Array.from({ length: 24 }, (_, i) => `<path d="M388 66L${n(388 + Math.cos((i / 24) * TAU) * 420)} ${n(66 + Math.sin((i / 24) * TAU) * 420)}L${n(388 + Math.cos(((i + 0.5) / 24) * TAU) * 420)} ${n(66 + Math.sin(((i + 0.5) / 24) * TAU) * 420)}Z" fill="#fbcf8c"/>`).join('')}${scene}
    <g fill="none" stroke="#ffffff" stroke-width="2.6" stroke-dasharray="6 6" stroke-linecap="round"><path d="M256 72C262 44 300 40 316 62"/><path d="M280 78C318 76 344 98 346 120"/></g>
    ${[[372, 118, 11], [346, 160, 8], [404, 146, 7], [292, 178, 9], [268, 46, 6]].map(([x, y, r]) => `<path d="${starPath(x, y, r, 4, 0.22)}" fill="#fffdf2" stroke="${INK}" stroke-width=".9"/>`).join('')}</g>
    ${[[202, 38, 1, 1], [412, 38, -1, 1], [202, 208, 1, -1], [412, 208, -1, -1]].map(([x, y, a, b]) => `<path d="M${x} ${y + b * 20}V${y}H${x + a * 20}" fill="none" stroke="${RED}" stroke-width="3.6"/>`).join('')}`
  return [W, H, s]
}

function reviews() {
  const [W, H] = [480, 262]
  let s = `<rect width="${W}" height="${H}" fill="#e4e9e6"/>`
  for (let y = 26; y < H; y += 26) s += `<path d="M0 ${y}H${W}" stroke="#8fb0bb" stroke-width=".9" opacity=".75"/>`
  s += `<path d="M46 0V${H}M50 0V${H}" stroke="${RED}" stroke-width=".9" opacity=".55"/>`
  // one sentence, cut into words, and what the model looks at when it reads the last one
  const words = ['best', 'product', 'ever', 'buy', 'now', '!!!']
  const w = [54, 86, 54, 50, 52, 50]
  const look = [0.95, 0.3, 0.75, 0.6, 0.5]
  let x = 62
  const at = words.map((t, i) => { const q = x; x += w[i] + 7; return [t, q, w[i]] })
  const end = at[5][1] + at[5][2] / 2
  at.slice(0, 5).forEach(([, q, l], i) => { const c = q + l / 2; s += `<path d="M${n(c)} 146C${n(c)} ${n(146 - (end - c) * 0.36 - 22)} ${n(end)} ${n(146 - (end - c) * 0.36 - 22)} ${n(end)} 146" fill="none" stroke="${RED}" stroke-width="${n(1 + look[i] * 5)}" opacity="${n(0.35 + look[i] * 0.55)}" stroke-linecap="round"/>` })
  at.forEach(([t, q, l], i) => { s += `<rect x="${q}" y="148" width="${l}" height="34" rx="3" fill="${i === 5 ? INK : CREAM}" stroke="${INK}" stroke-width="1.8"/>${i < 5 ? `<rect x="${q}" y="148" width="${l}" height="34" rx="3" fill="${RED}" opacity="${n(look[i] * 0.42)}"/>` : ''}<text x="${q + l / 2}" y="171" text-anchor="middle" font-family="Fell" font-size="21" fill="${i === 5 ? CREAM : INK}">${t}</text>` })
  s += `<g transform="translate(62 200)">${[0, 1, 2, 3, 4].map((i) => `<path d="${starPath(11 + i * 25, 13, 11, 5, 0.45)}" fill="#e0ac45" stroke="${INK}" stroke-width="1.2"/>`).join('')}</g>`
  s += `<g transform="translate(362 218) rotate(-7)"><rect x="-68" y="-21" width="136" height="42" rx="4" fill="none" stroke="${RED}" stroke-width="3.4"/><text text-anchor="middle" y="10" font-family="Fell SC" font-size="30" letter-spacing="2" fill="${RED}">real?</text></g>`
  return [W, H, s]
}

/* ------------------------------------------------------------- the vignette */

function borneo() {
  const [W, H] = [420, 420]
  const D = JSON.parse(fs.readFileSync(path.join(site, 'tools/data/borneo.json'), 'utf8'))
  const [w0, e0, n0] = [107.4, 118.6, 7.9]
  const k = W / (e0 - w0)
  const at = ([a, b]) => [(a - w0) * k, (n0 - b) * k]
  const thin = (r) => r.filter((_, i) => r.length < 60 || i % 2 === 0)
  const land = D.map(([c, r]) => [c, P(thin(r).map(at))])
  const all = land.map((q) => q[1]).join('')
  const [sx, sy] = at([111.83, 2.29])
  let s = `<rect width="${W}" height="${H}" fill="#bcd0cd"/>${rhumb(96, 104, '#6d8d92', 0.6)}`
  // lines that follow the coast, as engravers drew the sea
  for (const [o, a] of [[22, 0.2], [15, 0.32], [9, 0.45], [4.5, 0.7]]) s += `<path d="${all}" fill="none" stroke="${INK}" stroke-width="${o + 0.8}" opacity="${a}" stroke-linejoin="round"/><path d="${all}" fill="none" stroke="#bcd0cd" stroke-width="${o - 0.6}" stroke-linejoin="round"/>`
  for (const [c, d] of land) s += `<path d="${d}" fill="${c === 'Malaysia' ? '#ecd9a6' : c === 'Brunei' ? '#d9b892' : '#e6dfc6'}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`
  // hills
  const rnd = seeded(3)
  for (const [a, b] of [[115.4, 4.0], [115.0, 3.3], [114.8, 2.6], [114.2, 1.9], [113.6, 1.5], [115.6, 2.2], [116.4, 5.9], [116.0, 5.2], [113.0, 0.9], [112.3, 0.6], [114.9, 0.8], [115.9, 0.9], [113.9, 0.3]]) { const [x, y] = at([a, b]); const r = 7 + rnd() * 4; s += `<path d="M${n(x - r)} ${n(y)}Q${n(x - r * 0.4)} ${n(y - r * 1.2)} ${n(x)} ${n(y - r * 1.3)}Q${n(x + r * 0.5)} ${n(y - r)} ${n(x + r)} ${n(y)}" fill="#d9c795" stroke="${INK}" stroke-width="1"/><path d="M${n(x + 1)} ${n(y - r * 1.2)}L${n(x + r * 0.2)} ${n(y - 1)}M${n(x + r * 0.4)} ${n(y - r * 0.9)}L${n(x + r * 0.55)} ${n(y - 1)}" stroke="${INK}" stroke-width=".8"/>` }
  s += rose(84, 104, 52, INK, CREAM, 0.9)
  s += `<g transform="translate(${n(sx)} ${n(sy)})"><circle r="15" fill="${CREAM}" stroke="${INK}" stroke-width="1.4"/><path d="${starPath(0, 0, 13, 5, 0.42)}" fill="${RED}"/></g>`
  s += `<g font-family="Fell SC" fill="${INK}"><text x="${n(sx - 24)}" y="${n(sy - 14)}" text-anchor="end" font-size="33" letter-spacing="1" stroke="#bcd0cd" stroke-width="7" paint-order="stroke">Sibu</text></g><text x="252" y="330" text-anchor="middle" font-family="Fell SC" font-size="27" letter-spacing="13" fill="${INK}" opacity=".85">Borneo</text>`
  return [W, H, s]
}

/* ------------------------------------------------- the sky behind the title */

function night(W, H, ring) {
  const R = ring ? 262 : Math.hypot(W, H) * 0.56
  const [cx, cy] = [W / 2, H / 2]
  const q = sky({ R: ring ? R * 1.0 : R, max: ring ? 1.42 : 1.2, mag: 5.4, size: ring ? 0.7 : 0.74, gap: 3 })
  const G = '#e9dfc0'
  const rnd = seeded(77)
  let dust = ''
  const lim = Math.hypot(W, H) / 2
  for (let y = 0; y < H; y += 1.9) for (let x = 0; x < W; x += 1.9) {
    const [px, py] = [x + rnd() * 3 - cx, y + rnd() * 3 - cy]
    const z = Math.hypot(px, py) / R
    const keep = rnd()
    if (z > 1.45) continue
    const v = milky(px / R, py / R)
    if (keep < v * 0.62) dust += `<circle cx="${n(px)}" cy="${n(py)}" r="${n(0.28 + 0.34 * v)}"/>`
  }
  const cut = (v) => {
    const half = v.name.length * 4.1
    if (Math.abs(v.x) + half > W / 2 - 8 || Math.abs(v.y) > H / 2 - 12) return true
    if (!ring) return false
    return [-half, 0, half].some((o) => { const d = Math.hypot(v.x + o, v.y - 4); return d > R - 42 && d < R + 9 })
  }
  const names = q.names.filter((v) => v.rank < 3 && !cut(v)).map((v) => `<text x="${v.x}" y="${v.y}" text-anchor="middle" font-family="Fell SC" font-size="11.5" letter-spacing="1.6">${v.name}</text>`).join('')
  let s = `<rect width="${W}" height="${H}" fill="#14233f"/><g transform="translate(${n(cx)} ${n(cy)})">
    <g fill="#a9bfd8" opacity=".62">${dust}</g>
    ${[30, 60, 90, 120].map((z) => `<circle r="${n((z / 90) * R)}" fill="none" stroke="#8ea6c4" stroke-width=".7" opacity=".4"/>`).join('')}
    ${Array.from({ length: 12 }, (_, i) => `<path d="M${n(Math.sin((i / 12) * TAU) * R * 0.12)} ${n(-Math.cos((i / 12) * TAU) * R * 0.12)}L${n(Math.sin((i / 12) * TAU) * lim * 1.1)} ${n(-Math.cos((i / 12) * TAU) * lim * 1.1)}" stroke="#8ea6c4" stroke-width=".6" opacity=".34"/>`).join('')}
    <path d="${q.equator}" fill="none" stroke="#8ea6c4" stroke-width="1" opacity=".6"/><path d="${q.ecliptic}" fill="none" stroke="#d07a58" stroke-width="1.2" stroke-dasharray="6 4" opacity=".8"/>
    <path d="${q.lines}" fill="none" stroke="#b9c9dc" stroke-width="1" opacity=".72"/>
    <g fill="#9fb4cf" opacity=".62">${names}</g>
    <g fill="${G}">${q.star.map((v) => (v.m < 1.7 ? `<path d="${starPath(v.x, v.y, v.r * 2.1, v.m < 0.3 ? 8 : 6, 0.34)}"/>` : `<circle cx="${v.x}" cy="${v.y}" r="${n(v.r)}"/>`)).join('')}</g>`
  if (ring) {
    // clear in the middle, where the words are; the scale of the horizon round it
    s += `<defs><radialGradient id="calm"><stop offset="0" stop-color="#14233f" stop-opacity=".93"/><stop offset=".84" stop-color="#14233f" stop-opacity=".9"/><stop offset="1" stop-color="#14233f" stop-opacity=".62"/></radialGradient></defs><circle r="${R - 27}" fill="url(#calm)"/>
      <circle r="${R - 13}" fill="none" stroke="#14233f" stroke-width="28"/><g fill="none" stroke="${G}"><circle r="${R}" stroke-width="1.9"/><circle r="${R - 7}" stroke-width=".8"/><circle r="${R - 27}" stroke-width=".8"/><circle r="${R - 30.5}" stroke-width="1.5"/></g>`
    for (let i = 0; i < 180; i++) { const a = (i / 180) * 360; const l = i % 15 === 0 ? 0 : i % 5 === 0 ? 8 : 4.5; if (l) s += `<path transform="rotate(${a})" d="M0 ${-R + 7}V${n(-R + 7 + l)}" stroke="${G}" stroke-width=".9"/>` }
    ;['N', '330', '300', 'W', '240', '210', 'S', '150', '120', 'E', '60', '30'].forEach((t, i) => { s += `<text transform="rotate(${i * 30})" y="${n(-R + (i % 3 ? 21.6 : 23))}" text-anchor="middle" font-family="Fell" font-size="${i % 3 ? 12.5 : 17}" fill="${i ? G : '#e79a78'}">${t}</text>` })
    s += '</g>'
  } else {
    s += `</g><defs><radialGradient id="calm" cx=".5" cy=".5" r=".62"><stop offset="0" stop-color="#14233f" stop-opacity=".84"/><stop offset=".62" stop-color="#14233f" stop-opacity=".72"/><stop offset="1" stop-color="#14233f" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#calm)"/>`
  }
  return [W, H, s]
}

/* 120 x 120, slice 40: the middle 40 hold one dark and one light piece */
const frame = (ink, paper) => () => {
  const S = 120
  const box = (o, w) => `<rect x="${o}" y="${o}" width="${S - o * 2}" height="${S - o * 2}" fill="none" stroke="${ink}" stroke-width="${w}"/>`
  let q = box(0.9, 1.8) + box(4.6, 0.8) + box(10.4, 0.8) + box(13.6, 1.4)
  for (const [at, w] of [[30, 20], [70, 20]]) q += `<g fill="${ink}"><rect x="${at}" y="4.6" width="${w}" height="5.8"/><rect x="${at}" y="${S - 10.4}" width="${w}" height="5.8"/><rect x="4.6" y="${at}" width="5.8" height="${w}"/><rect x="${S - 10.4}" y="${at}" width="5.8" height="${w}"/></g>`
  for (const [x, y] of [[7.5, 7.5], [S - 7.5, 7.5], [7.5, S - 7.5], [S - 7.5, S - 7.5]]) q += `<rect x="${x - 6.6}" y="${y - 6.6}" width="13.2" height="13.2" fill="${paper}" stroke="${ink}" stroke-width="1.6"/><path fill="${ink}" d="${starPath(x, y, 5.4, 4, 0.32)}"/>`
  return [S, S, q]
}

const PLATES = {
  'frame-ink': { k: 3, clear: true, make: frame('#1c2b46', '#f2ecdb') },
  'frame-night': { k: 3, clear: true, make: frame('#e9dfc0', '#14233f') },
  star: { k: 4, clear: true, make: () => [16, 16, `<path fill="#1c2b46" d="${starPath(8, 8, 7.6, 8, 0.36)}"/>`] },
  attendance: { k: 2.2, make: attendance },
  mindtrack: { k: 2.2, make: mindtrack },
  space: { k: 2.2, make: space },
  mural: { k: 3, make: mural },
  reviews: { k: 3, make: reviews },
  borneo: { k: 2, make: borneo },
  night: { k: 2, make: () => night(588, 700, true) },
  'night-tall': { k: 2.4, make: () => night(400, 690, false) },
}
if (process.argv[1]?.endsWith('plates.mjs')) {
  const puppeteer = (await import('file:///' + need.resolve('puppeteer-core').replaceAll('\\', '/'))).default
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
  const face = (n, f) => `@font-face{font-family:'${n}';src:url(data:font/woff2;base64,${fs.readFileSync(path.join(site, 'node_modules/@fontsource', f)).toString('base64')})}`
  const css = face('Fell', 'im-fell-double-pica/files/im-fell-double-pica-latin-400-normal.woff2') + face('Fell SC', 'im-fell-english-sc/files/im-fell-english-sc-latin-400-normal.woff2')
  fs.mkdirSync(out, { recursive: true })
  for (const name of only.length ? only : Object.keys(PLATES)) {
    const [W, H, svg] = await PLATES[name].make()
    const p = await b.newPage()
    await p.setViewport({ width: Math.round(W), height: Math.round(H), deviceScaleFactor: PLATES[name].k })
    await p.setContent(`<style>${css}*{margin:0}svg{display:block}</style><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${DEFS}</defs>${svg}</svg>`)
    await p.evaluate(() => Promise.all(['20px Fell', '20px "Fell SC"'].map((f) => document.fonts.load(f))))
    await p.screenshot({ path: path.join(out, name + '.png'), omitBackground: !!PLATES[name].clear })
    await p.close()
    console.log(name)
  }
  await b.close()
}
