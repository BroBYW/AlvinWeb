/* Everything the site says. All of it comes from Alvin's resume (public/). */

const base = import.meta.env.BASE_URL

export const profile = {
  name: 'Alvin Chong Shao Fong',
  shortName: 'Alvin Chong',
  monogram: 'AC.',
  role: 'Full-Stack · Mobile · Augmented Reality',
  phone: '+60 13-832 8384',
  phoneHref: 'tel:+60138328384',
  email: 'alvinchongboy03@gmail.com',
  github: 'https://github.com/BroBYW',
  linkedin: 'https://www.linkedin.com/in/alvin-chong-shao-fong-224b33230/',
  resumeUrl: `${base}Alvin_Chong_Shao_Fong_Resume.pdf`,
  resumeFile: 'Alvin_Chong_Shao_Fong_Resume.pdf',
}

export const hero = {
  headline: { lead: 'I build', accentA: 'mobile apps', middle: '& the systems', accentB: 'behind them.' },
  sub: 'Computer Science graduate, University of Technology Sarawak.',
  /** the org must match timeline[0].org */
  now: ['Now a Junior Engineer at', 'HANKTIMES Technology'],
}

export type ProjectId = 'attendance' | 'mindtrack' | 'space-apps' | 'sibu-mural' | 'fake-reviews'
export type Project = {
  id: ProjectId
  title: string
  subtitle: string
  context: string
  /** beside the title in the contents */
  note: string
  tags: string[]
  /** in the details window */
  overview: string
  details: string[]
  /** short tick-list for the page; every line is a shorter version of `details` */
  checks: string[]
}

export const projects: Project[] = [
  {
    id: 'attendance',
    title: 'Field Attendance',
    subtitle: 'A staff attendance app, and the dashboard behind it.',
    context: 'Internship, Noble Corporation',
    note: 'Internship',
    tags: ['Kotlin', 'React', 'Spring Boot', 'MySQL', 'SQLite', 'Docker'],
    overview:
      'HR at Noble Corporation used to confirm attendance by hand. I built the mobile app that takes over that step, and a web dashboard where the data from every phone comes together.',
    details: [
      'An attendance app in Kotlin with QR codes, ready for production.',
      'Geofencing on OpenStreetMap, so nobody in HR has to confirm attendance by hand.',
      'Location tracking for 50 field staff, during working hours.',
      'One web dashboard in React and Spring Boot that receives the phones’ data in real time through REST APIs.',
      'MySQL and SQLite databases for data shared between departments, and Docker to deploy it all.',
    ],
    checks: [
      'QR check-in, inside a geofence',
      'No more manual confirmation',
      '50 field staff, during working hours',
      'One web dashboard, with live data',
    ],
  },
  {
    id: 'mindtrack',
    title: 'MindTrack',
    subtitle: 'A mental health and wellness journal for the phone.',
    context: 'Full-stack mobile app',
    note: 'Mobile app',
    tags: ['.NET MAUI', 'C#', 'SQLite', 'Firebase', 'OpenAI API', 'Google Maps API'],
    overview:
      'MindTrack is a wellness journal that keeps working without a connection. It has an AI chatbot to talk to, and it shows the way to a clinic nearby.',
    details: [
      'A mobile app in .NET MAUI and C#.',
      'SQLite on the phone keeps the journal available offline; Firebase signs people in and syncs in real time.',
      'An AI chatbot built on the OpenAI API.',
      'Routes to nearby clinics with the Google Maps API.',
    ],
    checks: [
      'Works offline, syncs when back online',
      'An AI chatbot to talk to',
      'The way to a clinic nearby',
    ],
  },
  {
    id: 'space-apps',
    title: 'Space Science in AR',
    subtitle: 'An app that teaches space science in augmented reality.',
    context: 'NASA International Space Apps Challenge, 2024',
    note: 'Space Apps',
    tags: ['Unity', 'Augmented Reality', '3D', 'AI chatbot'],
    overview:
      'Made for the NASA International Space Apps Challenge in October 2024: a mobile app that brings space science into the room, and answers questions about it.',
    details: [
      'An augmented reality app for phones, made in Unity.',
      'Interactive 3D models for learning about space.',
      'An AI chatbot inside the app.',
      'Awarded Local First Runner Up, and Global Nominee.',
    ],
    checks: [
      'Local First Runner Up',
      'Global Nominee',
      '3D models to explore in AR',
      'An AI chatbot built in',
    ],
  },
  {
    id: 'sibu-mural',
    title: 'Sibu Mural AR',
    subtitle: 'Sibu’s street murals, brought to life on a phone.',
    context: 'Augmented reality app',
    note: 'AR app',
    tags: ['Unity', 'Vuforia'],
    overview:
      'Sibu has murals on its streets. Point a phone at one, and the app recognises it and adds digital content on top.',
    details: [
      'Recognises street murals in Sibu with the Vuforia SDK.',
      'Lays digital content over the painting, in Unity.',
    ],
    checks: ['Point the phone at a street mural', 'It is recognised, and comes to life'],
  },
  {
    id: 'fake-reviews',
    title: 'Fake Review Detection',
    subtitle: 'Which transformer model is best at spotting a fake review?',
    context: 'Final year project',
    note: 'Research',
    tags: ['Deep learning', 'Transformer models'],
    overview:
      'My final year project at the University of Technology Sarawak: “Deep Learning Approaches for Fake Review Detection: A Comparative Study of Transformer Models”.',
    details: [
      'Deep learning that tells fake reviews from real ones.',
      'Transformer models, compared with each other on that task.',
    ],
    checks: ['Tells fake reviews from real ones', 'Compares transformer models'],
  },
]

