import { useState, useEffect, useRef } from 'react'
import { Icon } from '../components/ui/Icon'
import { useNavigate, useParams } from 'react-router-dom'
import { calcularPuntuacionTest } from '../services/progress'
import { registrarLote, contarErrores, preguntasEnCuaderno } from '../services/errores'
import { getPenalizacion, describirPenalizacion, consejoEstrategia } from '../services/nota'
import { OPOSICIONES } from '../data/oposiciones'
import { obtenerTopics } from '../data/topics'
import type { Pregunta } from '../types'
import { getPreguntaCorrecta } from '../types'
import { FluidCounter } from '../components/ui/FluidCounter'
import { nota, plural } from '../services/formato'
import { dispararConfetiOposicion } from '../components/ui/ConfettiBurst'
import { toast } from '../stores/toast'

type PreguntaExt = Pregunta & { temaId: number; dominio?: string }
type ModoSimulacro = 'completo' | 'medio' | 'corto' | 'errores'

function barajar<T>(a: T[]): T[] { return [...a].sort(() => Math.random() - 0.5) }

const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F']

const topbar: React.CSSProperties = {
  height: 52, borderBottom: '1px solid var(--border-soft)',
  background: 'color-mix(in srgb, var(--bg) 88%, transparent)', backdropFilter: 'blur(12px)',
}

