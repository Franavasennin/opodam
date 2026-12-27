// Genera src/data/topics/prisiones/ (temas + index.ts) a partir de:
//   - scripts/prisiones.json              → los 50 temas oficiales y sus normas (Anexo I, BOE-A-2026-13226)
//   - BOE (legislación consolidada)       → texto literal de los artículos de SEL (lib-boe.mjs)
//   - scripts/prisiones-manual/tema-NN.mjs → apuntes propios para lo que no sale del BOE (por tema)
//   - scripts/prisiones-preguntas/tema-NN.mjs → banco de preguntas (ver formato abajo)
// Uso: node scripts/gen-temas-prisiones.mjs [--check] [N ...]
//   --check: valida preguntas contra el BOE y no escribe nada.
//
// Pregunta (tupla): [enunciado, correcta, [d1, d2, d3], explicacion, 'LOGP 76', 'clave1|clave2', 'd'?]
//   - la correcta se escribe PRIMERA: el script baraja las opciones (semilla fija por pregunta).
//   - 'LOGP 76' = norma + artículo del que sale; cada fragmento de `clave` debe aparecer en ese artículo
//     (así un plazo o una cifra mal copiados rompen la generación en vez de llegar a un alumno).
//   - clave '' = sin comprobación (temas sin texto del BOE). 'd' = dificultad "dificil".
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { cargarNorma, rutas, seleccionar } from './lib-boe.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let OUT = path.join(ROOT, 'src/data/topics/prisiones')
let MANUAL = path.join(ROOT, 'scripts/prisiones-manual')
let PREG = path.join(ROOT, 'scripts/prisiones-preguntas')

export const NORMAS = {
  CE: ['BOE-A-1978-31229', 'Constitución'],
  DP: ['BOE-A-1981-10325', 'LO 3/1981 Defensor del Pueblo'],
  LOPJ: ['BOE-A-1985-12666', 'LOPJ'],
  EOMF: ['BOE-A-1982-837', 'Estatuto del Ministerio Fiscal'],
  L50: ['BOE-A-1997-25336', 'Ley 50/1997 del Gobierno'],
  L40: ['BOE-A-2015-10566', 'Ley 40/2015'],
  L39: ['BOE-A-2015-10565', 'Ley 39/2015'],
  LOGP: ['BOE-A-1979-23708', 'LOGP'],
  RP: ['BOE-A-1996-3307', 'Reglamento Penitenciario'],
  EBEP: ['BOE-A-2015-11719', 'EBEP'],
  L53: ['BOE-A-1985-151', 'Ley 53/1984 de Incompatibilidades'],
  RD33: ['BOE-A-1986-1216', 'RD 33/1986'],
  L9: ['BOE-A-2017-12902', 'Ley 9/2017 de Contratos'],
  L45: ['BOE-A-2015-11072', 'Ley 45/2015 de Voluntariado'],
  LOI: ['BOE-A-2007-6115', 'LO 3/2007 de Igualdad'],
  LOVG: ['BOE-A-2004-21760', 'LO 1/2004 de Violencia de Género'],
  L39D: ['BOE-A-2006-21990', 'Ley 39/2006 de Dependencia'],
  RD203: ['BOE-A-2021-5032', 'RD 203/2021'],
  L19: ['BOE-A-2013-12887', 'Ley 19/2013 de Transparencia'],
  L47: ['BOE-A-2003-21614', 'Ley 47/2003 General Presupuestaria'],
  LOEP: ['BOE-A-2012-5730', 'LO 2/2012'],
  CP: ['BOE-A-1995-25444', 'Código Penal'],
  LECRIM: ['BOE-A-1882-6036', 'LECrim'],
  HC: ['BOE-A-1984-11620', 'LO 6/1984 de Habeas Corpus'],
  L23: ['BOE-A-2014-12029', 'Ley 23/2014'],
  RD782: ['BOE-A-2001-13171', 'RD 782/2001'],
  LOEX: ['BOE-A-2000-544', 'LO 4/2000'],
  RD207: ['BOE-A-2024-3793', 'RD 207/2024 Estructura del Ministerio del Interior'],
  RD122: ['BOE-A-2015-2115', 'RD 122/2015 Estatuto de Trabajo Penitenciario y Formación para el Empleo'],
  L36: ['BOE-A-1977-12678', 'Ley 36/1977 Cuerpos Especiales Penitenciarios'],
}

