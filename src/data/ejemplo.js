// =============================================================================
//  DATOS DE EJEMPLO — GAD municipal ficticio
// -----------------------------------------------------------------------------
//  Diseñado para que el indicador (fase devengado) resulte ≈ 67.3%, es decir
//  dentro de la ZONA DE RIESGO para 2026 (umbral 65%): cumple por poco y queda
//  por debajo del 70% definitivo. Incluye:
//    · Partidas computables de los grupos 73, 75, 77, 84 y 88.
//    · Ítems prohibidos del 73 (73.02.05, 73.02.21) para demostrar la exclusión.
//    · Grupos excluidos del denominador (56, 96).
//    · Gasto corriente no computable (51, 53, 57).
// =============================================================================

// Constructor: deriva las fases a partir del devengado para mantener
// coherencia (codificado = inicial + reformas; devengado ≤ codificado).
function p(codigo, descripcion, devengado) {
  const codificado = Math.round(devengado / 0.9); // ~90% de ejecución
  const reformas = Math.round(codificado * 0.1);
  const inicial = codificado - reformas;
  const pagado = Math.round(devengado * 0.93);
  return { codigo, descripcion, inicial, reformas, codificado, devengado, pagado };
}

export const PARTIDAS_EJEMPLO = [
  // --- COMPUTABLES (numerador, Art. 198.2) ----------------------------------
  p('75.01.05', 'Obras Públicas - Construcción de vías urbanas', 405000),
  p('73.04.04', 'Mantenimiento y reparación de maquinaria y equipo', 45000),
  p('73.08.03', 'Combustibles y lubricantes para obra pública', 30000),
  p('73.06.05', 'Estudio y diseño de proyectos de inversión', 25000),
  p('73.01.05', 'Telecomunicaciones de unidades de inversión', 15000),
  p('84.01.03', 'Mobiliario (Bienes de Larga Duración)', 110000),
  p('88.01.01', 'Transferencias de Capital al Sector Público', 40000),

  // --- ÍTEMS PROHIBIDOS DEL GRUPO 73 (Art. 198.2 — NO computan) --------------
  p('73.02.05', 'Espectáculos Culturales y Sociales', 8000),
  p('73.02.21', 'Gastos de Alimentación', 6000),

  // --- GASTO CORRIENTE NO COMPUTABLE (sí integra el denominador) -------------
  p('51.01.05', 'Remuneraciones Unificadas', 240000),
  p('53.08.04', 'Materiales de oficina (gasto corriente)', 50000),
  p('57.02.01', 'Seguros', 21000),

  // --- GRUPOS EXCLUIDOS DEL DENOMINADOR (Art. 198.1) ------------------------
  p('56.02.01', 'Intereses al Sector Público Financiero', 35000),
  p('96.02.01', 'Amortización de la Deuda Pública Interna', 55000),
];

// Anexo D — proyectos de inversión registrados en SIGAD (naturaleza 7).
// El total devengado (525.000) supera el gasto computable de naturaleza 7
// (≈520.000), por lo que NO se activa el tope de consistencia del Art. 16.
export const SIGAD_EJEMPLO = [
  {
    codigoSENPLADES: 'GADM-2026-001',
    nombreProyecto: 'Construcción de vías urbanas, fase II',
    codificado: 510000,
    devengado: 410000,
    pagado: 380000,
  },
  {
    codigoSENPLADES: 'GADM-2026-002',
    nombreProyecto: 'Mantenimiento del sistema de agua potable',
    codificado: 110000,
    devengado: 85000,
    pagado: 80000,
  },
  {
    codigoSENPLADES: 'GADM-2026-003',
    nombreProyecto: 'Estudios de pre-inversión vial',
    codificado: 40000,
    devengado: 30000,
    pagado: 28000,
  },
];

// Anexo E — desagregación de transferencias de capital (Grupo 88).
export const ANEXO_E_EJEMPLO = [
  {
    itemPresupuestario: '88.01.01',
    entidadReceptora: 'GAD Parroquial Rural de Vista Hermosa',
    finalidad: 'Cofinanciamiento de adoquinado de vías rurales',
    inicial: 27000,
    reformas: 3000,
    codificado: 30000,
    devengado: 30000,
    pagado: 28000,
  },
  {
    itemPresupuestario: '88.01.01',
    entidadReceptora: 'Empresa Pública Municipal de Agua Potable',
    finalidad: 'Reposición de redes de distribución',
    inicial: 9000,
    reformas: 1000,
    codificado: 10000,
    devengado: 10000,
    pagado: 9000,
  },
];

// Certificación única del Grupo 88 (Art. 18 Acuerdo MEF) precargada como
// VÁLIDA para que el ejemplo compute las transferencias de capital.
export const CERT88_EJEMPLO = true;

// Firmas de responsabilidad (Art. 198.3 lit. d COOTAD; Art. 6 y 18 Acuerdo MEF).
export const FIRMAS_EJEMPLO = {
  financiera: { nombre: 'Eco. Juan Carlos Gómez', cargo: 'Director Financiero' },
  ejecutiva: { nombre: 'Sr. Pedro Andrade Vaca', cargo: 'Alcalde' },
  receptora88: {
    nombre: 'Ing. Ana Lucía López',
    cargo: 'Directora Financiera (entidad receptora)',
    entidad: 'GAD Parroquial Rural de Vista Hermosa',
  },
};

export const CONFIG_EJEMPLO = {
  nombreGAD: 'GAD Municipal del Cantón Vista Hermosa',
  tipo: 'MUNICIPAL',
  anio: 2026,
  corte: 'EXC2026',
  fechaCorte: '2026-11-30',
};
