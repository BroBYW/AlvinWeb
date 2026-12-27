import { placeAt, topOf, type Layout } from './layout'

/* How the reader moves the planner, the same for the book and for one page at a
   time. Two halves:

   glide()  the movement itself. Whatever asks for a page (wheel, trackpad, finger,
            key, button, link) only names a place; the paper glides there. It starts
            within a few frames, speeds up and slows down without a jolt, and can be
            sent somewhere else half-way.
   steer()  listens to the reader. A wheel notch, a trackpad push or a swipe is one
            page. The scroll position is always the place itself, so links, reload
            and the scrollbar keep working. */

export type Glide = { v: number; vel: number; aim: number; rate: number }
export const still = (v: number): Glide => ({ v, vel: 0, aim: v, rate: 0 })

/** the higher, the sooner it is there: 95% after 6.3 / rate seconds */
export const RATE = { turn: 10, open: 6.4, hurry: 14, finger: 45, pad: 22 }
/** a riffle through `far` pages: the more there are, the faster each one goes */
export const pace = (far: number) => (far > 1.2 ? Math.min(36, 11 + far * 2.3) : RATE.turn)

/**
 * One step towards `to`. The aim itself moves softly and a critically damped
 * spring follows it: position, speed and push are all continuous.
 */
export function glide(now: Glide, to: number, dt: number, rate: number) {
  const n = Math.ceil(dt / 0.004)
  const h = dt / n
  if (rate !== now.rate) {
    // let go, or taken hold of: carry the speed over
    if (now.rate && now.vel)
      now.aim = Math.min(Math.max(now.v, to), Math.max(Math.min(now.v, to), now.v + (2 * now.vel) / rate))
    now.rate = rate
  }
  for (let k = 0; k < n; k++) {
    now.aim += (to - now.aim) * rate * h
    now.vel += (rate * rate * (now.aim - now.v) - 2 * rate * now.vel) * h
    now.v += now.vel * h
  }
  // paper lies on paper at both ends
  if (now.v < 0 || now.v > 1) {
    now.v = Math.min(1, Math.max(0, now.v))
    now.vel = 0
  }
  if (Math.abs(to - now.v) < 0.0006 && Math.abs(now.vel) < 0.01) {
    now.v = now.aim = to
    now.vel = 0
    return false
  }
  return true
}

/** a dialog or the open menu owns the keyboard, the wheel and the finger */
const busy = () => !!document.querySelector('[aria-modal="true"], #mobile-menu')
const enlarged = () => (window.visualViewport?.scale ?? 1) > 1.01

/** very large type: the page under the pointer scrolls by itself, up to its end */
function scrollsItself(target: EventTarget | null, d: number) {
  const body = target instanceof Element ? target.closest<HTMLElement>('.pl-body') : null
  if (body?.style.overflowY !== 'auto') return false
  return d > 0 ? body.scrollTop + body.clientHeight < body.scrollHeight - 1 : body.scrollTop > 0
}

/** the wheel in pixels, whichever way it goes most */
function pixels(e: WheelEvent) {
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  return e.deltaMode === 1 ? d * 34 : e.deltaMode === 2 ? d * window.innerHeight : d
}

/** a mouse wheel that clicks from notch to notch, not a trackpad */
function notched(e: WheelEvent) {
  if (e.deltaMode !== 0) return true
  const { wheelDeltaY: y = 0, wheelDeltaX: x = 0 } = e as WheelEvent & Record<string, number>
  const d = Math.abs(y) > Math.abs(x) ? y : x
  return d !== 0 && d % 120 === 0 && Math.abs(pixels(e)) >= 50
}

type Options = {
  stage: HTMLElement
  /** the last place that turns a page */
  max: number
  layout: () => Layout
  /** where the paper really is by now; the place is where it is going */
  paper: () => number
  go: (to: number) => void
  wake: () => void
}

