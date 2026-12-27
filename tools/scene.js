/* The things that hang on the board, built in three.js and photographed with a
   path tracer (three-gpu-pathtracer) so metal, paper and plastic behave like
   metal, paper and plastic. See render.mjs for how to run it.

   One unit is about 7 mm. The hook touches every object at 0,0,0 and the object
   hangs below it, so all pictures line up on the page. */

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { BACK, COVERS, plan } from './cover-plan.js'

/* What lies on a navigator's table: nickel, tan and blue leather, charts, sealing wax. */
const INK = '#16233a'
const RED = '#a83a22'
const CREAM = '#f1ead8'
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
const V2 = (x, y) => new THREE.Vector2(x, y)

/* ------------------------------------------------------------- materials */

const nickel = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#c6cace', metalness: 1, roughness: 0.27, ...o })
const steel = nickel
const brass = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#c09a5c', metalness: 1, roughness: 0.3, ...o })
let tex = {}
function tiled(img, x, y, data) {
  const t = new THREE.Texture(img)
  if (!data) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(x, y)
  t.needsUpdate = true
  return t
}
/** `x`, `y`: how often the hide repeats over the part */
const leather = (x = 1, y = 1, color = '#ffffff', hide = 'leather') =>
  new THREE.MeshPhysicalMaterial({
    color,
    map: tiled(tex[hide], x, y),
    normalMap: tiled(tex.leatherN, x, y, true),
    roughness: 0.52,
    clearcoat: 0.22,
    clearcoatRoughness: 0.45,
  })
const kraft = (x = 1, y = 1, color = '#ffffff') =>
  new THREE.MeshPhysicalMaterial({
    color,
    map: tiled(tex.kraft, x, y),
    roughness: 0.86,
    specularIntensity: 0.3,
  })
/** old paper as the ground of a drawing */
const ground = (g, w, h, tint) => {
  g.fillStyle = g.createPattern(tex.paperT, 'repeat')
  g.fillRect(0, 0, w, h)
  if (!tint) return
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = tint
  g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'source-over'
}
const darkSteel = () => new THREE.MeshPhysicalMaterial({ color: '#59606a', metalness: 1, roughness: 0.38 })
const plastic = (color, o = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08, ...o })
const lacquer = (color) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.12 })
const paper = (o = {}) =>
  new THREE.MeshPhysicalMaterial({ roughness: 0.86, specularIntensity: 0.35, side: THREE.DoubleSide, ...o })

/* --------------------------------------------------------------- canvases */

function draw(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  paint(g, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function photo(img) {
  const t = new THREE.Texture(img)
  t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}
function cover(g, img, x, y, w, h, fy = 0.5, fx = 0.5) {
  const k = Math.max(w / img.width, h / img.height)
  const sw = w / k
  const sh = h / k
  g.drawImage(img, (img.width - sw) * fx, (img.height - sh) * fy, sw, sh, x, y, w, h)
}
function grain(g, w, h, amount, seed = 7) {
  let s = seed
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const d = g.getImageData(0, 0, w, h)
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (rnd() - 0.5) * amount
    d.data[i] += n
    d.data[i + 1] += n
    d.data[i + 2] += n
  }
  g.putImageData(d, 0, 0)
}
function barcode(g, x, y, w, h, color = INK) {
  g.fillStyle = color
  let s = 11
  let at = x
  while (at < x + w) {
    s = (s * 16807) % 2147483647
    const b = 2 + (s % 4) * 2
    if (at + b > x + w) break
    g.fillRect(at, y, b, h)
    at += b + 3 + ((s >> 5) % 3) * 3
  }
}
function spaced(g, text, x, y, gap, align = 'left') {
  const w = [...text].reduce((a, c) => a + g.measureText(c).width + gap, -gap)
  let at = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  g.textAlign = 'left'
  for (const c of text) {
    g.fillText(c, at, y)
    at += g.measureText(c).width + gap
  }
}

/* -------------------------------------------------------------- geometry */

function roundRect(w, h, r, x = -w / 2, y = -h) {
  const s = new THREE.Shape()
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  return s
}
const circleHole = (x, y, r) => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true)

/** A shape with softened edges; its picture is stretched over the whole front. */
function slab(outline, depth, bevel, front, side) {
  // points that almost coincide (where a line meets an arc) would tear the bevel
  const { shape: line, holes } = outline.extractPoints(40)
  const clean = (pts) => pts.filter((q, i) => q.distanceTo(pts[(i + 1) % pts.length]) > 1e-3)
  const shape = new THREE.Shape(clean(line))
  shape.holes = holes.map((h) => new THREE.Path(clean(h)))
  let geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 6,
    curveSegments: 40,
  })
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox
  const p = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y))
  // front and edge become two meshes, one material each
  const m = new THREE.Group()
  const groups = geo.groups.slice()
  geo = toCreasedNormals(geo, 0.6)
  groups.forEach((g) => {
    const part = new THREE.BufferGeometry()
    for (const k of ['position', 'normal', 'uv']) {
      const a = geo.attributes[k]
      part.setAttribute(
        k,
        new THREE.BufferAttribute(
          a.array.slice(g.start * a.itemSize, (g.start + g.count) * a.itemSize),
          a.itemSize,
        ),
      )
    }
    // the flat faces stay perfectly flat, only the edge is rounded
    if (!g.materialIndex) part.computeVertexNormals()
    m.add(new THREE.Mesh(part, g.materialIndex ? (side ?? front) : front))
  })
  return m
}

/** A sheet of paper: hangs from y = 0, `bend(u, v)` says how far it lifts off the board. */
function sheet(w, h, mat, bend, seg = 48) {
  const geo = new THREE.PlaneGeometry(w, h, seg, seg)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5
    const v = 0.5 - p.getY(i) / h
    p.setXYZ(i, p.getX(i), p.getY(i) - h / 2, bend ? bend(u, v) : 0)
  }
  geo.computeVertexNormals()
  return new THREE.Mesh(geo, mat)
}

function tube(points, r, mat, closed = false, seg = 160) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal')
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 20, closed), mat)
  if (!closed)
    for (const e of [points[0], points[points.length - 1]]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat)
      cap.position.copy(e)
      m.add(cap)
    }
  return m
}

