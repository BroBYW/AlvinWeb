import { MotionConfig } from 'framer-motion'
import { IconContext } from '@phosphor-icons/react'
import { ToastProvider } from './components/ui'
import Planner from './planner/Planner'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <IconContext.Provider value={{ weight: 'bold' }}>
        <ToastProvider>
          <a href="#projects" className="btn btn-primary skip">
            Skip to content
          </a>
          <Planner />
        </ToastProvider>
      </IconContext.Provider>
    </MotionConfig>
  )
}