// Artículos que entran en cada tema (nº global 1-50 del Anexo I). Acotados a lo que pide el epígrafe.
export const SEL = {
  1: [['CE', '1-96'], ['DP', '1-37']],
  2: [['CE', '117-127 y 159-165'], ['LOPJ', '1-20, 53-98, 104-106 y 558-584'], ['EOMF', '1-28']],
  3: [['CE', '97-116'], ['L50', '1-29'], ['L40', '54-80']],
  4: [['CE', '137-158']],
  6: [['RD207', '1 y 7-8'], ['RD122', '1-18']],
  7: [['L36', '1-20'], ['LOGP', '79-80']],
  8: [['EBEP', '14-54 y 93-98'], ['L53', '1-20'], ['RD33', '1-51']],
  9: [['EBEP', '8-13, 55-68 y 78-92']],
  10: [['L9', '1-27, 99-105, 131-187 y 188-213']],
  11: [['L45', '1-24']],
  12: [['LOI', '1-35'], ['LOVG', '1-4 y 17-28'], ['L39D', '1-15 y 25-27'], ['RD203', '1-12']],
  13: [['L19', '1-40']],
  14: [['L39', '13-25']],
  15: [['CE', '9 y 103'], ['L39', '34-52 y 106-133']],
  16: [['L39', '1-12 y 53-105'], ['L40', '1-7 y 25-31']],
  17: [['CE', '134-136'], ['L47', '26-50'], ['LOEP', '1-12']],
  18: [['CP', '1-9']],
  19: [['CP', '10-26']],
  20: [['CP', '27-60']],
  21: [['CP', '39-49, 80-108 y 130-137']],
  22: [['CP', '138-156, 163-172, 234-242 y 368-378']],
  23: [['CP', '173-216, 390-399 y 402-403']],
  24: [['CP', '404-445']],
  25: [['CP', '446-542']],
  26: [['LECRIM', '1-7, 100-128, 141-165 y 486-544']],
  27: [['LECRIM', '216-238, 299-325, 622-645, 649-665, 757-794, 847-852 y 954-961'], ['HC', '1-9']],
  28: [['L23', '1-13 y 63-92']],
  29: [['CE', '25'], ['LOGP', '1-2']],
  30: [['LOGP', '3-6'], ['RP', '4-5']],
  31: [['LOGP', '19-22, 36-40, 54 y 73-75'], ['RP', '207-230']],
  32: [['LOGP', '15-25 y 49-53'], ['RP', '15-62']],
  33: [['LOGP', '45'], ['RP', '63-72']],
  34: [['LOGP', '7-10'], ['RP', '10-14, 73-79 y 96-98']],
  35: [['LOGP', '10'], ['RP', '80-95']],
  36: [['LOGP', '59-72'], ['RP', '100-109']],
  37: [['LOGP', '55-72'], ['RP', '110-131']],
  38: [['LOGP', '26-35'], ['RP', '132-153'], ['RD782', '1-23']],
  39: [['LOGP', '47-48'], ['RP', '154-162']],
  40: [['CP', '89-94'], ['RP', '22-30 y 192-206'], ['LOEX', '57']],
  41: [['CP', '35-38, 49 y 80-87'], ['RP', '163-191']],
  42: [['LOGP', '41-46'], ['RP', '231-264']],
  43: [['LOGP', '76-78'], ['LOPJ', '92'], ['LOPJ', '#Disposición adicional quinta']],
  44: [['RP', '265-286']],
  45: [['RP', '15-30']],
  46: [['RP', '15-21, 41-51 y 63-72']],
  47: [['RP', '287-325'], ['L47', '119-126']],
}

const args = process.argv.slice(2)
const CHECK = args.includes('--check')
const soloTemas = args.filter(a => /^\d+$/.test(a)).map(Number)

