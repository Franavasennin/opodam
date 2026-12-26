import { ReactFlow, Background, Controls, MiniMap } from '@xyflow/react'
import { Icon } from '../ui/Icon'
import type { Node, Edge } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { Tema } from '../../types'
import { mermaidAMapa } from './mermaidAMapa'

interface Props { tema: Tema; onSeleccion?: (label: string) => void }

// ── Normalización de ambos formatos de nodo ──────────────────────────────────
// Formato A (correcto): { id, data: { label }, position: { x, y } }
// Formato B (legado):   { id, label, nivel }  +  aristas { origen, destino }

function buildLayout(rawNodos: any[], rawAristas: any[]): { nodes: Node[]; edges: Edge[] } {
  const isFormatA = rawNodos.length > 0 && rawNodos[0].data && rawNodos[0].position
  // Formato C (policia-local): { id, texto, nivel, x, y } + aristas { desde, hasta }
  const isFormatC = rawNodos.length > 0 && (rawNodos[0].texto !== undefined || rawNodos[0].nivel !== undefined)

  if (isFormatA) {
    const nodes: Node[] = rawNodos.map(n => ({
      ...n,
      style: nodeStyle(n.id === '0' || n.id === 'root'),
    }))
    const edges: Edge[] = rawAristas.map((a: any, i: number) => ({
      id: a.id ?? `e${i}`,
      source: a.source,
      target: a.target,
      style: { stroke: 'var(--accent)', strokeWidth: 1.5 },
    }))
    return { nodes, edges }
  }

  if (isFormatC) {
    const hasCoords = rawNodos.some((n: any) => (n.x ?? 0) !== 0 || (n.y ?? 0) !== 0)
    const positions: Record<string, { x: number; y: number }> = {}
    if (hasCoords) {
      rawNodos.forEach((n: any) => { positions[n.id] = { x: n.x ?? 0, y: n.y ?? 0 } })
    } else {
      const byLevel: Record<number, string[]> = {}
      rawNodos.forEach((n: any) => {
        const lv = n.nivel ?? 0
        if (!byLevel[lv]) byLevel[lv] = []
        byLevel[lv].push(n.id)
      })
      const radii = [0, 260, 500, 740, 980]
      Object.entries(byLevel).forEach(([lvStr, ids]) => {
        const lv = parseInt(lvStr)
        if (lv === 0) {
          ids.forEach(id => { positions[id] = { x: 0, y: 0 } })
          return
        }
        const r = radii[lv] ?? lv * 260
        ids.forEach((id, i) => {
          const angle = (2 * Math.PI * i) / Math.max(ids.length, 1) - Math.PI / 2
          positions[id] = { x: Math.round(Math.cos(angle) * r), y: Math.round(Math.sin(angle) * r) }
        })
      })
    }

    const nodes: Node[] = rawNodos.map((n: any) => ({
      id: n.id,
      data: { label: n.texto ?? n.label ?? n.id },
      position: positions[n.id] ?? { x: 0, y: 0 },
      style: nodeStyle((n.nivel ?? 0) === 0),
    }))
    const edges: Edge[] = rawAristas
      .map((a: any, i: number) => ({
        id: a.id ?? `e${i}`,
        source: a.desde ?? a.source ?? a.origen,
        target: a.hasta ?? a.target ?? a.destino,
        style: { stroke: 'var(--accent)', strokeWidth: 1.5 },
      }))
      .filter((e: Edge) => e.source && e.target)
    return { nodes, edges }
  }

  // Formato B: construir árbol y calcular posiciones radiales
  const children: Record<string, string[]> = {}
  const parents: Record<string, string> = {}
  rawNodos.forEach((n: any) => { children[n.id] = [] })
  rawAristas.forEach((a: any) => {
    const src: string = a.origen ?? a.source
    const tgt: string = a.destino ?? a.target
    if (src && tgt && children[src] !== undefined) {
      children[src].push(tgt)
      parents[tgt] = src
    }
  })

  // Nodo raíz = el que no tiene padre
  const rootId: string = rawNodos.find((n: any) => !parents[n.id])?.id ?? rawNodos[0]?.id

  // BFS para asignar nivel a cada nodo
  const levels: Record<string, number> = {}
  const queue: string[] = [rootId]
  levels[rootId] = 0
  while (queue.length) {
    const cur = queue.shift()!
    ;(children[cur] || []).forEach((child: string) => {
      if (levels[child] === undefined) {
        levels[child] = levels[cur] + 1
        queue.push(child)
      }
    })
  }

  // Agrupar nodos por nivel
  const byLevel: Record<number, string[]> = {}
  rawNodos.forEach((n: any) => {
    const lv = levels[n.id] ?? 1
    if (!byLevel[lv]) byLevel[lv] = []
    byLevel[lv].push(n.id)
  })

  // Posiciones radiales por nivel
  const positions: Record<string, { x: number; y: number }> = {}
  positions[rootId] = { x: 0, y: 0 }
  const radii = [0, 280, 540, 800]

  Object.entries(byLevel).forEach(([lvStr, ids]) => {
    const lv = parseInt(lvStr)
    if (lv === 0) return
    const r = radii[lv] ?? lv * 280
    ids.forEach((id: string, i: number) => {
      const angle = (2 * Math.PI * i) / ids.length - Math.PI / 2
      positions[id] = {
        x: Math.round(Math.cos(angle) * r),
        y: Math.round(Math.sin(angle) * r),
      }
    })
  })

  const nodes: Node[] = rawNodos.map((n: any) => ({
    id: n.id,
    data: { label: n.label ?? n.id },
    position: positions[n.id] ?? { x: 0, y: 0 },
    style: nodeStyle(n.id === rootId),
  }))

  const edges: Edge[] = rawAristas
    .map((a: any, i: number) => ({
      id: `e${i}`,
      source: a.origen ?? a.source,
      target: a.destino ?? a.target,
      style: { stroke: 'var(--accent)', strokeWidth: 1.5 },
    }))
    .filter((e: Edge) => e.source && e.target)

  return { nodes, edges }
}

