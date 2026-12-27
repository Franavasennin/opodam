import type { Tema } from '../../types'
import { repartirOpciones } from '../../services/opciones'
import * as cgpc from './cgpc/index'
import * as policiaLocal from './policia-local/index'
import * as auxEnfermeria from './aux-enfermeria/index'
import * as guardiaCivil from './guardia-civil/index'
import * as tramitacionJudicial from './tramitacion-judicial/index'
import * as auxJudicial from './aux-judicial/index'
import * as prisiones from './prisiones/index'
import * as administrativoAge from './administrativo-age/index'
import * as auxiliarAge from './auxiliar-age/index'
import * as securityPlus from './security-plus/index'
import * as awsSecurity from './aws-security/index'

export interface ModuloTopics {
  TEMAS_META: ReadonlyArray<{ id: number; titulo: string; bloque: string }>
  TOTAL_TEMAS: number
  cargarTema: (id: number) => Promise<Tema>
}

const ORIGEN: Record<string, ModuloTopics> = {
  'cgpc': cgpc,
  'policia-local': policiaLocal,
  'aux-enfermeria': auxEnfermeria,
  'guardia-civil': guardiaCivil,
  'tramitacion-judicial': tramitacionJudicial,
  'aux-judicial': auxJudicial,
  'prisiones': prisiones,
  'administrativo-age': administrativoAge,
  'auxiliar-age': auxiliarAge,
  'security-plus': securityPlus,
  'aws-security': awsSecurity,
}

// Toda la app lee los temas por aquí: así ninguna pantalla recibe la correcta siempre en la misma letra.
const MODULOS: Record<string, ModuloTopics> = Object.fromEntries(Object.entries(ORIGEN).map(([slug, m]) => [slug, {
  ...m,
  cargarTema: async (id: number) => {
    const tema = await m.cargarTema(id)
    return { ...tema, preguntas: tema.preguntas.map(repartirOpciones) }
  },
}]))

export function obtenerTopics(slug: string): ModuloTopics {
  const modulo = MODULOS[slug]
  if (!modulo) throw new Error(`Oposicion sin topics: ${slug}`)
  return modulo
}

// Compatibilidad: re-export de CGPC para consumidores que aun no pasan slug.
export { TEMAS_META, TOTAL_TEMAS, cargarTema } from './cgpc/index'
export type { TemaMeta } from './cgpc/index'
