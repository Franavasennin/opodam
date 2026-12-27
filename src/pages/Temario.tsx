import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useProgress } from '../hooks/useProgress'
import { obtenerTopics } from '../data/topics'
import { estadoDominio, diasEntre, type EstadoDominio } from '../services/dominio'
import { temasQueMencionan } from '../services/retrieval'
const CHIP: Record<Exclude<EstadoDominio, 'nuevo'>, { texto: string; punto: string; color: string; bg: string }> = {
  dominado: { texto: 'Dominado', punto: 'var(--ok)', color: 'var(--accent)', bg: 'var(--accent-soft)' },
  riesgo:   { texto: 'En riesgo', punto: 'var(--gold)', color: 'var(--gold)', bg: 'color-mix(in srgb, var(--gold) 14%, transparent)' },
  olvidado: { texto: 'Repasar', punto: 'var(--err)', color: 'var(--warn)', bg: 'color-mix(in srgb, var(--warn) 14%, transparent)' },
}

const DOMINIOS_POR_SLUG: Record<string, Record<string, { nombre: string; peso: number }>> = {
  'security-plus': {
    '1': { nombre: '1. Conceptos generales de seguridad', peso: 12 },
    '2': { nombre: '2. Amenazas, vulnerabilidades y mitigaciones', peso: 22 },
    '3': { nombre: '3. Arquitectura de seguridad', peso: 18 },
    '4': { nombre: '4. Operaciones de seguridad', peso: 28 },
    '5': { nombre: '5. Gestión y supervisión del programa', peso: 20 },
  },
  'aws-security': {
    '1': { nombre: '1. Detección', peso: 16 },
    '2': { nombre: '2. Respuesta a incidentes', peso: 14 },
    '3': { nombre: '3. Seguridad de la infraestructura', peso: 18 },
    '4': { nombre: '4. Gestión de identidades y accesos (IAM)', peso: 20 },
    '5': { nombre: '5. Protección de datos', peso: 18 },
    '6': { nombre: '6. Fundamentos de seguridad y gobernanza', peso: 14 },
  },
}

const nTemas = (n: number) => `${n} ${n === 1 ? 'tema' : 'temas'}`

