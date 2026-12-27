export interface NodoArbol { id: string; label: string }
export interface AristaArbol { source: string; target: string }

const COL = 270
const SEPARACION = 16
export const ANCHO_NODO = 210
// Alto aproximado de la caja: unas 26 letras por línea a 13 px.
const alto = (label: string) => Math.ceil(label.length / 26) * 20 + 18

/** Coloca el mapa como un árbol de izquierda a derecha, sin que las cajas se pisen. */
export function disponerArbol(nodos: NodoArbol[], aristas: AristaArbol[]) {
  const labels = new Map(nodos.map(n => [n.id, n.label]))
  const hijos = new Map<string, string[]>()
  const conPadre = new Set<string>()
  for (const { source, target } of aristas) {
    if (!labels.has(source) || !labels.has(target)) continue
    hijos.set(source, [...(hijos.get(source) ?? []), target])
    conPadre.add(target)
  }

  const posiciones = new Map<string, { x: number; y: number }>()
  let libre = 0
  const colocar = (id: string, nivel: number): number => {
    const h = alto(labels.get(id)!)
    posiciones.set(id, { x: nivel * COL, y: 0 }) // marca de visitado: corta ciclos y dobles padres
    const inicio = libre
    const centros = (hijos.get(id) ?? []).filter(c => !posiciones.has(c)).flatMap(c => posiciones.has(c) ? [] : [colocar(c, nivel + 1)])
    const centro = Math.max(inicio + h / 2, centros.length ? (centros[0] + centros[centros.length - 1]) / 2 : 0)
    posiciones.set(id, { x: nivel * COL, y: Math.round(centro - h / 2) })
    libre = Math.max(libre, centro + h / 2 + SEPARACION)
    return centro
  }
  const raices = nodos.filter(n => !conPadre.has(n.id)).map(n => n.id)
  for (const id of [...raices, ...labels.keys()]) if (!posiciones.has(id)) colocar(id, 0)
  return { posiciones, raices: new Set(raices) }
}
