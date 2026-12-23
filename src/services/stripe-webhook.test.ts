/// <reference types="node" />
import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(`${process.cwd()}/netlify/functions/stripe-webhook.cjs`)
const rutaStripe = require.resolve('stripe')
// El handler hace require('stripe'): se sustituye en la caché de módulos de Node.
require.cache[rutaStripe] = {
  id: rutaStripe, filename: rutaStripe, loaded: true,
  exports: () => ({
    webhooks: { constructEvent: (cuerpo: string) => JSON.parse(cuerpo) },
    subscriptions: { retrieve: async (id: string) => ({ id, customer: 'cus_ana', status: enStripe[id], items: { data: [{ current_period_end: 1800000000 }] } }) },
  }),
} as unknown as NodeJS.Module
const { handler } = require('./stripe-webhook.cjs')

type Fila = Record<string, unknown>
let fila: Fila
let enStripe: Record<string, string> // estado actual de cada suscripción en Stripe
let caida: string | null // método HTTP que Supabase rechaza
let emails: number

const enviar = (type: string, object: Fila) =>
  handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify({ type, data: { object } }) })

const alta = {
  customer: 'cus_ana', subscription: 'sub_nueva', customer_details: { email: 'ana@opodam.test' },
  metadata: { supabase_user_id: 'ana', oposicion_slug: 'cgpc' },
}

beforeEach(() => {
  fila = { user_id: 'ana', oposicion_slug: 'cgpc', stripe_customer_id: 'cus_ana', stripe_subscription_id: 'sub_vieja', status: 'active' }
  enStripe = { sub_vieja: 'active', sub_nueva: 'active' }
  caida = null
  emails = 0
  for (const [k, v] of Object.entries({
    STRIPE_SECRET_KEY: 'falsa', STRIPE_WEBHOOK_SECRET: 'falsa',
    VITE_SUPABASE_URL: 'https://bd.test', SUPABASE_SERVICE_ROLE_KEY: 'falsa',
  })) vi.stubEnv(k, v)
  for (const m of ['log', 'warn', 'error'] as const) vi.spyOn(console, m).mockImplementation(() => {})

  // PostgREST con una única fila y unique(user_id, oposicion_slug).
  vi.stubGlobal('fetch', async (ruta: string, init: { method?: string; body?: string } = {}) => {
    const url = new URL(ruta)
    if (url.pathname.endsWith('/send-email')) { emails++; return { ok: true } }
    const metodo = init.method ?? 'GET'
    if (metodo === caida) return { ok: false, status: 503, text: async () => '', json: async () => ({}) }
    if (metodo === 'GET') return { ok: true, status: 200, json: async () => [fila] }
    const cuerpo = JSON.parse(init.body!) as Fila
    if (metodo === 'POST' && url.searchParams.get('on_conflict') !== 'user_id,oposicion_slug') {
      return { ok: false, status: 409, text: async () => '' }
    }
    if (metodo === 'POST' || url.searchParams.get('stripe_subscription_id') === `eq.${fila.stripe_subscription_id}`) {
      Object.assign(fila, cuerpo)
    }
    return { ok: true, status: 204, text: async () => '' }
  })
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('stripe-webhook', () => {
  it('quien cancela y vuelve a suscribirse recupera el acceso', async () => {
    expect((await enviar('customer.subscription.deleted', { id: 'sub_vieja', customer: 'cus_ana' })).statusCode).toBe(200)
    expect(fila.status).toBe('canceled')

    expect((await enviar('checkout.session.completed', alta)).statusCode).toBe(200)
    expect(fila).toMatchObject({ status: 'active', stripe_subscription_id: 'sub_nueva', current_period_end: '2027-01-15T08:00:00.000Z' })
    expect(emails).toBe(1)
  })

  it('pedir la baja a final de periodo mantiene el acceso', async () => {
    await enviar('customer.subscription.updated', { id: 'sub_vieja', customer: 'cus_ana', status: 'active', cancel_at_period_end: true })
    expect(fila.status).toBe('active')
  })

  it('un alta atrasada de una suscripción ya cancelada no reabre el acceso ni pisa la nueva', async () => {
    enStripe.sub_vieja = 'canceled'
    fila = { ...fila, status: 'active', stripe_subscription_id: 'sub_nueva' }
    expect((await enviar('checkout.session.completed', { ...alta, subscription: 'sub_vieja' })).statusCode).toBe(200)
    expect(fila).toMatchObject({ status: 'active', stripe_subscription_id: 'sub_nueva' })
    expect(emails).toBe(0)
  })

  it('un alta atrasada de una suscripción impagada no abre el acceso', async () => {
    enStripe.sub_nueva = 'unpaid'
    await enviar('checkout.session.completed', alta)
    expect(fila.status).toBe('inactive')
  })

  it('una actualización atrasada aplica el estado actual de Stripe, no el del evento', async () => {
    await enviar('customer.subscription.updated', { id: 'sub_vieja', customer: 'cus_ana', status: 'unpaid' })
    expect(fila.status).toBe('active')
  })

  it.each([
    ['el alta', 'POST', 'checkout.session.completed', alta],
    ['la búsqueda de una actualización', 'GET', 'customer.subscription.updated', { id: 'sub_vieja', customer: 'cus_ana', status: 'canceled' }],
    ['la actualización', 'PATCH', 'customer.subscription.updated', { id: 'sub_vieja', customer: 'cus_ana', status: 'canceled' }],
    ['la baja', 'PATCH', 'customer.subscription.deleted', { id: 'sub_vieja', customer: 'cus_ana' }],
  ])('si Supabase falla en %s responde 500 y el reintento lo arregla', async (_caso, metodo, tipo, objeto) => {
    enStripe.sub_vieja = 'canceled'
    caida = metodo
    expect((await enviar(tipo, objeto)).statusCode).toBe(500)
    expect(emails).toBe(0)
    caida = null
    expect((await enviar(tipo, objeto)).statusCode).toBe(200)
    expect(fila.status).toBe(tipo === 'checkout.session.completed' ? 'active' : 'canceled')
  })
})