/** Two flat coils, like a real key ring. Its top rests on the hook. */
function splitRing(R, r, mat) {
  const pts = []
  const turns = 1.94
  for (let i = 0; i <= 200; i++) {
    const a = (i / 200) * turns * Math.PI * 2 + Math.PI * 0.62
    pts.push(V(Math.cos(a) * R, Math.sin(a) * R, (i / 200 - 0.5) * r * 3.4))
  }
  const m = tube(pts, r, mat, false, 420)
  m.position.y = -R
  return m
}

/** Binder clip hanging by one wire handle. Its jaws close at y = -4.1. */
function binderClip(color, w = 3.5) {
  const g = new THREE.Group()
  const body = color === 'steel' ? nickel() : lacquer(color)
  const s = new THREE.Shape()
  s.moveTo(-0.62, 0)
  s.quadraticCurveTo(-0.66, 0.16, -0.5, 0.18)
  s.lineTo(0.5, 0.18)
  s.quadraticCurveTo(0.66, 0.16, 0.62, 0)
  s.lineTo(0.14, -1.72)
  s.lineTo(-0.14, -1.72)
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: w - 0.12,
    bevelSize: 0.05,
    bevelThickness: 0.06,
    bevelSegments: 4,
    curveSegments: 20,
  })
  geo.translate(0, 0, -(w - 0.12) / 2)
  geo.rotateY(Math.PI / 2)
  const b = new THREE.Mesh(toCreasedNormals(geo, 0.5), body)
  b.position.y = -2.45
  g.add(b)
  for (const z of [0.2, -0.2]) {
    const lip = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, w - 0.1, 8, 24), body)
    lip.rotation.z = Math.PI / 2
    lip.position.set(0, -4.14, z)
    g.add(lip)
  }
  const x = w * 0.33
  const wire = (z) =>
    tube(
      [
        V(-x, -4.12, 0.22 * z),
        V(-x * 0.98, -3.2, 0.62 * z),
        V(-x * 0.8, -2.2, 0.6 * z),
        V(-0.5, -1.1, 0.4 * z),
        V(-0.46, -0.45, 0.24 * z),
        V(-0.3, -0.08, 0.16 * z),
        V(0, 0.03, 0.14 * z),
        V(0.3, -0.08, 0.16 * z),
        V(0.46, -0.45, 0.24 * z),
        V(0.5, -1.1, 0.4 * z),
        V(x * 0.8, -2.2, 0.6 * z),
        V(x * 0.98, -3.2, 0.62 * z),
        V(x, -4.12, 0.22 * z),
      ],
      0.105,
      nickel(),
      false,
      260,
    )
  g.add(wire(1), wire(-1))
  return g
}

function ballChain(points, r, mat) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  const n = Math.round(curve.getLength() / (r * 2.35))
  const g = new THREE.Group()
  const ball = new THREE.SphereGeometry(r, 24, 18)
  for (let i = 0; i <= n; i++) {
    const m = new THREE.Mesh(ball, mat)
    m.position.copy(curve.getPointAt(i / n))
    g.add(m)
  }
  g.add(tube(points, r * 0.32, mat))
  return g
}

function eyelet(r, mat) {
  const g = new THREE.Group()
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.34, 20, 60), mat)
  ring.scale.z = 0.7
  g.add(ring)
  return g
}

/** Key ring, woven strap and steel crimp: the top half of the badge. */
function strapPart() {
  const root = new THREE.Group()
  const ring = splitRing(0.95, 0.12, steel())
  ring.rotation.y = 0.5
  root.add(ring)
  // leather strap, folded over the ring and riveted
  const strap = new THREE.Mesh(new RoundedBoxGeometry(1.7, 2.5, 0.3, 5, 0.12), leather(0.35, 0.5, '#ffffff', 'tan'))
  strap.position.set(0, -2.75, 0)
  root.add(strap)
  const crimp = new THREE.Mesh(new RoundedBoxGeometry(1.95, 0.8, 0.52, 5, 0.12), steel())
  crimp.position.set(0, -3.75, 0)
  root.add(crimp)
  const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), darkSteel())
  rivet.scale.z = 0.5
  rivet.position.set(0, -3.75, 0.27)
  root.add(rivet)
  return root
}

/** Waxed thread along the edge of a leather panel that hangs from y = 0. */
function stitches(W, H, inset, z = 0.5) {
  const g = new THREE.Group()
  const mat = new THREE.MeshPhysicalMaterial({ color: '#eadfc6', roughness: 0.8 })
  const line = new THREE.CatmullRomCurve3(
    roundRect(W - inset * 2, H - inset * 2, 0.5, -W / 2 + inset, -H + inset)
      .getSpacedPoints(160)
      .map((p) => V(p.x, p.y, z)),
    true,
  )
  const n = Math.round(line.getLength() / 0.46)
  for (let i = 0; i < n; i++) {
    const a = line.getPointAt((i + 0.16) / n)
    const b = line.getPointAt((i + 0.84) / n)
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, a.distanceTo(b), 6, 12), mat)
    m.position.copy(a).add(b).multiplyScalar(0.5)
    m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())
    g.add(m)
  }
  return g
}

