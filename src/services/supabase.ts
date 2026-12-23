import { createClient } from '@supabase/supabase-js'
import type { Progreso, Perfil } from '../types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase = (url && key) ? createClient(url, key, {
  auth: {
    flowType: 'implicit',   // magic link llega como #access_token= en el hash
    detectSessionInUrl: true,
  }
}) : null

export async function enviarMagicLink(email: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase no configurado' }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin },
  })
  return { error: error?.message ?? null }
}

export async function iniciarSesionGoogle(): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase no configurado' }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  return { error: error?.message ?? null }
}

export async function iniciarSesionAnonima(): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase no configurado' }
  // Reutilizar la sesión existente (anónima o con email) si la hay
  const { data: { session }, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) {
    console.error('[iniciarSesionAnonima] getSession error:', sessionError.message)
    return { error: sessionError.message }
  }
  if (session?.user) return { error: null }
  const { error } = await supabase.auth.signInAnonymously()
  if (error) console.error('[iniciarSesionAnonima] Supabase error:', error.message)
  return { error: error?.message ?? null }
}

export async function cerrarSesion(): Promise<void> {
  await supabase?.auth.signOut()
}

export async function obtenerUsuario() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data?.session?.user ?? null
}

export async function cargarProgresoRemoto(slug: string): Promise<Progreso | null> {
  if (!supabase) return null
  const user = await obtenerUsuario()
  if (!user) return null
  const { data } = await supabase
    .from('progreso')
    .select('data')
    .eq('user_id', user.id)
    .eq('slug', slug)
    .single()
  return (data?.data as Progreso) ?? null
}

export async function guardarProgresoRemoto(slug: string, progreso: Progreso): Promise<void> {
  if (!supabase) return
  const user = await obtenerUsuario()
  if (!user) return
  await supabase.from('progreso').upsert({
    user_id:    user.id,
    slug,
    data:       progreso,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,slug' })
}

// --- Perfil de usuario ---

export async function obtenerPerfil(): Promise<Perfil | null> {
  if (!supabase) return null
  const { data: { session } } = await supabase.auth.getSession()
  const user = session?.user
  if (!user) return null

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (error || !data) return null
  return data as Perfil
}

/** Roles con acceso a contenido privado (ej. certificaciones para estudio personal). */
export async function esOwner(): Promise<boolean> {
  const perfil = await obtenerPerfil()
  return perfil?.rol === 'owner' || perfil?.rol === 'beta'
}

// --- Suscripciones por oposición ---

export async function tieneAccesoOposicion(slug: string): Promise<boolean> {
  if (!supabase) return true // dev local sin .env: acceso libre
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) return false

  // Los roles owner/beta tienen acceso ilimitado a todo, sin suscripción.
  const { data: perfil } = await supabase
    .from('profiles')
    .select('rol')
    .eq('id', session.user.id)
    .maybeSingle()
  if (perfil?.rol === 'owner' || perfil?.rol === 'beta') return true

  const { data, error } = await supabase
    .from('oposicion_subscriptions')
    .select('status')
    .eq('user_id', session.user.id)
    .eq('oposicion_slug', slug)
    .in('status', ['active', 'past_due'])
    .maybeSingle()

  if (error) {
    console.error('[tieneAccesoOposicion]', error.message)
    return false
  }
  return data != null
}

export async function iniciarCheckout(slug: string): Promise<void> {
  if (!supabase) return
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return

  const base = import.meta.env.VITE_FUNCTIONS_URL || '/.netlify/functions'
  const res = await fetch(`${base}/stripe-checkout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ oposicion_slug: slug }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.url) throw new Error(json.error || 'No se pudo abrir el pago')
  window.location.href = json.url
}

/** Oposiciones con una suscripción de pago viva, también impagada o en pausa (las cuentas beta no tienen cobro que cancelar). */
export async function suscripcionesDePago(): Promise<string[]> {
  if (!supabase) return []
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) return []
  const { data, error } = await supabase
    .from('oposicion_subscriptions')
    .select('oposicion_slug, stripe_subscription_id')
    .eq('user_id', session.user.id)
    .in('status', ['active', 'past_due', 'inactive'])
  if (error) throw new Error(error.message)
  return data.filter(s => s.stripe_subscription_id).map(s => s.oposicion_slug as string)
}

/** Lleva al portal de Stripe para cancelar la suscripción a esa oposición. Lanza si no se puede abrir. */
export async function abrirPortalSuscripcion(slug: string): Promise<void> {
  const { data: { session } } = await supabase!.auth.getSession()
  if (!session) throw new Error('No hay sesión activa')
  const base = import.meta.env.VITE_FUNCTIONS_URL || '/.netlify/functions'
  const res = await fetch(`${base}/stripe-portal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ oposicion_slug: slug }),
  })
  const json = await res.json()
  if (!res.ok || !json.url) throw new Error(json.error ?? 'Respuesta sin URL')
  window.location.href = json.url
}

export async function crearPerfil(oposiciones: string[]): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase no configurado' }
  const { data: { session } } = await supabase.auth.getSession()
  const user = session?.user
  if (!user) return { error: 'No hay sesión activa' }

  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    email: user.email ?? '',
    oposiciones,
  })

  if (error) console.error('[crearPerfil] Supabase error:', error)
  return { error: error ? error.message : null }
}

