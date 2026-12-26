import { describe, it, expect } from 'vitest'
import { obtenerTopics } from './index'

describe('obtenerTopics', () => {
  it('devuelve el modulo de CGPC con 45 temas', () => {
    const t = obtenerTopics('cgpc')
    expect(t.TOTAL_TEMAS).toBe(45)
    expect(typeof t.cargarTema).toBe('function')
  })

  it('devuelve el modulo de Policia Local con 37 temas', () => {
    const t = obtenerTopics('policia-local')
    expect(t.TOTAL_TEMAS).toBe(37)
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

  it('lanza error para un slug desconocido', () => {
    expect(() => obtenerTopics('inexistente')).toThrow()
  })
})
