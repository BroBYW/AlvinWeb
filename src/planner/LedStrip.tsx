import { useEffect, useRef } from 'react'
import { GLYPHS } from './glyphs'

/* The little LED strip under the book: one row of 5x7 letters that says
   which page is open. The letters scramble for a moment, then lock. */

const LETTERS = 13
const COLS = LETTERS * 6 - 1
const CELL = 3
const NOISE = ['0', '8', 'X', '4', 'Z', '1']
const STEP = 26
const SCRAMBLE = 150

const centred = (t: string) => {
  const left = Math.floor((LETTERS - t.length) / 2)
  return t.padStart(t.length + left).padEnd(LETTERS)
}

export default function LedStrip({ text }: { text: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const was = useRef(centred(''))

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const from = was.current
    const to = centred(text)
    was.current = to
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(3, Math.max(1, Math.ceil(window.devicePixelRatio || 1)))
    canvas.width = COLS * CELL * dpr
    canvas.height = 7 * CELL * dpr

    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, COLS * CELL, 7 * CELL)
      for (let i = 0; i < LETTERS; i++) {
        let ch = to[i]
        let alpha = 1
        if (from[i] !== to[i] && t < i * STEP) ch = from[i]
        else if (from[i] !== to[i] && t < i * STEP + SCRAMBLE) {
          ch = NOISE[(Math.floor(t / 50) + i * 5) % NOISE.length]
          alpha = 0.55
        }
        const rows = (GLYPHS[ch] ?? GLYPHS[' ']).split(' ')
        for (let r = 0; r < 7; r++)
          for (let c = 0; c < 5; c++) {
            const lit = rows[r]?.[c] === '#'
            ctx.globalAlpha = lit ? alpha : 0.1
            ctx.fillStyle = lit ? '#d8ecff' : '#a9cdf2'
            ctx.fillRect((i * 6 + c) * CELL, r * CELL, CELL - 0.75, CELL - 0.75)
          }
      }
    }

    if (reduce) {
      draw(1e9)
      return
    }
    draw(0) // a new size empties the canvas: no dark frame
    let raf = 0
    const t0 = performance.now()
    const frame = (now: number) => {
      const t = now - t0
      draw(Math.max(0, t))
      if (t < LETTERS * STEP + SCRAMBLE) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [text])

  return <canvas ref={ref} aria-hidden className="pl-led" style={{ width: COLS * CELL, height: 7 * CELL }} />
}
