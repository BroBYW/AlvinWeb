/* The opening: a small closed planner stands on the pegboard. Scrolling brings it
   closer until it fills the screen, and only then the cover opens. `u` runs from
   0 (small, closed) to 1 (large, open). Book and OnePage both use it. */

export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const ease = (x: number) => x * x * (3 - 2 * x)
export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** the distance between two holes of the pegboard */
export const HOLE = 34

/** Centre and height of the planner: small on the board, then large. In px of the stage. */
export type Spot = { x: number; y: number; h: number }

/** 0..1: how far the planner has come closer. It moves at once and arrives softly. */
export const near = (u: number) => 1 - (1 - clamp(u / 0.68)) ** 2.4
/** 0..1: how far the cover is open; it starts while the planner is still arriving */
export const opened = (u: number) => ease(clamp((u - 0.4) / 0.6))

/** Where the planner is and how large, next to its final place. */
export function pose(u: number, small: Spot, large: Spot) {
  const g = near(u)
  const s0 = small.h / large.h
  return { g, x: (small.x - large.x) * (1 - g), y: (small.y - large.y) * (1 - g), scale: s0 ** (1 - g) }
}

/** The board comes closer too, but less: the planner is in front of it. */
export function poseBoard(
  u: number,
  small: Spot,
  large: Spot,
  wall: HTMLElement | null,
  board: HTMLElement | null,
) {
  const g = near(u)
  const k = (large.h / small.h) ** (0.5 * g)
  const move =
    g === 0
      ? 'none'
      : `translate(${((large.x - small.x) * 0.5 * g).toFixed(1)}px, ${((large.y - small.y) * 0.5 * g).toFixed(1)}px) scale(${k.toFixed(4)})`
  for (const el of [wall, board]) {
    if (!el) continue
    // the wall reaches past the window on every side
    const pad = el === wall ? el.offsetLeft : 0
    const padY = el === wall ? el.offsetTop : 0
    el.style.transformOrigin = `${small.x - pad}px ${small.y - padY}px`
    el.style.transform = move
    // always a layer of its own: made while nothing moves, not in the first frame of the move
    el.style.willChange = 'transform'
  }
  if (board) {
    const gone = clamp(g * 1.9)
    board.style.opacity = String(1 - gone)
    board.style.visibility = gone === 1 ? 'hidden' : 'visible'
  }
}

/** Layout position inside `root`, whatever transforms are on the way. */
export function spotOf(el: HTMLElement, root: HTMLElement): Spot {
  let x = 0
  let y = 0
  for (let n: HTMLElement | null = el; n && n !== root; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft
    y += n.offsetTop
  }
  return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, h: el.offsetHeight }
}

/** Puts the wall's holes exactly behind the hooks. */
export function alignHoles(board: HTMLElement, root: HTMLElement, wall: HTMLElement) {
  const list = board.querySelector<HTMLElement>('.pl-pegs')
  const cells = list ? [...list.children].filter((c) => (c as HTMLElement).offsetWidth > 0) : []
  if (!list || !cells.length) return
  const room = (list.parentElement as HTMLElement).clientWidth
  const col = Math.floor(room / cells.length / HOLE) * HOLE
  list.style.setProperty('--col', `${col}px`)
  const hook = cells[0].querySelector<HTMLElement>('.pl-hook-at')!
  const at = spotOf(hook, root)
  wall.style.setProperty('--hx', `${at.x - wall.offsetLeft - HOLE / 2}px`)
  wall.style.setProperty('--hy', `${at.y - wall.offsetTop - HOLE / 2}px`)
}
