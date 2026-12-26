import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { flashcardsPendientesHoy } from '../../services/spaced-repetition'
import { contarErrores } from '../../services/errores'
import { META_MINIMA_MIN, planSemanalHoy, siguienteTemaRecomendado, ventanaTurnoActual } from '../../services/habito'
import { tituloCorto } from '../../services/formato'
import { OPOSICIONES } from '../../data/oposiciones'
import type { Progreso } from '../../types'

interface Props {
  slug: string
  progreso: Progreso
  metas: readonly { id: number; titulo: string }[]
}

export function PanelHoy({ slug, progreso, metas }: Props) {
  const navigate = useNavigate()
  const hoyIso = new Date().toISOString().slice(0, 10)
  const estudioHoy = progreso.racha?.ultimoEstudio === hoyIso
  const vencidas = flashcardsPendientesHoy(progreso.flashcards ?? {}).length
  const errores = contarErrores()
  const siguiente = siguienteTemaRecomendado(progreso.temas ?? {}, metas)
  // Las franjas de turno partido son personales: solo en las certificaciones privadas.
  const esCert = OPOSICIONES.find(o => o.slug === slug)?.tipo === 'certificacion'
  const ventana = esCert ? ventanaTurnoActual() : null
  const plan = planSemanalHoy(slug)

  const ir = (seg: string) => navigate(`/oposicion/${slug}/${seg}`)

  return (
    <section className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, padding: 18 }}>
      <div className="flex flex-wrap items-center justify-between gap-2" style={{ marginBottom: 12 }}>
        <div>
          <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icon nombre="rayo" size={14} /> Hoy · bucle diario
          </div>
          <h2 className="display" style={{ margin: '4px 0 0', fontSize: 22, lineHeight: 1.1 }}>
            {estudioHoy ? 'Racha salvada hoy' : `Meta mínima: ${META_MINIMA_MIN} min`}
          </h2>
        </div>
        <span
          className="pill"
          style={{
            fontSize: 11.5,
            background: estudioHoy ? 'var(--accent-soft)' : 'var(--surface-2)',
            color: estudioHoy ? 'var(--accent)' : 'var(--ink-soft)',
          }}
        >
          {estudioHoy ? '✓ Ya has estudiado hoy' : ventana?.etiqueta ?? 'Pendiente hoy'}
        </span>
      </div>

      <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--mute)', lineHeight: 1.45 }}>
        <strong>{plan.diaNombre}:</strong> {plan.foco}. {ventana?.detalle}
        {plan.focoCertificacion ? ` · ${plan.focoCertificacion}.` : ''}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => ir('flashcards')}
          className="tactile-press"
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg)', cursor: 'pointer', textAlign: 'left' }}
        >
          <span style={{ color: 'var(--accent)', display: 'inline-flex' }}><Icon nombre="flashcards" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>1. Repaso vencido</span>
            <span style={{ display: 'block', fontSize: 11.5, color: 'var(--mute)' }}>
              {vencidas > 0 ? `${vencidas} tarjetas vencidas` : 'Estudiar nuevas'}
            </span>
          </span>
          <span style={{ color: 'var(--mute)' }}>›</span>
        </button>

        <button
          type="button"
          onClick={() => ir('repaso-errores')}
          className="tactile-press"
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: `1px solid ${errores > 0 ? 'var(--warn)' : 'var(--border)'}`, background: 'var(--bg)', cursor: 'pointer', textAlign: 'left' }}
        >
          <span style={{ color: errores > 0 ? 'var(--warn)' : 'var(--mute)', display: 'inline-flex' }}><Icon nombre="tirita" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>2. Cuaderno de errores</span>
            <span style={{ display: 'block', fontSize: 11.5, color: 'var(--mute)' }}>
              {errores > 0 ? `${errores} fallos por graduar` : 'Cuaderno limpio'}
            </span>
          </span>
          <span style={{ color: 'var(--mute)' }}>›</span>
        </button>

        {siguiente && (
          <button
            type="button"
            onClick={() => ir(`temario/${siguiente.id}`)}
            className="tactile-press"
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg)', cursor: 'pointer', textAlign: 'left' }}
          >
            <span style={{ color: 'var(--accent)', display: 'inline-flex' }}><Icon nombre="temario" size={18} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>3. Tema siguiente</span>
              <span style={{ display: 'block', fontSize: 11.5, color: 'var(--mute)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                T{siguiente.id} · {tituloCorto(siguiente.titulo)}
              </span>
            </span>
            <span style={{ color: 'var(--mute)' }}>›</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => ir('tests/simulacro')}
          className="tactile-press"
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg)', cursor: 'pointer', textAlign: 'left' }}
        >
          <span style={{ color: 'var(--accent)', display: 'inline-flex' }}><Icon nombre="diana" size={18} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>4. Mini-test / Sprint</span>
            <span style={{ display: 'block', fontSize: 11.5, color: 'var(--mute)' }}>10 min · guarda tu racha</span>
          </span>
          <span style={{ color: 'var(--mute)' }}>›</span>
        </button>
      </div>
    </section>
  )
}
