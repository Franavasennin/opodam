import type { ProgresoTema } from '../types'

export const META_MINIMA_MIN = 10
export const META_SESION_MIN = 25

export interface VentanaTurno {
  estado: 'manana' | 'protegido' | 'tarde' | 'libre'
  etiqueta: string
  detalle: string
}

/**
 * Detecta la franja horaria compatible con turno partido:
 * - Antes de 09:30: ventana de mañana (10 min)
 * - 13:00 a 16:30: hueco protegido (descanso)
 * - Desde 19:00: ventana principal tras el turno (25 min)
 */
export function ventanaTurnoActual(ahora: Date = new Date()): VentanaTurno {
  const mins = ahora.getHours() * 60 + ahora.getMinutes()
  if (mins < 9 * 60 + 30) {
    return { estado: 'manana', etiqueta: 'Ventana mañana (< 09:30)', detalle: 'Ideal para 10 min de flashcards o errores.' }
  }
  if (mins >= 13 * 60 && mins < 16 * 60 + 30) {
    return { estado: 'protegido', etiqueta: 'Hueco protegido (13:00–16:30)', detalle: 'Descansa entre turnos; sin recordatorios.' }
  }
  if (mins >= 19 * 60) {
    return { estado: 'tarde', etiqueta: 'Ventana tras turno (≥ 19:00)', detalle: 'Sesión principal de 25 min.' }
  }
  return { estado: 'libre', etiqueta: 'Entre turnos', detalle: 'Si tienes 10 min libres, salva la racha.' }
}

export function semanaISO(fecha: Date = new Date()): number {
  const d = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7)
}

export interface PlanDiaSemana {
  diaNombre: string
  foco: string
  duracionMin: number
  focoCertificacion?: string
}

export function planSemanalHoy(slug: string, ahora: Date = new Date()): PlanDiaSemana {
  const d = ahora.getDay() // 0 dom .. 6 sab
  const nombres = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
  const sem = semanaISO(ahora)
  const esCert = slug === 'security-plus' || slug === 'aws-security'
  const focoCertificacion = esCert
    ? `Semana ${sem % 2 === 0 ? 'Security+ (SY0-701)' : 'AWS Security (SCS-C03)'} (alternancia semanal)`
    : undefined

  if (d === 6) {
    return { diaNombre: nombres[d], foco: 'Simulacro semanal (25 preg. o completo)', duracionMin: 25, focoCertificacion }
  }
  if (d === 0) {
    return { diaNombre: nombres[d], foco: 'Cuaderno de errores y flashcards vencidas', duracionMin: 15, focoCertificacion }
  }
  return { diaNombre: nombres[d], foco: '25 min: repaso + tema + mini-test', duracionMin: 25, focoCertificacion }
}

export function siguienteTemaRecomendado<T extends { id: number; titulo: string }>(
  temas: Record<string, ProgresoTema>,
  metas: readonly T[],
): T | null {
  if (!metas.length) return null
  const sinEstudiar = metas.find(m => !temas[String(m.id)] || (temas[String(m.id)].vueltas ?? 0) === 0)
  if (sinEstudiar) return sinEstudiar
  // Si todos tienen al menos 1 vuelta, elegir el de menor acierto
  return [...metas].sort((a, b) => {
    const pa = temas[String(a.id)]?.porcentajeAciertos ?? 0
    const pb = temas[String(b.id)]?.porcentajeAciertos ?? 0
    return pa - pb
  })[0]
}
