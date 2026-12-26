// Generado por scripts/gen-temas-prisiones.mjs --opo=age — no editar a mano.
import type { Tema } from '../../../types'

export const TEMAS_META = [
  { id: 1, titulo: "La Constitución Española de 1978: principios y valores, derechos y deberes, garantía y suspensión.", bloque: "I. Organización pública" },
  { id: 2, titulo: "El Tribunal Constitucional. Reforma de la Constitución. La Corona: funciones del Rey, sucesión y regencia.", bloque: "I. Organización pública" },
  { id: 3, titulo: "Las Cortes Generales: composición, atribuciones y funcionamiento. El Defensor del Pueblo.", bloque: "I. Organización pública" },
  { id: 4, titulo: "El Poder Judicial: CGPJ, Tribunal Supremo y organización judicial.", bloque: "I. Organización pública" },
  { id: 5, titulo: "El Gobierno y la Administración: Presidente, Consejo de Ministros, designación, cese y responsabilidad.", bloque: "I. Organización pública" },
  { id: 6, titulo: "Gobierno Abierto: concepto y principios. Agenda 2030 y Objetivos de Desarrollo Sostenible.", bloque: "I. Organización pública" },
  { id: 7, titulo: "Ley 19/2013, de transparencia, acceso a la información pública y buen gobierno.", bloque: "I. Organización pública" },
  { id: 8, titulo: "La Administración General del Estado: órganos centrales, superiores y directivos, territoriales y en el exterior.", bloque: "I. Organización pública" },
  { id: 9, titulo: "Organización territorial: comunidades autónomas y competencias. La Administración local: provincia, municipio e isla.", bloque: "I. Organización pública" },
  { id: 10, titulo: "La Unión Europea: Consejo Europeo, Consejo, Parlamento, Comisión y Tribunal de Justicia.", bloque: "I. Organización pública" },
  { id: 11, titulo: "Leyes 39/2015 y 40/2015: procedimiento común, revisión de actos, recursos y contencioso-administrativo.", bloque: "I. Organización pública" },
  { id: 12, titulo: "Protección de datos personales: principios, derechos y obligaciones.", bloque: "I. Organización pública" },
  { id: 13, titulo: "El personal funcionario: clases, Registro Central, Oferta de Empleo, selección, provisión y situaciones.", bloque: "I. Organización pública" },
  { id: 14, titulo: "Derechos y deberes de los funcionarios, carrera, retribuciones, régimen disciplinario y Seguridad Social.", bloque: "I. Organización pública" },
  { id: 15, titulo: "El presupuesto del Estado: contenido, elaboración, estructura y ciclo presupuestario.", bloque: "I. Organización pública" },
  { id: 16, titulo: "Igualdad y violencia de género, igualdad LGTBI, discapacidad y dependencia.", bloque: "I. Organización pública" },
  { id: 17, titulo: "Atención al público: acogida e información al ciudadano. Atención de personas con discapacidad.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 18, titulo: "Servicios de información administrativa. Iniciativas, reclamaciones, quejas y peticiones.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 19, titulo: "Documento, registro y archivo: funciones, clases de archivo y criterios de ordenación.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 20, titulo: "Administración electrónica, servicios telemáticos, oficinas integradas, ventanilla única y Punto de Acceso General.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 21, titulo: "Informática básica: hardware, software, almacenamiento, sistemas operativos y seguridad de la información.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 22, titulo: "Windows: entorno gráfico, ventanas, iconos, menús, escritorio y menú inicio.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 23, titulo: "Explorador de Windows: carpetas, archivos, búsqueda, Este equipo, Acceso rápido, accesorios y herramientas.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 24, titulo: "Word 365: funciones, documentos, ficheros, impresión y personalización.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 25, titulo: "Excel 365: libros, hojas, celdas, fórmulas, funciones, gráficos y datos.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 26, titulo: "Access 365: tablas, consultas, formularios, informes y relaciones.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 27, titulo: "Outlook 365: correo, reglas, libreta de direcciones, Teams y OneDrive.", bloque: "II. Actividad administrativa y ofimática" },
  { id: 28, titulo: "Internet: navegadores, asistentes de IA en el puesto de trabajo, uso responsable y riesgos.", bloque: "II. Actividad administrativa y ofimática" },
] as const

export type TemaMeta = typeof TEMAS_META[number]
export const TOTAL_TEMAS = TEMAS_META.length // 28

export async function cargarTema(id: number): Promise<Tema> {
  if (id < 1 || id > TOTAL_TEMAS) throw new Error(`Tema con id ${id} no encontrado`)
  const fileName = `tema-${String(id).padStart(2, '0')}`
  const modulo = await import(`./${fileName}.json`)
  return modulo.default as Tema
}
