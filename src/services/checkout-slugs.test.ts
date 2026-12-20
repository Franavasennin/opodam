import { describe, it, expect } from 'vitest'
import { OPOSICIONES } from '../data/oposiciones'

describe('stripe-checkout', () => {
  it('solo cobra por las oposiciones disponibles', async () => {
    const ruta = '../../netlify/functions/stripe-checkout.cjs'
    const mod = await import(/* @vite-ignore */ ruta)
    const aLaVenta: string[] = (mod.default ?? mod).SLUGS_A_LA_VENTA
    expect([...aLaVenta].sort()).toEqual(OPOSICIONES.filter(o => o.disponible).map(o => o.slug).sort())
  })
})
