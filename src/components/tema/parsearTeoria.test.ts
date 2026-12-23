import { describe, expect, it } from 'vitest'
import { parsearTeoria } from './parsearTeoria'

describe('parsearTeoria', () => {
  it('separa los apartados de cada artículo y conserva su número', () => {
    const ley = 'TÍTULO VI\nDEL PODER JUDICIAL\nARTÍCULO 117\n1. La justicia emana del\npueblo.\n2. Los Jueces no podrán ser separados.\nARTÍCULO 118\nEs obligado cumplir las sentencias.\nARTÍCULO 119\nLa justicia será gratuita.'
    const bloques = parsearTeoria(ley)
    const i = bloques.findIndex(b => b.etiqueta === 'Artículo 117')
    expect(bloques[i].texto).toBe('1. La justicia emana del\npueblo.')
    expect(bloques[i + 1]).toEqual({ tipo: 'parrafo', texto: '2. Los Jueces no podrán ser separados.' })
    expect(bloques[i + 2].etiqueta).toBe('Artículo 118')
  })

  it('un apartado de ley no se convierte en epígrafe; un epígrafe sí', () => {
    const bloques = parsearTeoria('1. Concepto de Atención Primaria.\nTexto del concepto.\n6. Se prohíben los Tribunales de excepción.\n7. El principio de unidad es la base\nde la organización.')
    expect(bloques).toEqual([
      { tipo: 'estructura', texto: '1. Concepto de Atención Primaria' },
      { tipo: 'parrafo', texto: 'Texto del concepto.' },
      { tipo: 'parrafo', texto: '6. Se prohíben los Tribunales de excepción.' },
      { tipo: 'parrafo', texto: '7. El principio de unidad es la base de la organización.' },
    ])
  })

  it('al trocear corta entre frases aunque acaben en número', () => {
    const bloques = parsearTeoria('Introducción: ' + 'Se regula en el artículo 22. '.repeat(40))
    expect(bloques.length).toBeGreaterThan(1)
    for (const b of bloques) expect(b.texto).toMatch(/artículo 22\.$/)
  })

  it('al trocear un párrafo largo no deja un número suelto al final', () => {
    const largo = 'Apartados: ' + Array.from({ length: 14 }, (_, k) => `${k + 1}. Esta frase rellena el apartado con texto suficiente.`).join(' ')
    const bloques = parsearTeoria(largo)
    expect(bloques.length).toBeGreaterThan(1)
    for (const b of bloques) expect(b.texto).not.toMatch(/(^|\s)\d+\.$/)
  })
})