const TAU = Math.PI * 2
/** eight-pointed star as an outline, first point up */
function starShape(r, p = 8, q = 0.36) {
  const s = new THREE.Shape()
  for (let i = 0; i < p * 2; i++) {
    const a = Math.PI / 2 + (i / (p * 2)) * TAU
    const k = i % 2 ? r * q : r
    i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(Math.cos(a) * k, Math.sin(a) * k)
  }
  s.closePath()
  return s
}
/** the wind rose of an old chart: long and short points, each half dark, half light */
function windRose(g, x, y, r, dark, light, line = 2) {
  const point = (a, len, wide) => {
    const tip = [x + Math.cos(a) * len, y + Math.sin(a) * len]
    for (const s of [1, -1]) {
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(a + s * wide) * r * 0.24, y + Math.sin(a + s * wide) * r * 0.24)
      g.lineTo(...tip)
      g.closePath()
      g.fillStyle = s > 0 ? dark : light
      g.fill()
      g.strokeStyle = dark
      g.lineWidth = line
      g.stroke()
    }
  }
  for (let i = 0; i < 8; i++) point((i / 8) * TAU + TAU / 16, r * 0.5, TAU / 16)
  for (let i = 0; i < 4; i++) point((i / 4) * TAU + TAU / 8, r * 0.74, TAU / 8)
  for (let i = 0; i < 4; i++) point((i / 4) * TAU, r, TAU / 8)
}
/** the black and white scale round a chart, in a canvas */
function scale(g, x, y, w, h, b, color, piece = 60) {
  g.strokeStyle = g.fillStyle = color
  g.lineWidth = b * 0.12
  g.strokeRect(x, y, w, h)
  g.strokeRect(x + b, y + b, w - b * 2, h - b * 2)
  const run = (len) => { let c = Math.round((len - b * 2) / piece); return c % 2 ? c : c + 1 }
  const [cx, cy] = [run(w), run(h)]
  for (let i = 0; i < cx; i += 2) for (const t of [y, y + h - b]) g.fillRect(x + b + (i * (w - b * 2)) / cx, t + b * 0.3, (w - b * 2) / cx, b * 0.4)
  for (let i = 0; i < cy; i += 2) for (const l of [x, x + w - b]) g.fillRect(l + b * 0.3, y + b + (i * (h - b * 2)) / cy, b * 0.4, (h - b * 2) / cy)
}
/** the coast of Borneo from tools/data/borneo.json: 0..1 across `box` = [west, south, east, north] */
function coast(g, x, y, w, h, [w0, s0, e0, n0], fill, line, width) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.beginPath()
  for (const [, ring] of tex.borneo)
    ring.forEach(([a, b], i) => {
      const p = [x + ((a - w0) / (e0 - w0)) * w, y + ((n0 - b) / (n0 - s0)) * h]
      i ? g.lineTo(...p) : g.moveTo(...p)
    })
  g.fillStyle = fill
  g.fill()
  g.strokeStyle = line
  g.lineWidth = width
  g.lineJoin = 'round'
  g.stroke()
  g.restore()
}
const SC = '"Fell SC"'

/** Wax seal with the letters AC pressed into it; `img.font` holds them. */
function sealPart(img, color = '#1c3157') {
  const wax = new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.22 })
  const blob = new THREE.Shape()
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU
    const r = 1.42 + 0.07 * Math.sin(a * 3 + 2) + 0.05 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 9)
    i ? blob.lineTo(Math.cos(a) * r, Math.sin(a) * r) : blob.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  const seal = new THREE.Group()
  seal.add(slab(blob, 0.42, 0.18, wax))
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.1, 16, 80), wax)
  rim.position.z = 0.42
  seal.add(rim)
  const g = new THREE.Group()
  for (const l of new Font(img.font).generateShapes('AC', 0.9)) g.add(slab(l, 0.24, 0.06, wax))
  const box = new THREE.Box3().setFromObject(g)
  g.position.set(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, 0.36)
  seal.add(g)
  return seal
}

const lathe = (pts, mat, seg = 96) => {
  mat.side = THREE.DoubleSide
  const m = new THREE.Mesh(toCreasedNormals(new THREE.LatheGeometry(pts.map(([x, y]) => V2(x + 0.001, y)), seg), 0.5), mat)
  m.rotation.x = Math.PI / 2 // its axis points at the reader
  return m
}

/* --------------------------------------------------------------- objects */

