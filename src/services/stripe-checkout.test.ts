/// <reference types="node" />
import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(`${process.cwd()}/netlify/functions/stripe-checkout.cjs`)
const cliente = vi.fn()
const pagar = vi.fn()
const portal = vi.fn()

// El handler hace require('stripe'): se sustituye en la caché de módulos de Node.
const rutaStripe = require.resolve('stripe')
require.cache[rutaStripe] = {
  id: rutaStripe, filename: rutaStripe, loaded: true,
  exports: () => ({
    subscriptions: { list: async () => ({ data: subs }) },
    customers: { create: cliente },
    checkout: { sessions: { create: pagar, list: async () => ({ data: abiertas }) } },
    billingPortal: { sessions: { create: portal } },
  }),
} as unknown as NodeJS.Module
const { handler } = require('./stripe-checkout.cjs')

let filas: Record<string, unknown>[]
let subs: Record<string, unknown>[] // suscripciones del cliente en Stripe
let abiertas: Record<string, unknown>[] // pagos a medias
let caida: string | null // método HTTP que Supabase rechaza
const altas: string[] = []
const pedir = () => handler({
  httpMethod: 'POST', headers: { authorization: 'Bearer jwt-ana' }, body: JSON.stringify({ oposicion_slug: 'cgpc' }),
})

beforeEach(() => {
  filas = []
  subs = []
  abiertas = []
  caida = null
  altas.length = 0
  for (const [k, v] of Object.entries({
    STRIPE_SECRET_KEY: 'falsa', STRIPE_PRICE_ID: 'price', BETA_TESTERS: '',
    VITE_SUPABASE_URL: 'https://bd.test', SUPABASE_SERVICE_ROLE_KEY: 'falsa',
  })) vi.stubEnv(k, v)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', async (url: string, init: { method?: string } = {}) => {
    if (url.endsWith('/auth/v1/user')) return { ok: true, json: async () => ({ id: 'ana', email: 'ana@opodam.test' }) }
    if (init.method === caida) return { ok: false, status: 503, text: async () => '' }
    if (init.method === 'POST') altas.push(url)
    return { ok: true, status: 200, text: async () => (init.method === 'GET' ? JSON.stringify(filas) : '') }
  })
  cliente.mockResolvedValue({ id: 'cus_nuevo' })
  pagar.mockResolvedValue({ url: 'https://pago.test' })
  portal.mockResolvedValue({ url: 'https://portal.test' })
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks() })

const suscripcion = { oposicion_slug: 'cgpc', stripe_customer_id: 'cus_ana', stripe_subscription_id: 'sub_ana' }

describe('stripe-checkout: no cobra dos veces', () => {
  it.each(['active', 'past_due', 'unpaid', 'paused'])('con una suscripción %s abre el portal', async (status) => {
    filas = [suscripcion]
    subs = [{ id: 'sub_ana', status }]
    expect(JSON.parse((await pedir()).body).url).toBe('https://portal.test')
    expect(pagar).not.toHaveBeenCalled()
  })

  it.each([
    ['sin suscripción previa', [], 'cus_nuevo'],
    ['con otra oposición contratada', [{ ...suscripcion, oposicion_slug: 'prisiones' }], 'cus_ana'],
    ['con la anterior cancelada', [suscripcion], 'cus_ana'],
  ])('%s abre el pago', async (_caso, previas, customer) => {
    filas = previas
    subs = [{ id: 'sub_ana', status: 'canceled' }, { id: 'sub_otra', status: 'active', metadata: { oposicion_slug: 'prisiones' } }]
    expect(JSON.parse((await pedir()).body).url).toBe('https://pago.test')
    expect(pagar.mock.calls[0][0].customer).toBe(customer)
  })

  it('recién pagada y sin guardar todavía por el webhook, abre el portal', async () => {
    subs = [{ id: 'sub_reciente', status: 'active', metadata: { oposicion_slug: 'cgpc' } }]
    expect(JSON.parse((await pedir()).body).url).toBe('https://portal.test')
    expect(pagar).not.toHaveBeenCalled()
  })

  it('con el pago a medias en otra pestaña, retoma ese mismo pago', async () => {
    abiertas = [{ url: 'https://pago.test/abierto', metadata: { oposicion_slug: 'cgpc' } }]
    expect(JSON.parse((await pedir()).body).url).toBe('https://pago.test/abierto')
    expect(pagar).not.toHaveBeenCalled()
  })

  it('dos clics de alguien nuevo piden el mismo cliente y la suscripción lleva la oposición', async () => {
    await pedir()
    await pedir()
    expect(cliente.mock.calls[0][1].idempotencyKey).toBe(cliente.mock.calls[1][1].idempotencyKey)
    expect(pagar.mock.calls[0][0].subscription_data.metadata.oposicion_slug).toBe('cgpc')
  })

  it('si no puede comprobarlo no cobra ni filtra el detalle', async () => {
    caida = 'GET'
    const r = await pedir()
    expect(r.statusCode).toBe(500)
    expect(JSON.parse(r.body)).toEqual({ error: 'Error creando sesión de pago' })
    expect(pagar).not.toHaveBeenCalled()
  })
})

describe('stripe-checkout: cuentas beta', () => {
  beforeEach(() => vi.stubEnv('BETA_TESTERS', 'ana@opodam.test'))

  it('actualiza la fila existente en vez de chocar con ella', async () => {
    expect((await pedir()).statusCode).toBe(200)
    expect(altas[0]).toContain('on_conflict=user_id,oposicion_slug')
  })

  it('si falla el alta no la manda a pagar', async () => {
    caida = 'POST'
    expect((await pedir()).statusCode).toBe(500)
    expect(pagar).not.toHaveBeenCalled()
  })
})
