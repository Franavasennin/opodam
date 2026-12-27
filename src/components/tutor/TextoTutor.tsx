/** Pinta la respuesta del tutor: negritas, código, títulos y viñetas. El resto, tal cual. */
export function TextoTutor({ texto }: { texto: string }) {
  const partes = texto
    .replace(/^#{1,6}\s+(.+)$/gm, (_, t: string) => `**${t.replace(/\*\*/g, '')}**`)
    .replace(/^(\s*)[*-]\s+/gm, '$1• ')
    .split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/)
  return (
    <>
      {partes.map((p, i) =>
        i % 2 === 0 ? p : p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : <strong key={i}>{p.slice(2, -2)}</strong>)}
    </>
  )
}