const objects = {
  hook() {
    const root = new THREE.Group()
    const at = [[1.55, -1.7], [1.5, -0.95], [1.1, -0.55], [0.2, -0.42], [-0.42, -0.12], [-0.5, 0.35], [-0.1, 0.78], [0.62, 0.86]]
    root.add(tube(at.map(([y, z]) => V(0, y, z)), 0.27, nickel(), false, 240))
    return { root, box: [-1.1, 1.1, -1.2, 2.2] }
  },

  /** Pocket compass on a short leather loop */
  compass() {
    const root = new THREE.Group()
    const strap = new THREE.Group()
    // the loop goes over the hook and back down through the bow
    strap.add(tube([V(0, -3.5, 0.1), V(-0.62, -2.2, 0.16), V(-0.5, -0.7, 0.12), V(0, 0.02, 0), V(0.5, -0.7, -0.12), V(0.62, -2.2, -0.16), V(0, -3.5, -0.1)], 0.15, leather(0.2, 3, '#ffffff', 'tan'), false, 240))
    const knot = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.62, 0.72, 5, 0.18), leather(0.3, 0.2, '#ffffff', 'tan'))
    knot.position.y = -2.55
    strap.add(knot)
    root.add(strap)
    const c = new THREE.Group()
    const R = 4.7
    c.position.set(0, -8.9, 0)
    c.rotation.set(-0.06, -0.16, 0.05)
    // bow and crown
    const bow = tube(Array.from({ length: 40 }, (_, i) => V(Math.cos((i / 40) * TAU) * 0.98, 5.35 + Math.sin((i / 40) * TAU) * 0.86, 0.2)), 0.17, nickel(), true, 160)
    c.add(bow)
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.72, 40), nickel())
    crown.position.set(0, R + 0.12, 0.2)
    c.add(crown)
    c.add(lathe([[0, -0.7], [R - 0.5, -0.7], [R, -0.35], [R + 0.08, 0.1], [R, 0.66], [R - 0.2, 0.86], [R - 0.42, 0.84], [R - 0.62, 0.62], [R - 0.7, 0.24]], nickel(), 160))
    // knurled edge
    const bead = new THREE.SphereGeometry(0.09, 8, 6)
    const metal = nickel()
    for (let i = 0; i < 150; i++) {
      const m = new THREE.Mesh(bead, metal)
      m.position.set(Math.cos((i / 150) * TAU) * (R + 0.06), Math.sin((i / 150) * TAU) * (R + 0.06), 0.1)
      m.scale.z = 3
      c.add(m)
    }
    const dial = draw(1400, 1400, (g, w) => {
      const o = w / 2
      ground(g, w, w, '#f4ecd8')
      g.strokeStyle = INK
      g.fillStyle = INK
      for (const [r, l] of [[668, 7], [600, 4], [470, 3]]) {
        g.lineWidth = l
        g.beginPath()
        g.arc(o, o, r, 0, 7)
        g.stroke()
      }
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * TAU
        const long = i % 6 === 0
        g.lineWidth = long ? 9 : 5
        g.beginPath()
        g.moveTo(o + Math.cos(a) * 666, o + Math.sin(a) * 666)
        g.lineTo(o + Math.cos(a) * (long ? 602 : 630), o + Math.sin(a) * (long ? 602 : 630))
        g.stroke()
      }
      windRose(g, o, o, 452, INK, '#f6efdd', 4)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      for (const [t, a] of [['N', -90], ['E', 0], ['S', 90], ['W', 180]]) {
        g.fillStyle = t === 'N' ? RED : INK
        g.font = `400 134px ${SC}`
        g.fillText(t, o + Math.cos((a * Math.PI) / 180) * 534, o + Math.sin((a * Math.PI) / 180) * 534 + 6)
      }

    })
    const face = new THREE.Mesh(new THREE.CircleGeometry(R - 0.68, 120), new THREE.MeshPhysicalMaterial({ map: dial, roughness: 0.62, clearcoat: 1, clearcoatRoughness: 0.03 }))
    face.position.z = 0.24
    c.add(face)
    const needle = new THREE.Group()
    for (const [s, col] of [[1, '#b5301c'], [-1, '#2b3f5e']]) {
      const n = new THREE.Shape()
      n.moveTo(-0.34, 0)
      n.lineTo(0, 3.35)
      n.lineTo(0.34, 0)
      n.closePath()
      const m = slab(n, 0.13, 0.045, new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.4, roughness: 0.32, clearcoat: 1 }))
      if (s < 0) m.rotation.z = Math.PI
      needle.add(m)
    }
    needle.rotation.z = -0.62
    needle.position.z = 0.46
    c.add(needle)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 20), brass())
    cap.scale.z = 0.6
    cap.position.z = 0.6
    c.add(cap)
    root.add(c)
    return { root, box: [-5.4, 5.4, -14.3, 1] }
  },

  /** Three rolled charts in a sling */
  charts() {
    const root = new THREE.Group()
    const sling = leather(0.25, 2, '#ffffff', 'tan')
    const L = 13.2
    const print = (seed) => draw(1600, 700, (g, w, h) => {
      ground(g, w, h, seed === 2 ? '#cfdde2' : '#f6eeda')
      scale(g, 36, 30, w - 72, h - 60, 22, INK, 44)
      coast(g, 90, 80, w - 180, h - 160, [[108.4, -3.4, 119.6, 1.6], [109, 0.4, 118.4, 4.6], [110, 1, 117, 4]][seed], seed === 2 ? '#e9dfc2' : '#dccfa6', INK, 5)
      g.strokeStyle = 'rgba(168,58,34,.8)'
      g.lineWidth = 4
      g.setLineDash([18, 12])
      g.beginPath()
      g.moveTo(130, h - 130)
      g.bezierCurveTo(w * 0.3, 80, w * 0.6, h, w - 160, 130)
      g.stroke()
    })
    const roll = (seed, r, x, y, z, a, len = L) => {
      const g = new THREE.Group()
      const skin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 72, 1, true), new THREE.MeshPhysicalMaterial({ map: print(seed), roughness: 0.82, side: THREE.DoubleSide }))
      skin.rotation.z = Math.PI / 2
      g.add(skin)
      // the free edge of the sheet
      const lip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.05), paper({ color: '#e6dcc0' }))
      lip.position.set(0, -r * 0.35, r * 0.95)
      lip.rotation.x = 0.36
      g.add(lip)
      for (const s of [1, -1]) {
        // the end shows the turns of the paper
        const pts = Array.from({ length: 140 }, (_, i) => {
          const t = i / 139
          const q = r * (0.3 + 0.69 * t)
          return V((s * len) / 2 + s * 0.01, Math.cos(t * TAU * 4.5) * q, Math.sin(t * TAU * 4.5) * q)
        })
        g.add(tube(pts, 0.045, paper({ color: '#d9cba6' }), false, 200))
        const dark = new THREE.Mesh(new THREE.CircleGeometry(r * 0.985, 48), paper({ color: '#8c7a58' }))
        dark.position.x = s * (len / 2 - 0.35)
        dark.rotation.y = (s * Math.PI) / 2
        g.add(dark)
      }
      g.position.set(x, y, z)
      g.rotation.set(0, a[1], a[0])
      return g
    }
    const b = new THREE.Group()
    b.position.y = -8.1
    b.rotation.z = 0.2
    b.add(roll(0, 1.42, 0, 1.15, -0.5, [0.02, 0.08], 12.4))
    b.add(roll(2, 1.3, -0.5, -1.45, -0.2, [-0.035, -0.05], 13.4))
    b.add(roll(1, 1.38, 0.4, -0.2, 1.95, [0.03, 0.04], 12.8))
    // two straps round the bundle
    for (const x of [-3.7, 3.7]) {
      const pts = Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * TAU
        return V(x, 3.14 * Math.sin(a) - 0.08, 3.05 * Math.cos(a) + 0.66)
      })
      const s = tube(pts, 0.42, sling, true, 200)
      s.scale.x = 1
      b.add(s)
      const buckle = slab((() => { const o = roundRect(1.5, 1.5, 0.3, -0.75, -0.75); o.holes.push(roundRect(0.86, 0.86, 0.16, -0.43, -0.43)); return o })(), 0.24, 0.08, nickel())
      buckle.position.set(x, 0.1, 4.0)
      b.add(buckle)
    }
    root.add(b)
    // the cord up to the hook
    for (const [x, y] of [[-3.55, -5.95], [3.7, -4.45]]) root.add(tube([V(x, y, 0.3), V(x * 0.52, y * 0.5, 0.2), V(x * 0.1, -0.3, 0.1), V(0, 0.03, 0)], 0.16, sling, false, 200))
    return { root, box: [-7.4, 7.4, -12.6, 1] }
  },

  badge() {
    const root = new THREE.Group()
    root.add(strapPart())
    const holder = new THREE.Group()
    holder.position.set(0, -4.1, -0.1)
    holder.rotation.set(-0.02, -0.1, 0.045)
    const W = 7.6
    const H = 10.1
    const shell = roundRect(W, H, 0.75)
    const slot = new THREE.Path()
    slot.absarc(-0.75, -0.62, 0.24, Math.PI / 2, Math.PI * 1.5)
    slot.absarc(0.75, -0.62, 0.24, -Math.PI / 2, Math.PI / 2)
    shell.holes.push(slot)
    holder.add(slab(shell, 0.5, 0.17, leather(0.8, 1.05, '#ffffff', 'tan'), leather(0.2, 0.2, '#ffffff', 'tan')))
    holder.add(stitches(W, H, 0.34))
    const face = draw(1320, 1660, (g, w, h) => {
      ground(g, w, h, '#fbf4e4')
      g.fillStyle = INK
      g.fillRect(0, 0, w, 330)
      g.fillStyle = '#f5eedc'
      g.font = `400 124px ${SC}`
      spaced(g, 'Junior', w / 2, 148, 14, 'center')
      spaced(g, 'Engineer', w / 2, 270, 14, 'center')
      windRose(g, w / 2, 760, 330, INK, '#f6efdd', 5)
      g.strokeStyle = INK
      for (const [r, l] of [[352, 8], [372, 3]]) {
        g.lineWidth = l
        g.beginPath()
        g.arc(w / 2, 760, r, 0, 7)
        g.stroke()
      }
      g.fillStyle = INK
      g.textAlign = 'center'
      g.font = `400 176px Fell`
      g.fillText('Alvin Chong', w / 2, 1366)
      g.lineWidth = 5
      g.beginPath()
      g.moveTo(190, 1420)
      g.lineTo(w - 190, 1420)
      g.stroke()
      g.font = `400 88px ${SC}`
      spaced(g, 'since 2026', w / 2, 1530, 8, 'center')
      grain(g, w, h, 8)
    })
    const card = slab(roundRect(W - 0.9, H - 1.75, 0.38), 0.08, 0.03, new THREE.MeshPhysicalMaterial({ map: face, roughness: 0.7, clearcoat: 0.5, clearcoatRoughness: 0.12 }), new THREE.MeshPhysicalMaterial({ color: '#d9cba9', roughness: 0.8 }))
    card.position.set(0, -1.28, 0.46)
    holder.add(card)
    root.add(holder)
    return { root, box: [-4.6, 4.5, -14.7, 1] }
  },

  ticket() {
    const root = new THREE.Group()
    const W = 12.4
    const H = 6.6
    const shape = (g, w, h) => {
      const r = 30
      const n = 62
      const cut = w * 0.72
      g.beginPath()
      g.moveTo(r, 0)
      g.lineTo(cut - n, 0)
      g.arc(cut, 0, n, Math.PI, 0, true)
      g.lineTo(w - r, 0)
      g.arcTo(w, 0, w, r, r)
      g.lineTo(w, h - r)
      g.arcTo(w, h, w - r, h, r)
      g.lineTo(cut + n, h)
      g.arc(cut, h, n, 0, Math.PI, true)
      g.lineTo(r, h)
      g.arcTo(0, h, 0, h - r, r)
      g.lineTo(0, r)
      g.arcTo(0, 0, r, 0, r)
      g.closePath()
    }
    const face = draw(2048, 1090, (g, w, h) => {
      shape(g, w, h)
      g.clip()
      ground(g, w, h, '#a3bfd0')
      const cut = w * 0.72
      const mid = (70 + cut - 90) / 2
      g.strokeStyle = g.fillStyle = INK
      g.lineWidth = 12
      g.strokeRect(70, 70, cut - 160, h - 140)
      g.lineWidth = 5
      g.strokeRect(94, 94, cut - 208, h - 188)
      g.font = `400 84px ${SC}`
      spaced(g, 'International', mid, 232, 16, 'center')
      g.fillRect(mid - 430, 268, 860, 5)
      g.font = `400 252px ${SC}`
      spaced(g, 'Space', mid, 500, 14, 'center')
      spaced(g, 'Apps', mid, 720, 14, 'center')
      g.fillRect(mid - 430, 778, 860, 5)
      g.font = `400 84px ${SC}`
      spaced(g, 'Challenge  ·  2024', mid, 892, 8, 'center')
      g.strokeStyle = 'rgba(22,35,58,.7)'
      g.lineWidth = 9
      g.setLineDash([10, 20])
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(cut, 90)
      g.lineTo(cut, h - 90)
      g.stroke()
      g.setLineDash([])
      g.lineCap = 'butt'
      g.lineWidth = 8
      g.strokeRect(cut + 80, 96, w - cut - 156, h - 192)
      g.fillStyle = RED
      g.font = `400 92px ${SC}`
      spaced(g, 'Global', w * 0.862, 800, 6, 'center')
      spaced(g, 'Nominee', w * 0.862, 890, 4, 'center')
      grain(g, w, h, 12)
    })
    const alpha = draw(1024, 545, (g, w, h) => {
      g.fillStyle = '#000'
      g.fillRect(0, 0, w, h)
      g.scale(0.5, 0.5)
      shape(g, 2048, 1090)
      g.fillStyle = '#fff'
      g.fill()
    })
    alpha.colorSpace = THREE.NoColorSpace
    const curl = (u, v) => 1.5 * Math.pow(Math.abs(u - 0.42), 2) * 2.2 + 0.4 * v * v
    const t = new THREE.Group()
    t.position.set(0.3, -3.6, 0)
    t.rotation.z = -0.07
    const slip = sheet(W, H, paper({ color: '#efe6d0', alphaMap: alpha, alphaTest: 0.5 }), (u, v) => curl(u, v) - 0.32)
    slip.position.set(0.15, -0.35, 0)
    slip.rotation.z = 0.13
    t.add(slip)
    for (let i = 0; i < 4; i++)
      t.add(sheet(W, H, paper(i === 3 ? { map: face, alphaMap: alpha, alphaTest: 0.5, roughness: 0.6 } : { color: '#8fb0bf', alphaMap: alpha, alphaTest: 0.5 }), (u, v) => curl(u, v) + i * 0.035))
    const st = slab(starShape(1.5, 8, 0.4), 0.3, 0.1, nickel())
    st.position.set(W * 0.36, -2.45, 0.75)
    st.rotation.y = -0.18
    t.add(st)
    const eye = eyelet(0.4, nickel())
    eye.position.set(-0.3, -0.62, 0.2)
    t.add(eye)
    root.add(t)
    root.add(ballChain([V(0.02, -4.2, 0.3), V(-0.5, -3.1, 0.35), V(-0.62, -1.4, 0.25), V(-0.35, -0.25, 0.1), V(0, 0.02, 0), V(0.35, -0.25, -0.1), V(0.62, -1.4, -0.25), V(0.5, -3.1, -0.3), V(0.1, -4.1, -0.3)], 0.15, nickel()))
    return { root, box: [-6.6, 7.2, -11.4, 1] }
  },

  resume(img) {
    const root = new THREE.Group()
    root.add(binderClip('#16233a', 3.5))
    const W = 7.75
    const H = 10.95
    const page = new THREE.Group()
    page.position.set(0, -3.72, 0)
    page.rotation.z = -0.05
    const curl = (u, v) => 0.12 * Math.sin(v * 3) + 1.5 * Math.pow(Math.max(0, (1 - u) * 0.6 + v - 0.92), 2) * 6
    const back = sheet(W, H, paper({ color: '#e3dac2' }), (u, v) => curl(u, v) * 0.35 - 0.12)
    back.rotation.z = 0.055
    page.add(back)
    page.add(sheet(W, H, paper({ roughness: 0.82, map: draw(1240, 1754, (g, w, h) => {
      ground(g, w, h, '#fffaf0')
      g.globalCompositeOperation = 'multiply'
      g.drawImage(img.resume, 0, 0, w, h)
      g.globalCompositeOperation = 'source-over'
    }) }), curl, 90))
    root.add(page)
    return { root, box: [-4.8, 4.8, -15.3, 1] }
  },

  envelope(img) {
    const root = new THREE.Group()
    const W = 12.2
    const H = 8.3
    root.add(binderClip('steel', 2.9))
    const e = new THREE.Group()
    e.position.set(0, -3.3, -0.05)
    e.rotation.set(0, 0, 0.055)
    const stock = (c, seed, air) =>
      new THREE.MeshPhysicalMaterial({
        map: draw(1024, 700, (g, w, h) => {
          ground(g, w, h, c)
          // the stripes of an airmail letter
          if (air)
            for (let i = -2; i < 60; i++) {
              g.fillStyle = i % 2 ? '#a83a22' : '#26406b'
              for (const [x, y, dx, dy, len] of [[0, 0, 1, 0, w], [0, h - 34, 1, 0, w], [0, 0, 0, 1, h], [w - 34, 0, 0, 1, h]]) {
                const s = i * 52
                if (s > len) continue
                g.beginPath()
                if (dx) { g.moveTo(x + s, y); g.lineTo(x + s + 28, y); g.lineTo(x + s + 10, y + 34); g.lineTo(x + s - 18, y + 34) }
                if (dy) { g.moveTo(x, y + s); g.lineTo(x, y + s + 28); g.lineTo(x + 34, y + s + 10); g.lineTo(x + 34, y + s - 18) }
                g.fill()
              }
            }
          grain(g, w, h, 8, seed)
        }),
        roughness: 0.88,
      })
    const edge = () => new THREE.MeshPhysicalMaterial({ color: '#dcd0b2', roughness: 0.88 })
    e.add(slab(roundRect(W, H, 0.22), 0.2, 0.06, stock('#fbf3e0', 5, true), edge()))
    const tri = (pts, r = 0.5) => {
      const s = new THREE.Shape()
      const p = pts.map(([x, y]) => V2(x, y))
      for (let i = 0; i < p.length; i++) {
        const a = p[(i + p.length - 1) % p.length]
        const b = p[i]
        const c = p[(i + 1) % p.length]
        const rr = i === 1 ? r : 0.12
        const from = b.clone().add(a.clone().sub(b).setLength(rr))
        const to = b.clone().add(c.clone().sub(b).setLength(rr))
        i ? s.lineTo(from.x, from.y) : s.moveTo(from.x, from.y)
        s.quadraticCurveTo(b.x, b.y, to.x, to.y)
      }
      return s
    }
    const o = 0.62 // the stripes stay in sight round the flaps
    const flap = (pts, z, rx, c, seed) => {
      const m = slab(tri(pts), 0.07, 0.025, stock(c, seed), edge())
      m.position.z = z
      m.rotation.x = rx
      e.add(m)
    }
    flap([[-W / 2 + o, -o], [-0.5, -H * 0.52], [-W / 2 + o, -H + o]], 0.2, 0, '#efe6cf', 9)
    flap([[W / 2 - o, -H + o], [0.5, -H * 0.52], [W / 2 - o, -o]], 0.2, 0, '#efe6cf', 13)
    flap([[W / 2 - o - 0.05, -H + o], [0, -H * 0.44], [-W / 2 + o + 0.05, -H + o]], 0.3, 0, '#f6eddA', 17)
    flap([[-W / 2 + o + 0.05, -o], [0, -H * 0.62], [W / 2 - o - 0.05, -o]], 0.38, -0.055, '#fbf4e2', 21)
    const seal = sealPart(img)
    seal.position.set(0, -H * 0.6, 0.85)
    seal.rotation.set(-0.05, 0, -0.1)
    e.add(seal)
    root.add(e)
    return { root, box: [-6.8, 6.8, -12.4, 1] }
  },

  'seal-ac'(img) {
    const root = sealPart(img)
    root.rotation.set(-0.05, 0.03, -0.1)
    return { root, box: [-1.8, 1.8, -1.8, 1.8] }
  },
  tack() {
    const root = lathe([[0, 0.5], [0.4, 0.46], [0.78, 0.3], [0.98, 0.1], [1, 0]], nickel(), 80)
    root.rotation.set(Math.PI / 2 - 0.12, 0.1, 0)
    const g = new THREE.Group()
    g.add(root)
    return { root: g, box: [-1.15, 1.15, -1.15, 1.15] }
  },
  atlas: (img) => front(img, 'atlas'),
  'atlas-mid': (img) => front(img, 'atlas-mid'),
  'atlas-tall': (img) => front(img, 'atlas-tall'),
  'atlas-long': (img) => front(img, 'atlas-long'),
  'atlas-slim': (img) => front(img, 'atlas-slim'),
}