// --opo=age: mismo motor para Administrativo AGE; cambia carpetas, normas, artículos y programa.
const opo = args.find(a => a.startsWith('--opo='))?.slice(6)
const m = opo ? await import('./age.mjs') : null
const AGE = m && (opo === 'aux' ? { ...m.AUX, NORMAS: m.NORMAS } : m)
if (AGE) {
  OUT = path.join(ROOT, 'src/data/topics', opo === 'aux' ? 'auxiliar-age' : 'administrativo-age')
  MANUAL = path.join(ROOT, 'scripts/age-manual')
  PREG = path.join(ROOT, 'scripts/age-preguntas')
  for (const [mapa, nuevo] of [[NORMAS, AGE.NORMAS], [SEL, AGE.SEL]]) {
    for (const k of Object.keys(mapa)) delete mapa[k]
    Object.assign(mapa, nuevo)
  }
}
const temas = AGE
  ? AGE.BLOQUES.flatMap(([bloque, titulos]) => titulos.map(titulo => ({ titulo, bloque })))
  : JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/prisiones.json'), 'utf8'))
    .bloques.flatMap((b, bi) => b.temas.map(t => ({ ...t, bloque: bi === 0 ? 'general' : 'especifico' })))

const normaCache = new Map()
async function norma(clave) {
  if (!NORMAS[clave]) throw new Error(`Norma desconocida: ${clave}`)
  if (!normaCache.has(clave)) normaCache.set(clave, await cargarNorma(NORMAS[clave][0]))
  return normaCache.get(clave)
}

const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9%€]+/g, ' ').trim()

