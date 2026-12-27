import type { CSSProperties } from 'react'
import type { PegKind } from '../data/profile'
import hook from '../assets/atlas/hook.webp'
import compass from '../assets/atlas/compass.webp'
import charts from '../assets/atlas/charts.webp'
import badge from '../assets/atlas/badge.webp'
import ticket from '../assets/atlas/ticket.webp'
import resume from '../assets/atlas/resume.webp'
import envelope from '../assets/atlas/envelope.webp'

/* The six objects on the board are 3D models, photographed with real light
   (tools/scene.js). Sizes are in the model's own unit, and one unit is 1em of
   the board's font size. `x` and `y` say where in the picture the hook touches
   the object, so everything hangs from exactly the right point. */

type Picture = { src: string; w: number; h: number; x: number; y: number }

const OBJECTS: Record<PegKind, Picture> = {
  compass: { src: compass, w: 10.8, h: 15.3, x: 5.4, y: 1 },
  charts: { src: charts, w: 14.8, h: 13.6, x: 7.4, y: 1 },
  badge: { src: badge, w: 9.1, h: 15.7, x: 4.6, y: 1 },
  ticket: { src: ticket, w: 13.8, h: 12.4, x: 6.6, y: 1 },
  resume: { src: resume, w: 9.6, h: 16.3, x: 4.8, y: 1 },
  envelope: { src: envelope, w: 13.6, h: 13.4, x: 6.8, y: 1 },
}
const HOOK: Picture = { src: hook, w: 2.2, h: 3.4, x: 1.1, y: 2.2 }

/** Distance from the top of the stage to the point where the hook carries the object, in em. */
const HOOK_AT = 2.2

const place = (p: Picture): CSSProperties => ({
  left: `${-p.x}em`,
  top: `${-p.y}em`,
  width: `${p.w}em`,
  height: `${p.h}em`,
})

/** Drawn around the point 0,0 of its parent: the place where it meets the hook. */
export function PegObject({ kind }: { kind: PegKind }) {
  const p = OBJECTS[kind]
  return <img src={p.src} alt="" draggable={false} className="obj" style={place(p)} />
}

export function Hook() {
  return (
    <img
      src={HOOK.src}
      alt=""
      draggable={false}
      className="peg-hook"
      style={{ ...place(HOOK), left: `calc(50% - ${HOOK.x}em)`, top: `${HOOK_AT - HOOK.y}em` }}
    />
  )
}