/* --------------------------------------------------------------- the book */

const smooth = THREE.MathUtils.smoothstep

/** A plain cap for the corner, as on a sea chest. The corner is at 0,0; it reaches to the left and down. */
function cornerPiece(L) {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(-0.12, 0)
  s.lineTo(-L, 0)
  s.lineTo(-L, -L * 0.13)
  s.bezierCurveTo(-L * 0.8, -L * 0.15, -L * 0.72, -L * 0.3, -L * 0.66, -L * 0.44)
  s.quadraticCurveTo(-L * 0.63, -L * 0.63, -L * 0.44, -L * 0.66)
  s.bezierCurveTo(-L * 0.3, -L * 0.72, -L * 0.15, -L * 0.8, -L * 0.13, -L)
  s.lineTo(0, -L)
  s.lineTo(0, -0.12)
  s.quadraticCurveTo(0, 0, -0.12, 0)
  g.add(slab(s, 0.3, 0.1, nickel()))
  for (const [x, y, r] of [[0.14, 0.14, 0.06], [0.86, 0.065, 0.036], [0.065, 0.86, 0.036], [0.48, 0.48, 0.05]]) {
    const nail = new THREE.Mesh(new THREE.SphereGeometry(r * L, 40, 24), nickel({ roughness: 0.2 }))
    nail.scale.z = 0.6
    nail.position.set(-x * L, -y * L, 0.27)
    g.add(nail)
  }
  return g
}

