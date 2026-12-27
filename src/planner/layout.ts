import { useEffect, useState } from 'react'
import { planner } from '../data/profile'

/* Three ways to show the same pages: an open book with two pages side by side
   (book), one page at a time on phones and tablets (one), and one long column
   (pad) for windows too low to hold a page. */

export const PAGE_W = 570
export const PAGE_H = 700
export const GUTTER = 36
/** how far the cover shows around the pages */
export const COVER = 16

export const NAV = 64
/* The same air three times: under the navbar's button (it ends 14px above the
   navbar's edge), and under the pager, which is a plate on the book's lower edge. */
export const ABOVE = 4
const BELOW = 45
const BOOK_W = PAGE_W * 2 + GUTTER + 88 // index tabs on both sides
const BOOK_H = PAGE_H + COVER * 2

/** One page at a time: sizes in the drawing's own pixels, before `zoom`. */
export type OnePage = {
  w: number
  h: number
  /** the fold: half of it is the back of the book, half belongs to the page */
  gut: number
  /** how far the cover shows on the other three sides */
  rim: number
  /** room at the right for the index tabs */
  tab: number
  /** from the top of the window to the book, in real pixels */
  top: number
  /** a phone: smaller type */
  small: boolean
  /** too short for the longest pages: they become two */
  split: boolean
  /** shorter still: details that the details window has too are left out */
  tight: boolean
}

export type Layout = {
  mode: 'book' | 'one' | 'pad'
  /** size of the book against its drawing */
  zoom: number
  /** scroll distance from one spread to the next */
  step: number
  /** scroll distance of the opening: from the pegboard to the first page. 0: no opening */
  lead: number
  page?: OnePage
  /** the section that was open when the window changed from one mode to the other */
  from?: string
}

/* The window's height with the phone's address bar on screen. `innerHeight`
   changes while that bar slides away, and the pages must not change with it. */
let ruler: HTMLElement | null = null
function windowHeight() {
  if (!ruler) {
    ruler = document.createElement('div')
    ruler.style.cssText = 'position:fixed;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none'
    document.body.append(ruler)
  }
  return ruler.offsetHeight || window.innerHeight
}

/** how far to scroll for one turn, and for the opening */
const steps = (h: number) => ({ step: Math.round(Math.max(560, h * 0.9)), lead: Math.round(h * 1.2) })

function onePage(w: number, h: number): Layout {
  const scroll = steps(h)
  // a tablet shows the desktop's page
  if (w >= 640 && h >= 700) {
    const [gut, rim, tab] = [34, COVER, 48]
    const room = h - NAV - ABOVE - BELOW
    const zoom = Math.min((w - 28) / (PAGE_W + gut + rim + tab), room / BOOK_H, 1.25)
    const page = { w: PAGE_W, h: Math.min(820, Math.floor(room / zoom) - COVER * 2) }
    return {
      mode: 'one',
      zoom,
      ...scroll,
      page: { ...page, gut, rim, tab, top: NAV + ABOVE, small: false, split: false, tight: false },
    }
  }
  const [gut, rim, tab] = [22, 8, 10]
  const drawn = Math.min(400, Math.max(360, w))
  const zoom = Math.min(w, 430) / drawn
  const top = NAV
  const tall = Math.min(690, Math.floor((h - top - 48) / zoom) - rim * 2)
  return {
    mode: 'one',
    zoom,
    ...scroll,
    page: {
      w: drawn - gut - rim - tab - 8,
      h: tall,
      gut,
      rim,
      tab,
      top,
      small: true,
      split: tall < 525,
      tight: tall < 470,
    },
  }
}

function measure(): Layout {
  const w = document.documentElement.clientWidth
  const h = windowHeight()
  if (h >= 500 && (w < 980 || h < 600)) return onePage(w, h)
  if (w < 980 || h < 600) return { mode: 'pad', zoom: 1, step: 0, lead: 0 }
  const zoom = Math.min((w - 24) / BOOK_W, (h - NAV - ABOVE - BELOW) / BOOK_H, 1.4)
  return {
    mode: 'book',
    zoom: Math.floor(zoom * 1000) / 1000,
    ...steps(h),
  }
}

/* In the planner a place is a number: -1 is the pegboard, 0 the first spread. */
export const placeAt = ({ step, lead }: Layout, top: number) =>
  top < lead ? top / lead - 1 : (top - lead) / step
export const topOf = ({ step, lead }: Layout, place: number) =>
  Math.round(place < 0 ? (Math.max(-1, place) + 1) * lead : lead + place * step)

/** The section on screen now: the last one that starts above the middle. */
function openSection() {
  const mid = window.innerHeight * 0.45
  const passed = [...planner.sections.map((s) => s.id), 'contact'].filter((id) => {
    const el = document.getElementById(id)
    return !!el && el.getBoundingClientRect().top <= mid
  })
  return passed.pop()
}

export function useLayout(): Layout {
  const [layout, setLayout] = useState(measure)
  useEffect(() => {
    let was = layout
    const on = () => {
      const now = measure()
      const same = (['mode', 'zoom', 'step', 'lead'] as const).every((k) => now[k] === was[k])
      if (same && now.page?.h === was.page?.h) return
      now.from = now.mode === was.mode ? was.from : openSection()
      was = now
      setLayout(now)
    }
    on()
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `layout` only seeds the first comparison
  }, [])
  return layout
}

/* The browser puts the scroll position back before React has drawn the page, so
   on a reload (or coming back) there is nothing to scroll yet. We remember it. */

const KEY = 'atlas-place'

export function savePlace(layout: Layout) {
  const { mode } = layout
  const at = mode === 'pad' ? window.scrollY : placeAt(layout, window.scrollY)
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ mode, at }))
  } catch {
    // private mode without storage: start at the top next time
  }
}

export function savedPlace(layout: Layout): number | null {
  const { mode } = layout
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (entry?.type !== 'reload' && entry?.type !== 'back_forward') return null
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { mode: string; at: number } | null
    if (!saved || saved.mode !== mode || typeof saved.at !== 'number') return null
    return mode === 'pad' ? saved.at : topOf(layout, saved.at)
  } catch {
    return null
  }
}
