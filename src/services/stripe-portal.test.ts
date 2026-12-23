/// <reference types="node" />
import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(`${process.cwd()}/netlify/functions/stripe-portal.cjs`)
const retrieve = vi.fn()
const create = vi.fn()

// El handler hace require('stripe'): se sustituye en la caché de módulos de Node.
const rutaStripe = require.resolve('stripe')
require.cache[rutaStripe] = {
  id: rutaStripe, filename: rutaStripe, loaded: true,
  exports: () => ({ subscriptions: { retrieve }, billingPortal: { sessions: { create } } }),
} as unknown as NodeJS.Module
const { handler } = require('./stripe-portal.cjs')

const fetchFalso = vi.fn()
const pedir = (cuerpo: unknown, token = 'jwt-ana') => handler({
  httpMethod: 'POST',
  headers: token ? { authorization: `Bearer ${token}` } : {},
  body: JSON.stringify(cuerpo),
})

beforeEach(() => {
  vi.stubEnv('STRIPE_SECRET_KEY', 'falsa')
  vi.stubEnv('VITE_SUPABASE_URL', 'https://bd.test')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'falsa')
  vi.stubEnv('URL', 'https://web.test')
  vi.stubGlobal('fetch', fetchFalso)
  fetchFalso.mockImplementation(async (url: string, init?: { headers?: Record<string, string> }) => {
    if (url.endsWith('/auth/v1/user')) {
      const esAna = init?.headers?.Authorization === 'Bearer jwt-ana'
      return { ok: esAna, json: async () => ({ id: 'ana' }) }
    }
    const q = new URL(url).searchParams
    const suya = q.get('user_id') === 'eq.ana' && q.get('oposicion_slug') === 'eq.cgpc'
    return { ok: true, status: 200, text: async () => JSON.stringify(suya ? [{ stripe_customer_id: 'cus_ana', stripe_subscription_id: 'sub_ana' }] : []) }
  })
  retrieve.mockResolvedValue({ cancel_at_period_end: false, cancel_at: null })
  create.mockResolvedValue({ url: 'https://portal.test/s' })
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks() })

describe('stripe-portal', () => {
  it('abre la baja de la suscripción a esa oposición y vuelve al perfil', async () => {
    const r = await pedir({ oposicion_slug: 'cgpc' })
    expect(JSON.parse(r.body)).toEqual({ url: 'https://portal.test/s' })
    expect(create).toHaveBeenCalledWith({
      customer: 'cus_ana',
      return_url: 'https://web.test/oposicion/cgpc/perfil',
      flow_data: { type: 'subscription_cancel', subscription_cancel: { subscription: 'sub_ana' } },
    })
  })

  it('con la baja ya pedida abre el portal normal', async () => {
    retrieve.mockResolvedValue({ cancel_at_period_end: true })
    expect((await pedir({ oposicion_slug: 'cgpc' })).statusCode).toBe(200)
    expect(create.mock.calls[0][0]).not.toHaveProperty('flow_data')
  })

  it('ignora un user_id enviado en el cuerpo', async () => {
    await pedir({ oposicion_slug: 'cgpc', user_id: 'otra' })
    const consulta = fetchFalso.mock.calls.map(c => String(c[0])).find(u => u.includes('/rest/v1/'))
    expect(consulta).toContain('user_id=eq.ana')
  })

  it.each([
    ['sin sesión', { oposicion_slug: 'cgpc' }, '', 401],
    ['con un token ajeno', { oposicion_slug: 'cgpc' }, 'otro', 401],
    ['sin suscripción a esa oposición', { oposicion_slug: 'prisiones' }, 'jwt-ana', 404],
    ['con un slug manipulado', { oposicion_slug: 'cgpc&user_id=eq.otra' }, 'jwt-ana', 400],
  ])('%s no abre el portal', async (_caso, cuerpo, token, estado) => {
    expect((await pedir(cuerpo, token)).statusCode).toBe(estado)
    expect(create).not.toHaveBeenCalled()
  })

  it('si Stripe falla responde 500 sin filtrar el detalle', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    create.mockRejectedValue(new Error('detalle interno'))
    const r = await pedir({ oposicion_slug: 'cgpc' })
    expect(r.statusCode).toBe(500)
    expect(r.body).not.toContain('detalle interno')
  })
})