/** The graduated ring round the sky, with the points of the compass. `r0`, `r1` in units. */
function bezel(r0, r1, k) {
  const g = new THREE.Group()
  const S = 2000
  const face = draw(S, S, (c) => {
    const u = S / 2 / r1
    // turned on a lathe: the light runs round the ring in soft beams
    const sheen = c.createConicGradient(-2.5, S / 2, S / 2)
    for (let i = 0; i <= 48; i++) {
      const t = i / 48
      const v = 0.5 + 0.34 * Math.cos(t * TAU * 2) + 0.16 * Math.cos(t * TAU * 4 + 1)
      const at = (lo, hi) => Math.round(lo + (hi - lo) * v)
      sheen.addColorStop(t, `rgb(${at(74, 178)},${at(82, 184)},${at(94, 190)})`)
    }
    c.fillStyle = sheen
    c.fillRect(0, 0, S, S)
    c.translate(S / 2, S / 2)
    for (let r = r0 * u; r < r1 * u; r += 1.6) {
      c.strokeStyle = `rgba(${Math.sin(r * 12.9898) * 43758.5453 % 1 > 0 ? '255,255,255' : '10,14,24'},.07)`
      c.lineWidth = 1.2
      c.beginPath()
      c.arc(0, 0, r, 0, 7)
      c.stroke()
    }
    c.strokeStyle = c.fillStyle = '#141b29'
    for (const [r, l] of [[r0 + 0.32 * k, 0.05], [r1 - 0.36 * k, 0.05]]) {
      c.lineWidth = l * u * k * 1.6
      c.beginPath()
      c.arc(0, 0, r * u, 0, 7)
      c.stroke()
    }
    for (let i = 0; i < 144; i++) {
      const a = (i / 144) * TAU
      const big = i % 12 === 0
      const l = big ? 0 : i % 6 === 0 ? 0.62 : 0.36
      if (!l) continue
      c.save()
      c.rotate(a)
      c.fillRect((r1 - 0.36 * k - l * k) * u, -0.032 * u * k * 1.3, l * k * u, 0.064 * u * k * 1.3)
      c.restore()
    }
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    // held over the head: west is on the right
    ;['N', '330', '300', 'W', '240', '210', 'S', '150', '120', 'E', '60', '30'].forEach((t, i) => {
      c.font = `400 ${(i % 3 ? 1.02 : 1.62) * k * u}px Fell`
      c.save()
      c.rotate((i / 12) * TAU)
      c.fillText(t, 0, -((r0 + r1) / 2) * u)
      c.restore()
    })
  })
  const s = new THREE.Shape()
  s.absarc(0, 0, r1, 0, TAU)
  s.holes.push(circleHole(0, 0, r0))
  g.add(slab(s, 0.36, 0.12, nickel({ map: face, color: '#ffffff', roughness: 0.36 }), nickel()))
  for (const r of [r0 + 0.02, r1 - 0.02]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.13 * k, 16, 200), nickel({ roughness: 0.2 }))
    rim.position.z = 0.27
    g.add(rim)
  }
  // four studs hold it
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + TAU / 8
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.44 * k, 32, 20), nickel({ roughness: 0.2 }))
    m.scale.z = 0.7
    m.position.set(Math.cos(a) * (r1 + 0.34 * k), Math.sin(a) * (r1 + 0.34 * k), 0.12)
    g.add(m)
  }
  return g
}

