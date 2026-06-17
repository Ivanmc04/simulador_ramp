// =============================================================================
//  MOTOR DE CLASIFICACIÓN PRESUPUESTARIA — Regla de Asignación Mínima Prioritaria
// -----------------------------------------------------------------------------
//  Fundamento legal:
//    · Art. 198.1 COOTAD  → grupos excluidos del DENOMINADOR (egresos no financieros)
//    · Art. 198.2 COOTAD  → grupos/subgrupos/ítems que integran el NUMERADOR
//                            (gasto computable de inversión)
//  (Reforma publicada en R.O. No. 229, Sexto Suplemento, 23 de febrero de 2026)
//
//  Toda la clasificación se realiza a partir del código presupuestario del
//  Clasificador Presupuestario de Ingresos y Gastos del Sector Público.
// =============================================================================
import { CODIGOS_CLASIFICADOR } from './codigosClasificador.js';

// --- Utilidades de código presupuestario ------------------------------------

/** Devuelve el grupo (2 primeros dígitos) como número. Ej: '73.02.05' -> 73 */
export function getGrupo(codigo) {
  const limpio = String(codigo || '').trim();
  const grupo = parseInt(limpio.split(/[.\- ]/)[0], 10);
  return Number.isNaN(grupo) ? null : grupo;
}

/** Devuelve el subgrupo (4 dígitos). Ej: '73.02.05' -> '73.02' */
export function getSubgrupo(codigo) {
  const partes = String(codigo || '')
    .trim()
    .split(/[.\- ]/);
  if (partes.length < 2) return null;
  return `${partes[0]}.${partes[1]}`;
}

/**
 * Normaliza un código presupuestario a la forma 'GG.SS.II[.SS]'.
 * Acepta los formatos reales de las cédulas e-SIGEF/e-SIGAD:
 *   · '73.02.05'           (con puntos)
 *   · '730205' / '53061201' (dígitos concatenados, columna cta_presupuesto)
 *   · '5,1,01,05&1,1,1'     (comas + sufijo de fuente/estructura, cta_codigo)
 * En el Clasificador del MEF cada segmento (grupo/subgrupo/ítem/subítem) tiene
 * 2 dígitos, por lo que basta con extraer los dígitos y agruparlos de a dos.
 */
export function normalizarCodigo(codigo) {
  let s = String(codigo || '').trim();
  if (!s) return '';
  // Descartar el sufijo de fuente/estructura programática (todo lo posterior a '&').
  s = s.split('&')[0].trim();

  // Forma con segmentos separados por PUNTO (no por coma): se respetan los
  // segmentos y se rellena cada uno a 2 dígitos. Ej: '73.2.5' -> '73.02.05'.
  if (s.includes('.') && !s.includes(',')) {
    const partes = s.split('.').map((p) => p.replace(/\D/g, '')).filter(Boolean);
    if (partes.length > 1 && partes.every((p) => p.length <= 2)) {
      return partes.map((p) => p.padStart(2, '0')).join('.');
    }
  }

  // Resto de casos (comas o dígitos concatenados): en el Clasificador cada
  // segmento tiene 2 dígitos, así que se extraen los dígitos y se agrupan de a 2.
  // Ej: '510105' -> '51.01.05'; '9701010101' -> '97.01.01.01.01';
  //     '5,1,01,05' -> '510105' -> '51.01.05'.
  const digits = s.replace(/\D/g, '');
  if (digits.length >= 4 && digits.length % 2 === 0) {
    return digits.match(/.{2}/g).join('.');
  }
  return digits; // longitud no estándar: se filtrará aguas arriba
}

/** Indica si un código (normalizado) consta en el Clasificador oficial del MEF. */
export function constaEnClasificador(codigo) {
  return CODIGOS_CLASIFICADOR.has(normalizarCodigo(codigo));
}

// --- Art. 198.1: grupos EXCLUIDOS del denominador (egresos no financieros) ---

export const GRUPOS_EXCLUIDOS_198_1 = new Set([56, 87, 96, 97, 98, 99]);

export const DETALLE_EXCLUSIONES = {
  56: 'Egresos Financieros',
  87: 'Inversiones Financieras',
  96: 'Amortización de la Deuda Pública',
  97: 'Pasivo Circulante',
  98: 'Obligaciones por Ventas Anticipadas de Petróleo, Derivados y por Convenios con Entidades del Sector Público No Financiero',
  99: 'Otros Pasivos',
};

// --- Art. 198.2: gasto COMPUTABLE (numerador) --------------------------------