function nodeStyle(isRoot: boolean): React.CSSProperties {
  return {
    background: isRoot ? 'var(--accent)' : 'var(--accent-soft)',
    color: isRoot ? 'var(--accent-ink)' : 'var(--accent)',
    border: '1px solid var(--border-soft)',
    borderRadius: '12px',
    padding: '8px 12px',
    fontSize: '13px',
    fontWeight: isRoot ? 700 : 500,
    maxWidth: 200,
  }
}

export function MapaMentalTab({ tema, onSeleccion }: Props) {
  let rawNodos = tema.mapaMental?.nodos ?? []
  let rawAristas = tema.mapaMental?.aristas ?? []

  if (!rawNodos.length && tema.esquemas?.length) {
    const generado = mermaidAMapa(tema.esquemas)
    rawNodos = generado.nodos
    rawAristas = generado.aristas
  }

  if (!rawNodos.length) {
    return <p className="text-sm text-center py-8" style={{ color: 'var(--mute)' }}>Mapa mental no disponible.</p>
  }

  const { nodes, edges } = buildLayout(rawNodos, rawAristas)
  if (onSeleccion) {
    for (const n of nodes) n.style = { ...(n.style as React.CSSProperties), cursor: 'pointer' }
  }

  return (
    <div>
      {onSeleccion && (
        <p style={{ fontSize: 12, color: 'var(--mute)', margin: '0 0 8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Icon nombre="idea" size={14} /> Toca un concepto para ir a esa parte de la teoría
        </p>
      )}
      <div style={{ height: 500, border: '1px solid var(--border)' }} className="rounded-xl overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          attributionPosition="bottom-left"
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          onNodeClick={(_, node) => {
            const label = (node.data as { label?: string })?.label
            if (label && onSeleccion) onSeleccion(label)
          }}
        >
          <Background />
          <Controls showInteractive={false} />
          <MiniMap zoomable pannable />
        </ReactFlow>
      </div>
    </div>
  )
}
