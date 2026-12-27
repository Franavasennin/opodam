import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/ui/Icon'
import { TextoTutor } from '../components/tutor/TextoTutor'
import { useNavigate, useParams } from 'react-router-dom'
import { OPOSICIONES } from '../data/oposiciones'
import { obtenerTopics } from '../data/topics'
import { buscar } from '../services/retrieval'
import { preguntarTutor, type MensajeTutor, type ContextoTema } from '../services/tutor'
import { cargarHistorialGlobal, guardarHistorialGlobal } from '../services/tutorHistorial'
import { generarTestDuda, generarFlashcardsDuda, type FlashcardGenerada } from '../services/practica'
import { MotorTest, type PreguntaTest } from '../components/test/MotorTest'
import { tituloCorto, MAX_MENSAJE } from '../services/formato'
import { useProgress } from '../hooks/useProgress'
import { construirPerfilAlumno } from '../services/perfilAlumno'
import { preguntasEnCuaderno } from '../services/errores'
import { getPreguntaCorrecta } from '../types'

const topbar: React.CSSProperties = {
  height: 52, borderBottom: '1px solid var(--border-soft)',
  background: 'color-mix(in srgb, var(--bg) 88%, transparent)', backdropFilter: 'blur(12px)',
}

interface Fuente { temaId: number; titulo: string }
interface Msg { role: 'user' | 'assistant'; content: string; fuentes?: Fuente[] }

interface ContextoExtra { secciones: Array<{ titulo: string; contenido: string }>; temaId?: number }

