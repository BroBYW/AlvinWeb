import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Project } from '../data/profile'
import { Navbar } from '../components/Chrome'
import { CaseStudy } from '../components/CaseStudy'
import Book from './Book'
import OnePage from './OnePage'
import Pad from './Pad'
import { savedPlace, savePlace, useLayout } from './layout'
import './planner.css'

/** The home page: an open atlas, or on phones and tablets one page of it at a time. */
export default function Planner() {
  const layout = useLayout()
  const [project, setProject] = useState<Project | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const [arrival] = useState(() => savedPlace(layout))
  const { mode, from } = layout

  const open = useCallback((p: Project, el: HTMLElement | null) => {
    opener.current = el
    setProject(p)
  }, [])
  const close = useCallback(() => setProject(null), [])

  // where to start: the section open before the window changed shape, the place
  // before a reload, or the #link
  useLayoutEffect(() => {
    const id = from ?? (arrival === null ? decodeURIComponent(window.location.hash.slice(1)) : '')
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' })
    else if (arrival !== null) window.scrollTo({ top: arrival, behavior: 'instant' })
  }, [mode, from, arrival])

  useEffect(() => {
    const save = () => savePlace(layout)
    window.addEventListener('pagehide', save)
    return () => window.removeEventListener('pagehide', save)
  }, [layout])

  return (
    <>
      {/* a new key: the navbar looks up its sections once, when it mounts */}
      <Navbar key={mode} />
      <main>
        {mode === 'book' && <Book layout={layout} onOpen={open} />}
        {mode === 'one' && <OnePage layout={layout} onOpen={open} />}
        {mode === 'pad' && <Pad onOpen={open} />}
      </main>
      <CaseStudy project={project} onClose={close} returnFocusTo={opener} />
    </>
  )
}
