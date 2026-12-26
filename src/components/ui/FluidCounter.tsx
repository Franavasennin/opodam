import { useEffect, useRef } from 'react'
import { movimientoReducido } from './movimiento'
import { nota } from '../../services/formato'

interface FluidCounterProps {
  value: number
  decimals?: number
  duration?: number
  className?: string
  suffix?: string
}

export function FluidCounter({
  value,
  decimals = 2,
  duration = 250,
  className = '',
  suffix = '',
}: FluidCounterProps) {
  const spanRef = useRef<HTMLSpanElement>(null)
  const prevValueRef = useRef(value)
  const esPrimerRender = useRef(true)

  useEffect(() => {
    const targetVal = value
    if (esPrimerRender.current || movimientoReducido()) {
      esPrimerRender.current = false
      prevValueRef.current = targetVal
      if (spanRef.current) spanRef.current.textContent = nota(targetVal, decimals) + suffix
      return
    }

    const startVal = prevValueRef.current
    if (startVal === targetVal) return
    let startTime: number | null = null
    let animId: number

    function animate(now: number) {
      if (!startTime) startTime = now
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)

      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress)
      const current = startVal + (targetVal - startVal) * ease
      prevValueRef.current = progress === 1 ? targetVal : current

      if (spanRef.current) {
        spanRef.current.textContent = nota(progress === 1 ? targetVal : current, decimals) + suffix
      }

      if (progress < 1) {
        animId = requestAnimationFrame(animate)
      }
    }

    animId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animId)
  }, [value, decimals, duration, suffix])

  return (
    <span
      ref={spanRef}
      className={`num-display tabular-nums tracking-tight font-mono ${className}`}
    >
      {nota(value, decimals) + suffix}
    </span>
  )
}
