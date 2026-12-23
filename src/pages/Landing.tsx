import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSeo } from '../hooks/useSeo'
import { Icon } from '../components/ui/Icon'
import { OPOSICIONES } from '../data/oposiciones'
import { ARTICULO_MUESTRA, PREGUNTAS_MUESTRA, SIN_PAGINA_PUBLICA } from '../data/muestraLanding'
import './Landing.css'

const ACCESO = '/onboarding/email'
const PUBLICAS = OPOSICIONES.filter(op => op.disponible && !op.privado)
const nombreDe = (slug: string) => PUBLICAS.find(op => op.slug === slug)?.nombre

const INCLUYE = [
  {
    para: 'En todas las oposiciones',
    que: ['Temario completo con esquemas', 'Tests y simulacros de examen', 'Flashcards con repaso espaciado', 'Tutor con IA'],
  },
  {
    para: 'Policía Canaria, Policía Local y Guardia Civil',
    que: ['Psicotécnicos', 'Supuestos prácticos', 'Entrevista personal por escrito con IA', 'Test de personalidad y biodata', 'Plan de pruebas físicas'],
  },
  {
    para: 'Auxiliar y Tramitación Judicial',
    que: ['Supuestos prácticos'],
  },
]

function PreguntaEnVivo() {
  const [indice, setIndice] = useState(0)
  const [elegida, setElegida] = useState<number | null>(null)
  const p = PREGUNTAS_MUESTRA[indice]
  const respondida = elegida !== null

  function siguiente() {
    setIndice(i => (i + 1) % PREGUNTAS_MUESTRA.length)
    setElegida(null)
  }

  return (
    <section className="lp-pregunta" aria-label="Pregunta de muestra">
      <p className="lp-origen">{nombreDe(p.slug)}, tema {p.tema}</p>
      <h2 className="display" id="lp-enunciado" aria-live="polite">{p.enunciado}</h2>

      <div className="lp-opciones" role="group" aria-labelledby="lp-enunciado">
        {p.opciones.map((texto, i) => {
          const estado = !respondida ? '' : i === p.correcta ? 'es-correcta' : i === elegida ? 'es-fallo' : 'es-resto'
          return (
            <button
              key={`${p.id}-${i}`}
              type="button"
              className={`opt ${estado}`}
              aria-disabled={respondida}
              aria-pressed={elegida === i}
              onClick={() => { if (!respondida) setElegida(i) }}
            >
              <span className="lp-letra" aria-hidden="true">
                {estado === 'es-correcta' ? <Icon nombre="check" size={16} />
                  : estado === 'es-fallo' ? <Icon nombre="cerrar" size={16} />
                  : 'ABCD'[i]}
              </span>
              {texto}
            </button>
          )
        })}
      </div>

      <div className="lp-pie">
        <p role="status">
          {respondida && (
            <>
              <strong>{elegida === p.correcta ? 'Correcta.' : `Es «${p.opciones[p.correcta]}».`}</strong> {p.explicacion}
            </>
          )}
        </p>
        <button type="button" className="btn-editorial btn-sec" onClick={siguiente}>Otra pregunta</button>
      </div>
    </section>
  )
}

export default function Landing() {
  useSeo({
    title: 'OpoDAM · Academia de oposiciones en Canarias',
    description: 'Prepara tu oposición en Canarias (Policía Local, Policía Canaria, Guardia Civil, Prisiones, Justicia, Sanidad) con temario, tests, tutor IA y simulacros de examen.',
    path: '/',
  })

  return (
    <div className="lp">
      <header className="lp-ancho lp-cabecera">
        <span className="display lp-marca">OpoDAM</span>
        <Link to={ACCESO} className="btn-editorial btn-sec">Entrar</Link>
      </header>

      <main>
        <div className="lp-ancho lp-hero">
          <div>
            <h1 className="display">Prepara tu oposición <span>pregunta a pregunta</span></h1>
            <p className="lp-entrada">
              Temario, tests explicados y tutor con IA para {PUBLICAS.length} oposiciones.
            </p>
            <div className="lp-acciones">
              <Link to={ACCESO} className="btn-editorial btn-acc">Crear cuenta</Link>
              <a href="#oposiciones" className="btn-editorial btn-sec">Ver oposiciones</a>
            </div>
          </div>
          <PreguntaEnVivo />
        </div>

        <section id="oposiciones" className="lp-ancho lp-seccion lp-oposiciones">
          <div>
            <h2 className="display">Elige la tuya</h2>
            <p>En casi todas puedes ver el temario y preguntas de muestra sin registrarte.</p>
          </div>
          <ul>
            {PUBLICAS.map(op => {
              const fila = (
                <>
                  <span className="lp-op-nombre">{op.nombre}</span>
                  <span className="lp-op-desc">{op.descripcion}</span>
                  <span className="lp-op-temas">{op.numTemas} temas</span>
                </>
              )
              return (
                <li key={op.slug}>
                  {/* <a>, no <Link>: son HTML estático de public/, fuera del router */}
                  {SIN_PAGINA_PUBLICA.includes(op.slug)
                    ? <Link to={ACCESO}>{fila}</Link>
                    : <a href={`/oposiciones/${op.slug}/`}>{fila}</a>}
                </li>
              )
            })}
          </ul>
        </section>

        <section className="lp-metodo">
          <div className="lp-ancho lp-seccion">
            <h2 className="display">Lees el artículo, lo repasas y te examinas de él</h2>
            <div className="lp-metodo-rejilla">
              <article className="lp-hoja">
                <p className="lp-origen">Temario de {nombreDe(ARTICULO_MUESTRA.slug)}, tema {ARTICULO_MUESTRA.tema}</p>
                <h3 className="display">{ARTICULO_MUESTRA.titulo}</h3>
                {ARTICULO_MUESTRA.apartados.map(a => <p key={a.n}>{a.n}. {a.texto}</p>)}
              </article>
              <div className="lp-metodo-lado">
                <details className="lp-flashcard">
                  <summary>
                    <span className="lp-origen">Flashcard</span>
                    <span className="display">{ARTICULO_MUESTRA.flashcard.pregunta}</span>
                    <span className="lp-girar">Ver u ocultar la respuesta</span>
                  </summary>
                  <p>{ARTICULO_MUESTRA.flashcard.respuesta}</p>
                </details>
                <p>
                  Las tarjetas que fallas vuelven antes. Y si un apartado no se entiende, se lo
                  preguntas al tutor, que busca la respuesta en tu temario.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-precio">
          <div className="lp-ancho lp-seccion">
            <div>
              <h2 className="display">19,90&nbsp;€ al mes por oposición</h2>
              <p>
                IVA incluido. Crear la cuenta no cuesta nada: pagas al suscribirte a una oposición.
                Puedes cancelar cuando quieras y conservas el acceso hasta el final del mes pagado.
              </p>
              <Link to={ACCESO} className="btn-editorial">Crear cuenta</Link>
            </div>
            <dl>
              {INCLUYE.map(g => (
                <div key={g.para}>
                  <dt>{g.para}</dt>
                  {g.que.map(q => <dd key={q}><Icon nombre="check" size={18} />{q}</dd>)}
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="lp-ancho lp-footer">
        <p>© 2026 OpoDAM, por Skornet 3D Studio</p>
        <nav aria-label="Legal">
          <Link to="/terminos">Términos</Link>
          <Link to="/privacidad">Privacidad</Link>
          <Link to="/reembolsos">Reembolsos</Link>
        </nav>
      </footer>
    </div>
  )
}
