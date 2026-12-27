import { describe, it, expect, vi, afterEach } from 'vitest'
import { buscar, fusionar, temasQueMencionan, decodificarVector, type Puntuado } from './retrieval'

// Sin modelo semántico, el tutor depende solo de BM25.
vi.mock('@xenova/transformers', () => ({ pipeline: async () => { throw new Error('sin modelo') } }))

describe('decodificarVector', () => {
  it('base64 int8 → Float32 dividido por 127', () => {
    const bytes = new Uint8Array([127, (-64) & 0xff, 0])
    const v = decodificarVector(btoa(String.fromCharCode(...bytes)))
    expect(v[0]).toBeCloseTo(1, 5)
    expect(v[1]).toBeCloseTo(-64 / 127, 5)
    expect(v[2]).toBe(0)
  })
})

describe('fusionar', () => {
  it('normaliza min-max y combina al 50/50', () => {
    const lex: Puntuado[] = [{ i: 0, score: 10 }, { i: 1, score: 0 }]
    const sem: Puntuado[] = [{ i: 0, score: 0 }, { i: 1, score: 4 }]
    const r = fusionar(lex, sem, 0.5, 0.5)
    const m = new Map(r.map(x => [x.i, x.score]))
    expect(m.get(0)).toBeCloseTo(0.5, 5)
    expect(m.get(1)).toBeCloseTo(0.5, 5)
  })
  it('sin lista semántica devuelve el orden léxico', () => {
    const lex: Puntuado[] = [{ i: 2, score: 5 }, { i: 3, score: 1 }]
    const r = fusionar(lex, [], 0.5, 0.5)
    expect(r[0].i).toBe(2)
  })
})

describe('temasQueMencionan', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('busca al principio de palabra, sin tildes y sin repetir temas', async () => {
    const chunks = [
      { t: 9, ti: '', c: 'Roles de IAM y políticas' }, { t: 9, ti: '', c: 'IAM Identity Center' },
      { t: 2, ti: '', c: 'Un diamante' }, { t: 4, ti: '', c: 'Autenticación (MFA)' },
    ]
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ chunks }) })))
    expect(await temasQueMencionan('prueba', 'iam')).toEqual([9])
    expect(await temasQueMencionan('prueba', 'autenticacion (')).toEqual([4])
  })
})

describe('buscar', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sin búsqueda semántica devuelve primero lo más relevante, no lo primero del temario', async () => {
    const chunks = [
      { t: 1, ti: '', c: 'Controles de detección. Se apoya en IAM entre otros muchos servicios de registro y auditoría' },
      { t: 9, ti: '', c: 'IAM: usuarios IAM y roles IAM' },
    ]
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ chunks }) })))
    expect((await buscar('orden', '¿Qué es IAM?', 1)).map(r => r.temaId)).toEqual([9])
  })
})
