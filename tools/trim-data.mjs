/* Cuts the open star and land data down to what the drawings need. Run where
   d3-celestial (BSD-3, (c) Olaf Frohn) and world-atlas (Natural Earth, public domain) are installed:
     node <site>/tools/trim-data.mjs */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const lib = process.cwd()
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data')
const C = (n) => JSON.parse(fs.readFileSync(path.join(lib, 'node_modules/d3-celestial/data', n + '.json'), 'utf8'))
const r = (n) => +n.toFixed(2)
const names = C('starnames')
const stars = C('stars.6').features.filter((f) => f.properties.mag < 5.6).map((f) => [r(f.geometry.coordinates[0]), r(f.geometry.coordinates[1]), r(f.properties.mag), r(+f.properties.bv || 0), f.properties.mag < 1.6 ? (names[f.id]?.name ?? '') : ''])
const lines = C('constellations.lines').features.map((f) => [f.id, +f.properties.rank, f.geometry.coordinates.map((l) => l.map(([a, b]) => [r(a), r(b)]))])
const names2 = C('constellations').features.map((f) => [f.id, f.properties.la || f.properties.name, +f.properties.rank, r(f.geometry.coordinates[0]), r(f.geometry.coordinates[1])])
const milky = C('mw').features.map((f) => f.geometry.coordinates.flat().map((ring) => ring.filter((_, i) => i % 2 === 0).map(([a, b]) => [r(a), r(b)])))
fs.writeFileSync(path.join(out, 'sky.json'), JSON.stringify({ stars, lines, names: names2, milky }))
const { feature } = createRequire(lib + '/x.js')('topojson-client')
const land = JSON.parse(fs.readFileSync(path.join(lib, 'node_modules/world-atlas/countries-10m.json'), 'utf8'))
const rings = []
for (const f of feature(land, land.objects.countries).features) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  for (const p of polys) {
    const [xs, ys] = [p[0].map((q) => q[0]), p[0].map((q) => q[1])]
    if (Math.max(...xs) < 104 || Math.min(...xs) > 122 || Math.max(...ys) < -6 || Math.min(...ys) > 10) continue
    rings.push([f.properties.name, p[0].map(([a, b]) => [+a.toFixed(3), +b.toFixed(3)])])
  }
}
fs.writeFileSync(path.join(out, 'borneo.json'), JSON.stringify(rings))
for (const n of ['sky', 'borneo']) console.log(n, fs.statSync(path.join(out, n + '.json')).size)
console.log([...new Set(rings.map((q) => q[0]))])
