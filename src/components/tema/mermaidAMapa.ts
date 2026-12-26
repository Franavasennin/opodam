import type { AristaMapa, EsquemaMermaid, NodoMapa } from '../../types'
import { getMermaidCode } from '../../types'

function limpiarEtiqueta(raw: string): string {
  let s = raw.trim()
  // Quitar delimitadores Mermaid: [...], (...), {...}, (([...])), ["..."]
  const match = s.match(/^([A-Za-z0-9_-]+)\s*(?:\(\[|\[\[|\(\(|\{\{|\(|\[|\{)(.+?)(?:\]\)|\]\]|\)\)|\}\}|\)|\]|\})$/)
  if (match) {
    s = match[2]
  }
  return s.replace(/^["']|["']$/g, '').trim()
}

function extraerIdYLabel(token: string): { id: string; label?: string } | null {
  const t = token.trim()
  if (!t || t.startsWith('subgraph') || t === 'end' || t.startsWith('style ') || t.startsWith('classDef ')) {
    return null
  }
  const m = t.match(/^([A-Za-z0-9_-]+)\s*(.*)$/)
  if (!m) return null
  const id = m[1]
  const rest = m[2].trim()
  if (!rest) return { id }
  return { id, label: limpiarEtiqueta(t) }
}

/**
 * Convierte el primer esquema Mermaid (graph/flowchart) de un tema en nodos y aristas
 * jerárquicos para ReactFlow cuando `tema.mapaMental.nodos` está vacío.
 */
export function mermaidAMapa(esquemas: EsquemaMermaid[]): { nodos: NodoMapa[]; aristas: AristaMapa[] } {
  if (!esquemas.length) return { nodos: [], aristas: [] }

  const etiquetas = new Map<string, string>()
  const aristas: AristaMapa[] = []
  const vistos = new Set<string>()

  for (const esq of esquemas) {
    const code = getMermaidCode(esq)
    if (!code) continue
    const lineas = code.split(/\r?\n/)
    for (const rawLinea of lineas) {
      const linea = rawLinea.trim()
      if (!linea || linea.startsWith('%%') || /^(graph|flowchart)\s+/i.test(linea)) continue

      // Soportar flechas Mermaid: -->, ---, -.->, ==>, con o sin etiqueta |texto|
      const arrowMatch = linea.match(/^(.+?)\s*(?:-->|==>|-.->|---)(?:\|([^|]+)\|)?\s*(.+?);?$/)
      if (!arrowMatch) continue

      const [, izqRaw, edgeLabel, derRaw] = arrowMatch
      const izq = extraerIdYLabel(izqRaw)
      const der = extraerIdYLabel(derRaw)
      if (!izq || !der) continue

      if (!etiquetas.has(izq.id)) etiquetas.set(izq.id, izq.label ?? izq.id)
      else if (izq.label) etiquetas.set(izq.id, izq.label)

      if (!etiquetas.has(der.id)) etiquetas.set(der.id, der.label ?? der.id)
      else if (der.label) etiquetas.set(der.id, der.label)

      const key = `${izq.id}->${der.id}`
      if (!vistos.has(key)) {
        vistos.add(key)
        aristas.push({
          id: `m-${aristas.length}`,
          source: izq.id,
          target: der.id,
          ...(edgeLabel ? { label: edgeLabel.trim() } : {}),
        })
      }
    }
    if (etiquetas.size > 0) break
  }

  if (etiquetas.size === 0) return { nodos: [], aristas: [] }

  // Layout jerárquico top-down por niveles (BFS desde raíces)
  const hijos = new Map<string, string[]>()
  const padres = new Map<string, number>()
  for (const id of etiquetas.keys()) {
    hijos.set(id, [])
    padres.set(id, 0)
  }
  for (const a of aristas) {
    if (a.source && a.target && hijos.has(a.source) && hijos.has(a.target)) {
      hijos.get(a.source)!.push(a.target)
      padres.set(a.target, (padres.get(a.target) ?? 0) + 1)
    }
  }

  const raices = [...etiquetas.keys()].filter(id => (padres.get(id) ?? 0) === 0)
  const inicio = raices.length ? raices : [[...etiquetas.keys()][0]]

  const nivel = new Map<string, number>()
  const cola: string[] = []
  for (const r of inicio) {
    nivel.set(r, 0)
    cola.push(r)
  }
  while (cola.length) {
    const cur = cola.shift()!
    const lv = nivel.get(cur) ?? 0
    for (const h of hijos.get(cur) ?? []) {
      if (!nivel.has(h)) {
        nivel.set(h, lv + 1)
        cola.push(h)
      }
    }
  }

  const porNivel = new Map<number, string[]>()
  for (const id of etiquetas.keys()) {
    const lv = nivel.get(id) ?? 1
    if (!porNivel.has(lv)) porNivel.set(lv, [])
    porNivel.get(lv)!.push(id)
  }

  const SEP_X = 220
  const SEP_Y = 120
  const nodos: NodoMapa[] = []
  for (const [lv, ids] of porNivel.entries()) {
    const anchoTotal = (ids.length - 1) * SEP_X
    ids.forEach((id, idx) => {
      nodos.push({
        id,
        data: { label: etiquetas.get(id) ?? id },
        position: { x: Math.round(idx * SEP_X - anchoTotal / 2), y: lv * SEP_Y },
      })
    })
  }

  return { nodos, aristas }
}
