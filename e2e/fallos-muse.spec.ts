import { test, expect, ALUMNA } from './fixtures'

test('sin tests hechos no se muestra un 0 % de aciertos, y se avisa de que SY0-701 se retira', async ({ page, supa }) => {
  supa.alta(ALUMNA, { rol: 'owner' })
  await supa.conSesion(ALUMNA)
  await page.goto('/oposicion/security-plus')
  await expect(page.getByText('aún no has hecho tests')).toBeVisible()
  await expect(page.getByText(/se retira el 11 de junio de 2027/).last()).toBeVisible()
})

test('el temario encuentra por contenido lo que no está en el título', async ({ page, supa }) => {
  supa.alta(ALUMNA, { rol: 'owner' })
  await supa.conSesion(ALUMNA)
  await page.route('**/search/aws-security.json', route => route.fulfill({ json: { chunks: [{ t: 9, ti: '', c: 'Usuarios y roles de IAM' }] } }))
  await page.goto('/oposicion/aws-security/temario')
  await page.getByRole('searchbox').fill('IAM')
  await expect(page.getByText('4.1 · Estrategias de autenticación')).toBeVisible()
  await expect(page.getByText('aparece en el contenido')).toBeVisible()
  await expect(page.getByText(/· 1 tema$/)).toBeVisible()
})

test('/oposiciones lleva a la portada', async ({ page }) => {
  await page.goto('/oposiciones/')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Página no encontrada')).toHaveCount(0)
})
