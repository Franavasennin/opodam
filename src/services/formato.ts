// Formato de texto y números para la UI (es-ES). Centralizado para no repetir toFixed / plurales a mano.

const formateadores = new Map<number, Intl.NumberFormat>()

/** Número con coma decimal española: nota(7.5) → "7,50". */
export function nota(n: number, decimales = 2): string {
  let f = formateadores.get(decimales)
  if (!f) {
    f = new Intl.NumberFormat('es-ES', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
    formateadores.set(decimales, f)
  }
  const v = Number.isFinite(n) ? n : 0
  // Evita "-0,00" cuando un valor negativo redondea a cero
  return f.format(Math.round(v * 10 ** decimales) === 0 ? 0 : v)
}

const reglasPlural = new Intl.PluralRules('es-ES')

/** plural(1, 'acierto', 'aciertos') → "1 acierto"; plural(2, ...) → "2 aciertos". */
export function plural(n: number, singular: string, pluralForma: string): string {
  return `${n} ${reglasPlural.select(n) === 'one' ? singular : pluralForma}`
}

/**
 * Título de un tema acotado por longitud (corta en palabra completa) para prompts del modelo.
 * Conserva el alcance del tema; el título completo sigue disponible en el dato.
 */
export function tituloCorto(titulo: string, max = 120): string {
  const t = titulo.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const corte = t.lastIndexOf(' ', max - 1)
  return t.slice(0, corte > max / 2 ? corte : max - 1).trimEnd() + '…'
}

/** Límite de caracteres para texto libre que entra al tutor / coach (también va al prompt del modelo). */
export const MAX_MENSAJE = 2000