export const GASTO_COMPUTABLE_198_2 = {
  // Grupo 73 — Bienes y Servicios para Inversión.
  // Sólo computan los subgrupos listados y SIEMPRE que estén directa y
  // materialmente asociados a ejecución, mantenimiento o reposición de activos
  // públicos. Se excluyen expresamente cuatro ítems del subgrupo 73.02.
  73: {
    nombre: 'Bienes y Servicios para Inversión',
    subgruposHabilitados: {
      '73.01': 'Servicios Básicos',
      '73.02': 'Servicios Generales',
      '73.03': 'Traslados, Instalaciones, Viáticos y Subsistencias',
      '73.04': 'Instalación, Mantenimiento y Reparación',
      '73.05': 'Arrendamiento de Bienes',
      '73.06': 'Contratación de Estudios, Investigación y Servicios Técnicos Especializados',
      '73.08': 'Bienes de Uso y Consumo de Inversión',
      '73.10': 'Pertrechos para la Defensa y Seguridad Pública',
      '73.11': 'Convenios de Adhesión para Adquisición de Medicamentos de Consulta Externa',
      '73.14': 'Bienes Muebles no Depreciables',
      '73.15': 'Bienes Biológicos no Depreciables',
      '73.16': 'Fondo de Reposición de Inversión',
    },
    // Ítems del 73.02 expresamente excluidos por el Art. 198.2 lit. a) num. b.
    itemsExcluidos: new Set(['73.02.05', '73.02.21', '73.02.48', '73.02.49']),
    condicion:
      'Debe estar directa y materialmente asociado a la ejecución, mantenimiento o reposición de activos públicos (Art. 198.2 COOTAD).',
  },
  75: { nombre: 'Obras Públicas', todoIncluido: true },
  77: { nombre: 'Otros Egresos de Inversión', todoIncluido: true },
  84: {
    nombre: 'Bienes de Larga Duración (Propiedades, Planta y Equipo)',
    todoIncluido: true,
  },
  88: {
    nombre: 'Transferencias o Donaciones de Capital',
    todoIncluido: true,
    requiereAnexoE: true, // Art. 17 Acuerdo MEF-MEF-2026-0012-A
    requiereCertificacion: true, // Art. 18 Acuerdo MEF-MEF-2026-0012-A
  },
};

// Descripciones legibles de ítems prohibidos (para alertas en UI)
export const ITEMS_PROHIBIDOS_73 = {
  '73.02.05': 'Espectáculos Culturales y Sociales',
  '73.02.21': 'Gastos de Alimentación',
  '73.02.48': 'Eventos Oficiales',
  '73.02.49': 'Eventos Públicos y Oficiales',
};

// Naturaleza económica 7 (Gastos de Inversión) — usada por el Anexo D / Art. 16
// Acuerdo MEF: la consistencia con SIGAD se contrasta sobre los egresos de
// naturaleza 7. Los grupos COMPUTABLES de naturaleza 7 son el 73, 75 y 77.
export const GRUPOS_NATURALEZA_7 = new Set([71, 73, 75, 77, 78]);
export const GRUPOS_COMPUTABLES_NATURALEZA_7 = new Set([73, 75, 77]);

// -----------------------------------------------------------------------------
//  Función principal de clasificación de una partida por su código.
// -----------------------------------------------------------------------------
export function clasificarPartida(codigoRaw) {
  const codigo = normalizarCodigo(codigoRaw);
  const grupo = getGrupo(codigo);
  const subgrupo = getSubgrupo(codigo);

  // Art. 198.1 — ¿pertenece a un grupo excluido del denominador?
  const esExcluidoDenominador = GRUPOS_EXCLUIDOS_198_1.has(grupo);

  let esGastoComputable = false;
  let razonExclusion = null;
  let esItemProhibido = false;
  let subgrupoNombre = null;

  const config = GASTO_COMPUTABLE_198_2[grupo];
  if (config) {
    if (config.todoIncluido) {
      esGastoComputable = true;
    } else if (config.subgruposHabilitados?.[subgrupo]) {
      subgrupoNombre = config.subgruposHabilitados[subgrupo];
      if (config.itemsExcluidos?.has(codigo)) {
        esGastoComputable = false;
        esItemProhibido = true;
        razonExclusion = `Ítem ${codigo} (${
          ITEMS_PROHIBIDOS_73[codigo] || 'no permitido'
        }) expresamente excluido por el Art. 198.2 COOTAD.`;
      } else {
        esGastoComputable = true;
      }
    } else if (grupo === 73) {
      // Subgrupo del 73 no habilitado (ej. 73.07, 73.09, 73.13, 73.17...)
      razonExclusion = `Subgrupo ${
        subgrupo || codigo
      } del Grupo 73 no habilitado por el Art. 198.2 COOTAD.`;
    }
  } else if (!esExcluidoDenominador) {
    // Grupo del denominador pero no computable (gasto corriente/permanente).
    razonExclusion =
      'Egreso no financiero no computable: no integra el gasto de inversión del Art. 198.2.';
  } else {
    razonExclusion = `Grupo ${grupo} (${
      DETALLE_EXCLUSIONES[grupo] || ''
    }) excluido del denominador por el Art. 198.1 COOTAD.`;
  }

  return {
    codigo,
    grupo,
    subgrupo,
    subgrupoNombre,
    esExcluidoDenominador,
    esGastoComputable,
    esItemProhibido,
    esNaturaleza7: GRUPOS_NATURALEZA_7.has(grupo),
    esComputableNaturaleza7:
      esGastoComputable && GRUPOS_COMPUTABLES_NATURALEZA_7.has(grupo),
    requiereAnexoE: grupo === 88,
    esCodigoOficial: codigo ? CODIGOS_CLASIFICADOR.has(codigo) : true,
    razonExclusion,
  };
}

/** Etiqueta resumida para badges de la UI. */
export function etiquetaPartida(codigo) {
  const c = clasificarPartida(codigo);
  if (c.esItemProhibido) return { texto: 'EXCLUIDO', tono: 'rojo' };
  if (c.esGastoComputable) return { texto: 'COMPUTABLE', tono: 'verde' };
  if (c.esExcluidoDenominador) return { texto: 'FUERA DE BASE', tono: 'gris' };
  return { texto: 'NO COMPUTABLE', tono: 'ambar' };
}
