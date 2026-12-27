import { useState } from 'react'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadSimpleIcon,
  EnvelopeSimpleIcon,
} from '@phosphor-icons/react'
import {
  about,
  hero,
  planner,
  profile,
  projects,
  timeline,
  toolkit,
  type Project,
  type ProjectId,
  type TimelineItem,
} from '../data/profile'
import { cx, useCopyEmail } from '../components/ui'
import { PLATES } from './plates'
import borneo from '../assets/atlas/borneo.webp'
import badge from '../assets/atlas/badge.webp'
import compass from '../assets/atlas/compass.webp'
import envelope from '../assets/atlas/envelope.webp'
import resumeSheet from '../assets/atlas/resume.webp'
import seal from '../assets/atlas/seal-ac.webp'

/* What is written on each page of the atlas. Sizes are in the page's own
   pixels (588 x 700); the book scales the whole drawing. Words and facts come
   from data/profile.ts. */

export type OpenProject = (p: Project, opener: HTMLElement | null) => void

const byId = (id: ProjectId) => projects.find((p) => p.id === id)!

function CopyEmail() {
  const { copied, copy } = useCopyEmail()
  return (
    <button type="button" onClick={copy} className="btn btn-ghost">
      {copied ? <CheckIcon size={17} aria-hidden /> : <CopyIcon size={17} aria-hidden />}
      {copied ? 'Copied!' : 'Copy email'}
    </button>
  )
}

/* --------------------------------------------------------------- hello */

/** The title, in the middle of the sky. */
export function HelloLeft() {
  const { headline } = hero
  return (
    <div className="pl-hello">
      <h2 className="pl-title">
        {headline.lead} <em>{headline.accentA}</em> {headline.middle} <em>{headline.accentB}</em>
      </h2>
      <p className="pl-text">{hero.sub}</p>
      <div className="pl-actions">
        <a href="#projects" className="btn btn-primary">
          See projects <ArrowRightIcon size={17} aria-hidden />
        </a>
        <CopyEmail />
      </div>
    </div>
  )
}

type Entry = {
  href: string
  title: string
  note: string
  page: number
  picture: string
  /** the whole object instead of a full picture */
  whole?: boolean
}

const ENTRIES: Entry[] = [
  ...projects.map((p, i) => ({
    href: `#project-${p.id}`,
    title: p.title,
    note: p.note,
    page: [3, 5, 7, 9, 10][i],
    picture: PLATES[p.id].src,
  })),
  { href: '#experience', title: 'Experience', note: 'Work and study', page: 11, picture: badge, whole: true },
  { href: '#about', title: 'About me', note: 'What I work with', page: 13, picture: compass, whole: true },
  {
    href: '#contact',
    title: 'Let’s talk',
    note: 'Email, phone, resume',
    page: 14,
    picture: envelope,
    whole: true,
  },
]

