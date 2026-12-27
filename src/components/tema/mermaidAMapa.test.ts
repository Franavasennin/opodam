import { describe, it, expect } from 'vitest'
import { mermaidAMapa } from './mermaidAMapa'

describe('mermaidAMapa', () => {
  it('convierte un diagrama graph TD en nodos y aristas', () => {
    const { nodos, aristas } = mermaidAMapa([
      {
        tipo: 'mermaid',
        titulo: 'Esquema',
        codigo: 'graph TD\nA[Controles] --> B[Técnicos]\nA --> C[Físicos]\nB --> D[Firewalls]',
      },
    ])
    expect(nodos.length).toBe(4)
    expect(aristas.length).toBe(3)
    expect(nodos.find(n => n.id === 'A')?.label).toBe('Controles')
    expect(aristas.map(a => [a.source, a.target])).toContainEqual(['B', 'D'])
  })

  it('devuelve listas vacías si no hay esquemas válidos', () => {
    expect(mermaidAMapa([])).toEqual({ nodos: [], aristas: [] })
  })
})