export function Temario() {
  const { progreso } = useProgress()
  const navigate = useNavigate()
  const { slug } = useParams<{ slug: string }>()
  const { TEMAS_META } = obtenerTopics(slug ?? 'cgpc')
  const [busqueda, setBusqueda] = useState('')
  const [enContenido, setEnContenido] = useState<{ q: string; ids: number[] }>({ q: '', ids: [] })

  const q = busqueda.trim().toLowerCase()
  // El índice de texto solo se descarga si se busca una palabra (3+ letras).
  useEffect(() => {
    if (!slug || q.length < 3) return
    let vivo = true
    const espera = setTimeout(() => {
      temasQueMencionan(slug, q).then(ids => { if (vivo) setEnContenido({ q, ids }) })
    }, 250)
    return () => { vivo = false; clearTimeout(espera) }
  }, [slug, q])

  const idsContenido = enContenido.q === q ? enContenido.ids : []
  const porTitulo = (t: typeof TEMAS_META[number]) => t.titulo.toLowerCase().includes(q) || String(t.id).includes(q)
  const filtrados = q
    ? TEMAS_META.filter(t => porTitulo(t) || idsContenido.includes(t.id))
    : TEMAS_META

  const dominiosCert = slug ? DOMINIOS_POR_SLUG[slug] : undefined
  // 'general' y 'especifico' tienen nombre fijo; otras oposiciones ponen el del bloque.
  const bloques = [...new Set(filtrados.map(t => t.bloque))]
  const NOMBRES: Record<string, string> = { general: 'Bloque general', especifico: 'Bloque específico' }

  function renderTema(meta: typeof TEMAS_META[number]) {
    const p = progreso.temas[String(meta.id)]
    const vueltas = p?.vueltas ?? 0
    const aciertos = p?.porcentajeAciertos ?? 0
    const estado = estadoDominio(p)
    const chip = estado === 'nuevo' ? null : CHIP[estado]
    return (
      <button
        key={meta.id}
        onClick={() => navigate(`/oposicion/${slug}/temario/${meta.id}`)}
        className="card"
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 14, padding: '13px 14px',
          textAlign: 'left', cursor: 'pointer', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14,
        }}
      >
        <span className="num-display" style={{
          width: 38, height: 38, borderRadius: 10, background: 'var(--surface-2)',
          border: '1px solid var(--border-soft)', color: 'var(--ink-soft)', fontSize: 18,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>{meta.id}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: 'var(--ink)', letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{meta.titulo}</p>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--mute)' }}>
            {p?.ultimaRevision
              ? (() => { const d = diasEntre(p.ultimaRevision); return d === 0 ? 'Revisado hoy' : `Hace ${d} día${d === 1 ? '' : 's'}` })()
              : 'Sin estudiar'}
            {aciertos > 0 && ` · ${aciertos}% acierto`}
            {q && !porTitulo(meta) && ' · aparece en el contenido'}
          </p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
          {chip
            ? <span style={{ fontSize: 12, fontWeight: 600, color: chip.color, background: chip.bg, borderRadius: 999, padding: '3px 9px', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 6 }}><span aria-hidden style={{ width: 10, height: 10, borderRadius: '50%', background: chip.punto }} />{chip.texto}</span>
            : aciertos > 0
              ? <span className="num-display" style={{ fontSize: 15, color: 'var(--accent)' }}>{aciertos}<span style={{ fontSize: 12 }}>%</span></span>
              : <span style={{ color: 'var(--mute)', fontSize: 16 }}>›</span>}
          {vueltas > 0 && <span className="eyebrow" style={{ letterSpacing: '0.04em' }}>×{vueltas}</span>}
        </div>
      </button>
    )
  }

  return (
    <div className="min-h-screen fade-up" style={{ background: 'var(--bg)' }}>
      <header
        className="sticky top-0 z-10 flex items-center gap-3 px-4"
        style={{ height: 52, borderBottom: '1px solid var(--border-soft)', background: 'color-mix(in srgb, var(--bg) 88%, transparent)', backdropFilter: 'blur(12px)' }}
      >
        <button onClick={() => navigate(`/oposicion/${slug}`)} style={{ background: 'none', border: 0, minHeight: 44, minWidth: 44, cursor: 'pointer', color: 'var(--ink)', fontSize: 16 }}>←</button>
        <span style={{ fontWeight: 600, fontSize: 14, letterSpacing: '-0.01em' }}>Temario</span>
        <span className="num-display" style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--mute)' }}>{filtrados.length}/{TEMAS_META.length}</span>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-4 pb-12" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <input
          type="search"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por título, número o contenido…"
          aria-label="Buscar en el temario"
          style={{ width: '100%', padding: '10px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5 }}
        />

        {dominiosCert ? (
          Object.entries(dominiosCert).map(([num, info]) => {
            const temas = filtrados.filter(t => t.titulo.startsWith(`${num}.`))
            if (!temas.length) return null
            return (
              <section key={num}>
                <div className="flex items-baseline justify-between gap-2 px-1 mb-3">
                  <h2 className="display" style={{ margin: 0, fontSize: 20, letterSpacing: '-0.01em' }}>{info.nombre}</h2>
                  <span className="pill" style={{ fontSize: 11.5, flexShrink: 0 }}>{info.peso}% examen · {nTemas(temas.length)}</span>
                </div>
                <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{temas.map(renderTema)}</div>
              </section>
            )
          })
        ) : (
          bloques.map(bloque => {
            const temas = filtrados.filter(t => t.bloque === bloque)
            return (
              <section key={bloque}>
                <div className="flex items-baseline justify-between px-1 mb-3">
                  <h2 className="display" style={{ margin: 0, fontSize: 22, letterSpacing: '-0.01em' }}>{NOMBRES[bloque] ?? bloque}</h2>
                  <span className="eyebrow">{nTemas(temas.length)}</span>
                </div>
                <div className="stagger" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{temas.map(renderTema)}</div>
              </section>
            )
          })
        )}

        {filtrados.length === 0 && (
          <p style={{ textAlign: 'center', fontSize: 13.5, color: 'var(--mute)', padding: '24px 0' }}>
            No hay temas que coincidan con «{busqueda}».
          </p>
        )}
      </div>
    </div>
  )
}
