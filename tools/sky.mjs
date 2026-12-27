/* The real sky over Sibu, Sarawak, at midnight on 1 January 2027 (Orion is right overhead),
   as SVG. North is up and east is left, as on every chart that is held over the head. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const D = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'data/sky.json'), 'utf8'))
const rad = Math.PI / 180
export const PLACE = { lat: 2.287, lon: 111.83 }
const WHEN = Date.UTC(2026, 11, 31, 16) // midnight in Malaysia
const days = (WHEN - Date.UTC(2000, 0, 1, 12)) / 864e5
export const LST = (((280.46061837 + 360.98564736629 * days + PLACE.lon) % 360) + 360) % 360

/** Sky position to the chart: the zenith is 0,0 and the horizon is a circle of radius 1. `below` for what is under it. */
export function put(ra, dec) {
  const H = (LST - ra) * rad
  const [d, p] = [dec * rad, PLACE.lat * rad]
  const alt = Math.asin(Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(H))
  const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H))
  const z = (90 - alt / rad) / 90
  return [-Math.sin(az) * z, -Math.cos(az) * z, z]
}
const f = (n) => +n.toFixed(2)
const inside = (z, max) => z < max

/** `R`: radius of the horizon; `max`: how far below it things are still drawn (1.0 = the horizon) */
export function sky({ R, max = 1, mag = 5, size = 1, line = 1, gap = 0 }) {
  const star = []
  const bright = []
  for (const [ra, dec, m, bv, name] of D.stars) {
    if (m > mag) continue
    const [x, y, z] = put(ra, dec)
    if (!inside(z, max)) continue
    const s = { x: f(x * R), y: f(y * R), r: size * (0.42 + 0.34 * Math.max(0, 5.4 - m) ** 1.12), m, bv, name }
    star.push(s)
    if (m < 1.6) bright.push(s)
  }
  let d = ''
  for (const [, , lines] of D.lines)
    for (const l of lines) {
      const q = l.map(([a, b]) => put(a, b))
      for (let i = 1; i < q.length; i++) {
        const [a, b] = [q[i - 1], q[i]]
        if (a[2] > max || b[2] > max || Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5) continue
        let [x0, y0, x1, y1] = [a[0] * R, a[1] * R, b[0] * R, b[1] * R]
        const len = Math.hypot(x1 - x0, y1 - y0)
        const cut = Math.min(gap, len * 0.24)
        if (len < 0.5) continue
        const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len]
        d += `M${f(x0 + ux * cut)} ${f(y0 + uy * cut)}L${f(x1 - ux * cut)} ${f(y1 - uy * cut)}`
      }
    }
  const names = D.names.map(([id, la, rank, ra, dec]) => {
    const [x, y, z] = put(ra, dec)
    return { id, name: la, rank, x: f(x * R), y: f(y * R), z }
  }).filter((n) => inside(n.z, max * 0.93))
  const curve = (pts) => {
    let path = ''
    let on = false
    for (const [ra, dec] of pts) {
      const [x, y, z] = put(ra, dec)
      if (z > max) { on = false; continue }
      path += `${on ? 'L' : 'M'}${f(x * R)} ${f(y * R)}`
      on = true
    }
    return path
  }
  const all = Array.from({ length: 361 }, (_, i) => i)
  const equator = curve(all.map((a) => [a, 0]))
  const e = 23.44 * rad
  const ecliptic = curve(all.map((l) => [Math.atan2(Math.sin(l * rad) * Math.cos(e), Math.cos(l * rad)) / rad, Math.asin(Math.sin(e) * Math.sin(l * rad)) / rad]))
  return { star, bright, lines: d, names, equator, ecliptic, line }
}

/* The Milky Way comes as outlines on the sphere. A place is inside one when an odd number
   of its edges lies north of it; that also works for the two that run all the way round. */
const STEP = 0.5
const [NX, NY] = [360 / STEP, 180 / STEP]
let grid
function brightness() {
  if (grid) return grid
  grid = new Float32Array(NX * NY)
  for (const rings of D.milky) {
    const flip = new Uint8Array(NX * (NY + 1))
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const [a0, d0] = ring[i]
        const [a, d1] = ring[(i + 1) % ring.length]
        const da = ((a - a0 + 540) % 360) - 180
        const [lo, hi] = da > 0 ? [a0, a0 + da] : [a0 + da, a0]
        for (let c = Math.ceil(lo / STEP); c * STEP < hi; c++) {
          const dec = d0 + ((c * STEP - a0) / da) * (d1 - d0)
          flip[(((c % NX) + NX) % NX) + Math.ceil((90 - dec) / STEP) * NX] ^= 1
        }
      }
    for (let c = 0; c < NX; c++) {
      let on = 0
      for (let r = 0; r < NY; r++) {
        on ^= flip[c + r * NX]
        if (on) grid[c + r * NX] += 1 / D.milky.length
      }
    }
  }
  return grid
}
/** How bright the Milky Way is at a place of the chart, 0..1 */
export function milky(x, y) {
  const z = Math.hypot(x, y)
  const alt = (90 - z * 90) * rad
  const az = Math.atan2(-x, -y)
  const p = PLACE.lat * rad
  const dec = Math.asin(Math.sin(alt) * Math.sin(p) + Math.cos(alt) * Math.cos(p) * Math.cos(az))
  const H = Math.atan2(-Math.cos(alt) * Math.sin(az), Math.sin(alt) * Math.cos(p) - Math.cos(alt) * Math.sin(p) * Math.cos(az))
  const g = brightness()
  const [u, v] = [((((LST - H / rad) % 360) + 360) % 360) / STEP, Math.min(NY - 2, (90 - dec / rad) / STEP)]
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const at = (a, b) => g[(a % NX) + b * NX]
  const [s, t] = [u - i, v - j]
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
}
