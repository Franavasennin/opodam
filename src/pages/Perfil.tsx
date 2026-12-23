import { useEffect, useState } from 'react'
import { exportarProgreso, importarProgreso } from '../services/storage'
import { abrirPortalSuscripcion, cerrarSesion, enviarMagicLink, suscripcionesDePago } from '../services/supabase'
import { OPOSICIONES } from '../data/oposiciones'
import { sincronizar } from '../services/sync'
import { Icon } from '../components/ui/Icon'
import { BotonTema } from '../components/ui/BotonTema'
import { useSesionStore } from '../stores/sesion'

const topbar: React.CSSProperties = {
  height: 52, borderBottom: '1px solid var(--border-soft)',
  background: 'color-mix(in srgb, var(--bg) 88%, transparent)', backdropFilter: 'blur(12px)',
}

/**
 * El aviso lleva el tipo aparte del texto: antes el emoji de estado iba dentro
 * de la propia cadena, así que el banner no podía teñirse distinto según fuese
 * error o confirmación y el lector de pantalla lo verbalizaba.
 */
type Aviso = { tipo: 'ok' | 'error' | 'info'; texto: string }

export function Perfil() {
  const usuario = useSesionStore(s => s.usuario)
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [mensaje, setMensaje] = useState<Aviso | null>(null)
  const [ultimoSync, setUltimoSync] = useState<string | null>(null)
  const [suscripciones, setSuscripciones] = useState<string[]>([])
  const [abriendo, setAbriendo] = useState<string | null>(null)

  useEffect(() => {
    if (!usuario) return
    suscripcionesDePago().then(setSuscripciones).catch(e => {
      console.error('[Perfil] suscripciones:', e)
      setMensaje({ tipo: 'error', texto: 'No se han podido cargar tus suscripciones. Recarga la página para gestionarlas.' })
    })
    // Al volver atrás desde Stripe el navegador puede restaurar la página con el botón bloqueado.
    const alVolver = () => setAbriendo(null)
    window.addEventListener('pageshow', alVolver)
    return () => window.removeEventListener('pageshow', alVolver)
  }, [usuario])

  async function handleGestionar(slug: string) {
    setAbriendo(slug)
    try {
      await abrirPortalSuscripcion(slug)
    } catch (e) {
      console.error('[Perfil] portal:', e)
      setAbriendo(null)
      setMensaje({ tipo: 'error', texto: 'No se ha podido abrir la gestión de tu suscripción. Inténtalo de nuevo en un minuto.' })
    }
  }

  async function handleMagicLink() {
    if (!email.includes('@')) { setMensaje({ tipo: 'error', texto: 'Introduce un email válido' }); return }
    setEnviando(true)
    const { error } = await enviarMagicLink(email)
    setEnviando(false)
    setMensaje(error
      ? { tipo: 'error', texto: `Error: ${error}` }
      : { tipo: 'ok', texto: 'Email enviado. Revisa tu bandeja de entrada.' })
  }

  async function handleSync() {
    setSyncing(true)
    await sincronizar()
    setUltimoSync(new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }))
    setSyncing(false)
    setMensaje({ tipo: 'ok', texto: 'Sincronizado correctamente' })
  }

  async function handleCerrarSesion() {
    // onAuthStateChange vacía el usuario del store de sesión.
    await cerrarSesion()
    setMensaje({ tipo: 'info', texto: 'Sesión cerrada.' })
  }

  function handleExportar() {
    const json = exportarProgreso()
    const blob = new Blob([json], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `opodam-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleImportar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      try {
        importarProgreso(ev.target!.result as string)
        setMensaje({ tipo: 'ok', texto: 'Progreso importado correctamente.' })
      } catch {
        setMensaje({ tipo: 'error', texto: 'Fichero inválido.' })
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const fieldStyle: React.CSSProperties = {
    flex: 1, border: '1px solid var(--border)', borderRadius: 12, background: 'var(--bg)', color: 'var(--ink)', padding: '8px 12px', fontSize: 13.5,
  }

  return (
    <div className="min-h-screen fade-up" style={{ background: 'var(--bg)' }}>
      <header className="sticky top-0 z-10 flex items-center gap-3 px-4" style={topbar}>
        <span style={{ fontWeight: 600, fontSize: 14, letterSpacing: '-0.01em' }}>Mi cuenta</span>
      </header>
      <main className="max-w-2xl mx-auto px-4 pt-4 pb-12" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <div className="eyebrow" style={{ marginBottom: 10 }}>Cuenta y datos</div>
          <h1 className="display" style={{ margin: 0, fontSize: 30, letterSpacing: '-0.015em' }}>
            Tu <span className="display-italic" style={{ color: 'var(--accent)' }}>progreso</span>, contigo.
          </h1>
        </div>

        {mensaje && (
          <div className="rounded-xl px-4 py-2" role="status" style={{
            display: 'flex', alignItems: 'center', gap: 8, fontSize: 13,
            background: mensaje.tipo === 'error' ? 'var(--warn-soft)' : 'var(--accent-soft)',
            color: mensaje.tipo === 'error' ? 'var(--warn)' : 'var(--accent)',
          }}>
            {mensaje.tipo !== 'info' && (
              <span style={{ display: 'inline-flex', flexShrink: 0 }}>
                <Icon nombre={mensaje.tipo === 'ok' ? 'acierto' : 'fallo'} size={15} />
              </span>
            )}
            <span>{mensaje.texto}</span>
          </div>
        )}

        <div className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 18 }}>
          {!usuario ? (
            <>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.5 }}>
                Sincroniza tu progreso entre dispositivos con un magic link (sin contraseña).
              </p>
              <div className="flex gap-2">
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@email.com"
                  style={fieldStyle} onKeyDown={e => e.key === 'Enter' && handleMagicLink()} />
                <button onClick={handleMagicLink} disabled={enviando} className="btn-editorial btn-acc" style={{ whiteSpace: 'nowrap', opacity: enviando ? 0.5 : 1 }}>
                  {enviando ? '…' : 'Enviar enlace'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between" style={{ gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0, fontSize: 13.5, fontWeight: 600, color: 'var(--accent)' }}><span style={{ display: 'inline-flex', flexShrink: 0 }}><Icon nombre="acierto" size={15} /></span> <span title={usuario.email} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{usuario.email}</span></p>
                  {ultimoSync && <p className="num-display" style={{ display: 'flex', alignItems: 'center', gap: 5, margin: '2px 0 0', fontSize: 12, color: 'var(--mute)' }}><Icon nombre="repetir" size={13} /> Último sync: {ultimoSync}</p>}
                </div>
                <button onClick={handleCerrarSesion} style={{ background: 'none', border: 0, minHeight: 44, minWidth: 44, flexShrink: 0, whiteSpace: 'nowrap', cursor: 'pointer', fontSize: 12, color: 'var(--mute)', textDecoration: 'underline' }}>Cerrar sesión</button>
              </div>
              <button onClick={handleSync} disabled={syncing} className="btn-editorial btn-acc" style={{ width: '100%', marginTop: 14, opacity: syncing ? 0.5 : 1 }}>
                {syncing ? 'Sincronizando…' : <><Icon nombre="repetir" size={17} /> Sincronizar ahora</>}
              </button>
            </>
          )}
        </div>

        {usuario && suscripciones.length > 0 && (
          <section aria-labelledby="titulo-suscripciones" className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 18 }}>
            <h2 id="titulo-suscripciones" className="eyebrow" style={{ margin: '0 0 4px' }}>Suscripciones</h2>
            {suscripciones.map(slug => {
              const nombre = OPOSICIONES.find(op => op.slug === slug)?.nombre ?? slug
              return (
                <div key={slug} className="flex items-center justify-between flex-wrap" style={{ gap: '4px 12px', padding: '8px 0' }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{nombre}</span>
                  <button type="button" onClick={() => handleGestionar(slug)} disabled={abriendo !== null}
                    aria-label={`Gestionar o cancelar ${nombre}`}
                    className="btn-editorial btn-sec" style={{ opacity: abriendo ? 0.5 : 1 }}>
                    {abriendo === slug ? 'Abriendo Stripe…' : 'Gestionar o cancelar'}
                  </button>
                </div>
              )
            })}
            <p style={{ fontSize: 13, color: 'var(--mute)', margin: '6px 0 0' }}>
              La baja se confirma en Stripe. Conservas el acceso hasta el final del mes pagado.
            </p>
          </section>
        )}

        <div className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 18 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Apariencia</div>
          <BotonTema />
          <p style={{ fontSize: 13, color: 'var(--mute)', marginTop: 10 }}>
            Por defecto sigue el ajuste de tu sistema; aquí puedes forzar día o noche.
          </p>
        </div>

        <div className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 18 }}>
          <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}><Icon nombre="copia" size={14} /> Copia de seguridad</div>
          <div className="flex gap-2">
            <button onClick={handleExportar} className="btn-editorial btn-sec" style={{ flex: 1 }}><Icon nombre="descargar" size={17} /> Exportar</button>
            <label className="btn-editorial btn-sec" style={{ flex: 1, textAlign: 'center', cursor: 'pointer' }}>
              <Icon nombre="subir" size={17} /> Importar
              <input type="file" accept=".json" onChange={handleImportar} className="hidden" />
            </label>
          </div>
          <p style={{ fontSize: 12, color: 'var(--mute)', marginTop: 10 }}>
            El backup incluye todo tu progreso, flashcards y resultados de exámenes.
          </p>
        </div>
      </main>
    </div>
  )
}
