import { describe, it, expect } from 'vitest'
import { repartirOpciones } from './opciones'
import type { Pregunta } from '../types'

const p = (id: string, extra: Partial<Pregunta> = {}) =>
  ({ id, enunciado: `¿${id}?`, opciones: ['a) buena', 'b) dos', 'c) tres', 'd) cuatro'], respuestaCorrecta: 0, explicacion: 'Art. 161.1 a) CE.', ...extra }) as Pregunta

// La explicación cita la posición: barajar la dejaría sin sentido.
it('no baraja si la explicación dice «la primera opción» o «(opción 2)»', () => {
  for (const explicacion of ['La respuesta correcta es la primera opción, según la ley', 'GuardDuty (opción 2) solo detecta']) {
    const q = { id: 'z', enunciado: 'e', opciones: ['A', 'B', 'C', 'D'], respuestaCorrecta: 0, explicacion }
    expect(repartirOpciones(q).opciones).toEqual(q.opciones)
  }
})

describe('repartirOpciones', () => {
  it('la correcta sigue siendo la misma y se reparte entre las cuatro letras', () => {
    const n = [0, 0, 0, 0]
    for (let i = 0; i < 2000; i++) {
      const r = repartirOpciones(p(`q${i}`))
      expect(r.opciones[r.respuestaCorrecta!]).toBe('buena')
      n[r.respuestaCorrecta!]++
    }
    n.forEach(x => expect(x).toBeGreaterThan(400))
    expect(repartirOpciones(p('q1'))).toEqual(repartirOpciones(p('q1')))
  })

  it('no mueve las que dependen del orden', () => {
    expect(repartirOpciones(p('x', { opciones: ['a) uno', 'b) dos', 'c) Ambas opciones', 'd) Ninguna'] })).opciones).toEqual(['uno', 'dos', 'Ambas opciones', 'Ninguna'])
    expect(repartirOpciones(p('y', { explicacion: 'La opción b) confunde los plazos.' })).respuestaCorrecta).toBe(0)
  })

  it('mueve cada explicación con su opción', () => {
    const r = repartirOpciones(p('z', { opciones: ['A', 'B', 'C'], explicaciones: ['A', 'B', 'C'], respuestaCorrecta: undefined, correcta: 2 }))
    expect(r.explicaciones).toEqual(r.opciones)
    expect(r.opciones[r.correcta!]).toBe('C')
  })
})
