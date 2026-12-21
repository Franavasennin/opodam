import { describe, it, expect } from 'vitest'
import { nota, plural, tituloCorto } from './formato'

describe('formato', () => {
  it('nota usa coma decimal española', () => {
    expect(nota(7.5)).toBe('7,50')
    expect(nota(7.5, 1)).toBe('7,5')
    expect(nota(NaN)).toBe('0,00')
  })

  it('plural distingue singular y plural', () => {
    expect(plural(1, 'acierto', 'aciertos')).toBe('1 acierto')
    expect(plural(0, 'acierto', 'aciertos')).toBe('0 aciertos')
    expect(plural(2, 'error', 'errores')).toBe('2 errores')
  })

  it('nota no muestra -0,00', () => {
    expect(nota(-0.001)).toBe('0,00')
  })

  it('tituloCorto conserva títulos cortos y acota los largos en palabra completa', () => {
    const corto = 'Derechos y obligaciones. Ley 31/1995 de Prevención de Riesgos Laborales'
    expect(tituloCorto(corto)).toBe(corto)
    const largo = tituloCorto('palabra '.repeat(80), 60)
    expect(largo.length).toBeLessThanOrEqual(60)
    expect(largo.endsWith('…')).toBe(true)
  })
})

// Regresión break-ui: un título de tema corrupto (texto de PDF pegado) rompía TemaDetalle y TestTopbar.
describe('datos de temas', () => {
  const temas = import.meta.glob('../data/topics/*/tema-*.json', { eager: true }) as Record<string, { default?: { titulo?: string }; titulo?: string }>
  it('ningún título de tema supera los 600 caracteres', () => {
    const largos = Object.entries(temas)
      .map(([ruta, m]) => [ruta, (m.default?.titulo ?? m.titulo ?? '').length] as const)
      .filter(([, n]) => n > 600)
    expect(largos).toEqual([])
  })
})
