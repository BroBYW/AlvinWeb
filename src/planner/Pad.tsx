import { projects } from '../data/profile'
import { Desk } from './Desk'
import {
  AboutPage,
  HelloLeft,
  HelloRight,
  PlatePage,
  ProjectText,
  RolesPage,
  TalkPage,
  YearPage,
  type OpenProject,
} from './pages'

/* The atlas in a window too low for a whole page, such as a phone on its side:
   the same pages, one under the other. */

export default function Pad({ onOpen }: { onOpen: OpenProject }) {
  return (
    <div className="pl pl-long">
      <Desk />
      <div className="pl-pad">
        <section id="top" className="pl-sheet pl-sheet-night" aria-label="Hello">
          <span id="hello" className="pl-place" />
          <HelloLeft />
        </section>
        <section className="pl-sheet" aria-label="Contents">
          <HelloRight />
        </section>
        <section id="projects" aria-label="Projects">
          {projects.map((p) => (
            <article key={p.id} id={`project-${p.id}`} className="pl-sheet">
              <PlatePage id={p.id} />
              <ProjectText id={p.id} onOpen={onOpen} />
            </article>
          ))}
        </section>
        <section id="experience" className="pl-sheet" aria-label="Experience">
          <YearPage />
          <RolesPage />
        </section>
        <section id="about" className="pl-sheet" aria-label="About">
          <AboutPage />
        </section>
        <section id="contact" className="pl-sheet" aria-label="Contact">
          <TalkPage />
        </section>
      </div>
    </div>
  )
}
