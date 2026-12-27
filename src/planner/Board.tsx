import type { Ref } from 'react'
import { pegs, planner, profile } from '../data/profile'
import { Note } from './Note'
import { Hook, PegObject } from './objects'

/* What hangs on the pegboard before the atlas opens: the name, a ledge for the
   atlas (the book itself is drawn by Book or OnePage, on top of `slot`) and the
   six objects. Each object opens the atlas at its page. */

export function Board({
  ref,
  slot,
  away,
}: {
  ref: Ref<HTMLDivElement>
  slot: Ref<HTMLSpanElement>
  /** the atlas is open: nothing here can be clicked or tabbed to */
  away: boolean
}) {
  return (
    <div ref={ref} className="pl-board" inert={away}>
      <div className="pl-board-top">
        <div className="pl-intro">
          <h1>
            <span className="pl-intro-hi">{planner.hi}</span>{' '}
            <span className="pl-intro-name">{profile.shortName}</span>
          </h1>
          <p className="pl-chip pl-pinned">{profile.role}</p>
        </div>
        <div className="pl-ledge">
          <div className="pl-stand">
            <span ref={slot} aria-hidden className="pl-slot" />
            <span aria-hidden className="pl-ledge-bar" />
            <Note className="pl-cue pl-pinned">{planner.cue}</Note>
          </div>
        </div>
      </div>
      <nav aria-label="On the pegboard" className="pl-pegs-room">
        <ul className="pl-pegs">
          {pegs.map((it) => (
            <li key={it.kind} className={`pl-peg-${it.kind}`}>
              <a href={it.href} download={it.kind === 'resume' ? profile.resumeFile : undefined}>
                <span className="pl-hang">
                  <span aria-hidden className="pl-hook-at" />
                  <span aria-hidden className="pl-swing">
                    <PegObject kind={it.kind} />
                  </span>
                  <Hook />
                </span>
                <span className="pl-chip">{it.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
