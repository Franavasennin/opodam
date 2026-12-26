// netlify/functions/stripe-checkout.cjs
// Crea una Stripe Checkout Session para suscripción a una oposición concreta.
//
// Requiere env vars:
//   STRIPE_SECRET_KEY, STRIPE_PRICE_ID,
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

const { comprobarLimite } = require('./_ratelimit.cjs')

// Únicas oposiciones que se pueden contratar. Debe coincidir con las `disponible: true`
// de src/data/oposiciones.ts (lo comprueba src/services/checkout-slugs.test.ts).
const SLUGS_A_LA_VENTA = [
  'cgpc', 'policia-local', 'aux-enfermeria', 'guardia-civil',
  'aux-judicial', 'tramitacion-judicial', 'prisiones', 'security-plus', 'aws-security',
  'administrativo-age', 'auxiliar-age',
]

function resolverOrigen(event) {
  const permitidas = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
  if (permitidas.length === 0) return '*'
  const origin = (event && event.headers && (event.headers.origin || event.headers.Origin)) || ''
  return permitidas.includes(origin) ? origin : permitidas[0]
}

function corsHeaders(event) {
  return {
    'Access-Control-Allow-Origin': resolverOrigen(event),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
    'Content-Type': 'application/json',
  }
}

async function obtenerUsuarioDesdeJWT(authHeader) {
  const url = process.env.VITE_SUPABASE_URL
  if (!url || !authHeader) return null
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!token) return null
  const r = await fetch(`${url}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: process.env.VITE_SUPABASE_ANON_KEY || '' },
  })
  if (!r.ok) return null
  const data = await r.json()
  return data?.id ? data : null
}

function supabaseAdmin() {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return {
    async query(table, method, filters, body) {
      let endpoint = `${url}/rest/v1/${table}`
      if (filters) endpoint += `?${filters}`
      const headers = {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: method === 'POST' ? 'return=representation' : 'return=minimal',
      }
      if (method === 'UPSERT') {
        headers.Prefer = 'resolution=merge-duplicates,return=representation'
        method = 'POST'
      }
      const r = await fetch(endpoint, { method, headers, body: body ? JSON.stringify(body) : undefined })
      const text = await r.text()
      return { ok: r.ok, status: r.status, data: text ? JSON.parse(text) : null }
    }
  }
}

exports.SLUGS_A_LA_VENTA = SLUGS_A_LA_VENTA
// Los reutiliza stripe-portal.cjs
Object.assign(exports, { corsHeaders, obtenerUsuarioDesdeJWT, supabaseAdmin })

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders(event), body: '' }
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: corsHeaders(event), body: JSON.stringify({ error: 'Method Not Allowed' }) }
  }

  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_PRICE_ID) {
    return { statusCode: 500, headers: corsHeaders(event), body: JSON.stringify({ error: 'Stripe no configurado en el servidor' }) }
  }

  const limite = await comprobarLimite(event, { clave: 'stripe-checkout', max: 5, ventanaSeg: 60 })
  if (!limite.permitido) {
    return { statusCode: 429, headers: { ...corsHeaders(event), 'Retry-After': String(limite.resetSeg) }, body: JSON.stringify({ error: 'Demasiadas peticiones, espera un momento.' }) }
  }

  const authHeader = event.headers.authorization || event.headers.Authorization || ''
  const usuario = await obtenerUsuarioDesdeJWT(authHeader)
  if (!usuario) {
    return { statusCode: 401, headers: corsHeaders(event), body: JSON.stringify({ error: 'No autenticado' }) }
  }

  let oposicion_slug = 'cgpc'
  try {
    const body = JSON.parse(event.body || '{}')
    if (body.oposicion_slug) oposicion_slug = String(body.oposicion_slug).slice(0, 60)
  } catch { /* usar slug por defecto */ }

  // Antes del bypass de beta: tampoco se concede acceso a lo que no está a la venta.
  if (!SLUGS_A_LA_VENTA.includes(oposicion_slug)) {
    return { statusCode: 400, headers: corsHeaders(event), body: JSON.stringify({ error: 'Oposición no disponible' }) }
  }

  const origin = event.headers.origin || event.headers.Origin || process.env.ALLOWED_ORIGINS?.split(',')[0] || 'https://opodam.netlify.app'

  // --- Bypass para beta testers (lista en env var BETA_TESTERS, separada por comas) ---
  const betaTesters = (process.env.BETA_TESTERS || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)
  if (usuario.email && betaTesters.includes(usuario.email.toLowerCase())) {
    try {
      const db = supabaseAdmin()
      if (db) {
        const alta = await db.query('oposicion_subscriptions', 'UPSERT', 'on_conflict=user_id,oposicion_slug', {
          user_id: usuario.id,
          oposicion_slug,
          status: 'active',
          current_period_end: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365 * 10).toISOString(),
          updated_at: new Date().toISOString(),
        })
        if (!alta.ok) throw new Error(`Supabase alta beta: HTTP ${alta.status}`)
        await db.query('profiles', 'PATCH', `id=eq.${usuario.id}`, { rol: 'beta' })
      }
      return {
        statusCode: 200,
        headers: corsHeaders(event),
        body: JSON.stringify({ url: `${origin}/oposicion/${oposicion_slug}?checkout=success` })
      }
    } catch (error) {
      // Sin seguir hacia el pago: a una cuenta beta no se le cobra.
      console.error('[stripe-checkout bypass error]', error)
      return { statusCode: 500, headers: corsHeaders(event), body: JSON.stringify({ error: 'No se pudo activar el acceso' }) }
    }
  }

  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY)
    const db = supabaseAdmin()
    if (!db) throw new Error('Supabase no configurado')

    const { ok, status, data } = await db.query(
      'oposicion_subscriptions', 'GET',
      `user_id=eq.${usuario.id}&stripe_customer_id=not.is.null&select=oposicion_slug,stripe_customer_id,stripe_subscription_id`
    )
    // Sin saber si ya paga, no se le vuelve a cobrar.
    if (!ok) throw new Error(`Supabase lectura: HTTP ${status}`)

    const previa = data.find(f => f.oposicion_slug === oposicion_slug && f.stripe_subscription_id)

    // Reusar stripe_customer_id si el usuario ya compró otra oposición
    let stripeCustomerId = (previa || data[0])?.stripe_customer_id

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: usuario.email || undefined,
        metadata: { supabase_user_id: usuario.id },
        // Dos pestañas a la vez obtienen el mismo cliente.
      }, { idempotencyKey: `cliente-${usuario.id}-${usuario.email || ''}` })
      stripeCustomerId = customer.id
    }

    // Se pregunta a Stripe y no solo a la BD: el webhook puede no haber guardado aún el pago.
    const [subs, abiertas] = await Promise.all([
      stripe.subscriptions.list({ customer: stripeCustomerId, status: 'all', limit: 100 }),
      stripe.checkout.sessions.list({ customer: stripeCustomerId, status: 'open', limit: 100 }),
    ])
    const esDeAqui = x => x.metadata?.oposicion_slug === oposicion_slug

    // Suscripción viva a esta oposición (impagada, en pausa…): se arregla en el portal, no pagando otra.
    // Las anteriores a este cambio no llevan metadata y se reconocen por la fila guardada.
    if (subs.data.some(s => (esDeAqui(s) || s.id === previa?.stripe_subscription_id)
      && !['canceled', 'incomplete_expired'].includes(s.status))) {
      const portal = await stripe.billingPortal.sessions.create({
        customer: stripeCustomerId,
        return_url: `${process.env.URL || 'https://opodam.netlify.app'}/oposicion/${oposicion_slug}`,
      })
      return { statusCode: 200, headers: corsHeaders(event), body: JSON.stringify({ url: portal.url }) }
    }

    // Un pago a medias se retoma: dos sesiones abiertas podrían pagarse las dos.
    const abierta = abiertas.data.find(s => esDeAqui(s) && s.url)
    if (abierta) return { statusCode: 200, headers: corsHeaders(event), body: JSON.stringify({ url: abierta.url }) }

    // Permite price_id por oposición (STRIPE_PRICE_ID_CGPC) o precio global
    const priceEnvKey = `STRIPE_PRICE_ID_${oposicion_slug.toUpperCase().replace(/-/g, '_')}`
    const priceId = process.env[priceEnvKey] || process.env.STRIPE_PRICE_ID

    const metadata = { supabase_user_id: usuario.id, oposicion_slug }
    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${origin}/oposicion/${oposicion_slug}?checkout=success`,
      cancel_url:  `${origin}/oposicion/${oposicion_slug}?checkout=cancel`,
      metadata,
      subscription_data: { metadata },
    })

    return {
      statusCode: 200,
      headers: corsHeaders(event),
      body: JSON.stringify({ url: session.url }),
    }
  } catch (err) {
    console.error('[stripe-checkout] Error:', err)
    return {
      statusCode: 500,
      headers: corsHeaders(event),
      body: JSON.stringify({ error: 'Error creando sesión de pago' }),
    }
  }
}
