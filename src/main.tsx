import '@fontsource/im-fell-double-pica/latin-400.css'
import '@fontsource/im-fell-double-pica/latin-400-italic.css'
import '@fontsource/im-fell-english-sc/latin-400.css'
import '@fontsource/crimson-pro/latin-400.css'
import '@fontsource/crimson-pro/latin-600.css'
import '@fontsource/la-belle-aurore/latin-400.css'
import './index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
