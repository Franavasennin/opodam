import { useRef } from 'react'
import { ReactFlow, Background, Controls, Position } from '@xyflow/react'
import { Icon } from '../ui/Icon'
import type { Node, Edge } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { AristaMapa, NodoMapa, Tema } from '../../types'
import { ANCHO_NODO, disponerArbol } from './disponerArbol'
import { mermaidAMapa } from './mermaidAMapa'

interface Props { tema: Tema; onSeleccion?: (label: string) => void }

// Con posiciones propias (Tramitación) se respetan; el resto —{ texto, desde, hasta } o { label, source,
// target }— se coloca en árbol.
function buildLayout(rawNodos: NodoMapa[], rawAristas: AristaMapa[]): { nodes: Node[]; edges: Edge[]; raiz?: Node } {
  const nodos = rawNodos.map(n => ({ id: n.id, label: n.texto ?? n.label ?? n.data?.label ?? n.id }))
  const textos = new Map(nodos.map(n => [n.id, n.label]))
  const edges: Edge[] = rawAristas
    .map((a, i) => ({
      id: a.id ?? `e${i}`,
      source: (a.desde ?? a.source ?? a.origen)!,
      target: (a.hasta ?? a.target ?? a.destino)!,
    }))
    .filter(e => e.source && e.target)
    .map(e => ({
      ...e,
      // Sin esto, el lector de pantalla lee los identificadores («Edge from root to 0-n1»).
      ariaLabel: `De «${textos.get(e.source) ?? e.source}» a «${textos.get(e.target) ?? e.target}»`,
      style: { stroke: 'var(--accent)', strokeWidth: 1.5 },
    }))

  if (rawNodos[0].data && rawNodos[0].position) {
    return { nodes: rawNodos.map(n => ({ ...n, style: nodeStyle(n.id === '0' || n.id === 'root') }) as Node), edges }
  }

  const { posiciones, raices } = disponerArbol(nodos, edges)
  const nodes: Node[] = nodos.map(n => ({
    id: n.id,
    data: { label: n.label },
    position: posiciones.get(n.id)!,
    sourcePosition: Position.Right,
    targetPosition: Position.Left,
    style: { ...nodeStyle(raices.has(n.id)), width: ANCHO_NODO },
  }))
  return { nodes, edges, raiz: nodes.find(n => raices.has(n.id)) ?? nodes[0] }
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
    maxWidth: ANCHO_NODO,
  }
}

export function MapaMentalTab({ tema, onSeleccion }: Props) {
  const cajaRef = useRef<HTMLDivElement>(null)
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

  const { nodes, edges, raiz } = buildLayout(rawNodos, rawAristas)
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
      <div ref={cajaRef} style={{ height: 'min(70vh, 620px)', minHeight: 420, border: '1px solid var(--border)' }} className="rounded-xl overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView={!raiz}
          fitViewOptions={{ padding: 0.1, minZoom: 0.75, maxZoom: 1 }}
          onInit={rf => {
            // Un árbol grande no cabe entero y legible: arranca por el principio, con la raíz arriba a la izquierda.
            const caja = cajaRef.current
            if (!raiz || !caja) return
            const ancho = Math.max(...nodes.map(n => n.position.x)) + ANCHO_NODO + 32
            const zoom = Math.min(1, Math.max(0.75, caja.clientWidth / ancho))
            rf.setViewport({ x: 16 * zoom, y: (16 - raiz.position.y) * zoom, zoom })
          }}
          minZoom={0.15}
          attributionPosition="bottom-left"
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          onNodeClick={(_, node) => {
            const label = (node.data as { label?: string })?.label
            if (!label || !onSeleccion) return
            // «Art. 10» se repite en varias leyes: el nodo padre dice de cuál es.
            const padre = nodes.find(n => n.id === edges.find(e => e.target === node.id)?.source)
            onSeleccion(/^arts?\. \d/i.test(label) && padre ? `${padre.data.label} · ${label}` : label)
          }}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  )
}
