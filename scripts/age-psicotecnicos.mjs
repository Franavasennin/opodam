// Psicotécnicos de Auxiliar AGE: administrativos, numéricos y verbales. Las claves numéricas y
// administrativas se calculan aquí; uso: node scripts/age-psicotecnicos.mjs
import fs from 'fs'
import assert from 'assert'

let semilla = 1146
const azar = n => (semilla = (semilla * 48271) % 2147483647) % n
const barajar = a => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = azar(i + 1); [r[i], r[j]] = [r[j], r[i]] } return r }

function guardar(cat, lista) {
  const json = lista.map(([enunciado, ok, malas, explicacion], i) => {
    const opciones = barajar([ok, ...malas].map(String))
    assert.strictEqual(new Set(opciones).size, 4, `${cat}: opciones repetidas en «${enunciado}»`)
    return { id: `psico-${cat}-${String(i + 1).padStart(3, '0')}`, categoria: cat, enunciado, opciones, respuestaCorrecta: opciones.indexOf(String(ok)), explicacion }
  })
  fs.writeFileSync(new URL(`../src/data/psicotecnicos/${cat}.json`, import.meta.url), JSON.stringify(json, null, 2) + '\n')
  console.log(cat, json.length)
}

// ── Numéricos ────────────────────────────────────────────────────────────────
const num = []
const cerca = (v, paso) => [v + paso, v - paso, v + 2 * paso]
for (let i = 0; i < 10; i++) {
  const ini = 2 + azar(20), d = 3 + azar(9), s = [0, 1, 2, 3, 4].map(k => ini + k * d)
  num.push([`¿Qué número continúa la serie ${s.join(', ')}, …?`, ini + 5 * d, cerca(ini + 5 * d, 1 + azar(2)), `Se suma ${d} cada vez.`])
}
for (let i = 0; i < 6; i++) {
  const ini = 2 + azar(6), s = [ini]
  for (let k = 1; k <= 5; k++) s.push(s[k - 1] + k + i)
  num.push([`¿Qué número continúa la serie ${s.slice(0, 5).join(', ')}, …?`, s[5], cerca(s[5], 2), `Las diferencias aumentan de uno en uno: ${s.slice(1).map((v, k) => v - s[k]).join(', ')}.`])
}
for (let i = 0; i < 8; i++) {
  const pct = [5, 10, 15, 20, 25, 30, 40, 60][i], base = (4 + azar(30)) * 20, v = base * pct / 100
  num.push([`¿Cuánto es el ${pct} % de ${base}?`, v, cerca(v, base / 20), `${base} × ${pct} / 100 = ${v}.`])
}
for (let i = 0; i < 8; i++) {
  const porHora = 12 + azar(30), a = 2 + azar(4), b = a + 2 + azar(4)
  num.push([`Una persona registra ${porHora * a} documentos en ${a} horas. Al mismo ritmo, ¿cuántos registrará en ${b} horas?`, porHora * b, cerca(porHora * b, porHora), `${porHora * a} / ${a} = ${porHora} por hora; × ${b} = ${porHora * b}.`])
}

// ── Administrativos ──────────────────────────────────────────────────────────
const adm = []
const APELLIDOS = ['Abad', 'Aguilar', 'Alonso', 'Álvarez', 'Benítez', 'Blanco', 'Cabrera', 'Calvo', 'Campos', 'Cano', 'Castillo', 'Castro', 'Delgado', 'Díaz', 'Domínguez', 'Fernández', 'Ferrer', 'Flores', 'Gallego', 'García', 'Garrido', 'Gil', 'Gómez', 'Herrera', 'Hidalgo', 'Ibáñez', 'Iglesias', 'Jiménez', 'León', 'López', 'Lorenzo', 'Marín', 'Márquez', 'Martín', 'Martínez', 'Medina', 'Molina', 'Morales', 'Moreno', 'Muñoz', 'Navarro', 'Ortega', 'Ortiz', 'Pascual', 'Peña', 'Pérez', 'Prieto', 'Ramos', 'Reyes', 'Rubio']
const orden = (a, b) => a.localeCompare(b, 'es')
for (let i = 0; i < 6; i++) {
  const g = barajar(APELLIDOS).slice(0, 4), [primero, ...resto] = [...g].sort(orden)
  adm.push([`En un archivo alfabético, ¿qué expediente va en primer lugar: ${g.join(', ')}?`, primero, resto, `Orden alfabético: ${[...g].sort(orden).join(', ')}.`])
}
for (let i = 0; i < 6; i++) {
  const ini = azar(APELLIDOS.length - 6), g = barajar([...APELLIDOS].sort(orden).slice(ini, ini + 4)), o = [...g].sort(orden)
  adm.push([`Al ordenar alfabéticamente ${g.join(', ')}, ¿cuál queda en tercer lugar?`, o[2], [o[0], o[1], o[3]], `Orden: ${o.join(', ')}.`])
}
const LETRAS = 'ABCDEFGHJKLMNPRSTVXZ'
const codigo = () => `${LETRAS[azar(20)]}${LETRAS[azar(20)]}-${1000 + azar(9000)}/${10 + azar(89)}`
const alterar = c => { let r = c; while (r === c) { const i = 3 + azar(4); r = c.slice(0, i) + azar(10) + c.slice(i + 1) } return r }
for (let i = 0; i < 10; i++) {
  const iguales = i % 4 + 1
  const pares = barajar([0, 1, 2, 3, 4]).map(k => { const c = codigo(); return [c, k < iguales ? c : alterar(c)] })
  const n = pares.filter(([a, b]) => a === b).length
  const malas = [1, 2, 3, 4, 5].filter(v => v !== n).slice(0, 3)
  adm.push([`¿Cuántas parejas son idénticas?\n${pares.map(p => p.join('  =  ')).join('\n')}`, n, malas, `Son idénticas ${n} de las 5 parejas.`])
}
for (let i = 0; i < 8; i++) {
  const c = codigo(), malas = new Set()
  while (malas.size < 3) malas.add(alterar(c))
  adm.push([`¿Cuál de las opciones es una copia exacta de ${c}?`, c, [...malas], 'Solo una coincide carácter a carácter.'])
}

