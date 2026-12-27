import type { Tema } from '../../../types';
import { cargarTema as cargarDeTramitacion } from '../tramitacion-judicial/index';
import mapa from './mapa.json';

export const TEMAS_META = [
  { id: 1, titulo: "La Constitución Española de 1978. Las atribuciones de la Corona. Las Cortes Generales. La elaboración de las leyes. El Tribunal Constitucional", bloque: "general" },
  { id: 2, titulo: "Derecho de igualdad y no discriminación por razón de género. La Ley Orgánica 3/2007 para la igualdad efectiva de mujeres y hombres. La Ley Orgánica 1/2004 de protección integral contra la violencia de género", bloque: "general" },
  { id: 3, titulo: "El Gobierno y la Administración. Organización administrativa española", bloque: "general" },
  { id: 4, titulo: "La organización territorial del Estado. La Administración Local: la provincia y el municipio. Las Comunidades Autónomas: instituciones, competencias y Estatutos de Autonomía", bloque: "general" },
  { id: 5, titulo: "Organización de la Unión Europea. Competencias e instituciones", bloque: "general" },
  { id: 6, titulo: "El Poder Judicial. El Consejo General del Poder Judicial. La jurisdicción. La independencia judicial. El Ministerio Fiscal. Los sistemas de acceso a las carreras judicial y fiscal", bloque: "general" },
  { id: 7, titulo: "Organización y competencia del Tribunal Supremo, de la Audiencia Nacional, de los Tribunales Superiores de Justicia y de las Audiencias Provinciales", bloque: "general" },
  { id: 8, titulo: "Los Tribunales de Instancia y el Tribunal Central de Instancia: organización y competencia de sus Secciones. Los jueces de paz y las Oficinas de Justicia en los municipios", bloque: "general" },
  { id: 9, titulo: "La Carta de Derechos de los Ciudadanos ante la Justicia", bloque: "general" },
  { id: 10, titulo: "La modernización de la Oficina judicial. Tribunales de Instancia y Oficinas de Justicia en los municipios. La Administración de Justicia y las nuevas tecnologías", bloque: "general" },
  { id: 11, titulo: "El Cuerpo de Letrados de la Administración de Justicia: ingreso, categorías, adquisición y pérdida de la condición", bloque: "general" },
  { id: 12, titulo: "Cuerpos de funcionarios al servicio de la Administración de Justicia. Cuerpos especiales: el Cuerpo de Médicos Forenses: funciones", bloque: "general" },
  { id: 13, titulo: "Funciones y formas de acceso en los cuerpos generales al servicio de la Administración de Justicia", bloque: "general" },
  { id: 14, titulo: "Situaciones administrativas en los Cuerpos Generales de Funcionarios al Servicio de la Administración de Justicia", bloque: "general" },
  { id: 15, titulo: "Libertad sindical", bloque: "general" },
  { id: 16, titulo: "Los procedimientos declarativos en la LEC: juicio ordinario, juicio verbal y procedimientos especiales. Medios adecuados de solución de controversias y jurisdicción voluntaria", bloque: "general" },
  { id: 17, titulo: "Los procedimientos de ejecución en la LEC. Las medidas cautelares. Embargo, lanzamiento, remociones y depósitos judiciales", bloque: "general" },
  { id: 18, titulo: "Los procedimientos penales en la LECr: ordinario, abreviado, delitos leves y jurado. Los juicios rápidos. El procedimiento restaurativo", bloque: "general" },
  { id: 19, titulo: "Los procedimientos contencioso-administrativos: ordinario, abreviado y especiales", bloque: "general" },
  { id: 20, titulo: "El proceso laboral. Procedimiento ordinario, por despido y de Seguridad Social", bloque: "general" },
  { id: 21, titulo: "Los actos procesales: lugar, tiempo y forma. Defectos de los actos", bloque: "general" },
  { id: 22, titulo: "Las resoluciones de los órganos judiciales y del Letrado de la Administración de Justicia", bloque: "general" },
  { id: 23, titulo: "Los actos de comunicación con otros tribunales y autoridades. El auxilio judicial y la cooperación jurídica internacional", bloque: "general" },
  { id: 24, titulo: "Actos de comunicación a las partes: notificaciones, requerimientos, citaciones y emplazamientos", bloque: "general" },
  { id: 25, titulo: "El Registro Civil: Oficinas, hechos inscribibles, inscripciones, certificaciones y expedientes", bloque: "general" },
  { id: 26, titulo: "Archivo judicial y documentación judicial. Las juntas de expurgo", bloque: "general" },
] as const;

export type TemaMeta = typeof TEMAS_META[number];
export const TOTAL_TEMAS = TEMAS_META.length;

function unirMapas(titulo: string, temas: Tema[]): Tema['mapaMental'] {
  if (temas.length === 1) return temas[0].mapaMental;
  return {
    nodos: [
      { id: 'root', texto: titulo, nivel: 0, x: 0, y: 0 },
      ...temas.flatMap((t, i) => t.mapaMental.nodos.map(n => ({ ...n, id: `${i}-${n.id}` }))),
    ],
    aristas: temas.flatMap((t, i) => [
      { id: `${i}`, source: 'root', target: `${i}-root` },
      ...(t.mapaMental.aristas ?? []).map(a => ({ ...a, id: `${i}-${a.id}`, source: `${i}-${a.source}`, target: `${i}-${a.target}` })),
    ]),
  };
}

// Auxilio tiene programa propio, pero sus temas son los de Tramitación en otro orden; algunos reúnen varios.
export async function cargarTema(id: number): Promise<Tema> {
  const meta = TEMAS_META.find(t => t.id === id);
  if (!meta) throw new Error(`Tema con id ${id} no encontrado`);
  const [base, ...resto] = await Promise.all((mapa as Record<string, number[]>)[id].map(cargarDeTramitacion));
  return {
    ...base,
    ...meta,
    secciones: [base, ...resto].flatMap(t => t.secciones),
    mapaMental: unirMapas(meta.titulo, [base, ...resto]),
    esquemas: [base, ...resto].flatMap(t => t.esquemas),
    flashcards: [base, ...resto].flatMap(t => t.flashcards),
    preguntas: [base, ...resto].flatMap(t => t.preguntas),
  };
}
