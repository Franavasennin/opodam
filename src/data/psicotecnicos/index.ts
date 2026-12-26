import type { PreguntaTest } from '../../components/test/MotorTest'

export const CATEGORIAS = [
  { id: 'series-numericas', titulo: 'Series numéricas' },
  { id: 'razonamiento-verbal', titulo: 'Razonamiento verbal' },
  { id: 'razonamiento-logico', titulo: 'Razonamiento lógico' },
  { id: 'ortografia-calculo', titulo: 'Ortografía y cálculo' },
  { id: 'razonamiento-mecanico', titulo: 'Razonamiento mecánico' },
] as const

// El examen de Auxiliar AGE pide estas tres aptitudes, con banco propio.
const CATEGORIAS_AUX = [
  { id: 'aux-administrativas', titulo: 'Aptitud administrativa' },
  { id: 'aux-numericas', titulo: 'Aptitud numérica' },
  { id: 'aux-verbales', titulo: 'Aptitud verbal' },
] as const

export const categoriasDe = (slug?: string) => (slug === 'auxiliar-age' ? CATEGORIAS_AUX : CATEGORIAS)

export type CategoriaId = typeof CATEGORIAS[number]['id']

export async function cargarCategoria(id: string): Promise<PreguntaTest[]> {
  try {
    const modulo = await import(`./${id}.json`)
    return (modulo.default as PreguntaTest[]) ?? []
  } catch {
    return []
  }
}
