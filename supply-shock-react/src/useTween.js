import { useEffect, useRef, useState } from 'react'

// counts smoothly from the previous number to the new one
export function useTween(target, ms = 500) {
  const [value, setValue] = useState(target)
  const current = useRef(target)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = target; setValue(target); return
    }
    const from = current.current
    const start = performance.now()
    let frame
    const step = (now) => {
      const t = Math.min(1, (now - start) / ms)
      current.current = from + (target - from) * (1 - (1 - t) ** 3)
      setValue(current.current)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])
  return value
}
