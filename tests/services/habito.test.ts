import { describe, it, expect } from 'vitest'
import { ventanaTurnoActual, planSemanalHoy, siguienteTemaRecomendado } from '../../src/services/habito'

describe('habito (turno partido y plan semanal)', () => {
  it('detecta ventana mañana, hueco protegido 13:00-16:30 y tarde tras 19:00', () => {
    expect(ventanaTurnoActual(new Date('2026-12-26T08:15:00')).estado).toBe('manana')
    expect(ventanaTurnoActual(new Date('2026-12-26T14:30:00')).estado).toBe('protegido')
    expect(ventanaTurnoActual(new Date('2026-12-26T20:00:00')).estado).toBe('tarde')
  })

  it('asigna simulacro el sábado, errores el domingo y sesión 25m L-V', () => {
    // 2026-12-26 es sábado, 2026-12-27 es domingo, 2026-12-28 es lunes
    expect(planSemanalHoy('security-plus', new Date('2026-12-26T10:00:00')).foco).toContain('Simulacro')
    expect(planSemanalHoy('security-plus', new Date('2026-12-27T10:00:00')).foco).toContain('errores')
    expect(planSemanalHoy('security-plus', new Date('2026-12-28T10:00:00')).duracionMin).toBe(25)
  })

  it('recomienda el primer tema sin estudiar', () => {
    const metas = [{ id: 1, titulo: 'T1' }, { id: 2, titulo: 'T2' }]
    const rec = siguienteTemaRecomendado({ '1': { vueltas: 1, ultimaRevision: '2026-12-01', porcentajeAciertos: 80, teoriaLeida: true } }, metas)
    expect(rec?.id).toBe(2)
  })
})
