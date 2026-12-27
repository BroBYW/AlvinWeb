import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { planner, projects, timeline } from '../data/profile'
import { cx } from '../components/ui'
import { Board } from './Board'
import { Cover, Stack, TONES } from './Book'
import { Desk } from './Desk'
import { placeAt, topOf, type Layout } from './layout'
import LedStrip from './LedStrip'
import { glide, pace, RATE, steer, still } from './steer'
import { alignHoles, clamp, opened, pose, poseBoard, reduced, spotOf, type Spot } from './opening'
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

/* The planner on phones and tablets: the same opening from the pegboard, then one
   page at a time that turns over the fold on the left. steer.ts says where to go
   and how the paper gets there; a finger holds the paper itself. */

const SECTIONS = planner.sections
/** degrees: a little past upright, where the paper has left the screen */
const TURN = 106
/** here nothing of it can be seen any more */
const GONE = 96
/** the smallest a page may be drawn to fit on a short screen */
const SMALLEST = 0.8

type Sheet = {
  /** the #link that leads here */
  id?: string
  /** index in planner.sections: the tab, and the words on the LED strip */
  section: number
  led?: string
  label?: string
  plate?: boolean
  body: () => ReactNode
}

function sheets(split: boolean, onOpen: OpenProject): Sheet[] {
  const list: Sheet[] = [
    { id: 'hello', section: 0, body: () => <HelloLeft /> },
    { section: 0, body: () => null }, // the contents, once the page numbers are known
    { id: 'project-attendance', section: 1, plate: true, body: () => <PlatePage id="attendance" /> },
    { section: 1, body: () => <ProjectText id="attendance" onOpen={onOpen} /> },
    { id: 'project-mindtrack', section: 2, plate: true, body: () => <PlatePage id="mindtrack" /> },
    { section: 2, body: () => <ProjectText id="mindtrack" onOpen={onOpen} /> },
    { id: 'project-space-apps', section: 3, plate: true, body: () => <PlatePage id="space-apps" /> },
    { section: 3, body: () => <ProjectText id="space-apps" onOpen={onOpen} /> },
    {
      id: 'project-sibu-mural',
      section: 4,
      body: () => <SmallProject id="sibu-mural" onOpen={onOpen} />,
    },
    {
      id: 'project-fake-reviews',
      section: 4,
      body: () => <SmallProject id="fake-reviews" onOpen={onOpen} />,
    },
    { id: 'experience', section: 5, body: () => <YearPage /> },
    ...(split
      ? [
          { section: 5, body: () => <RolesPage to={2} /> },
          { section: 5, body: () => <RolesPage from={2} to={timeline.length} /> },
          { id: 'about', section: 6, body: () => <AboutPage part="story" /> },
          { section: 6, body: () => <AboutPage part="facts" /> },
        ]
      : [
          { section: 5, body: () => <RolesPage /> },
          { id: 'about', section: 6, body: () => <AboutPage /> },
        ]),
    { id: 'contact', section: 6, led: 'CONTACT', label: 'Contact', body: () => <TalkPage /> },
  ]
  const at = (id: string) => list.findIndex((s) => s.id === id) + 1
  const numbers = [
    ...projects.map((p) => at(`project-${p.id}`)),
    at('experience'),
    at('about'),
    at('contact'),
  ]
  list[1].body = () => <HelloRight numbers={numbers} />
  return list
}

type Part = HTMLElement | null

