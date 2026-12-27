import type { Pregunta } from '../types'

const ROTULO = /^\s*[a-d][).]\s+/i
// Si una opción remite a otras («Ambas», «a y b») o la explicación cita su letra, el orden importa.
const REMITE = /anterior|\bamb[ao]s\b|\btod[ao]s\b|\bningun[ao]\b|\b[a-d]\)? y (?:la )?[a-d]\b/i
const CITA_LETRA = /(?:opci[oó]n|respuesta|alternativa)(?:es)?(?: correcta)?(?: es)?(?: la)? ?[*"«(]*[a-d]\b|\([a-d]\)|(?:opci[oó]n|respuesta) [1-4]\b|(?:primera|segunda|tercera|cuarta|[uú]ltima) opci[oó]n/i

/** Quita el «a) » que algunos bancos llevan escrito en la propia opción. */
export function sinRotulo(opciones: string[]): string[] {
  return opciones.every((o, i) => ROTULO.test(o) && o.trim()[0].toLowerCase() === 'abcd'[i])
    ? opciones.map(o => o.replace(ROTULO, ''))
    : opciones
}

/** Reparte la respuesta correcta entre las letras. El orden depende solo de la pregunta: no cambia al recargar. */
export function repartirOpciones(p: Pregunta): Pregunta {
  const opciones = sinRotulo(p.opciones)
  const textos = [p.explicacion ?? '', ...(p.explicaciones ?? [])]
  if (opciones.some(o => REMITE.test(o)) || textos.some(t => CITA_LETRA.test(t))) return { ...p, opciones }

  // La «x» cambia la semilla: sin ella coincidía con el orden en que se generaron algunos bancos.
  let h = 2166136261
  for (const c of 'x' + p.id + p.enunciado) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const orden = opciones.map((_, i) => i)
  for (let i = orden.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9
    const j = ((h ^ (h >>> 13)) >>> 0) % (i + 1)
    ;[orden[i], orden[j]] = [orden[j], orden[i]]
  }
  const mover = (i?: number) => (i === undefined ? undefined : orden.indexOf(i))
  return {
    ...p,
    opciones: orden.map(i => opciones[i]),
    ...(p.explicaciones && { explicaciones: orden.map(i => p.explicaciones![i]) }),
    ...(p.correcta !== undefined && { correcta: mover(p.correcta) }),
    ...(p.respuestaCorrecta !== undefined && { respuestaCorrecta: mover(p.respuestaCorrecta) }),
  }
}