export function steer({ stage, max, layout, paper, go, wake }: Options) {
  /** during a push or a swipe: where the reader holds the paper */
  let held: number | null = null
  let grip: 'finger' | 'pad' = 'finger'
  const raw = () => placeAt(layout(), window.scrollY)
  /** -1 on the pegboard, 0 at the first page, 1 at the second */
  const where = () => held ?? Math.min(max, Math.max(-1, raw()))
  let home = Math.round(where())

  const send = (to: number) => {
    held = null
    home = Math.min(max, Math.max(-1, to))
    go(home)
  }
  const hold = (at: number, by: typeof grip) => {
    grip = by
    held = Math.min(max, Math.max(-1, at))
    wake()
  }

  /* ------------------------------------------------ wheel and trackpad */

  let from = 0
  let way = 0 // px pushed since the gesture began
  let spent = false // this push has turned its page; what still comes is the pad coasting
  let since = 0
  let seen = 0
  let flow = 0 // px per event, smoothed
  let low = 0
  let peak = 0
  let pad = false
  let letGo = 0

  const spend = (now: number) => {
    window.clearTimeout(letGo)
    spent = true
    since = now
    low = peak = flow
  }
  const onWheel = (e: WheelEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || busy() || enlarged()) return
    const d = pixels(e)
    if (!d) return
    const now = e.timeStamp
    const gap = now - seen
    const size = Math.abs(d)
    const dir = Math.sign(d)
    seen = now
    if (scrollsItself(e.target, d)) {
      flow = size
      pad = !notched(e)
      spend(now)
      return
    }
    e.preventDefault()

    // a gesture on a trackpad never begins with a jump like this
    if ((notched(e) && !(pad && gap < 60)) || (gap > 140 && size >= 50)) {
      pad = false
      const at = Math.round(where())
      const left = (at - paper()) * dir
      // a burst of notches is one page; keep on rolling and the pages keep coming
      if (left < 0.12) send(at + dir)
      return
    }

    pad = true
    const again = () => {
      spent = false
      way = 0
      from = Math.round(where())
    }
    if (gap > 140) {
      flow = size
      again()
    } else flow = flow * 0.7 + size * 0.3
    if (spent) {
      // at first the fingers are still speeding up: that is the same push
      low = now - since < 300 ? flow : Math.min(low, flow)
      peak = Math.max(peak, flow)
      const back = dir * (home - from) < 0 && size > 3
      const harder = flow > low * 1.6 + 3
      // two fingers that keep moving, where coasting would have died away
      const steady = now - since > 650 && flow > 3 && flow > peak * 0.55
      if (!back && !harder && !steady) return
      again()
    }
    way += d
    const at = way / (stage.clientHeight * 0.55)
    if (Math.abs(at) > 0.17) {
      send(from + Math.sign(way))
      spend(now)
      return
    }
    hold(from + at, 'pad')
    window.clearTimeout(letGo)
    letGo = window.setTimeout(() => {
      // a light push still turns the page, a tremble does not
      send(from + (Math.abs(way) > 4 ? Math.sign(way) : 0))
      spend(performance.now())
    }, 110)
  }

  /* ----------------------------------------------------------- the keys */

  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || busy()) return
    const at = Math.round(where())
    let to: number
    if (e.key === ' ') {
      if (e.target instanceof Element && e.target.closest('button, a, input, textarea, select, summary'))
        return
      to = at + (e.shiftKey ? -1 : 1)
    } else if (e.shiftKey) return
    else if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) to = at + 1
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) to = at - 1
    else if (e.key === 'Home') to = -1
    else if (e.key === 'End') to = max
    else return
    e.preventDefault()
    send(to)
  }

  /* ------------------------- the scrollbar: finish the turn it stops in */

  let idle = 0
  const rest = () => {
    if (held !== null || raw() > max - 0.02) return
    const p = where()
    const to = p >= home ? Math.ceil(p - 0.05) : Math.floor(p + 0.05)
    home = to
    if (Math.abs(topOf(layout(), to) - window.scrollY) > 1.5) go(to)
  }
  // `scrollend` knows when the scrollbar is let go; the timer is for browsers without it
  const hasEnd = 'onscrollend' in window
  const arm = (wait: number) => {
    window.clearTimeout(idle)
    idle = window.setTimeout(rest, wait)
  }
  const onScroll = () => {
    wake()
    if (hasEnd) window.clearTimeout(idle)
    else arm(160)
  }
  const onEnd = () => arm(60)

  /* ---- a finger holds the paper: up or to the left turns it, down or right turns it back */

  let x0 = 0
  let y0 = 0
  let axis: '' | 'x' | 'y' | 'off' = 'off'
  let long = false // very large type: this page scrolls up and down by itself
  let trail: [time: number, way: number][] = []
  let touched: EventTarget | null = null
  const release = () => {
    touched?.removeEventListener('touchmove', onMove as EventListener)
    touched?.removeEventListener('touchend', onUp)
    touched?.removeEventListener('touchcancel', onUp)
    touched = null
  }
  const onDown = (e: TouchEvent) => {
    const t = e.touches[0]
    if (e.touches.length > 1 || enlarged() || busy()) {
      if (held !== null) onUp()
      axis = 'off'
      return
    }
    axis = ''
    x0 = t.clientX
    y0 = t.clientY
    trail = []
    from = Math.round(where())
    const body = e.target instanceof Element ? e.target.closest<HTMLElement>('.pl-body') : null
    long = body?.style.overflowY === 'auto'
    // on the touched element itself: it still hears the finger when React replaces it
    release()
    touched = e.target
    touched?.addEventListener('touchmove', onMove as EventListener, { passive: true })
    touched?.addEventListener('touchend', onUp)
    touched?.addEventListener('touchcancel', onUp)
  }
  const onMove = (e: TouchEvent) => {
    if (axis === 'off') return
    const { clientX: x, clientY: y } = e.touches[0]
    if (!axis) {
      if (Math.hypot(x - x0, y - y0) < 6) return
      axis = Math.abs(x - x0) > Math.abs(y - y0) ? 'x' : long ? 'off' : 'y'
      x0 = x
      y0 = y
      if (axis === 'off') return
    }
    const span = layout().mode === 'book' ? 0.45 : 0.7
    const at = axis === 'x' ? (x0 - x) / (stage.clientWidth * span) : (y0 - y) / (stage.clientHeight * 0.42)
    trail = [...trail.slice(-4), [e.timeStamp, at]]
    hold(from + Math.min(1, Math.max(-1, at)), 'finger')
  }
  const onUp = () => {
    release()
    if (held === null) return
    const moved = held - from
    const [a, b] = [trail[0], trail[trail.length - 1]]
    const speed = b[0] > a[0] ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0 // pages per second
    const turn = Math.abs(speed) > 0.9 ? Math.sign(speed) === Math.sign(moved) : Math.abs(moved) > 0.28
    axis = 'off'
    send(from + (turn ? Math.sign(moved) : 0))
  }

  window.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('scrollend', onEnd)
  window.addEventListener('keydown', onKey)
  stage.addEventListener('touchstart', onDown, { passive: true })
  return {
    where,
    /** how closely the paper follows just now; undefined when nobody holds it */
    grip: () => (held === null ? undefined : RATE[grip]),
    stop() {
      window.clearTimeout(idle)
      window.clearTimeout(letGo)
      release()
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('scrollend', onEnd)
      window.removeEventListener('keydown', onKey)
      stage.removeEventListener('touchstart', onDown)
    },
  }
}