export default function OnePage({ layout, onOpen }: { layout: Layout; onOpen: OpenProject }) {
  const { zoom, step, lead } = layout
  const size = layout.page!
  const { small, split, tight } = size
  const list = useMemo(() => sheets(split, onOpen), [split, onOpen])
  const last = list.length - 1
  const [index, setIndex] = useState(0)
  /** still on the pegboard */
  const [shut, setShut] = useState(true)
  /** the page that has landed. All that would make the browser paint waits for it */
  const [landed, setLanded] = useState(0)

  const stageRef = useRef<HTMLDivElement>(null)
  const wallRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const slotRef = useRef<HTMLSpanElement>(null)
  const bookRef = useRef<HTMLDivElement>(null)
  const coverRef = useRef<HTMLButtonElement>(null)
  const pages = useRef<Part[]>([])
  const tabs = useRef<Part[]>([])
  /** small on the ledge, large in front of the reader */
  const spots = useRef<[Spot, Spot] | null>(null)
  const layoutRef = useRef(layout)
  const indexRef = useRef(0)
  const shutRef = useRef(true)
  const kick = useRef<() => void>(() => {})

  /** The scroll position jumps there; the paper follows at its own pace. */
  const go = useCallback(
    (to: number) => {
      const n = Math.min(last, Math.max(-1, to))
      window.scrollTo({ top: topOf(layoutRef.current, n), behavior: 'instant' })
      kick.current()
    },
    [last],
  )

  /* -------------------------------------------------- the turning itself */

  useEffect(() => {
    const calm = reduced()
    const stage = stageRef.current!
    const v = Array<number>(last).fill(0)
    const leaf = v.map(still)
    const seen = new WeakMap<HTMLElement, string>()
    let raf = 0
    let then = 0
    let refocus = false
    // a restored scroll position or a #link: no riffling through on arrival
    const born = performance.now()
    const intro = still(clamp(placeAt(layoutRef.current, window.scrollY) + 1))
    let posed = ''
    /** all the paper together, as a place */
    const paper = () => v.reduce((a, b) => a + b, intro.v - 1)

    /* The pages before and after the open one wait underneath it, already painted,
       and one page is turned by a hair before anybody turns one: see Book.tsx. */
    const warm = new Set<HTMLElement>()
    let warming = 0
    let rehearsed = false
    let moving = false
    let heading = -1
    let speed = RATE.turn
    const prepare = () => {
      const i = indexRef.current
      warm.clear()
      const first = shutRef.current && !rehearsed && !calm
      for (const near of first ? [] : [i - 1, i + 1]) {
        const el = pages.current[near]
        if (el) warm.add(el)
      }
      paint()
      if (rehearsed || calm) return
      rehearsed = true
      for (const el of [coverRef.current, pages.current[i]]) {
        if (!el || el.style.visibility === 'hidden') continue
        seen.delete(el)
        el.style.willChange = 'transform'
        el.style.transform = 'perspective(1500px) rotateY(-0.05deg)'
      }
      raf = raf || requestAnimationFrame(() => (raf = requestAnimationFrame(tick)))
    }

    const put = (el: Part, on: boolean, turned: number, z: number, shade: number) => {
      if (!el) return
      const angle = turned * TURN
      const ahead = !on && warm.has(el)
      const flat = !on || angle < 0.02
      // a page that lands keeps its layer until everything lies still
      const layer = ahead || !flat || (on && moving && el.style.willChange !== '')
      const key = on ? `${angle.toFixed(2)}|${z}|${shade.toFixed(3)}|${layer}` : ahead ? 'ahead' : 'off'
      if (seen.get(el) === key) return
      seen.set(el, key)
      el.style.visibility = on || ahead ? 'visible' : 'hidden'
      el.style.willChange = layer ? 'transform' : ''
      // the free edge lags behind a little, as if a thumb lifts the lower corner
      const bend = Math.sin(Math.PI * clamp(turned)) * 2.4
      el.style.transform = flat
        ? 'none'
        : `perspective(${layoutRef.current.page!.w * 4.4}px) rotateY(${(-angle).toFixed(2)}deg) skewY(${(-bend).toFixed(2)}deg)`
      el.style.zIndex = String(on ? z : 0)
      const dark = el.lastElementChild
      if (on && dark instanceof HTMLElement && dark.classList.contains('pl-shade'))
        dark.style.opacity = shade.toFixed(3)
    }

    const paint = () => {
      const c = opened(intro.v)
      for (let i = 0; i <= last; i++) {
        const own = i < last ? v[i] : 0
        const before = i > 0 ? v[i - 1] : 1
        const gone = own * TURN >= GONE
        const on = !gone && before > 0.0005
        const under = before < 1 ? 0.36 * (1 - before) : 0
        put(pages.current[i], on, own, 40 - i, own > 0.0005 ? 0.5 * Math.sin((own * Math.PI) / 2) : under)
      }
      // a tab belongs to the last page of its section and leaves with it
      SECTIONS.forEach((_, s) => {
        const i = list.reduce((end, p, n) => (p.section === s ? n : end), 0)
        const own = i < last ? v[i] : 0
        put(tabs.current[s], own * TURN < 90, own, 40 - i, 0)
      })
      const cover = coverRef.current!
      cover.style.visibility = c >= 0.5 ? 'hidden' : 'visible'
      cover.style.transform = c ? `perspective(2200px) rotateY(${(-c * 180).toFixed(2)}deg)` : 'none'
      place()
    }

    /** the planner between the ledge and its place in front of the reader */
    const place = () => {
      const at = spots.current
      const key = `${intro.v.toFixed(5)}|${at?.[0].x}|${at?.[0].y}|${at?.[0].h}|${at?.[1].h}`
      if (!at || key === posed) return
      posed = key
      const { zoom: z } = layoutRef.current
      const { x, y, scale } = pose(intro.v, ...at)
      const book = bookRef.current!
      book.style.transform =
        scale === 1
          ? 'none'
          : `translate(${(x / z).toFixed(2)}px, ${(y / z).toFixed(2)}px) scale(${scale.toFixed(4)})`
      book.style.willChange = intro.v > 0 && intro.v < 1 ? 'transform' : ''
      poseBoard(intro.v, ...at, wallRef.current, boardRef.current)
    }

    /** `there`: the paper has landed on `cur`. Until then only the LED strip changes. */
    const settle = (cur: number, onBoard: boolean, there: boolean) => {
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
      pages.current.forEach((el, i) => {
        const off = i !== cur || onBoard
        if (!el || el.inert === off) return
        if (off && active && el.contains(active)) refocus = true
        el.inert = off
      })
      const next = pages.current[cur]
      if (refocus && next && !onBoard) {
        const now = document.activeElement
        if (!now || now === document.body || now.closest('[inert]')) next.focus({ preventScroll: true })
        refocus = false
      }
    }

    const tick = (now: number) => {
      raf = 0
      // the window was turned: these pages are gone, but one more frame was on its way
      if (!coverRef.current) return
      const dt = Math.min(0.034, Math.max(0.001, (now - then) / 1000))
      then = now
      const p = hand.where()
      const grip = hand.grip()
      const jump = calm || now - born < 500
      moving = false

      // the pages go back first, then the planner closes
      const u = v[0] > 0.1 ? 1 : clamp(p + 1)
      if (jump) Object.assign(intro, still(calm ? Math.round(u) : u))
      else if (glide(intro, u, dt, p > 0.15 ? RATE.hurry : (grip ?? RATE.open))) moving = true
      // no page turns under a closed cover
      const free = intro.v > 0.94

      // several pages at once go by like a riffle, one just after the other
      if (p !== heading) {
        heading = p
        speed = pace(Math.abs(p - paper()))
      }
      const was = [...v]
      // paper that has left the screen is as good as landed
      let there = u === 1 ? intro.v > 0.9 : Math.abs(intro.v - u) < 0.004
      for (let i = 0; i < last; i++) {
        const t = free ? clamp(p - i) : 0
        if (jump) {
          Object.assign(leaf[i], still(calm ? Math.round(t) : t))
        } else {
          const wait =
            (t > was[i] && i > 0 && was[i - 1] < 0.16) || (t < was[i] && i < last - 1 && was[i + 1] > 0.84)
          if (glide(leaf[i], wait ? was[i] : t, dt, grip ?? speed) || wait) moving = true
        }
        v[i] = leaf[i].v
        if (t === 1 ? v[i] * TURN < GONE : Math.abs(t - v[i]) > 0.004) there = false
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
      then = performance.now() - 8
      raf = requestAnimationFrame(tick)
    }
    kick.current = wake

    const hand = steer({ stage, max: last, layout: () => layoutRef.current, paper, go, wake })
    then = performance.now()
    tick(then)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(warming)
      hand.stop()
    }
  }, [go, last, list])

  /* have the pictures ready before their page turns up */
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const img of bookRef.current?.querySelectorAll('img') ?? []) img.decode().catch(() => {})
    }, 300)
    return () => window.clearTimeout(timer)
  }, [])

  /* a page that is too long for this screen is drawn a little smaller */
  useLayoutEffect(() => {
    const fit = () => {
      for (const page of pages.current) {
        const body = page?.querySelector<HTMLElement>('.pl-body')
        const inner = body?.firstElementChild as HTMLElement | null | undefined
        if (!body || !inner || inner.classList.contains('pl-art')) continue
        inner.style.height = 'auto'
        let k = 1
        inner.style.zoom = '1'
        while (
          k > SMALLEST &&
          inner.getBoundingClientRect().height > body.getBoundingClientRect().height + 0.5
        ) {
          k = Math.max(SMALLEST, k - 0.02)
          inner.style.zoom = String(k)
        }
        // very large type set in the browser: the page itself scrolls
        const over = inner.getBoundingClientRect().height > body.getBoundingClientRect().height + 1
        body.style.overflowY = over ? 'auto' : ''
        inner.style.height = over ? 'auto' : ''
      }
    }
    fit()
    let on = true
    document.fonts.ready.then(() => on && fit())
    return () => {
      on = false
    }
  }, [size.w, size.h, zoom, list])

  /* keep the open page when the window changes size */
  useLayoutEffect(() => {
    if (layoutRef.current === layout) return
    layoutRef.current = layout
    window.scrollTo({ top: topOf(layout, shutRef.current ? -1 : indexRef.current), behavior: 'instant' })
    kick.current()
  }, [layout])

  /* where the ledge is, and the holes behind the hooks */
  const wide = size.gut + size.w + size.rim
  const tall = size.h + size.rim * 2
  useLayoutEffect(() => {
    const [stage, board, slot, wall] = [stageRef.current, boardRef.current, slotRef.current, wallRef.current]
    if (!stage || !board || !slot || !wall) return
    const measure = () => {
      alignHoles(board, stage, wall)
      spots.current = [
        spotOf(slot, stage),
        {
          x: stage.clientWidth / 2 - (size.tab * zoom) / 2,
          y: size.top + (tall * zoom) / 2,
          h: tall * zoom,
        },
      ]
      kick.current()
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(board)
    watch.observe(slot)
    return () => watch.disconnect()
  }, [zoom, size, tall])

  const drawn = useMemo(() => list.map((s) => s.body()), [list])
  const section = list[Math.min(landed, last)].section
  const next = list[Math.min(index, last)]
  const { led = SECTIONS[next.section].led, label = SECTIONS[next.section].tab } = next
  const pitch = (size.h - 26) / SECTIONS.length

  return (
    <div
      className={cx(
        'pl pl-scroll pl-one',
        small && 'pl-small',
        split && 'pl-split',
        tight && 'pl-tight',
        small && size.h > 600 && 'pl-roomy',
        shut && 'is-shut',
      )}
      style={
        {
          height: `calc(${lead + last * step}px + 100lvh)`,
          '--pw': `${size.w}px`,
          '--ph': `${size.h}px`,
          '--gut': `${size.gut}px`,
          '--rim': `${size.rim}px`,
          '--shape': wide / tall,
        } as CSSProperties
      }
    >
      <Places layout={layout} list={list} />
      <div ref={stageRef} className="pl-stage">
        <Desk ref={wallRef} />
        <Board ref={boardRef} slot={slotRef} away={!shut} />
        <div className="pl-fit" style={{ zoom, top: size.top / zoom + size.rim }}>
          <div
            ref={bookRef}
            className="pl-book"
            style={{ width: wide, marginLeft: `calc(50% - ${(wide + size.tab) / 2}px)` }}
          >
            <div aria-hidden className="pl-half pl-half-right">
              <Stack count={Math.ceil(((last - landed) / last) * 5)} of={5} />
            </div>

            <nav aria-label="Index tabs" aria-hidden={small || undefined} inert={shut || small}>
              {SECTIONS.map((s, i) => (
                <a
                  key={s.id}
                  ref={(el) => {
                    tabs.current[i] = el
                  }}
                  href={`#${s.id}`}
                  aria-current={i === section ? 'page' : undefined}
                  className={cx('pl-tab pl-tab-right', `pl-tone-${TONES[i]}`, i === section && 'is-current')}
                  style={
                    { top: 14 + i * pitch, height: pitch - 5, '--y': `${14 + i * pitch}px` } as CSSProperties
                  }
                >
                  {!small && <span>{s.tab}</span>}
                </a>
              ))}
            </nav>

            {list.map((s, i) => (
              <section
                key={i}
                ref={(el) => {
                  pages.current[i] = el
                }}
                tabIndex={-1}
                aria-label={`${s.label ?? SECTIONS[s.section].tab}, page ${i + 1}`}
                className={cx(
                  'pl-page pl-page-right',
                  s.plate && 'pl-page-plate',
                  i === 0 && 'pl-page-end',
                  i === landed && 'is-current',
                )}
              >
                <span aria-hidden className="pl-frame" />
                <div className="pl-body">{drawn[i]}</div>
                <span aria-hidden className="pl-number">
                  {i + 1}
                </span>
                {i < last && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    className="pl-corner"
                    onClick={() => go(i + 1)}
                  />
                )}
                <span aria-hidden className="pl-shade" />
              </section>
            ))}

            <span aria-hidden className="pl-fold" />

            <Cover ref={coverRef} away={!shut} shape={wide / tall} onClick={() => go(0)} />
          </div>
        </div>

        <div className="pl-pager" role="group" aria-label="Turn the page" inert={shut}>
          <button
            type="button"
            aria-label={index === 0 ? 'Close the book' : 'Previous page'}
            onClick={() => go(index - 1)}
          >
            <CaretLeftIcon size={18} aria-hidden />
          </button>
          <LedStrip text={led} />
          <span className="sr-only" aria-live="polite">
            {label}, page {index + 1} of {list.length}
          </span>
          <button
            type="button"
            aria-label="Next page"
            aria-disabled={index === last}
            onClick={() => go(index + 1)}
          >
            <CaretRightIcon size={18} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  )
}

/** The real targets of #projects, #about and friends. */
function Places({ layout, list }: { layout: Layout; list: Sheet[] }) {
  const { step, lead } = layout
  const at = (id: string) => list.findIndex((s) => s.id === id)
  const span = (id: string, from: number, to: number) => (
    <span
      key={id}
      id={id}
      className="pl-place"
      style={{ top: lead + from * step, height: (to - from) * step }}
    />
  )
  return (
    <>
      <span id="top" className="pl-place" style={{ top: 0, height: lead }} />
      {span('hello', 0, at('project-attendance'))}
      {span('projects', at('project-attendance'), at('experience'))}
      {projects.map((p) => span(`project-${p.id}`, at(`project-${p.id}`), at(`project-${p.id}`)))}
      {span('experience', at('experience'), at('about'))}
      {span('about', at('about'), at('contact'))}
      {span('contact', at('contact'), at('contact') + 1)}
    </>
  )
}
