import { describe, it, expect } from 'vitest'
import { mermaidAMapa } from './mermaidAMapa'

describe('mermaidAMapa', () => {
  it('convierte un diagrama graph TD en nodos y aristas con posiciones', () => {
    const { nodos, aristas } = mermaidAMapa([
      {
        tipo: 'mermaid',
        titulo: 'Esquema',
        codigo: 'graph TD\nA[Controles] --> B[Técnicos]\nA --> C[Físicos]\nB --> D[Firewalls]',
      },
    ])
    expect(nodos.length).toBe(4)
    expect(aristas.length).toBe(3)
    const root = nodos.find(n => n.id === 'A')
    expect(root?.data?.label).toBe('Controles')
    expect(root?.position?.y).toBe(0)
    const leaf = nodos.find(n => n.id === 'D')
    expect(leaf?.position?.y).toBeGreaterThan(root!.position!.y)
  })

  it('devuelve listas vacías si no hay esquemas válidos', () => {
    expect(mermaidAMapa([])).toEqual({ nodos: [], aristas: [] })
  })
})
