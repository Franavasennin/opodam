import { it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { TextoTutor } from './TextoTutor'

const pintar = (texto: string) => render(<TextoTutor texto={texto} />).container

it('convierte el markdown sin dejar asteriscos', () => {
  const c = pintar('## Título\n* **IAM** es *clave*, *sí*\n**dos\nlíneas**\n`iam:*`')
  expect(c.textContent).toBe('Título\n• IAM es clave, sí\ndos\nlíneas\niam:*')
  expect([...c.querySelectorAll('em')].map(e => e.textContent)).toEqual(['clave', 'sí'])
})

it.each([
  's3:Get* y s3:Put*,ec2:Run*',
  'images/*.jpg y logs/*.txt',
  'Action: "*", Resource: "*"',
  '2**8 = 256 y s3://b/**/x',
])('respeta los asteriscos que no son formato: %s', texto => {
  expect(pintar(texto).textContent).toBe(texto)
})

it('no toca los bloques de código', () => {
  expect(pintar('Mira:\n```python\n# nota\nf(**kwargs)\n```').textContent).toBe('Mira:\n# nota\nf(**kwargs)\n')
})

it('admite títulos con espacios al final, código dentro de negrita y bloques sin cerrar', () => {
  expect(pintar('## Título  \ntexto').textContent).toBe('Título\ntexto')
  expect(pintar('**`PutObject`** sube').querySelector('strong code')?.textContent).toBe('PutObject')
  expect(pintar('```py\n# nota\nf(**kw)').textContent).toBe('# nota\nf(**kw)')
})
