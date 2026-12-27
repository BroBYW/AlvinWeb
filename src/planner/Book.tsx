import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { planner, projects } from '../data/profile'
import atlas from '../assets/atlas/atlas.webp'
import atlasMid from '../assets/atlas/atlas-mid.webp'
import atlasTall from '../assets/atlas/atlas-tall.webp'
import atlasLong from '../assets/atlas/atlas-long.webp'
import atlasSlim from '../assets/atlas/atlas-slim.webp'
import { cx } from '../components/ui'
import { Board } from './Board'
import { Desk } from './Desk'
import { ABOVE, COVER, NAV, PAGE_H, placeAt, topOf, type Layout } from './layout'
import { alignHoles, clamp, opened, pose, poseBoard, reduced, spotOf, type Spot } from './opening'
import LedStrip from './LedStrip'
import { glide, pace, RATE, steer, still } from './steer'
import {
  AboutPage,
  HelloLeft,
  HelloRight,
  PlatePage,
  ProjectText,
  RolesPage,
  SmallProject,
  TalkPage,
  YearPage,
  type OpenProject,
} from './pages'

/* The atlas. The first place brings the closed planner from the pegboard up to
   the reader and opens it (opening.ts); every next one turns a leaf. steer.ts
   says where to go and how the paper gets there.

   Every page is its own element that rotates about the spine: the right page of
   a leaf until it stands upright, then the left page of the next spread. Nothing
   is transformed while a page lies flat, so text stays as sharp as normal text. */

const SECTIONS = planner.sections
const LAST = SECTIONS.length - 1
/** the spread with two small projects; the second one has no tab of its own */
const MORE = SECTIONS.findIndex((s) => s.tab === 'More work')
/** "Contact" is the same spread as "About", one short scroll further */
const CONTACT_AT = LAST + 0.6
export const TONES = ['sea', 'sand', 'clay', 'slate', 'sea', 'sand', 'clay']
/** pages that are one large drawing */
const PLATES = new Set(['1-0', '2-1', '3-0'])
/** the night sky: the first thing behind the cover */
const ENDPAPER = '0-0'
/** from one index tab to the next */
const PITCH = (PAGE_H - 40) / SECTIONS.length

/** the closed planner in the book's own pixels: its middle, and how far it lies from the middle when open */
const SHUT = { x: 882, y: PAGE_H / 2, slide: -302, h: PAGE_H + COVER * 2 }
type Part = HTMLElement | null

