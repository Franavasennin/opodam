// netlify/functions/stripe-portal.cjs
// Abre el portal de cliente de Stripe para cancelar la suscripción a UNA oposición.
// La baja la aplica Stripe; el webhook (stripe-webhook.cjs) actualiza la tabla.
//
// Requiere las mismas env vars que stripe-checkout.cjs y el portal activado en
// Stripe, con la cancelación al final del periodo (docs/monetizacion-setup.md, paso 3).

const { comprobarLimite } = require('./_ratelimit.cjs')
const { corsHeaders, obtenerUsuarioDesdeJWT, supabaseAdmin } = require('./stripe-checkout.cjs')

exports.handler = async function (event) {
  const responder = (statusCode, cuerpo, extra) => ({
    statusCode, headers: { ...corsHeaders(event), ...extra }, body: JSON.stringify(cuerpo),
  })

  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: corsHeaders(event), body: '' }
  if (event.httpMethod !== 'POST') return responder(405, { error: 'Method Not Allowed' })

  const db = supabaseAdmin()
  if (!process.env.STRIPE_SECRET_KEY || !db) return responder(500, { error: 'Stripe no configurado en el servidor' })

  const limite = await comprobarLimite(event, { clave: 'stripe-portal', max: 5, ventanaSeg: 60 })
  if (!limite.permitido) {
    return responder(429, { error: 'Demasiadas peticiones, espera un momento.' }, { 'Retry-After': String(limite.resetSeg) })
  }

  const usuario = await obtenerUsuarioDesdeJWT(event.headers.authorization || event.headers.Authorization || '')
  if (!usuario) return responder(401, { error: 'No autenticado' })

  let slug
  try { slug = JSON.parse(event.body || '{}').oposicion_slug } catch { /* se rechaza abajo */ }
  if (typeof slug !== 'string' || !/^[a-z0-9-]{1,60}$/.test(slug)) return responder(400, { error: 'Oposición no válida' })

  try {
    // user_id sale del token verificado, nunca del cuerpo: nadie abre el portal de otra persona.
    const { ok, data } = await db.query(
      'oposicion_subscriptions', 'GET',
      `user_id=eq.${usuario.id}&oposicion_slug=eq.${slug}&select=stripe_customer_id,stripe_subscription_id`
    )
    if (!ok) throw new Error('No se pudo leer la suscripción')
    const fila = data?.[0]
    if (!fila?.stripe_customer_id || !fila?.stripe_subscription_id) {
      return responder(404, { error: 'No tienes una suscripción de pago a esta oposición' })
    }

    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY)
    const sub = await stripe.subscriptions.retrieve(fila.stripe_subscription_id)
    const bajaPedida = sub.cancel_at_period_end || sub.cancel_at

    const sesion = await stripe.billingPortal.sessions.create({
      customer: fila.stripe_customer_id,
      return_url: `${process.env.URL || 'https://opodam.netlify.app'}/oposicion/${slug}/perfil`,
      // Directo a la baja de esta oposición: en el portal todas se llaman igual.
      // Con la baja ya pedida ese flujo da error, así que se abre el portal normal.
      ...(bajaPedida ? {} : {
        flow_data: { type: 'subscription_cancel', subscription_cancel: { subscription: fila.stripe_subscription_id } },
      }),
    })
    return responder(200, { url: sesion.url })
  } catch (err) {
    console.error('[stripe-portal] Error:', err)
    return responder(500, { error: 'No se pudo abrir la gestión de la suscripción' })
  }
}
