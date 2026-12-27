import type { ReactNode } from 'react'
import { cx } from '../components/ui'

/** A handwritten note with an arrow that points down. */
export function Note({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx('pl-note', className)}>
      {children}
      <svg
        aria-hidden
        viewBox="0 0 28 44"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14 3 C 9 14, 10 26, 15 38" />
        <path d="M8 30 L 15 39 L 21 30" />
      </svg>
    </span>
  )
}
