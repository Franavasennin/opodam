/**
 * Contenido real del temario que enseña la portada, copiado a mano para no
 * descargar los JSON de los temas en la primera visita. `muestraLanding.test.ts`
 * falla si deja de coincidir con ellos.
 */
export interface PreguntaMuestra {
  id: string
  slug: string
  tema: number
  enunciado: string
  opciones: string[]
  correcta: number
  explicacion: string
}

export const PREGUNTAS_MUESTRA: PreguntaMuestra[] = [
  {
    id: 'p17-05', slug: 'prisiones', tema: 17,
    enunciado: 'La Ley de Presupuestos no puede crear:',
    opciones: ['Gastos', 'Programas', 'Tributos', 'Créditos'],
    correcta: 2,
    explicacion: 'Art. 134.7 CE.',
  },
  {
    id: 'p7-11', slug: 'aux-enfermeria', tema: 7,
    enunciado: '¿Cuál es la puntuación mínima de la escala de Glasgow?',
    opciones: ['3 puntos', '0 puntos', '5 puntos', '1 punto'],
    correcta: 0,
    explicacion: 'La puntuación mínima de la escala de Glasgow es 3, que indica ausencia total de respuesta en los tres apartados evaluados.',
  },
  {
    id: 'p1-01', slug: 'guardia-civil', tema: 1,
    enunciado: '¿Dónde se firmó la Carta de las Naciones Unidas?',
    opciones: ['San Francisco, Estados Unidos', 'Nueva York, Estados Unidos', 'Ginebra, Suiza', 'Londres, Reino Unido'],
    correcta: 0,
    explicacion: 'La Carta de las Naciones Unidas se firmó en San Francisco, Estados Unidos el 26 de junio de 1945.',
  },
]

/** Tema 17 de Prisiones: el artículo de la primera pregunta, tal y como está en el temario. */
export const ARTICULO_MUESTRA = {
  slug: 'prisiones',
  tema: 17,
  titulo: 'Constitución · Art. 134',
  apartados: [
    { n: 1, texto: 'Corresponde al Gobierno la elaboración de los Presupuestos Generales del Estado y a las Cortes Generales, su examen, enmienda y aprobación.' },
    { n: 7, texto: 'La Ley de Presupuestos no puede crear tributos. Podrá modificarlos cuando una ley tributaria sustantiva así lo prevea.' },
  ],
  flashcard: {
    id: 'f17-01',
    pregunta: 'Según el art. 134.1 CE, corresponde al Gobierno la elaboración de los Presupuestos Generales del Estado y a las Cortes Generales:',
    respuesta: 'Su examen, enmienda y aprobación. Art. 134.1 CE.',
  },
}

/** Disponible en la app, pero todavía sin página en public/oposiciones/. */
export const SIN_PAGINA_PUBLICA = ['aux-judicial']