export default function Book({ layout, onOpen }: { layout: Layout; onOpen: OpenProject }) {
  const { zoom, step, lead } = layout
  const [index, setIndex] = useState(0)
  /** still on the pegboard */
  const [shut, setShut] = useState(true)
  /** the spread that has landed. All that would make the browser paint waits for it */
  const [landed, setLanded] = useState(0)

  const bookRef = useRef<HTMLDivElement>(null)
  const left = useRef<Part[]>([])
  const right = useRef<Part[]>([])
  const tabsL = useRef<Part[]>([])
  const tabsR = useRef<Part[]>([])
  const coverRef = useRef<HTMLButtonElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const wallRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const slotRef = useRef<HTMLSpanElement>(null)
  /** small on the ledge, large in front of the reader */
  const spots = useRef<[Spot, Spot] | null>(null)
  const baseRef = useRef<HTMLDivElement>(null)
  const foldRef = useRef<HTMLSpanElement>(null)
  const layoutRef = useRef(layout)
  const indexRef = useRef(0)
  const shutRef = useRef(true)
  const kick = useRef<() => void>(() => {})
  const lift = useRef(0)
  const peekIn = useRef(false)

  /** The place changes at once; the paper glides after it. */
  const go = useCallback((to: number) => {
    lift.current = 0
    const n = Math.min(LAST, Math.max(-1, to))
    window.scrollTo({ top: topOf(layoutRef.current, n), behavior: 'instant' })
    kick.current()
  }, [])

  /* -------------------------------------------------- the turning itself */

  useEffect(() => {
    const calm = reduced()
    const book = bookRef.current!
    const v = Array<number>(LAST).fill(0)
    const leaf = v.map(still)
    const seen = new WeakMap<HTMLElement, string>()
    let raf = 0
    let last = 0
    let refocus = false
    // a restored scroll position or a #link: no riffling through on arrival
    const born = performance.now()
    const intro = still(clamp(placeAt(layoutRef.current, window.scrollY) + 1))
    const crack = still(0) // the cover lifts a little under the pointer
    let posed = ''

    /** the leaves and the cover together, as a place */
    const paper = () => v.reduce((a, b) => a + b, intro.v - 1)

    /* Pages that may turn next wait right underneath the open spread, already
       painted, so the first frames of a turn have nothing to prepare. In the closed
       planner everything waits under the cover, so left pages are folded over. */
    const warm = new Set<HTMLElement>()
    let warming = 0
    let rehearsed = false
    let moving = false
    let heading = -1
    let speed = RATE.turn
    const prepare = () => {
      const i = indexRef.current
      warm.clear()
      // first only what the opening shows; the next spread follows once that is painted
      const first = intro.v === 0 && !rehearsed && !calm
      for (const near of first ? [] : [i - 1, i + 1])
        for (const el of [left.current[near], right.current[near]]) if (el) warm.add(el)
      if (intro.v === 0) for (const el of [left.current[0], baseRef.current]) if (el) warm.add(el)
      paint()
      if (!rehearsed && !calm) rehearse()
    }
    /* Paper in perspective needs a few small programs on the graphics card, and the
       browser makes them when it draws the first one. So one is drawn now, turned by
       a hair, and not in the middle of the first turn. */
    const rehearse = () => {
      rehearsed = true
      const els = [coverRef.current, right.current[indexRef.current], left.current[0]]
      for (const el of els) {
        if (!el || el.style.visibility === 'hidden') continue
        seen.delete(el)
        el.style.willChange = 'transform'
        el.style.transform = `perspective(3000px) rotateY(${el === left.current[0] && intro.v < 1 ? 179.9 : -0.05}deg)`
      }
      raf = raf || requestAnimationFrame(() => (raf = requestAnimationFrame(tick)))
    }

    const put = (el: Part, on: boolean, angle: number, z: number, shade: number, bend = 0) => {
      if (!el) return
      const ahead = !on && warm.has(el) && (intro.v >= 1 || intro.v === 0)
      // under the closed cover: left pages folded over to the right, right pages as they are
      const folded = ahead && intro.v === 0 && !right.current.includes(el)
      const flat = !on || Math.abs(angle) < 0.02
      // a page that lands keeps its layer until everything lies still
      const layer = ahead || !flat || (on && moving && el.style.willChange !== '')
      const key = on
        ? `${angle.toFixed(2)}|${z}|${shade.toFixed(3)}|${layer}`
        : ahead
          ? `ahead ${intro.v}`
          : 'off'
      if (seen.get(el) === key) return
      seen.set(el, key)
      el.style.visibility = on || ahead ? 'visible' : 'hidden'
      el.style.willChange = layer ? 'transform' : ''
      el.style.transform = folded
        ? 'perspective(3000px) rotateY(179.99deg)'
        : flat
          ? 'none'
          : `perspective(3000px) rotateY(${angle.toFixed(2)}deg) skewY(${bend.toFixed(2)}deg)`
      el.style.zIndex = on ? String(z) : '0'
      if (!on) return
      const dark = el.lastElementChild
      if (dark instanceof HTMLElement && dark.classList.contains('pl-shade'))
        dark.style.opacity = shade.toFixed(3)
    }
    /** the free edge lags behind a little, as if a thumb lifts the lower corner */
    const lag = (turned: number) => Math.sin(Math.PI * clamp(turned)) * 1.6

    const paint = () => {
      const c = Math.max(opened(intro.v) * 180, crack.v * 16)
      const base = c < 90 ? 90 : 180 - c
      // right-hand pages, then left-hand pages, of every spread
      for (let i = 0; i <= LAST; i++) {
        const own = i < LAST ? v[i] * 180 : 0
        const before = i > 0 ? v[i - 1] : 1
        const under = i > 0 && before < 1 ? 0.34 * Math.sin(Math.PI * clamp(before)) : 0
        put(
          right.current[i],
          before > 0 && own < 90,
          -own,
          20 - i,
          own > 0.02 ? 0.42 * Math.sin((own * Math.PI) / 180) : under,
          -lag(own / 180),
        )
        put(tabsR.current[i], own < 90, -own, 20 - i, 0)

        const mine = i > 0 ? v[i - 1] * 180 : 180
        const after = i < LAST ? v[i] : 0
        const covered = after > 0 ? 0.3 * Math.sin(Math.PI * clamp(after)) : 0
        const flat = i === 0 ? base : 180 - mine
        const shown = i === 0 ? c >= 90 && after < 1 : mine >= 90 && after < 1
        put(
          left.current[i],
          shown,
          flat,
          i + 1,
          flat > 0.02 ? 0.3 * Math.sin((flat * Math.PI) / 180) : covered,
          i === 0 ? 0 : lag(mine / 180),
        )
        if (i < LAST) put(tabsL.current[i], v[i] * 180 >= 90, 180 - v[i] * 180, i + 1, 0)
      }
      // the cover: outside until it stands up, then the empty left half of the book
      put(coverRef.current, c < 90, -c, 60, 0)
      put(baseRef.current, c >= 90, base, 0, 0)
      place()
    }

    /** the planner between the ledge and its place in front of the reader */
    const place = () => {
      const at = spots.current
      const key = `${intro.v.toFixed(5)}|${at?.[0].x}|${at?.[0].y}|${at?.[0].h}|${at?.[1].h}`
      if (!at || key === posed) return
      posed = key
      const { zoom: z } = layoutRef.current
      const closed = 1 - opened(intro.v)
      const { x, y, scale } = pose(intro.v, ...at)
      // closed, the book lies in the middle; it slides over as it opens
      book.style.transform = closed
        ? `translate(${(SHUT.slide * closed + x / z).toFixed(2)}px, ${(y / z).toFixed(2)}px) scale(${scale.toFixed(4)})`
        : 'none'
      book.style.willChange = intro.v > 0 && intro.v < 1 ? 'transform' : ''
      if (foldRef.current) foldRef.current.style.opacity = String(clamp(1 - closed * 1.6))
      poseBoard(intro.v, ...at, wallRef.current, boardRef.current)
    }

    /** `there`: the paper has landed on `cur`. Until then only the LED strip changes. */
    const settle = (cur: number, onBoard: boolean, there: boolean) => {
      const pages = [left.current, right.current]
      const active = document.activeElement
      if (onBoard !== shutRef.current) {
        // Enter on the closed planner: carry on reading inside it
        if (!onBoard && active && (coverRef.current === active || boardRef.current?.contains(active)))
          refocus = true
        shutRef.current = onBoard
        setShut(onBoard)
      }
      if (cur !== indexRef.current) {
        indexRef.current = cur
        setIndex(cur)
      }
      if (!there) return
      setLanded(cur)
      for (const side of pages)
        side.forEach((el, i) => {
          const off = i !== cur || onBoard
          if (!el || el.inert === off) return
          if (off && active && el.contains(active)) refocus = true
          el.inert = off
        })
      // the keyboard follows to the page that is now open
      const next = left.current[cur]
      if (refocus && next && !onBoard) {
        const now = document.activeElement
        if (!now || now === document.body || now.closest('[inert]')) next.focus({ preventScroll: true })
        refocus = false
      }
    }

    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000))
      last = now
      const p = hand.where()
      const grip = hand.grip()
      const jump = calm || now - born < 500
      moving = false

      // the leaves go back first, then the planner closes
      const u = v[0] > 0.1 ? 1 : clamp(p + 1)
      if (jump) {
        Object.assign(intro, still(calm ? Math.round(u) : u))
        Object.assign(crack, still(0))
      } else {
        // on the way to a later page the opening goes by faster
        if (glide(intro, u, dt, p > 0.15 ? RATE.hurry : (grip ?? RATE.open))) moving = true
        if (glide(crack, peekIn.current && p < -0.9 ? 1 : 0, dt, RATE.turn)) moving = true
      }
      // no page turns under a closed cover
      const free = intro.v > 0.94

      if (p !== heading) {
        heading = p
        speed = pace(Math.abs(p - paper()))
      }
      const was = [...v]
      let there = Math.abs(intro.v - u) < 0.004
      for (let i = 0; i < LAST; i++) {
        let t = free ? clamp(p - i) : 0
        if (free && lift.current > 0 && i === indexRef.current && t === 0) t = 0.045
        if (lift.current < 0 && i === indexRef.current - 1 && t === 1) t = 0.955
        if (jump) {
          Object.assign(leaf[i], still(calm ? Math.round(t) : t))
        } else {
          // several leaves at once go by like a riffle, one just after the other
          const wait =
            (t > was[i] && i > 0 && was[i - 1] < 0.16) || (t < was[i] && i < LAST - 1 && was[i + 1] > 0.84)
          if (glide(leaf[i], wait ? was[i] : t, dt, grip ?? speed) || wait) moving = true
        }
        v[i] = leaf[i].v
        if (Math.abs(t - v[i]) > 0.004) there = false
      }
      settle(Math.max(0, Math.round(p)), intro.v < 0.7, there && !grip)
      paint()
      if (moving) raf = requestAnimationFrame(tick)
      else {
        window.clearTimeout(warming)
        warming = window.setTimeout(prepare, 180)
      }
    }
    const wake = () => {
      window.clearTimeout(warming)
      if (raf) return
      last = performance.now() - 8
      raf = requestAnimationFrame(tick)
    }
    kick.current = wake

    const hand = steer({
      stage: stageRef.current!,
      max: LAST,
      layout: () => layoutRef.current,
      paper,
      go,
      wake,
    })
    last = performance.now()
    tick(last)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(warming)
      hand.stop()
    }
  }, [go])

  /* have the pictures ready before their page turns up */
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const img of bookRef.current?.querySelectorAll('img') ?? []) img.decode().catch(() => {})
    }, 300)
    return () => window.clearTimeout(timer)
  }, [])

  /* keep the open page when the window changes size */
  useLayoutEffect(() => {
    if (layoutRef.current === layout) return
    layoutRef.current = layout
    window.scrollTo({ top: topOf(layout, shutRef.current ? -1 : indexRef.current), behavior: 'instant' })
    kick.current()
  }, [layout])

  /* where the ledge is, and the holes behind the hooks */
  useLayoutEffect(() => {
    const [stage, board, slot, wall] = [stageRef.current, boardRef.current, slotRef.current, wallRef.current]
    if (!stage || !board || !slot || !wall) return
    const measure = () => {
      alignHoles(board, stage, wall)
      spots.current = [
        spotOf(slot, stage),
        {
          x: stage.clientWidth / 2 + (SHUT.x + SHUT.slide - 588) * zoom,
          y: NAV + ABOVE + (COVER + SHUT.y) * zoom,
          h: SHUT.h * zoom,
        },
      ]
      kick.current()
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(board)
    watch.observe(slot)
    return () => watch.disconnect()
  }, [zoom])

  const peek = (dir: number) => ({
    onMouseEnter: () => {
      lift.current = dir
      kick.current()
    },
    onMouseLeave: () => {
      lift.current = 0
      kick.current()
    },
  })

  const crackOpen = (on: boolean) => () => {
    peekIn.current = on
    kick.current()
  }

  // the pages hardly ever change, so turning does not draw them again
  const spreads = useMemo(
    () => [
      [<HelloLeft key="l" />, <HelloRight key="r" />],
      [<PlatePage key="l" id="attendance" />, <ProjectText key="r" id="attendance" onOpen={onOpen} />],
      [<ProjectText key="l" id="mindtrack" onOpen={onOpen} />, <PlatePage key="r" id="mindtrack" />],
      [<PlatePage key="l" id="space-apps" />, <ProjectText key="r" id="space-apps" onOpen={onOpen} />],
      [
        <SmallProject key="l" id="sibu-mural" onOpen={onOpen} />,
        <SmallProject key="r" id="fake-reviews" onOpen={onOpen} />,
      ],
      [<YearPage key="l" />, <RolesPage key="r" />],
      [<AboutPage key="l" />, <TalkPage key="r" />],
    ],
    [onOpen],
  )

  return (
    <div
      className={cx('pl pl-scroll', shut && 'is-shut')}
      style={{ height: `calc(${lead + CONTACT_AT * step}px + 100svh)` }}
    >
      <Places step={step} lead={lead} />
      <div ref={stageRef} className="pl-stage">
        <Desk ref={wallRef} />
        <Board ref={boardRef} slot={slotRef} away={!shut} />
        <div className="pl-fit" style={{ zoom, top: (NAV + ABOVE) / zoom + COVER }}>
          <div ref={bookRef} className="pl-book">
            <div ref={baseRef} aria-hidden className="pl-half pl-half-left">
              <Stack count={landed} of={LAST} />
            </div>
            <div aria-hidden className="pl-half pl-half-right">
              <Stack count={LAST - landed} of={LAST} />
            </div>

            <nav aria-label="Index tabs" inert={shut}>
              {SECTIONS.map((s, i) => (
                <span key={s.id}>
                  {(['left', 'right'] as const).map((side) => (
                    <a
                      key={side}
                      ref={(el) => {
                        ;(side === 'left' ? tabsL : tabsR).current[i] = el
                      }}
                      href={`#${s.id}`}
                      aria-current={i === landed ? 'page' : undefined}
                      className={cx(
                        'pl-tab',
                        `pl-tab-${side}`,
                        `pl-tone-${TONES[i]}`,
                        i === landed && 'is-current',
                      )}
                      style={
                        {
                          top: 22 + i * PITCH,
                          height: PITCH - 5,
                          '--y': `${22 + i * PITCH}px`,
                        } as React.CSSProperties
                      }
                    >
                      <span>{s.tab}</span>
                    </a>
                  ))}
                </span>
              ))}
            </nav>

            {spreads.map((pair, i) =>
              pair.map((page, side) => (
                <section
                  key={`${i}-${side}`}
                  ref={(el) => {
                    ;(side ? right : left).current[i] = el
                  }}
                  tabIndex={-1}
                  aria-label={`${SECTIONS[i].tab}, page ${i * 2 + side + 1}`}
                  className={cx(
                    'pl-page',
                    side ? 'pl-page-right' : 'pl-page-left',
                    PLATES.has(`${i}-${side}`) && 'pl-page-plate',
                    ENDPAPER === `${i}-${side}` && 'pl-page-end',
                    i === landed && 'is-current',
                  )}
                >
                  <span aria-hidden className="pl-frame" />
                  <div className="pl-body">{page}</div>
                  <span aria-hidden className="pl-number">
                    {i * 2 + side + 1}
                  </span>
                  {side === 1 && i < LAST && (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      className="pl-corner"
                      onClick={() => go(i + 1)}
                      {...peek(1)}
                    />
                  )}
                  {side === 0 && i > 0 && (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      className="pl-corner"
                      onClick={() => go(i - 1)}
                      {...peek(-1)}
                    />
                  )}
                  <span aria-hidden className="pl-shade" />
                </section>
              )),
            )}

            <span ref={foldRef} aria-hidden className="pl-fold" />

            <Cover
              ref={coverRef}
              away={!shut}
              onClick={() => go(0)}
              onMouseEnter={crackOpen(true)}
              onMouseLeave={crackOpen(false)}
            />
          </div>
        </div>

        <div className="pl-pager" role="group" aria-label="Turn the page" inert={shut}>
          <button
            type="button"
            aria-label={index === 0 ? 'Close the book' : 'Previous page'}
            onClick={() => go(index - 1)}
            {...peek(-1)}
          >
            <CaretLeftIcon size={18} aria-hidden />
          </button>
          <LedStrip text={SECTIONS[index].led} />
          <span className="sr-only" aria-live="polite">
            {SECTIONS[index].tab}
          </span>
          <button
            type="button"
            aria-label="Next page"
            aria-disabled={index === LAST}
            onClick={() => go(index + 1)}
            {...peek(1)}
          >
            <CaretRightIcon size={18} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  )
}