export type TimelineItem = {
  role: string
  org: string
  /** on the calendar, where there is little room */
  short: string
  /** "Feb 2026 – Aug 2026"; one month alone is a single event */
  period: string
  kind: 'work' | 'intern' | 'study' | 'award'
  summary: string
}

export const timeline: TimelineItem[] = [
  {
    role: 'Junior Engineer',
    org: 'HANKTIMES Technology Sdn. Bhd.',
    short: 'HANKTIMES Technology',
    period: 'Nov 2026 – Present',
    kind: 'work',
    summary:
      'An enterprise customer engagement platform: custom controls, Spring Boot services, releases and customer support.',
  },
  {
    role: 'Full Stack Software Engineer Intern',
    org: 'Noble Corporation Sdn. Bhd., KTS Group',
    short: 'Noble Corporation',
    period: 'Feb 2026 – Aug 2026',
    kind: 'intern',
    summary: 'The staff attendance app in Kotlin, and its dashboard in React and Spring Boot.',
  },
  {
    role: 'Bachelor of Computer Science (Hons)',
    org: 'University of Technology Sarawak',
    short: 'University of Technology Sarawak',
    period: 'Feb 2023 – Aug 2026',
    kind: 'study',
    summary: 'CGPA 3.60. Coursework in artificial intelligence and data mining.',
  },
  {
    role: 'Local First Runner Up & Global Nominee',
    org: 'NASA International Space Apps Challenge',
    short: 'Space Apps',
    period: 'Oct 2024',
    kind: 'award',
    summary: 'An augmented reality app for learning about space.',
  },
]

export const toolkit = [
  'C#',
  'TypeScript',
  'Java',
  'Kotlin',
  'Python',
  'SQL',
  'Spring Boot',
  '.NET MAUI',
  'React',
  'Unity',
  'Docker',
]

export const about = {
  place: 'Sibu, where I studied',
  intro:
    'I’m Alvin Chong Shao Fong, a Computer Science graduate and a Junior Engineer at HANKTIMES Technology.',
  story:
    'I work on every layer: apps for phones, the web dashboards that go with them, and databases that keep working offline. Now I do it on enterprise systems, with C#, TypeScript and Java Spring Boot.',
  facts: [
    {
      label: 'Studied',
      value: 'Bachelor of Computer Science (Hons), University of Technology Sarawak, CGPA 3.60',
    },
    { label: 'Mobile & AR', value: 'Kotlin, .NET MAUI, Unity, Vuforia' },
    {
      label: 'Web & data',
      value: 'React, Spring Boot, REST APIs, MySQL, SQL Server, SQLite, Firebase, Docker',
    },
    { label: 'AI', value: 'Python, PyTorch, Pandas, OpenAI API' },
    { label: 'Languages', value: 'Mandarin, English' },
  ],
}

export type PegKind = 'compass' | 'charts' | 'badge' | 'ticket' | 'resume' | 'envelope'
/** the six things on the pegboard; each one leads to a page */
export const pegs: { kind: PegKind; label: string; href: string }[] = [
  { kind: 'compass', label: 'About me', href: '#about' },
  { kind: 'charts', label: 'Projects', href: '#projects' },
  { kind: 'badge', label: 'Experience', href: '#experience' },
  { kind: 'ticket', label: 'Space Apps', href: '#project-space-apps' },
  { kind: 'resume', label: 'Resume', href: profile.resumeUrl },
  { kind: 'envelope', label: 'Contact', href: '#contact' },
]

/** The atlas on the home page: one entry per open spread, in order. */
export const planner = {
  sections: [
    { id: 'hello', tab: 'Hello', led: 'HELLO' },
    { id: 'project-attendance', tab: 'Attendance', led: 'ATTENDANCE' },
    { id: 'project-mindtrack', tab: 'MindTrack', led: 'MINDTRACK' },
    { id: 'project-space-apps', tab: 'Space Apps', led: 'SPACE APPS' },
    { id: 'project-sibu-mural', tab: 'More work', led: 'MORE WORK' },
    { id: 'experience', tab: 'Experience', led: 'EXPERIENCE' },
    { id: 'about', tab: 'About', led: 'ABOUT ME' },
  ],
  /** the columns of the calendar on the Experience page */
  years: [2023, 2024, 2025, 2026],
  hi: 'Hello, I’m',
  cue: 'scroll to open',
  inside: 'In this book',
}

export const nav = [
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
]
