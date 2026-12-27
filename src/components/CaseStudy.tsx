import { useId, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { XIcon } from '@phosphor-icons/react'
import type { Project } from '../data/profile'
import { PLATES } from '../planner/plates'
import { EASE, useDialog } from './ui'

/** The details of one project, in a window over the atlas. */
export function CaseStudy({
  project,
  onClose,
  returnFocusTo,
}: {
  project: Project | null
  onClose: () => void
  returnFocusTo: RefObject<HTMLElement | null>
}) {
  const reduce = useReducedMotion()
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useDialog(!!project, onClose, { panel: panelRef, first: closeRef, opener: returnFocusTo })

  return createPortal(
    <AnimatePresence>
      {project && (
        <motion.div
          key="modal"
          className="case"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div aria-hidden onClick={onClose} className="case-back" />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="case-panel"
          >
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="case-close">
              <XIcon size={16} />
            </button>
            <img src={PLATES[project.id].src} alt={PLATES[project.id].alt} className="case-art" />
            <div className="case-words">
              <p className="case-context">{project.context}</p>
              <h2 id={titleId}>{project.title}</h2>
              <p>{project.overview}</p>
              <ul>
                {project.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <p className="case-stack">
                <span>Made with</span> {project.tags.join(', ')}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