/** The real targets of #projects, #about and friends: places along the scroll. */
function Places({ step, lead }: { step: number; lead: number }) {
  const at = (from: number, to: number) => ({ top: lead + from * step, height: (to - from) * step })
  const of = (id: string) => SECTIONS.findIndex((s) => s.id === id)
  return (
    <>
      <span id="top" className="pl-place" style={{ top: 0, height: lead }} />
      <span id="hello" className="pl-place" style={at(0, 1)} />
      <span id="projects" className="pl-place" style={at(1, of('experience'))} />
      {projects.map((p) => {
        const i = of(`project-${p.id}`)
        return (
          <span
            key={p.id}
            id={`project-${p.id}`}
            className="pl-place"
            style={at(i < 0 ? MORE : i, i < 0 ? MORE : i)}
          />
        )
      })}
      <span id="experience" className="pl-place" style={at(of('experience'), LAST)} />
      <span id="about" className="pl-place" style={at(LAST, CONTACT_AT)} />
      <span id="contact" className="pl-place" style={at(CONTACT_AT, CONTACT_AT + 1)} />
    </>
  )
}

/* The cover is one photograph: leather, thread, silver and nickel react to the same
   light (tools/scene.js). A tablet's and a phone's book are taller, so there are
   five; the nearest one is stretched a little. */
const COVERS = [
  { shape: 620 / 732, src: atlas },
  { shape: 620 / 836, src: atlasMid },
  { shape: 372 / 590, src: atlasTall },
  { shape: 372 / 647, src: atlasLong },
  { shape: 372 / 715, src: atlasSlim },
]

/** The closed front of the planner. On the pegboard it is the button that opens it. */
export function Cover({
  away,
  shape = COVERS[0].shape,
  ...rest
}: { away: boolean; /** width against height */ shape?: number } & ComponentProps<'button'>) {
  const off = (s: number) => Math.abs(Math.log(s / shape))
  const { src } = COVERS.reduce((a, b) => (off(b.shape) < off(a.shape) ? b : a))
  return (
    <button
      type="button"
      aria-label="Open the book"
      inert={away}
      tabIndex={away ? -1 : undefined}
      className="pl-cover"
      {...rest}
    >
      <img src={src} alt="" fetchPriority="high" />
    </button>
  )
}

/** Edges of the sheets still lying under the open page. */
export function Stack({ count, of }: { count: number; of: number }) {
  return (
    <span className="pl-stack-edge">
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < count ? 'is-there' : ''} style={{ '--n': i + 1 } as React.CSSProperties} />
      ))}
    </span>
  )
}