async function textoFuente(ref) {
  const esp = ref.match(/^(\w+)\s+#(.+)$/) // bloque no numerado: 'LOPJ #Disposición adicional quinta'
  if (esp) {
    const n = await norma(esp[1])
    const b = n.bloques.find(x => x.titulo.toLowerCase() === esp[2].toLowerCase())
    if (!b) throw new Error(`Bloque no encontrado: ${ref}`)
    return plano(b.parrafos.join(' '))
  }
  const m = ref.match(/^(\w+)\s+(\d+)\s*(bis|ter|quater|quinquies)?$/i)
  if (!m) throw new Error(`Fuente mal formada: "${ref}"`)
  const n = await norma(m[1])
  const suf = (m[3] || '').toLowerCase()
  const b = n.bloques.find(x => x.num === +m[2] && (x.sufijo || '') === suf && x.tipo === 'precepto')
    || n.bloques.find(x => x.num != null && x.num <= +m[2] && (x.hasta ?? x.num) >= +m[2] && x.tipo === 'precepto')
  if (!b) throw new Error(`Artículo no encontrado: ${ref}`)
  return plano(`${b.nombre || ''} ${b.parrafos.join(' ')}`)
}

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Administrativo y Auxiliar guardan apuntes y preguntas en scripts/age-{apuntes,preguntas}*.mjs,
// cada uno { nºTema: [...] }; los archivos que comparten tema se suman.
async function cargarBanco(prefijo) {
  const banco = {}
  for (const f of fs.readdirSync(path.join(ROOT, 'scripts')).filter(f => f.startsWith(prefijo) && f.endsWith('.mjs')).sort()) {
    const mod = (await import(pathToFileURL(path.join(ROOT, 'scripts', f)).href)).default
    for (const [k, v] of Object.entries(mod)) (banco[k] ??= []).push(...v)
  }
  return banco
}
const BANCOS = AGE && { [MANUAL]: await cargarBanco('age-apuntes'), [PREG]: await cargarBanco('age-preguntas') }

async function cargarModulo(dir, n) {
  if (BANCOS) return BANCOS[dir][n] ?? null
  const f = path.join(dir, `tema-${String(n).padStart(2, '0')}.mjs`)
  if (!fs.existsSync(f)) return null
  return (await import(pathToFileURL(f).href)).default
}

let errores = 0
const fallo = (n, msg) => { errores++; console.error(`  ✗ tema ${n}: ${msg}`) }

async function construirPreguntas(n, tuplas) {
  const out = []
  const vistos = new Set()
  let k = 0
  for (const t of tuplas) {
    k++
    const [enun, ok, malas, expl, fuente, clave, dif] = t
    const id = `p${String(n).padStart(2, '0')}-${String(k).padStart(2, '0')}`
    if (!enun || !ok || !Array.isArray(malas) || malas.length !== 3 || !expl) { fallo(n, `${id} mal formada`); continue }
    const todas = [ok, ...malas]
    if (new Set(todas.map(o => o.toLowerCase().trim())).size !== 4) { fallo(n, `${id} opciones repetidas: ${enun.slice(0, 50)}`); continue }
    if (vistos.has(plano(enun))) { fallo(n, `${id} enunciado repetido`); continue }
    vistos.add(plano(enun))
    if (clave) {
      try {
        const txt = await textoFuente(fuente)
        for (const frag of clave.split('|')) {
          if (!txt.includes(plano(frag))) fallo(n, `${id} (${fuente}): "${frag}" no aparece en el artículo`)
        }
      } catch (e) { fallo(n, `${id}: ${e.message}`) }
    }
    const r = rng(n * 1000 + k)
    const orden = [0, 1, 2, 3].sort(() => r() - 0.5)
    out.push({
      id,
      enunciado: enun,
      opciones: orden.map(i => todas[i]),
      respuestaCorrecta: orden.indexOf(0),
      explicacion: expl,
      dificultad: dif === 'd' ? 'dificil' : 'normal',
    })
  }
  return out
}

function flashcards(n, preguntas) {
  const cand = preguntas.filter(p => p.enunciado.length <= 160)
  const paso = Math.max(1, Math.floor(cand.length / 8))
  return cand.filter((_, i) => i % paso === 0).slice(0, 8).map((p, i) => ({
    id: `f${String(n).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
    pregunta: p.enunciado,
    respuesta: `${p.opciones[p.respuestaCorrecta]}. ${p.explicacion}`,
  }))
}

const titSeccion = (clave, b) => {
  const n = `${b.num}${b.sufijo ? ' ' + b.sufijo : ''}${b.hasta ? '-' + b.hasta : ''}`
  return `${NORMAS[clave][1]} · Art. ${n}${b.nombre ? '. ' + b.nombre : ''}`
}


// Esquema y mapa mental automáticos: estructura del tema (norma → artículos/apartados) a partir de las secciones.
const limpia = (x, n = 55) => x.replace(/["\[\]{}()<>#;|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
const recorta = (x, n = 75) => { const t = limpia(x, 999); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '') + '…' }

// Muchas leyes no titulan sus artículos: «Art. 1, Art. 2…» no enseña nada. En ese caso se agrupan por
// títulos y capítulos oficiales (el nivel más fino que quepa) o, si no los hay, se cita cómo empiezan.
const MAX_RAMAS = 10
function ramas(secs) {
  const sueltos = secs.filter(s => /^Art\. [\d-]+( \w+)?$/.test(s.h))
  if (sueltos.length < secs.length / 2) return secs.slice(0, 8).map(s => limpia(s.h))
  const n = s => s.h.replace(/^Art\. /, '')
  const conInicio = s => sueltos.includes(s) ? recorta(`${s.h} · ${s.contenido.split('\n')[0].replace(/^1\.\s*/, '')}`) : recorta(s.h)
  if (secs.length <= MAX_RAMAS) return secs.map(conInicio)
  const fondo = Math.max(...secs.map(s => s.ruta.length))
  let mejor = null
  for (let d = 1; d <= fondo; d++) {
    const gs = []
    for (const s of secs) {
      const clave = s.ruta.slice(0, d).join('|')
      if (gs.at(-1)?.clave === clave) gs.at(-1).secs.push(s)
      else gs.push({ clave, nombre: s.ruta.slice(0, d).at(-1), secs: [s] })
    }
    if (gs.length > 1 && (gs.length <= MAX_RAMAS || !mejor)) mejor = gs
  }
  if (!mejor) return secs.slice(0, MAX_RAMAS).map(conInicio)
  const todas = mejor.flatMap(({ nombre, secs: g }) =>
    !nombre ? g.map(conInicio) : recorta(`${g.length > 1 ? `Arts. ${n(g[0])}-${n(g.at(-1))}` : g[0].h} · ${nombre}`))
  return todas.slice(0, MAX_RAMAS)
}

function estructura(titulo, secciones, rutaDe) {
  const grupos = new Map()
  for (const sec of secciones) {
    const [g, ...r] = sec.titulo.split(' · ')
    const h = r.join(' · ').replace(/^Art\. /, 'Art. ') || sec.titulo
    if (!grupos.has(g)) grupos.set(g, [])
    grupos.get(g).push({ h, contenido: sec.contenido, ruta: rutaDe.get(sec) ?? [] })
  }
  const gs = [...grupos.entries()].slice(0, 8).map(([g, hs]) => [limpia(g, 40), ramas(hs)])
  const raiz = limpia(titulo.split(/[.:]/)[0], 45)
  let code = 'graph LR\n  R["' + raiz + '"]'
  const nodos = [{ id: 'root', texto: raiz, nivel: 0, x: 0, y: 0 }], aristas = []
  gs.forEach(([g, hs], i) => {
    code += `\n  R --> G${i}["${g}"]`
    nodos.push({ id: 'g' + i, texto: g, nivel: 1, x: 0, y: 0 }); aristas.push({ desde: 'root', hasta: 'g' + i })
    hs.forEach((h, j) => {
      code += `\n  G${i} --> G${i}_${j}["${h}"]`
      nodos.push({ id: `g${i}_${j}`, texto: h, nivel: 2, x: 0, y: 0 }); aristas.push({ desde: 'g' + i, hasta: `g${i}_${j}` })
    })
  })
  return { esquemas: [{ tipo: 'mermaid', titulo: 'Estructura del tema', codigo: code }], mapaMental: { nodos, aristas } }
}

fs.mkdirSync(OUT, { recursive: true })
let totalPreg = 0
for (let n = 1; n <= temas.length; n++) {
  if (soloTemas.length && !soloTemas.includes(n)) continue
  const t = temas[n - 1]
  const origen = AGE?.ORIGEN[n] ?? [n]
  const reunir = async dir => (await Promise.all(origen.map(o => cargarModulo(dir, o)))).flatMap(x => x || [])
  const secciones = await reunir(MANUAL)
  const rutaDe = new Map()
  for (const [clave, spec] of SEL[n] || []) {
    const nm = await norma(clave)
    if (spec.startsWith('#')) {
      const bs = nm.bloques.filter(b => b.titulo.toLowerCase() === spec.slice(1).toLowerCase())
      if (!bs.length) fallo(n, `${clave} ${spec}: bloque no encontrado`)
      for (const b of bs) secciones.push({ titulo: `${NORMAS[clave][1]} · ${b.titulo}`, contenido: b.parrafos.join('\n') })
      continue
    }
    const arts = seleccionar(nm, spec)
    if (!arts.length) fallo(n, `${clave} ${spec}: sin artículos`)
    const rs = rutas(nm)
    for (const b of arts) {
      const sec = { titulo: titSeccion(clave, b), contenido: b.parrafos.join('\n') }
      rutaDe.set(sec, rs.get(b))
      secciones.push(sec)
    }
  }
  if (!secciones.length) fallo(n, 'sin contenido (falta scripts/prisiones-manual/tema-NN.mjs)')
  const tuplas = await reunir(PREG)
  const preguntas = await construirPreguntas(n, tuplas)
  totalPreg += preguntas.length
  const tema = {
    id: n,
    titulo: t.titulo.replace(/\s+/g, ' ').replace('pen/a', 'pena').trim(),
    bloque: AGE ? 'general' : t.bloque,
    secciones,
    ...estructura(t.titulo, secciones, rutaDe),
    flashcards: flashcards(n, preguntas),
    preguntas,
  }
  if (!CHECK) fs.writeFileSync(path.join(OUT, `tema-${String(n).padStart(2, '0')}.json`), JSON.stringify(tema, null, 2) + '\n', 'utf8')
  console.log(`tema ${String(n).padStart(2)}: ${secciones.length} secciones, ${preguntas.length} preguntas`)
}

if (!CHECK && !soloTemas.length) {
  const meta = temas.map((t, i) => `  { id: ${i + 1}, titulo: ${JSON.stringify(t.titulo.replace(/\s+/g, ' ').replace('pen/a', 'pena').trim())}, bloque: ${JSON.stringify(t.bloque)} },`).join('\n')
  fs.writeFileSync(path.join(OUT, 'index.ts'), `// Generado por scripts/gen-temas-prisiones.mjs${AGE ? ' --opo=age' : ''} — no editar a mano.
import type { Tema } from '../../../types'

export const TEMAS_META = [
${meta}
] as const

export type TemaMeta = typeof TEMAS_META[number]
export const TOTAL_TEMAS = TEMAS_META.length // ${temas.length}

export async function cargarTema(id: number): Promise<Tema> {
  if (id < 1 || id > TOTAL_TEMAS) throw new Error(\`Tema con id \${id} no encontrado\`)
  const fileName = \`tema-\${String(id).padStart(2, '0')}\`
  const modulo = await import(\`./\${fileName}.json\`)
  return modulo.default as Tema
}
`, 'utf8')
}
console.log(`\n${totalPreg} preguntas, ${errores} errores`)
process.exit(errores ? 1 : 0)
