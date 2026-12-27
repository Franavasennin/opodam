import { describe, it, expect } from 'vitest'
import { disponerArbol } from './disponerArbol'

const n = (id: string, label = id) => ({ id, label })
const a = (source: string, target: string) => ({ source, target })

describe('disponerArbol', () => {
  it('pone cada nivel en su columna y separa las cajas de una columna', () => {
    const { posiciones, raices } = disponerArbol(
      [n('r'), n('a'), n('b'), n('a1', 'x'.repeat(75)), n('a2'), n('b1')],
      [a('r', 'a'), a('r', 'b'), a('a', 'a1'), a('a', 'a2'), a('b', 'b1')],
    )
    const y = (id: string) => posiciones.get(id)!.y
    expect([...raices]).toEqual(['r'])
    expect(posiciones.get('a')!.x).toBe(posiciones.get('b')!.x)
    expect(posiciones.get('a1')!.x).toBeGreaterThan(posiciones.get('a')!.x)
    expect(y('a2') - y('a1')).toBeGreaterThanOrEqual(78) // tres líneas de texto
    expect(y('b1')).toBeGreaterThan(y('a2'))
    expect([y('r'), y('a')]).toEqual([y('a1'), y('a1')]) // el mapa se abre por arriba: la raíz, junto a su primera rama
  })

  it('no se cuelga con ciclos ni con nodos de dos padres', () => {
    const { posiciones } = disponerArbol([n('a'), n('b'), n('c')], [a('a', 'b'), a('b', 'a'), a('a', 'c'), a('b', 'c')])
    expect(posiciones.size).toBe(3)
  })
})
