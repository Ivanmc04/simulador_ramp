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
  s = s.split('&')[0];

  // Caso COMPUESTO (estructura programática + ítem), p. ej.
  //   '02.01.11.111.510105.000.A13.99.99.99.99.001'  ->  '51.01.05'
  // Cuando el primer segmento NO empieza en naturaleza de egreso (5–9), es un
  // código estructural (programa/subprograma/proyecto/actividad). El ítem
  // presupuestario es el segmento de 6 dígitos que empieza en 5–9.
  const partes = s.split(/[.,\s-]+/).filter(Boolean);
  if (partes.length > 1 && !/^[5-9]/.test(partes[0])) {
    const item = partes.find((p) => /^[5-9]\d{5}$/.test(p));
    if (item) return item.match(/.{2}/g).join('.');
  }

  // Caso NORMAL: grupo, subgrupo e ítem tienen 2 dígitos cada uno (los 6 dígitos
  // del ítem). Los separadores (punto, coma o espacio) son sólo visuales: se
  // descartan TODOS y los dígitos se agrupan. El subítem final (proyecto) puede
  // tener longitud variable y se conserva como un solo segmento. Así:
  //   '5.1.01.05'  '5,1,01,05'  '5 1 01 05'  '510105'   ->  '51.01.05'
  //   '53061201'   '5.3.06.12.01'                       ->  '53.06.12.01'
  //   '7.1.05.10.069'                                   ->  '71.05.10.069'
  const d = s.replace(/\D/g, '');
  if (d.length < 4) return d; // longitud no estándar: se filtra aguas arriba
  const segs = [];
  for (let i = 0; i < 6 && i < d.length; i += 2) segs.push(d.slice(i, i + 2));
  if (d.length > 6) segs.push(d.slice(6)); // subítem (longitud variable)
  return segs.join('.');
}

/**
 * Indica si un código corresponde a una partida de EGRESO (naturaleza 5–9):
 * 5 corriente, 7 inversión, 8 capital, 9 aplicación del financiamiento. Excluye
 * los códigos de FUNCIÓN/programa (naturaleza 1–4, p. ej. '2.2.14.41') y los de
 * ingreso, que no son partidas computables. Requiere al menos 4 dígitos.
 */
export function esCodigoEgreso(codigo) {
  const d = String(codigo || '').replace(/\D/g, '');
  return d.length >= 4 && d[0] >= '5' && d[0] <= '9';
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

// --- Denominaciones de los grupos de gasto (Clasificador Presupuestario) -----
// Usadas por el análisis de concentración del tablero. Cubre los grupos de
// egresos habituales en GAD; para códigos no catalogados se muestra "Grupo NN".
export const NOMBRES_GRUPO = {
  51: 'Gastos en Personal',
  52: 'Prestaciones de la Seguridad Social',
  53: 'Bienes y Servicios de Consumo',
  56: 'Egresos Financieros',
  57: 'Otros Egresos Corrientes',
  58: 'Transferencias y Donaciones Corrientes',
  61: 'Gastos en Personal para Producción',
  63: 'Bienes y Servicios para Producción',
  67: 'Otros Egresos de Producción',
  71: 'Gastos en Personal para Inversión',
  73: 'Bienes y Servicios para Inversión',
  75: 'Obras Públicas',
  77: 'Otros Egresos de Inversión',
  78: 'Transferencias y Donaciones para Inversión',
  84: 'Bienes de Larga Duración',
  87: 'Inversiones Financieras',
  88: 'Transferencias o Donaciones de Capital',
  96: 'Amortización de la Deuda Pública',
  97: 'Pasivo Circulante',
  98: 'Obligaciones por Ventas Anticipadas de Petróleo',
  99: 'Otros Pasivos',
};
export const nombreGrupo = (g) => NOMBRES_GRUPO[g] || `Grupo ${g}`;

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
      // El ítem prohibido se identifica por sus 3 primeros segmentos (GG.SS.II),
      // de modo que también se excluyen los subítems desagregados, p. ej.
      // '73.02.05.0101' = ítem 73.02.05 (Espectáculos), prohibido.
      const item = codigo.split('.').slice(0, 3).join('.');
      if (config.itemsExcluidos?.has(item)) {
        esGastoComputable = false;
        esItemProhibido = true;
        razonExclusion = `Ítem ${item} (${
          ITEMS_PROHIBIDOS_73[item] || 'no permitido'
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