export function Simulacro() {
  const navigate = useNavigate()
  const { slug } = useParams<{ slug: string }>()
  const oposicion = OPOSICIONES.find(o => o.slug === slug)
  const simCfg = oposicion?.simulacro
  const { cargarTema, TEMAS_META } = obtenerTopics(slug ?? 'cgpc')
  const pen = getPenalizacion(slug ?? 'cgpc')

  const maxCompleto = simCfg?.preguntas ?? 60
  const minsCompleto = simCfg?.duracionMinutos ?? 120

  const [todasPreguntas, setTodasPreguntas] = useState<PreguntaExt[]>([])
  const [modo, setModo] = useState<ModoSimulacro>('completo')
  const [preguntas, setPreguntas] = useState<PreguntaExt[]>([])
  const [respuestas, setRespuestas] = useState<(number | null)[]>([])
  const [marcadas, setMarcadas] = useState<boolean[]>([])
  const [indice, setIndice] = useState(0)
  const [tiempo, setTiempo] = useState(minsCompleto * 60)
  const [iniciado, setIniciado] = useState(false)
  const [terminado, setTerminado] = useState(false)
  const [cargando, setCargando] = useState(true)
  const intervalo = useRef<ReturnType<typeof setInterval> | undefined>(undefined)

  const nErroresCuaderno = contarErrores()

  useEffect(() => {
    async function cargar() {
      const todas: PreguntaExt[] = []
      const resultados = await Promise.all(
        TEMAS_META.map(m => cargarTema(m.id).then(tema => ({ m, tema })).catch(() => null))
      )
      for (const r of resultados) {
        if (!r) continue
        const dom = r.m.titulo.match(/^(\d+)\./)?.[1] ? `Dominio ${r.m.titulo.match(/^(\d+)\./)![1]}` : r.m.bloque
        r.tema.preguntas.forEach(p => todas.push({ ...p, temaId: r.m.id, dominio: dom }))
      }
      setTodasPreguntas(todas)
      setCargando(false)
    }
    cargar()
    return () => clearInterval(intervalo.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function prepararYComenzar(modoElegido: ModoSimulacro) {
    let pool: PreguntaExt[] = []
    let durMins = minsCompleto
    if (modoElegido === 'errores') {
      const idsErr = new Set(preguntasEnCuaderno().map(e => e.id))
      pool = barajar(todasPreguntas.filter(p => idsErr.has(p.id))).slice(0, 25)
      durMins = Math.max(10, pool.length)
    } else if (modoElegido === 'corto') {
      pool = barajar(todasPreguntas).slice(0, 10)
      durMins = 10
    } else if (modoElegido === 'medio') {
      pool = barajar(todasPreguntas).slice(0, 25)
      durMins = 25
    } else {
      pool = barajar(todasPreguntas).slice(0, maxCompleto)
      durMins = minsCompleto
    }
    if (pool.length === 0) {
      toast.error('No hay preguntas disponibles para este modo.')
      return
    }
    setModo(modoElegido)
    setPreguntas(pool)
    setRespuestas(new Array(pool.length).fill(null))
    setMarcadas(new Array(pool.length).fill(false))
    setIndice(0)
    setTiempo(durMins * 60)
    setTerminado(false)
    setIniciado(true)
    clearInterval(intervalo.current)
    intervalo.current = setInterval(() => {
      setTiempo(t => {
        if (t <= 1) { clearInterval(intervalo.current); setTerminado(true); return 0 }
        return t - 1
      })
    }, 1000)
  }

  // Al terminar, registra los fallos del simulacro en el cuaderno de errores (una vez).
  useEffect(() => {
    if (!terminado || !preguntas.length) return
    registrarLote(
      preguntas
        .map((p, i) => ({ p, resp: respuestas[i] }))
        .filter(x => x.resp !== null && x.resp !== undefined)
        .map(({ p, resp }) => ({ id: p.id, temaId: p.temaId, acierto: resp === getPreguntaCorrecta(p) }))
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminado])

  function terminar() {
    clearInterval(intervalo.current)
    setTerminado(true)
    const aciertos = respuestas.filter((r, i) => preguntas[i] && r === getPreguntaCorrecta(preguntas[i])).length
    const errores  = respuestas.filter((r, i) => r !== null && preguntas[i] && r !== getPreguntaCorrecta(preguntas[i])).length
    const punt = calcularPuntuacionTest(aciertos, errores, preguntas.length, pen)
    const aprobado = simCfg
      ? Math.round((punt / 10) * simCfg.escalaMax) >= simCfg.notaAprobado
      : punt >= 5
    if (aprobado) {
      dispararConfetiOposicion()
      toast.success(`¡Aprobado! Has obtenido ${simCfg ? `${Math.round((punt / 10) * simCfg.escalaMax)}/${simCfg.escalaMax}` : nota(punt)}`)
    } else {
      toast.error(`Simulacro completado (${simCfg ? `${Math.round((punt / 10) * simCfg.escalaMax)}/${simCfg.escalaMax}` : nota(punt)}). ¡A repasar los fallos!`)
    }
  }

  if (cargando) return <div className="min-h-screen flex justify-center py-16" style={{ background: 'var(--bg)', color: 'var(--mute)' }}>Preparando simulacro…</div>

  // ── Pantalla de inicio ──
  if (!iniciado) {
    const nDisp = Math.min(maxCompleto, todasPreguntas.length)
    return (
      <div className="min-h-screen fade-up" style={{ background: 'var(--bg)' }}>
        <header className="sticky top-0 z-10 flex items-center gap-3 px-4" style={topbar}>
          <button onClick={() => navigate(`/oposicion/${slug}/tests`)} className="tactile-press" style={{ background: 'none', border: 0, minHeight: 44, minWidth: 44, cursor: 'pointer', color: 'var(--ink)', fontSize: 16 }}>←</button>
          <span style={{ fontWeight: 600, fontSize: 14, letterSpacing: '-0.01em' }}>Simulacro oficial</span>
        </header>
        <main className="max-w-2xl mx-auto px-4 pt-4 pb-12" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="hero" style={{ textAlign: 'center', padding: '28px 20px' }}>
            <div style={{ position: 'relative' }}>
              <Icon nombre="diana" size={40} />
              <h1 className="display" style={{ margin: '10px 0 8px', fontSize: 28 }}>Simulacro <span className="display-italic" style={{ color: 'var(--accent)' }}>{oposicion?.codigoCorto ?? 'completo'}</span></h1>
              <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.8)', margin: 0 }}>
                {nDisp} preguntas · {minsCompleto} min · {simCfg ? `Aprobado ${simCfg.notaAprobado}/${simCfg.escalaMax}` : 'Sobre 10'}
              </p>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.68)', margin: '6px 0 0' }}>
                {describirPenalizacion(pen)} {consejoEstrategia(pen)}
              </p>
              <button onClick={() => prepararYComenzar('completo')} className="btn-editorial btn-acc tactile-press" style={{ marginTop: 18 }}>
                Comenzar simulacro completo ({nDisp} preg.)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button onClick={() => prepararYComenzar('corto')} className="card tactile-press" style={{ textAlign: 'left', padding: 16, cursor: 'pointer', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>Sprint 10 preguntas</div>
              <div style={{ fontSize: 12, color: 'var(--mute)', marginTop: 3 }}>10 min · ideal para un descanso</div>
            </button>
            <button onClick={() => prepararYComenzar('medio')} className="card tactile-press" style={{ textAlign: 'left', padding: 16, cursor: 'pointer', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>Bloque 25 preguntas</div>
              <div style={{ fontSize: 12, color: 'var(--mute)', marginTop: 3 }}>25 min · práctica enfocada sin fatiga</div>
            </button>
          </div>

          {nErroresCuaderno > 0 && (
            <button onClick={() => prepararYComenzar('errores')} className="card tactile-press" style={{ textAlign: 'left', padding: 16, cursor: 'pointer', background: 'var(--warn-soft)', border: '1px solid var(--warn)', borderRadius: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--warn)' }}>Modo solo errores ({nErroresCuaderno} en cuaderno)</div>
              <div style={{ fontSize: 12, color: 'var(--ink-soft)', marginTop: 3 }}>Ataca únicamente las preguntas que ya fallaste</div>
            </button>
          )}

          <button onClick={() => navigate(`/oposicion/${slug}/tests`)} className="tactile-press" style={{ display: 'block', margin: '8px auto 0', background: 'none', border: 0, minHeight: 44, minWidth: 44, cursor: 'pointer', color: 'var(--mute)', fontSize: 13, textDecoration: 'underline' }}>Cancelar</button>
        </main>
      </div>
    )
  }

  // ── Resultado ──
  if (terminado) {
    const aciertos = respuestas.filter((r, i) => preguntas[i] && r === getPreguntaCorrecta(preguntas[i])).length
    const errores  = respuestas.filter((r, i) => r !== null && preguntas[i] && r !== getPreguntaCorrecta(preguntas[i])).length
    const punt = calcularPuntuacionTest(aciertos, errores, preguntas.length, pen)
    const escala = simCfg ? Math.round((punt / 10) * simCfg.escalaMax) : null

    // Desglose por dominio / bloque
    const porDom = new Map<string, { ok: number; total: number }>()
    preguntas.forEach((p, i) => {
      const d = p.dominio ?? `Tema ${p.temaId}`
      const cur = porDom.get(d) ?? { ok: 0, total: 0 }
      cur.total++
      if (respuestas[i] === getPreguntaCorrecta(p)) cur.ok++
      porDom.set(d, cur)
    })

    return (
      <div className="min-h-screen fade-up" style={{ background: 'var(--bg)' }}>
        <header className="sticky top-0 z-10 flex items-center gap-3 px-4" style={topbar}>
          <span style={{ fontWeight: 600, fontSize: 14, letterSpacing: '-0.01em' }}>Resultado del simulacro ({modo})</span>
        </header>
        <main className="max-w-2xl mx-auto px-4 pt-4 pb-12" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card specular-border" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, padding: 24, textAlign: 'center' }}>
            <div className="eyebrow" style={{ marginBottom: 6 }}>{simCfg ? `Puntuación estimada (corte ${simCfg.notaAprobado})` : 'Nota equivalente'}</div>
            <div className="num-display" style={{ fontSize: 52, color: 'var(--accent)', lineHeight: 1 }}>
              {escala !== null ? `${escala}` : <FluidCounter value={punt} decimals={2} />}
            </div>
            <div style={{ fontSize: 12, color: 'var(--mute)', marginTop: 4 }}>
              {simCfg ? `sobre ${simCfg.escalaMax} (${nota(punt)}/10)` : 'sobre 10'}
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--ink-soft)', marginTop: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon nombre="acierto" size={14} /> {plural(aciertos, 'acierto', 'aciertos')}</span> · <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon nombre="fallo" size={14} /> {plural(errores, 'error', 'errores')}</span> · <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon nombre="blanco" size={14} /> {preguntas.length - aciertos - errores} en blanco</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--mute)', marginTop: 6 }}>{describirPenalizacion(pen)}</div>
          </div>

          <div className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Revisión por dominio</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[...porDom.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([dom, st]) => {
                const pct = Math.round((st.ok / st.total) * 100)
                return (
                  <div key={dom}>
                    <div className="flex justify-between" style={{ fontSize: 12.5, marginBottom: 4 }}>
                      <span style={{ color: 'var(--ink)' }}>{dom}</span>
                      <span className="num-display" style={{ color: pct >= 75 ? 'var(--accent)' : pct >= 50 ? 'var(--gold)' : 'var(--warn)' }}>{st.ok}/{st.total} ({pct}%)</span>
                    </div>
                    <div className="bar"><div className="bar-fill" style={{ width: `${pct}%`, background: pct >= 75 ? 'var(--accent)' : pct >= 50 ? 'var(--gold)' : 'var(--warn)' }} /></div>
                  </div>
                )
              })}
            </div>
          </div>

          {errores > 0 && (
            <button onClick={() => navigate(`/oposicion/${slug}/repaso-errores`)} className="btn-editorial btn-acc tactile-press" style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Icon nombre="tirita" size={16} /> Ir al cuaderno de errores ({errores} falladas ahora)
            </button>
          )}
          <button onClick={() => navigate(`/oposicion/${slug}/estadisticas`)} className="btn-editorial btn-sec tactile-press" style={{ width: '100%' }}>Ver estadísticas</button>
          <button onClick={() => setIniciado(false)} className="btn-editorial btn-sec tactile-press" style={{ width: '100%' }}>Otro simulacro</button>
        </main>
      </div>
    )
  }

  // ── Examen en curso ──
  const mins = String(Math.floor(tiempo / 60)).padStart(2, '0')
  const segs = String(tiempo % 60).padStart(2, '0')
  const p = preguntas[indice]
  const totalMarcadas = marcadas.filter(Boolean).length

  return (
    <div className="min-h-screen fade-up" style={{ background: 'var(--bg)' }}>
      <header className="sticky top-0 z-10 flex items-center justify-between px-4" style={topbar}>
        <span className="num-display" style={{ fontSize: 13.5, color: 'var(--ink-soft)' }}>{indice + 1}/{preguntas.length}</span>
        <span className="num-display" style={{ fontWeight: 600, fontSize: 15, color: tiempo < 300 ? 'var(--warn)' : 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 5 }}><Icon nombre="tiempo" size={16} /> {mins}:{segs}</span>
        <button onClick={terminar} className="tactile-press" style={{ background: 'none', border: 0, minHeight: 44, minWidth: 44, cursor: 'pointer', color: 'var(--mute)', fontSize: 12, textDecoration: 'underline' }}>Terminar</button>
      </header>
      <main className="max-w-2xl mx-auto px-4 pt-4 pb-12 w-full">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="pill" style={{ fontSize: 11.5 }}>{p.dominio ?? `Tema ${p.temaId}`}</span>
          <button
            type="button"
            onClick={() => setMarcadas(m => { const n = [...m]; n[indice] = !n[indice]; return n })}
            className="tactile-press"
            style={{
              fontSize: 12, fontWeight: 600, padding: '5px 10px', borderRadius: 999, cursor: 'pointer',
              background: marcadas[indice] ? 'color-mix(in srgb, var(--gold) 18%, transparent)' : 'var(--surface)',
              color: marcadas[indice] ? 'var(--gold)' : 'var(--mute)',
              border: `1px solid ${marcadas[indice] ? 'var(--gold)' : 'var(--border)'}`,
            }}
          >
            {marcadas[indice] ? '★ Marcada para revisar' : '☆ Marcar para revisar'}
          </button>
        </div>

        <div className="card specular-border" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
          <p style={{ margin: '0 0 12px', fontSize: 14.5, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.4 }}>{p.enunciado}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {p.opciones.map((op, j) => {
              const sel = respuestas[indice] === j
              return (
                <button
                  key={j}
                  type="button"
                  className={`opt tactile-option ${sel ? 'is-selected' : ''}`}
                  onClick={() => setRespuestas(r => { const n = [...r]; n[indice] = j; return n })}
                >
                  <span style={{ width: 22, height: 22, flexShrink: 0, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: sel ? 'var(--accent-ink)' : 'var(--mute)', background: sel ? 'var(--accent)' : 'var(--surface)', border: `1px solid ${sel ? 'var(--accent)' : 'var(--border)'}` }}>{LETRAS[j] ?? j + 1}</span>
                  <span>{op}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          {indice > 0 && <button onClick={() => setIndice(i => i - 1)} className="btn-editorial btn-sec tactile-press" style={{ flex: 1 }}>← Anterior</button>}
          {indice < preguntas.length - 1
            ? <button onClick={() => setIndice(i => i + 1)} className="btn-editorial btn-acc tactile-press" style={{ flex: 1 }}>Siguiente →</button>
            : <button onClick={terminar} className="btn-editorial btn-acc tactile-press" style={{ flex: 1 }}>Terminar</button>
          }
        </div>
        {totalMarcadas > 0 && (
          <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 11.5, color: 'var(--mute)' }}>Revisar marcadas:</span>
            {marcadas.map((m, idx) => m ? (
              <button key={idx} type="button" onClick={() => setIndice(idx)}
                style={{ fontSize: 11.5, fontWeight: 600, padding: '3px 8px', borderRadius: 8, cursor: 'pointer', background: idx === indice ? 'var(--gold)' : 'var(--surface)', color: idx === indice ? '#fff' : 'var(--gold)', border: '1px solid var(--gold)' }}>
                #{idx + 1}
              </button>
            ) : null)}
          </div>
        )}
      </main>
    </div>
  )
}
