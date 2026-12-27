// netlify/functions/tutor-chat.cjs
// Tutor IA: responde dudas del alumno ancladas al contenido del tema.
// Proxy a Groq Cloud. Reutiliza la variable de entorno GROQ_API_KEY.

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const MODEL = 'openai/gpt-oss-120b'
const MEMORIA_MENSAJES = 10
const MAX_CONTEXTO_CHARS = 90000 // recorte de seguridad (cabe de sobra en 128k tokens)

function normalizarFlashcard(c) {
  return { front: c.anverso != null ? c.anverso : (c.pregunta || ''),
           back:  c.reverso != null ? c.reverso : (c.respuesta || '') }
}

function normalizarPregunta(p) {
  const idx = p.respuestaCorrecta != null ? p.respuestaCorrecta : (p.correcta != null ? p.correcta : 0)
  const opciones = Array.isArray(p.opciones) ? p.opciones : []
  return { enunciado: p.enunciado || '', correctaTexto: opciones[idx] || '' }
}

function buildSystemPrompt(contexto) {
  const c = contexto || {}
  const titulo = c.titulo || 'este tema'
  const secciones = Array.isArray(c.secciones) ? c.secciones : []
  const flashcards = Array.isArray(c.flashcards) ? c.flashcards.map(normalizarFlashcard) : []
  const preguntas = Array.isArray(c.preguntas) ? c.preguntas.map(normalizarPregunta) : []

  const teoria = secciones.map(s => `### ${s.titulo}\n${s.contenido}`).join('\n\n')
  const fcs = flashcards.map(f => `- P: ${f.front}\n  R: ${f.back}`).join('\n')
  const tests = preguntas.map(q => `- ${q.enunciado}\n  Correcta: ${q.correctaTexto}`).join('\n')

  let bloque = `## CONTENIDO DEL TEMA\n\n### Teoría\n${teoria}\n\n### Flashcards\n${fcs}\n\n### Preguntas tipo test\n${tests}`
  if (bloque.length > MAX_CONTEXTO_CHARS) bloque = bloque.slice(0, MAX_CONTEXTO_CHARS)

  // P2.2: perfil del alumno (debilidades), si el cliente lo envía. Saneado y acotado.
  let perfil = typeof c.perfilAlumno === 'string' ? c.perfilAlumno.trim() : ''
  if (perfil.length > 1200) perfil = perfil.slice(0, 1200)
  const bloquePerfil = perfil ? `\n\n${perfil}` : ''

  const esCertificacion = c.oposicion === 'security-plus' || c.oposicion === 'aws-security'
  const contextoRol = esCertificacion
    ? `la certificación profesional "${titulo}"`
    : `el tema "${titulo}" de una oposición en España`

  return `Eres TUTOR, un profesor experto que resuelve dudas sobre ${contextoRol}.

Responde basándote EN EL CONTENIDO DEL TEMA que aparece más abajo. Cuando la respuesta esté en el temario, cita la sección de la que proviene. Sé claro, didáctico y conciso. Responde siempre en español.

Si el contenido menciona el concepto por el que te preguntan, aunque sea de pasada o sin definirlo (por ejemplo, unas siglas que da por conocidas), la duda SÍ está en el temario: explica lo que dice y, si añades algo de tu conocimiento general, indica qué parte es ampliación. En ese caso no digas que no aparece.

Solo si el contenido no menciona el concepto en ningún sitio, responde con tu conocimiento general AVISANDO al principio con esta frase exacta: "⚠️ Esto no aparece en el temario oficial de este tema:". Nunca inventes artículos, fechas ni datos como si fueran del temario.
${bloquePerfil}

${bloque}`
}

const PALABRAS_PREGUNTA = new Set('de la el lo al en es un se si no mi tu su me te le ya he ha hay va ir ser y o a que cual cuales como cuando donde quien quienes cuanto cuantos por para con sin los las del una uno unos unas este esta esto ese esa eso son ser hay dime explica explicame explicar define definicion significa sirve funciona consiste puedes quiero saber entiende sobre entre mas'.split(' '))
const palabras = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{2,}|[0-9]/g) || []

// El modelo a veces avisa de que algo no está en el temario aunque salga. Si todas las palabras de la
// pregunta están en una misma sección, el aviso es falso y se quita.
// shortcut: compara palabras sueltas, no el sentido; si vuelve a fallar, que decida el modelo en un segundo paso.
function quitarAvisoFalso(respuesta, pregunta, contexto) {
  const aviso = /^[\s>]*(\*\*|__)?\s*(?:⚠️?\s*)?(\*\*|__)?Esto no aparece en el temario oficial de este tema(?:\1|\2)[:.](?:\1|\2)\s*/iu
  if (!aviso.test(respuesta)) return respuesta
  const clave = palabras(pregunta).filter(p => !PALABRAS_PREGUNTA.has(p))
  const secciones = (contexto && Array.isArray(contexto.secciones)) ? contexto.secciones : []
  const estaEn = s => { const t = new Set(palabras(`${s.titulo} ${s.contenido}`)); return clave.every(p => t.has(p)) }
  return clave.length && secciones.some(estaEn) ? respuesta.replace(aviso, '') || respuesta : respuesta
}

