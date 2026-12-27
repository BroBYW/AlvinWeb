import type { RefObject } from 'react'

/** The pegboard wall everything hangs on. It is larger than the window, so it can come closer. */
export function Desk({ ref }: { ref?: RefObject<HTMLDivElement | null> }) {
  return (
    <div aria-hidden className="pl-desk">
      <div ref={ref} className="pl-wall" />
      <span className="pl-lamp" />
    </div>
  )
}
