// Cliente mínimo del BOE (legislación consolidada) para generar temarios literales.
// Baja el texto completo de una norma, lo cachea en el temporal del sistema y lo
// devuelve troceado por artículo (con la última versión vigente de cada bloque).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const API = 'https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/'
const CACHE = process.env.BOE_CACHE || path.join(os.tmpdir(), 'opodam-boe-cache')
fs.mkdirSync(CACHE, { recursive: true })

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
function limpiar(s) {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, ' ')
    .trim()
}

async function descargar(id) {
  const f = path.join(CACHE, `${id}.xml`)
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8')
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`${API}${id}/texto`, { headers: { Accept: 'application/xml' } })
    if (r.ok) {
      const x = await r.text()
      fs.writeFileSync(f, x)
      return x
    }
    await new Promise(res => setTimeout(res, 1500 * (i + 1)))
  }
  throw new Error(`BOE ${id}: no se pudo descargar`)
}

const SUF = '(bis|ter|qu[aá]ter|quinquies|sexies|septies|octies|nonies|decies)'
const NUM = new RegExp('^Art[ií]culo\\s+(\\d+)(?:\\s+' + SUF + ')?\\b\\.?\\s*(.*)$', 'i')
const RANGO = /^Art[ií]culos\s+(\d+)\s+a\s+(\d+)/i
const ORD = new RegExp('^Art[ií]culo\\s+([a-záéíóúü ]+?)(?:\\s+' + SUF + ')?\\.?\\s*$', 'i')

// Ordinales escritos en letra ("décimo tercero", "cuadragésimo séptimo") → número. Las leyes antiguas (LOGP) numeran así.
const UNI = { primero: 1, primer: 1, segundo: 2, tercero: 3, tercer: 3, cuarto: 4, quinto: 5, sexto: 6, septimo: 7, octavo: 8, noveno: 9 }
const DEC = { decimo: 10, vigesimo: 20, trigesimo: 30, cuadragesimo: 40, quincuagesimo: 50, sexagesimo: 60, septuagesimo: 70, octogesimo: 80, nonagesimo: 90 }
const ESP = { undecimo: 11, duodecimo: 12, decimotercero: 13, decimocuarto: 14, decimoquinto: 15, decimosexto: 16, decimoseptimo: 17, decimoctavo: 18, decimonoveno: 19 }
// Cardinales (la LOGP pasa a ellos desde el artículo diez): diez, veintiuno, treinta y cinco, ciento uno…
const CAR = { uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 }
function ordinal(txt) {
  const t = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(/\s+/)
  let n = 0
  for (const w of t) {
    if (w in ESP) n += ESP[w]
    else if (w in DEC) n += DEC[w]
    else if (w in UNI) n += UNI[w]
    else if (w in CAR) n += CAR[w]
    else if (w === 'y') continue
    else return null
  }
  return n || null
}

// Devuelve { id, bloques: [{id, tipo, titulo, num, hasta?, sufijo, nombre, parrafos[]}] }.
export async function cargarNorma(id) {
  const xml = await descargar(id)
  const bloques = []
  const re = /<bloque\s+id="([^"]*)"\s+tipo="([^"]*)"\s+titulo="([^"]*)"\s*>([\s\S]*?)<\/bloque>/g
  let m
  while ((m = re.exec(xml))) {
    const [, bid, tipo, tituloAttr, cuerpo] = m
    const versiones = [...cuerpo.matchAll(/<version\b[^>]*>([\s\S]*?)<\/version>/g)]
    const ultima = versiones.length ? versiones[versiones.length - 1][1] : cuerpo
    const ps = [...ultima.matchAll(/<p\s+class="([^"]*)"[^>]*>([\s\S]*?)<\/p>/g)].map(x => ({ clase: x[1], texto: limpiar(x[2]) }))
    const b = { id: bid, tipo, titulo: limpiar(tituloAttr), parrafos: [] }
    const cab = ps.find(p => p.clase === 'articulo')
    if (tipo === 'precepto' && cab) {
      const n = cab.texto.match(NUM)
      if (n) {
        b.num = +n[1]
        b.sufijo = (n[2] || '').toLowerCase().replace('quáter', 'quater')
        b.nombre = n[3].replace(/\.$/, '').trim()
      } else if (RANGO.test(b.titulo)) {
        const r = b.titulo.match(RANGO)
        b.num = +r[1]
        b.hasta = +r[2]
        b.sufijo = ''
        b.nombre = ''
      } else {
        const o = (b.titulo || cab.texto).match(ORD)
        const k = o && ordinal(o[1])
        if (k) {
          b.num = k
          b.sufijo = (o[2] || '').toLowerCase()
          b.nombre = ''
        }
      }
      b.parrafos = ps.filter(p => p !== cab && p.texto).map(p => p.texto)
    } else {
      b.parrafos = ps.filter(p => p.texto).map(p => p.texto)
    }
    bloques.push(b)
  }
  if (!bloques.length) throw new Error(`BOE ${id}: sin bloques`)
  return { id, bloques }
}

