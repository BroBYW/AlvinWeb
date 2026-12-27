import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { DownloadSimpleIcon, ListIcon, XIcon } from '@phosphor-icons/react'
import { nav, profile } from '../data/profile'
import { cx, EASE } from './ui'

const OBSERVED = ['top', ...nav.map((n) => n.id)]

function useActiveSection() {
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const els = OBSERVED.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el)
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id)
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return active
}

export function Navbar() {
  const active = useActiveSection()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onResize = () => {
      if (window.innerWidth >= 768) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  return (
    <header className={cx('site-nav', open && 'is-open')}>
      <nav aria-label="Primary">
        <a href="#top" aria-label={`${profile.shortName}, back to top`} className="site-name">
          {profile.monogram}
        </a>
        <ul className="site-links">
          {nav.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} aria-current={active === item.id ? 'true' : undefined}>
                {item.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="site-side">
          <a href={profile.resumeUrl} download={profile.resumeFile} className="btn">
            <DownloadSimpleIcon size={15} aria-hidden />
            <span>
              <span className="site-long">Download </span>Resume
            </span>
          </a>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="site-toggle"
          >
            {open ? <XIcon size={16} /> : <ListIcon size={16} />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.ul
            id="mobile-menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE }}
          >
            {nav.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} onClick={() => setOpen(false)}>
                  {item.label}
                </a>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </header>
  )
}