/** The contents: every page is a port on the way. */
export function HelloRight({ numbers }: { numbers?: number[] }) {
  const [shown, setShown] = useState<Entry | null>(null)
  return (
    <div className="pl-index">
      <div className="pl-index-top">
        <figure className="pl-chart">
          <span className="pl-photo">
            <img src={borneo} alt="An old-style chart of Borneo with a star at Sibu, Sarawak" />
            {ENTRIES.map((e) => (
              <span key={e.href} aria-hidden className={cx('pl-photo-swap', shown === e && 'is-shown')}>
                <img src={e.picture} alt="" className={cx(e.whole && 'is-whole')} />
              </span>
            ))}
          </span>
          <figcaption>{shown ? shown.title : about.place}</figcaption>
        </figure>
        <p className="pl-hi">
          {hero.now[0]} <strong>{hero.now[1]}</strong>
        </p>
      </div>
      <h2 className="pl-inside">{planner.inside}</h2>
      <ol className="pl-toc" onMouseLeave={() => setShown(null)}>
        {ENTRIES.map((e, i) => (
          <li key={e.href}>
            <a
              href={e.href}
              onMouseEnter={() => setShown(e)}
              onFocus={() => setShown(e)}
              onBlur={() => setShown(null)}
            >
              <span className="pl-toc-title">{e.title}</span>
              <span className="pl-toc-note">{e.note}</span>
              <span className="pl-toc-page">{numbers?.[i] ?? e.page}</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  )
}

/* ------------------------------------------------------------ projects */

const ROMAN = ['I', 'II', 'III', 'IV', 'V']

/** A whole page with one drawn plate, as in an old atlas. */
export function PlatePage({ id }: { id: ProjectId }) {
  const { src, alt } = PLATES[id]
  return (
    <figure className="pl-art">
      <img src={src} alt={alt} />
      <figcaption>Plate {ROMAN[projects.findIndex((p) => p.id === id)]}</figcaption>
    </figure>
  )
}

function Checks({ project }: { project: Project }) {
  return (
    <ul className="pl-checks">
      {project.checks.map((c, i) => (
        <li key={c} style={{ '--i': i } as React.CSSProperties}>
          <svg aria-hidden viewBox="0 0 24 24" className="pl-box">
            <circle cx="12" cy="12" r="9" />
            <path d="M7 11.5 L 11.2 16.4 L 22 3.6" className="pl-tick" pathLength={1} />
          </svg>
          {c}
        </li>
      ))}
    </ul>
  )
}

function Details({ project, onOpen }: { project: Project; onOpen: OpenProject }) {
  return (
    <button
      type="button"
      onClick={(e) => onOpen(project, e.currentTarget)}
      aria-label={`See details of ${project.title}`}
      className="btn btn-primary"
    >
      See details
    </button>
  )
}

export function ProjectText({ id, onOpen }: { id: ProjectId; onOpen: OpenProject }) {
  const p = byId(id)
  return (
    <div className="pl-project pl-project-large">
      <p className="pl-context">{p.context}</p>
      <h2 className="pl-heading">{p.title}</h2>
      <p className="pl-lead">{p.subtitle}</p>
      <Checks project={p} />
      <ul className="pl-stack" aria-label="Made with">
        {p.tags.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <Details project={p} onOpen={onOpen} />
    </div>
  )
}

/** Half a spread: a drawing on top, the words under it. */
export function SmallProject({ id, onOpen }: { id: ProjectId; onOpen: OpenProject }) {
  const p = byId(id)
  return (
    <div className="pl-project pl-project-small">
      <img src={PLATES[id].src} alt={PLATES[id].alt} className="pl-sketch" />
      <p className="pl-context">{p.context}</p>
      <h2 className="pl-heading">{p.title}</h2>
      <p className="pl-lead">{p.subtitle}</p>
      <Checks project={p} />
      <Details project={p} onOpen={onOpen} />
    </div>
  )
}

/* ---------------------------------------------------------- experience */

const TONE: Record<TimelineItem['kind'], string> = {
  work: 'pl-tone-clay',
  intern: 'pl-tone-sand',
  study: 'pl-tone-sea',
  award: 'pl-tone-red',
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Feb 2023 – Aug 2026" as a place on the calendar, in years. The last month counts too. */
function span(period: string) {
  const first = planner.years[0]
  const last = planner.years[planner.years.length - 1]
  const [from, to] = period.split('–').map((s) => s.trim())
  const at = (s: string, end: 0 | 1) =>
    Number(s.slice(-4)) - first + (MONTHS.findIndex((m) => s.startsWith(m)) + end) / 12
  return {
    from: at(from, 0),
    to: to === 'Present' ? last - first + 1 : at(to ?? from, 1),
    open: to === 'Present',
  }
}

export function YearPage() {
  const n = planner.years.length
  return (
    <div className="pl-year">
      <h2 className="pl-heading">Experience</h2>
      <div
        className="pl-calendar"
        role="img"
        aria-label={timeline.map((t) => `${t.org}: ${t.period}`).join('. ')}
      >
        <div className="pl-years">
          {planner.years.map((y) => (
            <span key={y}>{y}</span>
          ))}
        </div>
        {timeline.map((t) => {
          const s = span(t.period)
          const inside = s.to - s.from > 2
          return (
            <div key={t.role} className="pl-strip-row">
              <span
                className={cx('pl-strip', TONE[t.kind], s.open && 'is-open', t.kind === 'award' && 'is-star')}
                style={{ left: `${(s.from / n) * 100}%`, width: `${((s.to - s.from) / n) * 100}%` }}
              >
                {inside && t.short}
              </span>
              {!inside && (
                <span className="pl-strip-side" style={{ right: `${(1 - s.from / n) * 100}%` }}>
                  {t.short}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <h3 className="pl-inside">Toolkit</h3>
      <ul className="pl-stack">
        {toolkit.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  )
}

export function RolesPage({ from = 0, to }: { from?: number; to?: number }) {
  return (
    <ol className="pl-roles">
      {timeline.slice(from, to).map((t) => (
        <li key={t.role}>
          <span aria-hidden className={cx('pl-dot', TONE[t.kind], t.kind === 'award' && 'is-star')} />
          <p className="pl-period">{t.period}</p>
          <h3>{t.role}</h3>
          <p className="pl-text">
            <strong>{t.org}</strong>
            <br />
            {t.summary}
          </p>
        </li>
      ))}
    </ol>
  )
}

/* ----------------------------------------------------- about + contact */

/** Both halves on one page, or on a short phone one half each. */
export function AboutPage({ part }: { part?: 'story' | 'facts' }) {
  return (
    <div className="pl-about">
      {part !== 'facts' && (
        <>
          <h2 className="pl-heading">
            About <em>me</em>
          </h2>
          <p className="pl-lead">{about.intro}</p>
          <p className="pl-text">{about.story}</p>
        </>
      )}
      {part !== 'story' && (
        <dl className="pl-facts">
          {about.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

export function TalkPage() {
  const rows = [
    { label: 'Email', value: profile.email, href: `mailto:${profile.email}` },
    { label: 'Phone', value: profile.phone, href: profile.phoneHref },
    { label: 'GitHub', value: profile.github.replace('https://', ''), href: profile.github, newTab: true },
    { label: 'LinkedIn', value: profile.name, href: profile.linkedin, newTab: true },
  ]
  return (
    <div className="pl-talk">
      <div className="pl-talk-head">
        <h2 className="pl-talk-title">
          Let’s
          <br />
          <em>talk</em>
        </h2>
        <img aria-hidden src={seal} alt="" className="pl-seal" />
        <a href={profile.resumeUrl} target="_blank" rel="noreferrer" className="pl-resume">
          <img src={resumeSheet} alt="" />
          <span>
            my resume <ArrowUpRightIcon size={15} aria-hidden />
          </span>
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
      <dl className="pl-address">
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>
              <a href={r.href} {...(r.newTab && { target: '_blank', rel: 'noreferrer' })}>
                {r.value}
                {r.newTab && <span className="sr-only"> (opens in a new tab)</span>}
              </a>
            </dd>
          </div>
        ))}
      </dl>
      <div className="pl-actions">
        <a href={`mailto:${profile.email}`} className="btn btn-primary">
          <EnvelopeSimpleIcon size={18} aria-hidden /> Email me
        </a>
        <CopyEmail />
        <a href={profile.resumeUrl} download={profile.resumeFile} className="btn btn-ghost">
          <DownloadSimpleIcon size={17} aria-hidden /> Resume
        </a>
      </div>
      <p className="pl-colophon">
        © {new Date().getFullYear()} {profile.shortName}
        <a href="#hello">Back to page 1</a>
      </p>
    </div>
  )
}
