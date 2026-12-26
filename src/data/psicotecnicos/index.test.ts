import { describe, it, expect } from 'vitest'
import { CATEGORIAS, cargarCategoria, categoriasDe } from './index'

describe('psicotecnicos index', () => {
  it('expone 5 categorías con id y titulo', () => {
    expect(CATEGORIAS).toHaveLength(5)
    expect(CATEGORIAS[0]).toHaveProperty('id')
    expect(CATEGORIAS[0]).toHaveProperty('titulo')
  })

  it('cargarCategoria devuelve un array de preguntas', async () => {
    const preguntas = await cargarCategoria('series-numericas')
    expect(Array.isArray(preguntas)).toBe(true)
    expect(preguntas[0]).toHaveProperty('enunciado')
    expect(preguntas[0]).toHaveProperty('respuestaCorrecta')
  })

  it('Auxiliar AGE tiene sus tres categorías, con claves válidas', async () => {
    const cats = categoriasDe('auxiliar-age')
    expect(cats).toHaveLength(3)
    for (const c of cats) {
      const preguntas = await cargarCategoria(c.id)
      expect(preguntas.length).toBeGreaterThanOrEqual(30)
      expect(preguntas.every(p => p.opciones[p.respuestaCorrecta] !== undefined)).toBe(true)
    }
  })

  it('categoría inexistente devuelve []', async () => {
    expect(await cargarCategoria('no-existe')).toEqual([])
  })
})
