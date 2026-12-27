import { test, expect } from 'vitest'
import { buildSystemPrompt, quitarAvisoFalso, normalizarFlashcard, normalizarPregunta } from '../functions/tutor-chat.cjs'

test('normalizarFlashcard soporta ambos formatos', () => {
  expect(normalizarFlashcard({ anverso: 'a', reverso: 'b' })).toEqual({ front: 'a', back: 'b' })
  expect(normalizarFlashcard({ pregunta: 'p', respuesta: 'r' })).toEqual({ front: 'p', back: 'r' })
})

test('normalizarPregunta resuelve la opción correcta en ambos formatos', () => {
  expect(normalizarPregunta({ enunciado: 'e', opciones: ['x','y'], correcta: 1 }).correctaTexto).toBe('y')
  expect(normalizarPregunta({ enunciado: 'e', opciones: ['x','y','z'], respuestaCorrecta: 2 }).correctaTexto).toBe('z')
})

test('buildSystemPrompt incluye el título, las secciones y la regla de aviso', () => {
  const prompt = buildSystemPrompt({
    titulo: 'Tema Test',
    secciones: [{ titulo: 'S1', contenido: 'contenido uno' }],
    flashcards: [{ anverso: 'fa', reverso: 'fb' }],
    preguntas: [{ enunciado: 'pe', opciones: ['o1','o2'], correcta: 0 }],
  })
  expect(prompt).toMatch(/Tema Test/)
  expect(prompt).toMatch(/contenido uno/)
  expect(prompt).toMatch(/no aparece en el temario oficial/i)
  expect(prompt).toMatch(/aunque sea de pasada o sin definirlo/)
})

test('quitarAvisoFalso solo quita el aviso si el concepto sale en el temario', () => {
  const aviso = '⚠️ Esto no aparece en el temario oficial de este tema:'
  const contexto = { secciones: [{ titulo: 'Autorización', contenido: 'IAM Access Analyzer detecta accesos. La ley lo exige.' }] }
  expect(quitarAvisoFalso(aviso + ' IAM gestiona permisos.', '¿Qué es IAM?', contexto)).toBe('IAM gestiona permisos.')
  expect(quitarAvisoFalso('**' + aviso + '**\n\nIAM.', 'Explícame IAM', contexto)).toBe('IAM.')
  expect(quitarAvisoFalso(aviso + ' Si algo puede…', '¿Qué es la ley de Murphy?', contexto)).toMatch(/^⚠️/)
  expect(quitarAvisoFalso('IAM.', '¿Qué es IAM?', contexto)).toBe('IAM.')
  expect(quitarAvisoFalso(aviso + ' x', '¿Qué es IAM?', undefined)).toMatch(/^⚠️/)
  // Números y siglas cortas cuentan; las palabras repartidas entre secciones, no.
  const ley = { secciones: [{ titulo: 'Artículo 14', contenido: 'La ley dice que el recurso cabe.' }, { titulo: 'Otra', contenido: 'La alzada.' }] }
  for (const q of ['¿Qué dice el artículo 53 de la ley?', '¿Qué es la ley de IA?', '¿Qué es el recurso de alzada?'])
    expect(quitarAvisoFalso(aviso + ' x', q, ley)).toMatch(/^⚠️/)
  expect(quitarAvisoFalso(aviso + ' x', '¿Qué dice el artículo 14 de la ley?', ley)).toBe('x')
  // Respeta el formato de lo que sigue y no deja frases cortadas ni respuestas vacías.
  expect(quitarAvisoFalso(aviso + '\n\n**IAM** es…', '¿Qué es IAM?', contexto)).toBe('**IAM** es…')
  expect(quitarAvisoFalso(aviso + '\n\n* uno\n* dos', '¿Qué es IAM?', contexto)).toBe('* uno\n* dos')
  expect(quitarAvisoFalso(aviso.slice(0, -1) + ', pero…', '¿Qué es IAM?', contexto)).toMatch(/^⚠️/)
  expect(quitarAvisoFalso(aviso, '¿Qué es IAM?', contexto)).toBe(aviso)
})
