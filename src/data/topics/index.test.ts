import { describe, it, expect } from 'vitest'
import { obtenerTopics } from './index'

describe('obtenerTopics', () => {
  it('devuelve el modulo de CGPC con 45 temas', () => {
    const t = obtenerTopics('cgpc')
    expect(t.TOTAL_TEMAS).toBe(45)
    expect(typeof t.cargarTema).toBe('function')
  })

  it('devuelve el modulo de Policia Local con 38 temas', () => {
    const t = obtenerTopics('policia-local')
    expect(t.TOTAL_TEMAS).toBe(38)
  })

  it('Administrativo AGE: 45 temas en 6 bloques (11+4+7+9+6+8)', () => {
    const { TEMAS_META } = obtenerTopics('administrativo-age')
    const porBloque = [...new Set(TEMAS_META.map(t => t.bloque))]
      .map(b => TEMAS_META.filter(t => t.bloque === b).length)
    expect(porBloque).toEqual([11, 4, 7, 9, 6, 8])
  })

  it('Auxiliar AGE: 28 temas (16+12)', () => {
    const { TEMAS_META } = obtenerTopics('auxiliar-age')
    expect(TEMAS_META.filter(t => t.bloque.startsWith('I. '))).toHaveLength(16)
    expect(TEMAS_META).toHaveLength(28)
  })

  // Programas de 2025: 37 temas en Tramitación y 26 en Auxilio, que reutiliza los de Tramitación en otro orden.
  it.each([['tramitacion-judicial', 37], ['aux-judicial', 26]])('%s: %i temas, con cuatro opciones por pregunta e ids sin repetir', async (slug, total) => {
    const { TEMAS_META, cargarTema } = obtenerTopics(slug)
    expect(TEMAS_META).toHaveLength(total)
    const temas = await Promise.all(TEMAS_META.map(t => cargarTema(t.id)))
    temas.forEach((t, i) => expect([t.id, t.titulo]).toEqual([TEMAS_META[i].id, TEMAS_META[i].titulo]))
    const preguntas = temas.flatMap(t => t.preguntas)
    expect(new Set(preguntas.map(p => p.id)).size).toBe(preguntas.length)
    const malas = preguntas.filter(p => new Set(p.opciones).size !== 4 || !p.opciones[p.respuestaCorrecta ?? -1] || (p.explicaciones && p.explicaciones.length !== 4))
    expect(malas.map(p => p.id)).toEqual([])
    // Todas las ramas del mapa cuelgan de un nodo que existe (Auxilio une varios mapas).
    for (const { mapaMental: m } of temas) {
      const ids = new Set(m.nodos.map(n => n.id))
      expect(ids.size).toBe(m.nodos.length)
      expect((m.aristas ?? []).filter(a => !ids.has(a.source ?? a.desde ?? a.origen ?? '') || !ids.has(a.target ?? a.hasta ?? a.destino ?? ''))).toEqual([])
    }
  })

  it('lanza error para un slug desconocido', () => {
    expect(() => obtenerTopics('inexistente')).toThrow()
  })
})