// "39-49, 80-108 y 130-137" → [[39,49],[80,108],[130,137]]; "9 y 103" → [[9,9],[103,103]]
export function parsearArts(spec) {
  return String(spec)
    .split(/\s*(?:,|\by\b)\s*/)
    .filter(Boolean)
    .map(t => {
      const [a, b] = t.split('-').map(x => parseInt(x, 10))
      return [a, b ?? a]
    })
}

export function seleccionar(norma, spec) {
  const rangos = parsearArts(spec)
  // Real Decreto de aprobación (preámbulo antes del primer encabezado): sus artículos 1-5 no son los de la ley.
  const ini = norma.bloques.findIndex(x => x.num == null && x.tipo !== 'precepto')
  const vistos = new Set(norma.bloques.slice(ini + 1).filter(x => x.num != null).map(x => x.num + (x.sufijo || '')))
  return norma.bloques.filter((x, i) => x.num != null && !(ini > 0 && i < ini && vistos.has(x.num + (x.sufijo || ''))) && rangos.some(([a, z]) => x.num <= z && (x.hasta ?? x.num) >= a))
}

export function textoArticulo(b) {
  return b.parrafos.join('\n')
}

// Esquema legible de una norma (para elegir artículos): títulos/capítulos con su rango de artículos.
const RANGO_ENC = [[/^(PARTE|LIBRO)\b/i, 1], [/^T[IÍ]TULO\b/i, 2], [/^CAP[IÍ]TULO\b/i, 3], [/^SECCI[OÓ]N\b/i, 4], [/^SUBSECCI[OÓ]N\b/i, 5]]
function rangoEnc(t) {
  for (const [re, r] of RANGO_ENC) if (re.test(t)) return r
  return null
}
const PALABRA_ENC = /^(PARTE|LIBRO|T[IÍ]TULO|CAP[IÍ]TULO|SECCI[OÓ]N|SUBSECCI[OÓ]N)\b/i
/** Artículo → encabezados oficiales que lo contienen, de fuera adentro: ['Título I. De los…', 'Capítulo II. …']. */
export function rutas(norma) {
  const out = new Map()
  let pila = []
  for (const b of norma.bloques) {
    if (b.num != null) { out.set(b, pila.map(p => p.nombre)); continue }
    const r = b.tipo === 'precepto' ? null : rangoEnc(b.titulo || b.parrafos[0] || '')
    if (!r) continue
    const frase = s => s[0].toUpperCase() + (s === s.toUpperCase() ? s.slice(1).toLowerCase() : s.slice(1))
    const rubrica = b.parrafos.map(p => p.replace(/^Secci[oó]n \d+\.ª\s*/i, '')).find(p => p && !PALABRA_ENC.test(p))
    const nombre = rubrica ? frase(rubrica) : frase(b.titulo.split(' ').map(w => /^[IVXL]+$/.test(w) ? w : w.toLowerCase()).join(' '))
    pila = [...pila.filter(p => p.r < r), { r, nombre: nombre.replace(/\.$/, '') }]
  }
  return out
}

export function esquema(norma, maxRango = 3) {
  const bs = norma.bloques
  const out = []
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i]
    if (b.num != null || b.tipo === 'precepto') continue
    const r = rangoEnc(b.titulo || b.parrafos[0] || '')
    if (!r || r > maxRango) continue
    let desde = null, hasta = null
    for (let j = i + 1; j < bs.length; j++) {
      const c = bs[j]
      if (c.num == null) {
        const rc = rangoEnc(c.titulo || c.parrafos[0] || '')
        if (rc && rc <= r) break
        continue
      }
      const n = `${c.num}${c.sufijo ? ' ' + c.sufijo : ''}`
      if (desde == null) desde = n
      hasta = n
    }
    if (desde == null) continue
    const nombre = [b.titulo, b.parrafos.find(p => p !== b.titulo)].filter(Boolean).join(' · ').slice(0, 120)
    out.push({ r, desde, hasta, t: nombre })
  }
  return out
}