/** A small clasp that reaches over the edge. 0,0 is the right edge of the cover. */
function clasp(k) {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(0.7, -0.95)
  s.lineTo(0.7, 0.95)
  s.lineTo(-2.0, 0.95)
  s.bezierCurveTo(-2.9, 0.95, -2.7, 0.5, -3.5, 0.42)
  s.quadraticCurveTo(-4.5, 0.32, -4.9, 0)
  s.quadraticCurveTo(-4.5, -0.32, -3.5, -0.42)
  s.bezierCurveTo(-2.7, -0.5, -2.9, -0.95, -2.0, -0.95)
  s.lineTo(0.7, -0.95)
  g.add(slab(s, 0.42, 0.14, nickel()))
  const st = slab(starShape(0.66, 8, 0.42), 0.24, 0.08, nickel({ roughness: 0.2 }))
  st.position.set(-1.25, 0, 0.36)
  g.add(st)
  for (const x of [-3.15]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 28, 18), nickel({ roughness: 0.2 }))
    m.scale.z = 0.6
    m.position.set(x, 0, 0.42)
    g.add(m)
  }
  g.scale.setScalar(k)
  return g
}

function front(img, name) {
  const [w, h, k] = COVERS[name]
  const P = plan(w, h, k)
  const root = new THREE.Group()
  const [W, H] = [w / 10, h / 10]
  const nx = Math.round(w / 1.6)
  const ny = Math.round(h / 1.6)
  const geo = new THREE.PlaneGeometry(W, H, nx, ny)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = (p.getX(i) + W / 2) / k
    const y = (H / 2 - p.getY(i)) / k
    const back = 1.15 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 3.7 - x) / 3.72, 2))) - 0.35
    const groove = -0.62 * Math.exp(-Math.pow((x - 6.3) / 0.42, 2))
    let z = (x < 3.7 ? back : THREE.MathUtils.lerp(0.8, 0, smooth(x, 3.7, 6.2))) + groove
    const e = Math.min(W / k - x, y, H / k - y)
    z -= 0.42 * Math.pow(1 - smooth(e, 0, 0.5), 2)
    p.setZ(i, z * k)
  }
  geo.computeVertexNormals()
  const pic = (t, data) => {
    const m = new THREE.Texture(img[t])
    if (!data) m.colorSpace = THREE.SRGBColorSpace
    m.needsUpdate = true
    return m
  }
  root.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: pic('skin'), metalnessMap: pic('skinMR', true), roughnessMap: pic('skinMR', true), normalMap: pic('skinN', true), metalness: 1, roughness: 1, specularIntensity: 0.42, side: THREE.DoubleSide })))
  // waxed thread: long stitches over the back, and a row along the edge of the tan hide
  const thread = new THREE.MeshPhysicalMaterial({ color: '#eadfc4', roughness: 0.66 })
  const stitch = (x, y, len, z, r = 0.085) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r * k, len, 6, 12), thread)
    m.position.set(x, y, z)
    root.add(m)
    return m
  }
  const X = (v) => -W / 2 + v * k // from the left edge, in units
  const rows = Math.round(H / k / 6.2)
  for (let i = 0; i < rows; i++)
    [1.15, 1.95, 2.75, 3.55].forEach((x, j) => {
      const cell = H / rows
      const y = H / 2 - (i + 0.5) * cell
      const lift = 1.15 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 3.7 - x) / 3.72, 2))) - 0.35
      stitch(X(x), y + (j % 2 ? cell * 0.17 : -cell * 0.17), cell * 0.52, (lift + 0.02) * k)
    })
  const n = Math.round((H - 1) / (0.86 * k))
  for (let i = 0; i < n; i++) stitch(X(BACK / 10 - 0.62), H / 2 - 0.5 - ((i + 0.5) * (H - 1)) / n, 0.44 * k, 0.05 * k, 0.07)
  for (const s of [1, -1]) {
    const c = cornerPiece(5 * k)
    c.position.set(W / 2 - 0.06, s * (H / 2 - 0.06), 0.02)
    if (s < 0) c.rotation.z = -Math.PI / 2
    root.add(c)
  }
  const ring = bezel((P.R + 1) / 10, (P.R + 24 * k) / 10, k)
  ring.position.set(P.cx / 10 - W / 2, H / 2 - P.cy / 10, 0.02)
  root.add(ring)
  for (const y of [0.25, 0.75]) {
    const c = clasp(k * 1.3)
    c.position.set(W / 2, H / 2 - y * H, 0.1)
    root.add(c)
  }
  return { root, box: [-W / 2, W / 2, -H / 2, H / 2] }
}

