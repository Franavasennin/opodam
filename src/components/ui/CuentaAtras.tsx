import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { obtenerConvocatoria, type Convocatoria } from '../../services/convocatorias'
import { setFechaExamen } from '../../services/storage'

function diasRestantes(iso: string): number {
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0)
  const fin = new Date(iso + 'T00:00:00')
  return Math.round((fin.getTime() - hoy.getTime()) / 86400000)
}

function formatear(iso: string): string {
  try {
    return new Date(iso + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
  } catch { return iso }
}

const card: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 16px',
  display: 'flex', alignItems: 'center', gap: 14,
}

interface Props { slug: string }

export function CuentaAtras({ slug }: Props) {
  const [conv, setConv] = useState<Convocatoria | null>(null)
  const [cargando, setCargando] = useState(true)
  const [editandoFecha, setEditandoFecha] = useState(false)
  const [fechaInput, setFechaInput] = useState('')

  useEffect(() => {
    let vivo = true
    setTimeout(() => { if (vivo) setCargando(true) }, 0)
    obtenerConvocatoria(slug).then(c => { if (vivo) { setConv(c); setFechaInput(c.fechaExamen ?? ''); setCargando(false) } })
    return () => { vivo = false }
  }, [slug])

  if (cargando) {
    return <div style={card}><span style={{ display: 'inline-flex', color: 'var(--mute)' }}><Icon nombre="tiempo" size={20} /></span><span style={{ fontSize: 14, color: 'var(--mute)' }}>Comprobando convocatoria…</span></div>
  }
  if (!conv) return null

  const fuenteLabel = conv.fuente === 'OFICIAL' ? 'guía oficial' : conv.fuente
  const textoEnlace = conv.etiquetaEnlace ? `${conv.etiquetaEnlace} ↗` : `Ver en el ${fuenteLabel} ↗`
  const Enlace = (
    <a href={conv.boletinUrl} target="_blank" rel="noopener noreferrer"
      style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontSize: 13.5, fontWeight: 600, color: 'var(--accent-strong)', textDecoration: 'underline', whiteSpace: 'nowrap' }}
      onClick={e => e.stopPropagation()}>
      {textoEnlace}
    </a>
  )

  const Aviso = conv.aviso && (
    <p style={{ flexBasis: '100%', margin: 0, fontSize: 13, lineHeight: 1.45, color: 'var(--warn)' }}>{conv.aviso}</p>
  )

  function guardarFecha() {
    setFechaExamen(slug, fechaInput)
    setEditandoFecha(false)
    obtenerConvocatoria(slug).then(c => setConv(c))
  }

  // 1) Hay fecha de examen → cuenta atrás real
  if (conv.estado === 'activa' && conv.fechaExamen) {
    const dias = diasRestantes(conv.fechaExamen)
    const hoy = dias === 0, vencido = dias < 0
    const titulo = hoy ? '¡Hoy es el examen!' : vencido ? 'Examen finalizado' : `Faltan ${dias} días`
    const cuenta = !hoy && !vencido
    return (
      <div style={{ ...card, padding: cuenta ? '16px 18px' : card.padding, gap: 16, flexWrap: 'wrap' }}>
        {cuenta ? (
          <div style={{ textAlign: 'center', minWidth: 64 }}>
            <div className="num-display" style={{ fontSize: 56, lineHeight: 0.95, color: 'var(--accent-strong)' }}>{dias}</div>
            <div className="eyebrow" style={{ marginTop: 4 }}>{dias === 1 ? 'día' : 'días'}</div>
          </div>
        ) : (
          <span style={{ display: 'inline-flex', color: 'var(--accent-strong)' }}><Icon nombre={hoy ? 'diana' : 'tiempo'} size={26} /></span>
        )}
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>{cuenta ? 'para el examen' : titulo}</div>
          <div style={{ fontSize: 14, color: 'var(--mute)', marginTop: 2 }}>Examen el {formatear(conv.fechaExamen)}</div>
          {conv.fuente === 'OFICIAL' && (
            <button type="button" onClick={() => setEditandoFecha(v => !v)} style={{ background: 'none', border: 0, padding: 0, marginTop: 4, fontSize: 12, color: 'var(--accent)', cursor: 'pointer', textDecoration: 'underline' }}>
              {editandoFecha ? 'Cancelar' : 'Cambiar fecha objetivo'}
            </button>
          )}
          {editandoFecha && (
            <div style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'center' }}>
              <input type="date" value={fechaInput} onChange={e => setFechaInput(e.target.value)} style={{ fontSize: 12.5, padding: '4px 8px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--ink)' }} />
              <button type="button" onClick={guardarFecha} className="btn-editorial btn-acc" style={{ height: 30, padding: '0 10px', fontSize: 12 }}>Guardar</button>
            </div>
          )}
        </div>
        {Enlace}
        {Aviso}
      </div>
    )
  }

  // 2) Convocatoria activa o certificación bajo demanda sin fecha fijada
  if (conv.estado === 'activa') {
    const esCert = conv.fuente === 'OFICIAL'
    return (
      <div style={{ ...card, flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', color: 'var(--accent-strong)' }}><Icon nombre={esCert ? 'calendario' : 'alerta'} size={22} /></span>
        <div style={{ flex: 1, minWidth: 180 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>
            {esCert ? 'Certificación bajo demanda' : 'Convocatoria activa'}
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--mute)', marginTop: 2 }}>
            {esCert
              ? 'Examen disponible todo el año (Pearson VUE). Fija tu fecha objetivo para calcular tu ritmo.'
              : `${conv.fechaPublicacion ? `Publicada el ${conv.fechaPublicacion} · ` : ''}consulta la fecha del examen en el ${fuenteLabel}`}
          </div>
          {esCert && (
            <div style={{ marginTop: 6 }}>
              {!editandoFecha ? (
                <button type="button" onClick={() => setEditandoFecha(true)} style={{ background: 'none', border: 0, padding: 0, fontSize: 12.5, fontWeight: 600, color: 'var(--accent)', cursor: 'pointer', textDecoration: 'underline' }}>
                  + Fijar fecha de examen objetivo
                </button>
              ) : (
                <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
                  <input type="date" value={fechaInput} onChange={e => setFechaInput(e.target.value)} style={{ fontSize: 12.5, padding: '4px 8px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--ink)' }} />
                  <button type="button" onClick={guardarFecha} className="btn-editorial btn-acc" style={{ height: 30, padding: '0 10px', fontSize: 12 }}>Guardar</button>
                </div>
              )}
            </div>
          )}
        </div>
        {Enlace}
        {Aviso}
      </div>
    )
  }

  // 3) Sin convocatoria / parada
  return (
    <div style={card}>
      <span style={{ display: 'inline-flex', color: 'var(--mute)' }}><Icon nombre="calendario" size={22} /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-soft)' }}>
          {conv.estado === 'parada' ? 'Oposición parada' : 'Sin convocatoria activa'}
        </div>
        <div style={{ fontSize: 14, color: 'var(--mute)', marginTop: 2 }}>Por el momento no hay oposición activa o está parada.</div>
      </div>
      {Enlace}
    </div>
  )
}