// ── Verbales ─────────────────────────────────────────────────────────────────
const sin = [['diligente', 'aplicado', 'lento', 'descuidado', 'distante'], ['conciso', 'breve', 'extenso', 'confuso', 'ambiguo'], ['subsanar', 'corregir', 'agravar', 'archivar', 'publicar'], ['exiguo', 'escaso', 'abundante', 'exacto', 'exigente'], ['prorrogar', 'aplazar', 'anular', 'firmar', 'adelantar'], ['fehaciente', 'indudable', 'falso', 'reciente', 'dudoso'], ['acatar', 'obedecer', 'impugnar', 'ignorar', 'atacar'], ['somero', 'superficial', 'profundo', 'detallado', 'oscuro'], ['idóneo', 'adecuado', 'inútil', 'idéntico', 'ilegal'], ['cotejar', 'comparar', 'copiar', 'destruir', 'sellar']]
const ant = [['derogar', 'promulgar', 'abolir', 'anular', 'suprimir'], ['diáfano', 'opaco', 'claro', 'limpio', 'transparente'], ['efímero', 'duradero', 'breve', 'fugaz', 'pasajero'], ['otorgar', 'denegar', 'conceder', 'dar', 'entregar'], ['explícito', 'implícito', 'claro', 'expreso', 'manifiesto'], ['facultativo', 'obligatorio', 'optativo', 'voluntario', 'potestativo'], ['incrementar', 'reducir', 'ampliar', 'aumentar', 'añadir'], ['veraz', 'falso', 'cierto', 'sincero', 'auténtico']]
const analogias = [['Libro es a biblioteca como expediente es a…', 'archivo', 'oficina', 'papel', 'sello'], ['Juez es a sentencia como médico es a…', 'diagnóstico', 'hospital', 'bata', 'paciente'], ['Llave es a cerradura como contraseña es a…', 'cuenta', 'teclado', 'pantalla', 'cable'], ['Autor es a novela como compositor es a…', 'sinfonía', 'orquesta', 'batuta', 'teatro'], ['Hoja es a árbol como página es a…', 'libro', 'tinta', 'lector', 'imprenta'], ['Termómetro es a temperatura como balanza es a…', 'peso', 'comercio', 'metal', 'volumen']]
const orto = [['exhibir', 'exibir', 'exhivir', 'exivir'], ['absorber', 'absorver', 'abzorber', 'apsorver'], ['rehusar', 'reuzar', 'rehuzar', 'reúsar'], ['exhaustivo', 'exaustivo', 'exhaustibo', 'exaustibo'], ['prever', 'preveer', 'preber', 'prevér'], ['idiosincrasia', 'idiosincracia', 'idiosincrancia', 'ideosincrasia']]
const ver = [
  ...sin.map(([p, ok, ...m]) => [`Señala el sinónimo de «${p}».`, ok, m, `«${p}» equivale a «${ok}».`]),
  ...ant.map(([p, ok, ...m]) => [`Señala el antónimo de «${p}».`, ok, m, `Lo contrario de «${p}» es «${ok}».`]),
  ...analogias.map(([e, ok, ...m]) => [e, ok, m, 'La relación se conserva en la segunda pareja.']),
  ...orto.map(([ok, ...m]) => ['¿Qué palabra está correctamente escrita?', ok, m, `La grafía correcta es «${ok}».`]),
]

guardar('aux-administrativas', adm)
guardar('aux-numericas', num)
guardar('aux-verbales', ver)