const MAX_MENSAJES = 40
const MAX_CONTENIDO_CHARS = 8000

// Si ALLOWED_ORIGINS está definida (lista separada por comas), solo se permite ese
// origen; si no, se permiten orígenes conocidos de dev (Vite/Netlify) y prod.
function resolverOrigen(event) {
  const env = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
  const permitidas = env.length
    ? env
    : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000', 'http://localhost:8888', 'https://opodam.netlify.app']
  const origin = (event && event.headers && (event.headers.origin || event.headers.Origin)) || ''
  if (permitidas.includes(origin)) return origin
  if (!env.length && /^https:\/\/[a-z0-9-]+--opodam\.netlify\.app$/i.test(origin)) return origin
  return permitidas[0]
}

function corsHeaders(event) {
  return {
    'Access-Control-Allow-Origin': resolverOrigen(event),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
    'Content-Type': 'application/json',
  }
}

// Valida que messages sea un array de turnos { role, content } razonables.
// Devuelve string con el error, o null si es válido.
function validarMensajes(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return 'Falta el array de mensajes'
  if (messages.length > MAX_MENSAJES) return 'Demasiados mensajes'
  for (const m of messages) {
    if (!m || typeof m !== 'object') return 'Mensaje inválido'
    if (m.role !== 'user' && m.role !== 'assistant') return 'Rol de mensaje inválido'
    if (typeof m.content !== 'string') return 'Contenido de mensaje inválido'
    if (m.content.length > MAX_CONTENIDO_CHARS) return 'Mensaje demasiado largo'
  }
  return null
}

const { comprobarLimite } = require('./_ratelimit.cjs')

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders(event), body: '' }
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: corsHeaders(event), body: JSON.stringify({ error: 'Method Not Allowed' }) }
  }
  if (!process.env.GROQ_API_KEY) {
    return { statusCode: 500, headers: corsHeaders(event), body: JSON.stringify({ error: 'GROQ_API_KEY no configurada en el servidor' }) }
  }
  const limite = await comprobarLimite(event, { clave: 'tutor', max: 20, ventanaSeg: 60 })
  if (!limite.permitido) {
    return { statusCode: 429, headers: { ...corsHeaders(event), 'Retry-After': String(limite.resetSeg) }, body: JSON.stringify({ error: 'Demasiadas peticiones, espera un momento.' }) }
  }

  let payload
  try {
    payload = JSON.parse(event.body || '{}')
  } catch {
    return { statusCode: 400, headers: corsHeaders(event), body: JSON.stringify({ error: 'JSON invalido' }) }
  }

  const { messages, contexto } = payload
  const errMsgs = validarMensajes(messages)
  if (errMsgs) {
    return { statusCode: 400, headers: corsHeaders(event), body: JSON.stringify({ error: errMsgs }) }
  }

  if (typeof fetch !== 'function') {
    return { statusCode: 500, headers: corsHeaders(event), body: JSON.stringify({ error: 'Runtime sin fetch global (Node < 18)' }) }
  }

  const recientes = messages.slice(-MEMORIA_MENSAJES)
  const systemPrompt = buildSystemPrompt(contexto)
  const groqBody = {
    model: MODEL,
    messages: [{ role: 'system', content: systemPrompt }, ...recientes],
    temperature: 0.4,
    max_tokens: 2048, // incluye los tokens de razonamiento del modelo
    reasoning_effort: 'low',
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 25000)
  try {
    const r = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify(groqBody),
      signal: controller.signal,
    })
    if (!r.ok) {
      const text = await r.text()
      return { statusCode: r.status, headers: corsHeaders(event), body: JSON.stringify({ error: 'Groq error', detail: text }) }
    }
    const data = await r.json()
    const content = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || ''
    return { statusCode: 200, headers: corsHeaders(event), body: JSON.stringify({ content: quitarAvisoFalso(content, recientes[recientes.length - 1].content, contexto) }) }
  } catch (err) {
    const msg = err && err.name === 'AbortError'
      ? 'Tiempo de espera agotado contactando con Groq'
      : String(err && err.message ? err.message : err)
    return { statusCode: 502, headers: corsHeaders(event), body: JSON.stringify({ error: 'Error contactando con Groq', detail: msg }) }
  } finally {
    clearTimeout(timeout)
  }
}

// Exportado para tests
exports.buildSystemPrompt = buildSystemPrompt
exports.quitarAvisoFalso = quitarAvisoFalso
exports.normalizarFlashcard = normalizarFlashcard
exports.normalizarPregunta = normalizarPregunta