export default function TutorGlobal() {
  const navigate = useNavigate()
  const { slug } = useParams<{ slug: string }>()
  const oposicion = OPOSICIONES.find(op => op.slug === slug)
  const nombre = oposicion?.nombre ?? 'tu oposición'
  const { cargarTema, TEMAS_META } = obtenerTopics(slug ?? 'cgpc')
  const { progreso } = useProgress()

  const [temaFiltro, setTemaFiltro] = useState<number>(0) // 0 = todo el temario
  const [mensajes, setMensajes] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ultimoFallo, setUltimoFallo] = useState<{ texto: string; extra?: ContextoExtra } | null>(null)
  const finRef = useRef<HTMLDivElement | null>(null)

  const [ultimaDuda, setUltimaDuda] = useState('')
  const [ultimoContexto, setUltimoContexto] = useState('')
  const [accionCargando, setAccionCargando] = useState<null | 'test' | 'flashcards' | 'resumen'>(null)
  const [testPreguntas, setTestPreguntas] = useState<PreguntaTest[] | null>(null)
  const [flashcards, setFlashcards] = useState<FlashcardGenerada[] | null>(null)

  useEffect(() => { finRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [mensajes, cargando])

  useEffect(() => {
    if (!slug) return
    cargarHistorialGlobal(slug).then(hist => {
      if (hist.length) setMensajes(hist.map(m => ({ role: m.role, content: m.content })))
    })
  }, [slug])

  async function enviarTexto(textoInput: string, contextoExtra?: ContextoExtra, base: Msg[] = mensajes) {
    const texto = textoInput.trim()
    if (!texto || cargando || !slug) return
    setError(null)
    setUltimoFallo(null)
    const previos: Msg[] = [...base, { role: 'user', content: texto }]
    setMensajes(previos)
    setInput('')
    setCargando(true)

    let seccionesCtx: Array<{ titulo: string; contenido: string }> = contextoExtra?.secciones ?? []
    const fuentes: Fuente[] = []

    if (temaFiltro > 0) {
      const tema = await cargarTema(temaFiltro).catch(() => null)
      if (tema) {
        fuentes.push({ temaId: tema.id, titulo: tituloCorto(tema.titulo) })
        seccionesCtx = [
          ...seccionesCtx,
          ...(tema.secciones ?? []).map(s => ({
            titulo: s.titulo || `Tema ${tema.id} · ${tituloCorto(tema.titulo)}`,
            contenido: s.contenido,
          })),
        ]
      }
    } else {
      // 1) Recuperar fragmentos relevantes de TODA la oposición
      const hits = await buscar(slug, texto, 6)
      for (const h of hits) {
        if (!fuentes.some(f => f.temaId === h.temaId)) fuentes.push({ temaId: h.temaId, titulo: tituloCorto(h.titulo) })
      }
      if (hits.length > 0) {
        seccionesCtx = [
          ...seccionesCtx,
          ...hits.map(h => ({ titulo: `Tema ${h.temaId} · ${tituloCorto(h.titulo)}`, contenido: h.texto })),
        ]
      } else if (seccionesCtx.length === 0 && TEMAS_META.length > 0) {
        // Fallback si el índice de búsqueda no está disponible: cargar hasta 3 temas
        const muestra = TEMAS_META.slice(0, 3)
        const cargados = await Promise.all(muestra.map(m => cargarTema(m.id).catch(() => null)))
        for (const t of cargados) {
          if (!t) continue
          fuentes.push({ temaId: t.id, titulo: tituloCorto(t.titulo) })
          const contenido = (t.secciones ?? []).map(s => s.contenido).join('\n\n').slice(0, 4000)
          if (contenido) seccionesCtx.push({ titulo: `Tema ${t.id} · ${tituloCorto(t.titulo)}`, contenido })
        }
      }
    }

    const contextoTexto = seccionesCtx.map(s => `${s.titulo}\n${s.contenido}`).join('\n\n')
    setUltimaDuda(texto)
    setUltimoContexto(contextoTexto)

    const perfilAlumno = construirPerfilAlumno(progreso, TEMAS_META)
    const contexto: ContextoTema = {
      oposicion: slug,
      temaId: contextoExtra?.temaId ?? temaFiltro,
      titulo: temaFiltro > 0
        ? `Tema ${temaFiltro} · ${tituloCorto(TEMAS_META.find(m => m.id === temaFiltro)?.titulo ?? nombre)}`
        : `Tutor de ${nombre}`,
      secciones: seccionesCtx,
      flashcards: [],
      preguntas: [],
      perfilAlumno,
    }
    const historial: MensajeTutor[] = previos.map(m => ({ role: m.role, content: m.content }))
    const { content, error: err } = await preguntarTutor(historial, contexto)
    setCargando(false)
    if (err || !content) {
      setUltimoFallo({ texto, extra: contextoExtra })
      const detalle = err && !err.startsWith('HTTP') ? ` (${err})` : ''
      setError(`No se pudo contactar con el tutor${detalle}. Comprueba tu conexión o inténtalo de nuevo.`)
      return
    }
    const nuevos: Msg[] = [...previos, { role: 'assistant', content, fuentes }]
    setMensajes(nuevos)
    if (slug) guardarHistorialGlobal(slug, nuevos.map(m => ({ role: m.role, content: m.content })))
  }

  const enviar = () => enviarTexto(input)

  async function explicarUltimoError() {
    const errores = preguntasEnCuaderno()
    if (errores.length > 0) {
      const primero = errores[0]
      const tema = await cargarTema(primero.temaId).catch(() => null)
      const preg = tema?.preguntas.find(p => p.id === primero.id)
      if (preg && tema) {
        const correcta = preg.opciones[getPreguntaCorrecta(preg)] ?? ''
        await enviarTexto(
          `Explícame mi error en esta pregunta del Tema ${tema.id} (${tituloCorto(tema.titulo)}): "${preg.enunciado}". La respuesta correcta es "${correcta}". ¿Por qué es esa y cuál es la trampa habitual?`,
          {
            temaId: tema.id,
            secciones: [{
              titulo: `Pregunta fallada · Tema ${tema.id}`,
              contenido: `Enunciado: ${preg.enunciado}\nCorrecta: ${correcta}\nExplicación: ${preg.explicacion}\n\n${(tema.secciones ?? []).map(s => s.contenido).join('\n').slice(0, 4000)}`,
            }],
          }
        )
        return
      }
    }
    const temaObj = temaFiltro > 0 ? TEMAS_META.find(m => m.id === temaFiltro) : TEMAS_META[0]
    await enviarTexto(`Explícame los errores más frecuentes y las trampas de examen en ${temaObj ? tituloCorto(temaObj.titulo) : nombre}.`)
  }

  async function accionTest() {
    if (!ultimaDuda || accionCargando) return
    setAccionCargando('test'); setError(null)
    const { preguntas, error: err } = await generarTestDuda(ultimaDuda, ultimoContexto)
    setAccionCargando(null)
    if (err || !preguntas.length) { setError('No se pudo generar, inténtalo de nuevo.'); return }
    setTestPreguntas(preguntas)
  }
  async function accionFlashcards() {
    if (!ultimaDuda || accionCargando) return
    setAccionCargando('flashcards'); setError(null)
    const { flashcards: fc, error: err } = await generarFlashcardsDuda(ultimaDuda, ultimoContexto)
    setAccionCargando(null)
    if (err || !fc.length) { setError('No se pudo generar, inténtalo de nuevo.'); return }
    setFlashcards(fc)
  }
  async function accionResumen() {
    if (accionCargando || cargando) return
    setAccionCargando('resumen'); setError(null)
    const historial: MensajeTutor[] = [
      ...mensajes.map(m => ({ role: m.role, content: m.content })),
      { role: 'user', content: 'Resume tu última respuesta en 3-4 puntos clave, en formato lista.' },
    ]
    const contexto: ContextoTema = {
      oposicion: slug!,
      temaId: 0,
      titulo: `Tutor de ${nombre}`,
      secciones: [],
      flashcards: [],
      preguntas: [],
    }
    const { content, error: err } = await preguntarTutor(historial, contexto)
    setAccionCargando(null)
    if (err || !content) { setError('No se pudo generar el resumen.'); return }
    setMensajes(prev => [...prev, { role: 'assistant', content }])
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() }
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
      <header className="sticky top-0 z-10 flex items-center gap-3 px-4" style={topbar}>
        <button onClick={() => navigate(`/oposicion/${slug}`)} style={{ background: 'none', border: 0, minHeight: 44, minWidth: 44, cursor: 'pointer', color: 'var(--ink)', fontSize: 16 }}>←</button>
        <span style={{ fontWeight: 600, fontSize: 14, letterSpacing: '-0.01em' }}>Tutor</span>
        <span className="num-display" style={{ fontSize: 12, color: 'var(--mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>· {nombre}</span>
        <select
          aria-label="Contexto del tema"
          value={temaFiltro}
          onChange={e => setTemaFiltro(Number(e.target.value))}
          style={{ maxWidth: 190, fontSize: 12, padding: '6px 10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--ink)' }}
        >
          <option value={0}>Todo el temario</option>
          {TEMAS_META.map(m => (
            <option key={m.id} value={m.id}>T{m.id} · {tituloCorto(m.titulo).slice(0, 28)}</option>
          ))}
        </select>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-2xl mx-auto" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {mensajes.length === 0 && !cargando && (
            <div className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
              <p style={{ margin: '0 0 4px', fontSize: 13.5, fontWeight: 600, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 6 }}>Hola, soy tu tutor <Icon nombre="tutor" size={16} /></p>
              <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--mute)', lineHeight: 1.5 }}>
                Pregúntame cualquier duda de <strong>{temaFiltro > 0 ? `Tema ${temaFiltro}` : 'todo el temario'}</strong> de {nombre}. Busco la respuesta en los temas y te digo de cuál sale.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={explicarUltimoError}
                  disabled={cargando}
                  className="tactile-press"
                  style={{ fontSize: 12.5, fontWeight: 600, padding: '7px 12px', borderRadius: 999, cursor: 'pointer', background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
                >
                  Explícame mi error
                </button>
                <button
                  type="button"
                  onClick={() => enviarTexto(`Ponme 3 preguntas tipo examen sobre ${temaFiltro > 0 ? `el Tema ${temaFiltro}` : nombre} y corrígeme.`)}
                  disabled={cargando}
                  className="tactile-press"
                  style={{ fontSize: 12.5, fontWeight: 600, padding: '7px 12px', borderRadius: 999, cursor: 'pointer', background: 'var(--bg)', color: 'var(--ink-soft)', border: '1px solid var(--border)' }}
                >
                  3 preguntas tipo examen
                </button>
                <button
                  type="button"
                  onClick={() => enviarTexto(`Resume los conceptos clave y trampas habituales ${temaFiltro > 0 ? `del Tema ${temaFiltro}` : `de ${nombre}`}.`)}
                  disabled={cargando}
                  className="tactile-press"
                  style={{ fontSize: 12.5, fontWeight: 600, padding: '7px 12px', borderRadius: 999, cursor: 'pointer', background: 'var(--bg)', color: 'var(--ink-soft)', border: '1px solid var(--border)' }}
                >
                  Puntos clave y trampas
                </button>
              </div>
            </div>
          )}
          {mensajes.map((m, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
              <div style={m.role === 'user'
                ? { maxWidth: '85%', borderRadius: 16, background: 'var(--accent)', color: 'var(--accent-ink)', padding: '10px 14px', fontSize: 13.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.45 }
                : { maxWidth: '85%', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink-soft)', padding: '10px 14px', fontSize: 13.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.45 }}>
                {m.role === 'assistant' ? <TextoTutor texto={m.content} /> : m.content}
              </div>
              {m.fuentes && m.fuentes.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6, maxWidth: '85%' }}>
                  {m.fuentes.map(f => (
                    <button key={f.temaId} onClick={() => navigate(`/oposicion/${slug}/temario/${f.temaId}`)}
                      style={{ fontSize: 12, padding: '3px 9px', borderRadius: 999, cursor: 'pointer', background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--border-soft)' }}>
                      Tema {f.temaId}
                    </button>
                  ))}
                </div>
              )}
              {m.role === 'assistant' && i === mensajes.length - 1 && !cargando && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  <button onClick={accionTest} disabled={accionCargando !== null}
                    style={{ fontSize: 12, padding: '5px 11px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)' }}>
                    {accionCargando === 'test' ? 'Generando…' : <><Icon nombre="tests" size={14} /> Ponérmelo a prueba</>}
                  </button>
                  <button onClick={accionFlashcards} disabled={accionCargando !== null}
                    style={{ fontSize: 12, padding: '5px 11px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)' }}>
                    {accionCargando === 'flashcards' ? 'Generando…' : <><Icon nombre="flashcards" size={14} /> Crear flashcards</>}
                  </button>
                  <button onClick={accionResumen} disabled={accionCargando !== null}
                    style={{ fontSize: 12, padding: '5px 11px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--border)' }}>
                    {accionCargando === 'resumen' ? 'Generando…' : <><Icon nombre="procoach" size={14} /> Resúmemelo</>}
                  </button>
                </div>
              )}
            </div>
          ))}
          {cargando && <div style={{ marginRight: 'auto', borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--border)', padding: '10px 14px', fontSize: 13.5, color: 'var(--mute)' }}>El tutor está buscando en el temario…</div>}
          {error && (
            <div className="rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}>
              <span>{error}</span>
              {ultimoFallo && (
                <button
                  type="button"
                  onClick={() => enviarTexto(ultimoFallo.texto, ultimoFallo.extra, mensajes.slice(0, -1))}
                  style={{ fontWeight: 700, textDecoration: 'underline', background: 'none', border: 0, color: 'inherit', cursor: 'pointer', flexShrink: 0 }}
                >
                  Reintentar
                </button>
              )}
            </div>
          )}
          <div ref={finRef} />
        </div>
      </main>

      <footer className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" style={{ background: 'var(--surface)', borderTop: '1px solid var(--border)' }}>
        <div className="max-w-2xl mx-auto flex items-end gap-2">
          <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown}
            placeholder="Tu duda del temario… (Enter para enviar)" rows={2} maxLength={MAX_MENSAJE}
            style={{ flex: 1, resize: 'none', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--ink)', padding: '8px 12px', fontSize: 13.5 }} />
          <button onClick={enviar} disabled={cargando || !input.trim()} className="btn-editorial btn-acc"
            style={{ paddingLeft: 18, paddingRight: 18, opacity: cargando || !input.trim() ? 0.4 : 1 }}>Enviar</button>
        </div>
      </footer>
      {testPreguntas && (
        <div onClick={() => setTestPreguntas(null)} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} className="card" style={{ maxWidth: 640, width: '100%', marginTop: 24, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 14 }}>Ponte a prueba</strong>
              <button onClick={() => setTestPreguntas(null)} style={{ background: 'none', border: 0, minHeight: 44, minWidth: 44, cursor: 'pointer', fontSize: 18, color: 'var(--mute)' }}>✕</button>
            </div>
            <MotorTest preguntas={testPreguntas} titulo="Mini-test del tutor" />
          </div>
        </div>
      )}
      {flashcards && (
        <div onClick={() => setFlashcards(null)} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: 16 }}>
          <div onClick={e => e.stopPropagation()} className="card" style={{ maxWidth: 520, width: '100%', marginTop: 24, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 14 }}>Flashcards de la duda</strong>
              <button onClick={() => setFlashcards(null)} style={{ background: 'none', border: 0, minHeight: 44, minWidth: 44, cursor: 'pointer', fontSize: 18, color: 'var(--mute)' }}>✕</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {flashcards.map((f, i) => (
                <details key={i} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', background: 'var(--bg)' }}>
                  <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>{f.pregunta}</summary>
                  <p style={{ margin: '8px 0 0', fontSize: 12.5, color: 'var(--ink-soft)', lineHeight: 1.5 }}>{f.respuesta}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
