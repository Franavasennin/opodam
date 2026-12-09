// src/pages/auth/AuthCallback.tsx
// Ruta de destino del magic link y del login con Google. Supabase procesa el token del hash aquí,
// sin que React Router lo elimine con un redirect previo.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../services/supabase'
import { getOposicionesLocales } from '../../services/storage'
import type { Session } from '@supabase/supabase-js'

/** Si Supabase/Google devolvió un error en la URL (#error=... o ?error=...), lo extrae. */
function errorDeLaUrl(): string | null {
  if (typeof window === 'undefined') return null
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const query = new URLSearchParams(window.location.search)
  const hay = hash.get('error') ?? query.get('error')
  if (!hay) return null
  return hash.get('error_description') ?? query.get('error_description') ?? hay
}

export default function AuthCallback() {
  const navigate = useNavigate()
  const [fallo, setFallo] = useState<string | null>(() => errorDeLaUrl())

  useEffect(() => {
    // Con error en la URL no hay sesión que esperar: mostramos el mensaje en vez de redirigir en silencio.
    if (fallo) return

    if (!supabase) {
      navigate('/onboarding/email', { replace: true })
      return
    }

    let procesado = false

    async function procesarSesion(session: Session | null) {
      if (procesado || !session?.user) return
      procesado = true

      try {
        // Consulta directa al perfil usando session.user.id — evita getUser() al servidor
        const { data } = await supabase!
          .from('profiles')
          .select('oposiciones')
          .eq('id', session.user.id)
          .single()

        const tieneRemoto = data && (data.oposiciones as string[]).length > 0
        if (tieneRemoto) {
          navigate('/mis-oposiciones', { replace: true })
          return
        }
      } catch {
        // profiles table puede no existir aún — usamos fallback local
      }

      // Fallback: si hay oposiciones guardadas localmente, ir directamente a la app
      const locales = getOposicionesLocales()
      navigate(
        locales.length > 0 ? '/mis-oposiciones' : '/onboarding/oposicion',
        { replace: true }
      )
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        await procesarSesion(session)
      }
    )

    // Si en 10 segundos no hay sesión, avisamos con un mensaje y un botón para reintentar
    const timeout = setTimeout(
      () => { if (!procesado) setFallo('No se pudo verificar la sesión. Puede ser un fallo temporal del servicio.') },
      10000
    )

    return () => { subscription.unsubscribe(); clearTimeout(timeout) }
  }, [navigate, fallo])

  if (fallo) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--bg)' }}>
        <div role="alert" style={{ maxWidth: 360, textAlign: 'center' }}>
          <h1 className="display" style={{ margin: '0 0 8px', fontSize: 22, color: 'var(--ink)' }}>No pudimos iniciar tu sesión</h1>
          <p style={{ margin: '0 0 6px', fontSize: 14, color: 'var(--ink-soft)' }}>
            Espera un minuto y vuelve a intentarlo. Si sigue fallando, prueba con tu correo.
          </p>
          <p style={{ margin: '0 0 18px', fontSize: 12, color: 'var(--mute)', overflowWrap: 'anywhere' }}>{fallo}</p>
          <button
            onClick={() => navigate('/onboarding/email', { replace: true })}
            className="btn-editorial btn-acc"
            style={{ width: '100%', minHeight: 44 }}
          >
            Volver a entrar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
      <p style={{ color: 'var(--mute)', fontSize: 14 }}>Verificando sesión…</p>
    </div>
  )
}