export const names = Object.keys(objects)
export const build = (name, img) => {
  tex = img
  return objects[name](img)
}

/* ----------------------------------------------------------------- light */

/** A small photo studio: big soft window top left, a strip light on the right, dark floor. */
export function studio(book = false) {
  const w = 1024
  const h = 512
  const data = new Float32Array(w * h * 4)
  const box = (d, c, up, hw, hh, soft) => {
    const f = c.clone().normalize()
    const right = new THREE.Vector3().crossVectors(up, f).normalize()
    const u2 = new THREE.Vector3().crossVectors(f, right)
    const k = d.dot(f)
    if (k <= 0) return 0
    const x = Math.abs(d.dot(right) / k)
    const y = Math.abs(d.dot(u2) / k)
    return (
      (1 - THREE.MathUtils.smoothstep(x, hw - soft, hw + soft)) *
      (1 - THREE.MathUtils.smoothstep(y, hh - soft, hh + soft))
    )
  }
  const up = V(0, 1, 0)
  const lean = V(0.5, 1, 0).normalize()
  const d = V(0, 0, 0)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const phi = ((i + 0.5) / w - 0.5) * Math.PI * 2
      const th = ((j + 0.5) / h - 0.5) * Math.PI
      d.set(Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi))
      const y = d.y * 0.5 + 0.5
      let r = 0.13 + 0.52 * y * y
      let g = r * 0.98
      let b = r * 0.9
      // dark cards so the metal has something to contrast with
      const dark = Math.max(
        box(d, V(-1, -0.1, 0.35), up, 0.22, 1.2, 0.12),
        box(d, V(0.55, 0.1, 0.9), up, 0.12, 0.9, 0.08),
      )
      r *= 1 - dark * 0.8
      g *= 1 - dark * 0.9
      b *= 1 - dark * 0.9
      const add = (k, cr, cg, cb) => {
        r += k * cr
        g += k * cg
        b += k * cb
      }
      add(box(d, V(-0.62, 0.8, 0.62), up, 0.42, 0.34, 0.1), 10.6, 10.1, 9.2)
      add(box(d, V(1, 0.25, 0.55), up, 0.1, 0.8, 0.05), 4.4, 4.5, 4.6)
      add(box(d, V(-0.1, 0.16, 1), lean, 0.13, 0.7, 0.05), 0.85, 0.85, 0.88)
      add(box(d, V(0, -1, 0.5), up, 0.8, 0.3, 0.2), 0.4, 0.4, 0.3)
      // gold leaf lies flat and mirrors what is in front of it: a large card, brightest at the top left
      if (book) {
        add(box(d, V(-0.16, 0.2, 1), up, 0.3, 0.32, 0.3), 2.1, 1.96, 1.7)
        add(box(d, V(0, 0, 1), up, 0.8, 0.8, 0.3), 0.42, 0.4, 0.35)
      }
      const k = (j * w + i) * 4
      data[k] = r
      data[k + 1] = g
      data[k + 2] = b
      data[k + 3] = 1
    }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType)
  t.mapping = THREE.EquirectangularReflectionMapping
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.wrapS = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
}
