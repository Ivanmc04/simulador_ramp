// =============================================================================
//  UMBRALES LEGALES DE CUMPLIMIENTO — Regla de Asignación Mínima Prioritaria
// -----------------------------------------------------------------------------
//  Fundamento:
//    · Art. 198.1 COOTAD → porcentaje definitivo del 70%.
//    · Disposición Transitoria Primera de la Ley Orgánica Reformatoria
//      (gradualidad): 2026 → 65%, 2027 → 68%, 2028 y subsiguientes → 70%.
//    · Disposición Transitoria Única del Acuerdo MEF-MEF-2026-0012-A
//      (verificación excepcional 2026: devengado jun–nov, sin arrastre).
// =============================================================================

export const UMBRALES = {
  2026: {
    umbral: 65,
    base: 'Devengado del período 1 jun 2026 – 30 nov 2026 (sin arrastre previo)',
    periodoEvaluacion: '1 jun 2026 – 30 nov 2026',
    fechaVerificacion: '1 de diciembre de 2026',
    lineaBase: 'Anexos A, B y C con corte al 31 de mayo de 2026 (referencial)',
    nota: 'Verificación excepcional — D.T. Primera Ley RAMP y D.T. Única Acuerdo MEF.',
  },
  2027: {
    umbral: 68,
    base: 'Devengado / ejecución del ejercicio',
    nota: 'Criterio de gradualidad — D.T. Primera, lit. b) Ley RAMP.',
  },
  2028: {
    umbral: 70,
    base: 'Devengado / ejecución del ejercicio',
    nota: 'Porcentaje definitivo — Art. 198.1 COOTAD y D.T. Primera, lit. c).',
  },
};

// Años disponibles en el selector de la pantalla de configuración.
export const ANIOS_DISPONIBLES = [2026, 2027, 2028, 2029, 2030];

/**
 * Devuelve el umbral mínimo (%) exigible para un ejercicio fiscal.
 * Conforme a la D.T. Primera (gradualidad), el umbral depende del AÑO:
 *   2026 = 65% · 2027 = 68% · 2028 y subsiguientes = 70%.
 * El corte excepcional 2026 corresponde al ejercicio 2026 (65%).
 * Se convierte el año a número porque el <select> lo entrega como texto.
 * @param {number|string} anio
 */
export function getUmbral(anio) {
  const a = Number(anio);
  if (!Number.isFinite(a) || a <= 2026) return 65;
  if (a === 2027) return 68;
  return 70; // 2028 y subsiguientes (Art. 198.1)
}

/** Devuelve la metadata completa del umbral (con texto explicativo). */
export function getUmbralInfo(anio) {
  const a = Number(anio);
  if (!Number.isFinite(a) || a <= 2026) return UMBRALES[2026];
  if (a === 2027) return UMBRALES[2027];
  return UMBRALES[2028];
}
