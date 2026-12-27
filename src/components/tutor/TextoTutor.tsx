import { Fragment } from 'react'

// La cursiva empieza y acaba pegada a una palabra: «s3:Get* y logs/*.txt» son comodines, no cursiva.
const CURSIVA = /(^|[\s(«"])\*([\p{L}\p{N}¿¡«](?:[^*\n]*[\p{L}\p{N}.?!»)])?)\*(?=$|[\s.,;:)?!»"])/gmu
// Negritas sin pareja en su línea; «2**8» o «b/**/x» se respetan.
const NEGRITA_SUELTA = /(^|\s)\*\*(?=[\p{L}¿¡«])|([\p{L}\p{N}.:?!»)])\*\*(?=\s|$)/gmu

const plano = (s: string) =>
  s.replace(NEGRITA_SUELTA, '$1$2').replace(CURSIVA, '$1\u0001$2\u0001').split('\u0001')
    .map((t, i) => (i % 2 === 0 ? t : <em key={i}>{t}</em>))

const parrafo = (s: string) =>
  s.replace(/^#{1,6}\s+(.+)$/gm, (_, t: string) => `**${t.replace(/\*\*/g, '').trim()}**`)
    .replace(/^(\s*)[*-]\s+/gm, '$1• ')
    .split(/(\*\*(?:[^*\n]|\*(?!\*))*[^*\s/]\*\*|`[^`\n]+`)/)
    .map((p, i) =>
      i % 2 === 0 ? <Fragment key={i}>{plano(p)}</Fragment>
        : p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code>
        : <strong key={i}>{p.slice(2, -2).split(/`([^`]+)`/).map((t, j) => (j % 2 === 0 ? t : <code key={j}>{t}</code>))}</strong>)

/** Pinta la respuesta del tutor: negritas, cursivas, código, títulos y viñetas. El resto, tal cual. */
export function TextoTutor({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/```[^\n`]*\n([\s\S]*?)(?:```|$)/).map((p, i) =>
        i % 2 === 0 ? <Fragment key={i}>{parrafo(p)}</Fragment> : <code key={i}>{p}</code>)}
    </>
  )
}
