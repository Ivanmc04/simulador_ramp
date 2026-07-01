// =============================================================================
//  CORTES PRESUPUESTARIOS Y PLAZOS DE REPORTE
// -----------------------------------------------------------------------------
//  Fundamento:
//    · Art. 5 Acuerdo MEF-MEF-2026-0012-A → cortes T1/T2/T3 (preventivo) y
//      cierre anual / período excepcional (verificación definitiva).
//    · Art. 12 Acuerdo MEF + Reglamento General (D.E. 392): reporte hasta 30
//      días posteriores a la finalización de cada trimestre. Los Anexos D y E
//      son obligatorios únicamente para el TERCER y CUARTO trimestre.
//    · Art. 198.4 COOTAD: publicación del indicador hasta el día 15 del mes
//      siguiente a cada trimestre.
//    · D.T. Única Acuerdo MEF: corte excepcional jun–nov 2026 (umbral 65%).
// =============================================================================

export const CORTES = {
  T1: {
    label: 'Primer trimestre',
    meses: 'ene–mar',
    obligatorioDE: false, // Anexos D y E opcionales (Art. 12 Acuerdo MEF)
    finTrimestre: '31 de marzo',
  },
  T2: {
    label: 'Segundo trimestre',
    meses: 'abr–jun',
    obligatorioDE: false,
    finTrimestre: '30 de junio',
  },
  T3: {
    label: 'Tercer trimestre',
    meses: 'jul–sep',
    obligatorioDE: true, // Anexos D y E OBLIGATORIOS (Art. 12 Acuerdo MEF)
    finTrimestre: '30 de septiembre',
  },
  ANUAL: {
    label: 'Cierre anual (cuarto trimestre)',
    meses: 'ene–dic',
    obligatorioDE: true,
    finTrimestre: '31 de diciembre',
    verificacionDefinitiva: true, // base devengada (Art. 13 Acuerdo MEF)
  },
  EXC2026: {
    label: 'Verificación excepcional 2026',
    meses: 'jun–nov',
    obligatorioDE: true,
    umbral: 65,
    finTrimestre: '30 de noviembre de 2026',
    verificacionDefinitiva: true,
    nota: 'Devengado jun–nov 2026 sin arrastre — D.T. Única Acuerdo MEF.',
  },
};

// La "Verificación excepcional 2026" (EXC2026) corresponde ÚNICAMENTE al
// ejercicio fiscal 2026 (D.T. Única del Acuerdo MEF). Para el resto de años sólo
// aplican los cortes trimestrales y el cierre anual.
export function cortesDisponibles(anio) {
  const a = Number(anio);
  return Object.entries(CORTES).filter(([k]) => k !== 'EXC2026' || a === 2026);
}

// Normaliza el corte al cambiar de año: si el corte actual no es válido para el
// año seleccionado (p. ej. EXC2026 con año ≠ 2026), lo reemplaza por uno válido.
export function normalizarCorte(anio, corte) {
  const validos = cortesDisponibles(anio).map(([k]) => k);
  if (validos.includes(corte)) return corte;
  return Number(anio) === 2026 ? 'EXC2026' : 'ANUAL';
}

export const TIPOS_GAD = [
  { id: 'PROVINCIAL', label: 'Provincial' },
  { id: 'MUNICIPAL', label: 'Municipal' },
];

// Título de la máxima autoridad ejecutiva según el tipo de GAD y el género de la
// autoridad: municipal → Alcalde/Alcaldesa; provincial → Prefecto/Prefecta.
const CARGO_EJECUTIVO = {
  MUNICIPAL: { M: 'Alcalde', F: 'Alcaldesa' },
  PROVINCIAL: { M: 'Prefecto', F: 'Prefecta' },
};
export function cargoEjecutivo(tipo, genero = 'M') {
  const porTipo = CARGO_EJECUTIVO[tipo] || CARGO_EJECUTIVO.MUNICIPAL;
  return porTipo[genero === 'F' ? 'F' : 'M'];
}

/** Días entre dos fechas ISO (b - a) en días enteros. */
export function diasEntre(aISO, bISO) {
  const a = new Date(aISO);
  const b = new Date(bISO);
  return Math.round((b - a) / 86400000);
}
