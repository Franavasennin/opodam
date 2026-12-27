import { test, expect, ALUMNA } from './fixtures'

test('Reintentar vuelve a preguntar al tutor sin duplicar la pregunta', async ({ page, supa }) => {
  supa.alta(ALUMNA, { suscripciones: ['cgpc'] })
  await supa.conSesion(ALUMNA)
  const recibidos: { role: string; content: string }[][] = []
  await page.route('**/.netlify/functions/tutor-chat', route => {
    recibidos.push(route.request().postDataJSON().messages)
    return recibidos.length === 1
      ? route.fulfill({ status: 502, json: { error: 'caído' } })
      : route.fulfill({ status: 200, json: { content: '## Resumen\n- Control **preventivo** y `MFA`' } })
  })

  await page.goto('/oposicion/cgpc/tutor')
  await page.getByRole('button', { name: 'Puntos clave y trampas' }).click()
  await page.getByRole('button', { name: 'Reintentar' }).click()

  await expect(page.locator('strong', { hasText: 'preventivo' })).toBeVisible()
  await expect(page.getByText('**')).toHaveCount(0)
  expect(recibidos).toHaveLength(2)
  expect(recibidos[1]).toEqual(recibidos[0])
  expect(recibidos[1]).toHaveLength(1)
})
