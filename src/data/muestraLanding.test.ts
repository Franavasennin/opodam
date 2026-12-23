/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getPreguntaCorrecta, type Tema } from '../types'
import { OPOSICIONES } from './oposiciones'
import { ARTICULO_MUESTRA, PREGUNTAS_MUESTRA, SIN_PAGINA_PUBLICA } from './muestraLanding'

const raiz = process.cwd()
const leerTema = (slug: string, n: number): Tema => JSON.parse(
  readFileSync(join(raiz, 'src/data/topics', slug, `tema-${String(n).padStart(2, '0')}.json`), 'utf8'))

describe('contenido de muestra de la portada', () => {
  it.each(PREGUNTAS_MUESTRA)('la pregunta $id de $slug coincide con el temario', m => {
    const p = leerTema(m.slug, m.tema).preguntas.find(q => q.id === m.id)!
    expect(p).toMatchObject({ enunciado: m.enunciado, opciones: m.opciones, explicacion: m.explicacion })
    expect(getPreguntaCorrecta(p)).toBe(m.correcta)
  })

  it('el artículo y la flashcard coinciden con el temario', () => {
    const { slug, tema, titulo, apartados, flashcard } = ARTICULO_MUESTRA
    const t = leerTema(slug, tema)
    const contenido = t.secciones.find(s => s.titulo === titulo)!.contenido
    for (const a of apartados) expect(contenido).toContain(`${a.n}. ${a.texto}`)
    expect(t.flashcards).toContainEqual(flashcard)
  })

  it('cada oposición pública enlaza a una página que existe', () => {
    for (const op of OPOSICIONES.filter(o => o.disponible && !o.privado)) {
      expect(existsSync(join(raiz, 'public/oposiciones', op.slug, 'index.html')), op.slug)
        .toBe(!SIN_PAGINA_PUBLICA.includes(op.slug))
    }
  })
})
