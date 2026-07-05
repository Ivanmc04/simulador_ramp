// =============================================================================
//  EXPORTACIÓN DE ANEXOS — Formato estandarizado (Art. 3 Acuerdo MEF-2026-0012-A)
// -----------------------------------------------------------------------------
//  Genera:
//   · Excel (.xlsx) con el MISMO diseño del PDF (encabezados azules, títulos de
//     sección, formato moneda, filas alternadas y bloque de firmas) — usando
//     xlsx-js-style para aplicar estilos de celda.
//   · PDF listo para impresión (jsPDF + autotable, carga diferida).
//   · HTML imprimible (Imprimir → Guardar como PDF).
//  Los documentos exportados NO incluyen logotipo ni información de COMAGA.
// =============================================================================
import XLSXmod from 'xlsx-js-style';
import { fmtUSD, fmtPct, fmtFecha } from './formato.js';

// xlsx-js-style es CommonJS: tomar el módulo por defecto (interop Node/Vite).
const XLSX = XLSXmod.default ?? XLSXmod;
import { CORTES } from '../constants/cortes.js';

// Color azul institucional usado en encabezados de tabla (sólo color, no marca).
const AZUL_HEX = '2E3192';
const AZUL_RGB = [46, 49, 146];

const FASES = ['inicial', 'reformas', 'codificado', 'devengado', 'pagado'];
const fila5 = (v) => FASES.map((f) => v[f] || 0);
const fila5USD = (v) => FASES.map((f) => fmtUSD(v[f] || 0));

// Declaración de certificación de las autoridades (parte del formato). El texto
// se ata al nombre del GAD ingresado en la Configuración; si aún no se registra,
// se usa la denominación genérica.
function certArt6(config = {}) {
  const n = (config.nombreGAD || '').trim();
  // "del GAD …" / "del Gobierno …" (masculino); para otras denominaciones, "de …".
  const entidad = n
    ? /^(gad|gobierno)/i.test(n)
      ? `del ${n}`
      : `de ${n}`
    : 'del Gobierno Autónomo Descentralizado';
  return (
    `Quienes suscribimos, en calidad de máximas autoridades financiera y ejecutiva ${entidad}, ` +
    'en ejercicio de nuestras competencias y bajo nuestra exclusiva responsabilidad, ' +
    'DECLARAMOS Y CERTIFICAMOS que la información contenida en el presente documento y en sus anexos es ' +
    'ÍNTEGRA, CONSISTENTE Y VERAZ; que guarda plena correspondencia con las cédulas presupuestarias y con ' +
    'los registros de los sistemas de administración financiera institucionales; y que ha sido elaborada de ' +
    'conformidad con los artículos 198.1 al 198.6 del COOTAD, el Decreto Ejecutivo N.º 392 y el Acuerdo ' +
    'Ministerial N.º MEF-MEF-2026-0012-A, para los fines de reporte, seguimiento y verificación del ' +
    'cumplimiento de la Regla de Asignación Mínima Prioritaria ante el Ministerio de Economía y Finanzas.'
  );
}

// --- Firmas de responsabilidad (lista común a PDF/HTML/Excel) -----------------
// Estandarizadas igual que las firmas del Anexo E: cada firma muestra el nombre,
// el cargo y la entidad (el propio GAD). El rol —financiera o ejecutiva— se
// distingue por el cargo que registra el usuario, no por una etiqueta fija.
// Las firmas de las entidades receptoras (Art. 18) NO van aquí: constan en el
// Anexo E (con su certificación), una por cada entidad receptora.
function listaFirmas(firmas = {}, results, config = {}) {
  return [
    { nombre: firmas.financiera?.nombre || '', cargo: firmas.financiera?.cargo || '', entidad: config.nombreGAD || '' },
    { nombre: firmas.ejecutiva?.nombre || '', cargo: firmas.ejecutiva?.cargo || '', entidad: config.nombreGAD || '' },
  ];
}

// =============================================================================
//  Datos de cada anexo (valores NUMÉRICOS para Excel; strings USD para PDF/HTML)
//  colFmt: 'text' | 'usd' | 'pct1' | 'pct0' | 'estado'
// =============================================================================
const HEAD_FASES = ['Código', 'Detalle del Gasto', 'P. Inicial', 'Reformas', 'P. Codificado', 'Devengado', 'Pagado'];
const FMT_FASES = ['text', 'text', 'usd', 'usd', 'usd', 'usd', 'usd'];

function datosA(r) {
  const A = r.anexoA;
  const body = [
    ['[1]', 'TOTAL EGRESOS INSTITUCIONALES (100%)', ...fila5(A.totalEgresos)],
    ...A.exclusiones.map((e) => [e.grupo, `(-) ${e.nombre}`, ...fila5(e.valores)]),
    ['[2]', 'TOTAL EXCLUSIONES LEGALES (Art. 198.1)', ...fila5(A.totalExclusiones)],
    ['[A]', 'PRESUPUESTO COMPUTABLE (A = 1 − 2)', ...fila5(A.computable)],
  ];
  return { head: HEAD_FASES, body, colFmt: FMT_FASES };
}

function datosB(r) {
  const body = [];
  Object.values(r.anexoB.grupos)
    .sort((a, b) => a.grupo - b.grupo)
    .forEach((g) => {
      body.push([g.grupo, g.nombre, ...fila5(g.total)]);
      if (g.grupo === 73)
        Object.values(g.subgrupos)
          .sort((a, b) => a.subgrupo.localeCompare(b.subgrupo))
          .forEach((sg) => body.push([sg.subgrupo, `   ${sg.nombre}`, ...fila5(sg.total)]));
    });
  body.push(['[B]', 'TOTAL GASTO COMPUTABLE DE INVERSIÓN', ...fila5(r.anexoB.total)]);
  return { head: HEAD_FASES, body, colFmt: FMT_FASES };
}

function datosC(r) {
  return {
    head: ['Fase presupuestaria', 'Numerador [B]', 'Denominador [A]', 'Indicador', 'Umbral', 'Estado'],
    colFmt: ['text', 'usd', 'usd', 'pct1', 'pct0', 'estado'],
    body: r.indicadores.map((i) => [
      i.etiqueta,
      i.numeradorValidado,
      i.denominador,
      i.indicador,
      i.umbral,
      i.cumple ? 'CUMPLE' : 'NO CUMPLE',
    ]),
  };
}

function datosD(r, sigadProyectos) {
  const body = sigadProyectos.map((p) => [
    p.codigoSENPLADES,
    p.nombreProyecto,
    p.codificado || 0,
    p.devengado || 0,
    p.pagado || 0,
  ]);
  body.push(['TOTAL', '', r.sigad.totalSIGAD.codificado, r.sigad.totalSIGAD.devengado, r.sigad.totalSIGAD.pagado]);
  return {
    head: ['Código SENPLADES', 'Nombre del Proyecto', 'Codificado', 'Devengado', 'Pagado'],
    colFmt: ['text', 'text', 'usd', 'usd', 'usd'],
    body,
  };
}

function datosE(r, transferencias88) {
  return {
    head: [
      'Ítem',
      'Entidad Receptora',
      'Finalidad',
      'Inicial',
      'Reformas',
      'Codificado',
      'Devengado',
      'Pagado',
      'Devengado receptora (Art. 18)',
      'Aplicación de los recursos (Art. 18)',
    ],
    colFmt: ['text', 'text', 'text', 'usd', 'usd', 'usd', 'usd', 'usd', 'usd', 'text'],
    body: transferencias88.map((t) => [
      t.itemPresupuestario,
      t.entidadReceptora,
      t.finalidad,
      t.inicial || 0,
      t.reformas || 0,
      t.codificado || 0,
      t.devengado || 0,
      t.pagado || 0,
      t.devengadoReceptora || 0,
      t.aplicacion || '',
    ]),
  };
}

// Cuadro comparativo del Grupo 88 por fase del ciclo (cédula vs Anexo E).
const FASES_CICLO_E = [
  ['inicial', 'Asignación Inicial'],
  ['reformas', 'Reformas'],
  ['codificado', 'Codificado'],
  ['devengado', 'Devengado'],
  ['pagado', 'Pagado'],
];
function datosComp88(r) {
  return {
    head: ['Fase del ciclo', 'Grupo 88 (cédula)', 'Anexo E (desagregado)', 'Diferencia'],
    colFmt: ['text', 'usd', 'usd', 'usd'],
    body: FASES_CICLO_E.map(([f, l]) => [
      l,
      r.grupo88?.[f] || 0,
      r.grupo88Desg?.[f] || 0,
      (r.grupo88Desg?.[f] || 0) - (r.grupo88?.[f] || 0),
    ]),
  };
}

// Entidades receptoras distintas del Anexo E.
const entidadesReceptoras = (transferencias88 = []) => [
  ...new Set(transferencias88.map((t) => (t.entidadReceptora || '').trim()).filter(Boolean)),
];

// Texto de la certificación del Art. 18, concatenando el o los nombres de las
// entidades receptoras y los valores del anexo.
function textoCert18(config, transferencias88 = []) {
  const ents = entidadesReceptoras(transferencias88);
  const apps = [...new Set(transferencias88.map((t) => t.aplicacion).filter(Boolean))];
  const totDev = transferencias88.reduce((s, t) => s + (t.devengadoReceptora || 0), 0);
  const listaEnt = ents.length ? ents.join(', ') : '(registre la entidad receptora)';
  const fraseEnt =
    ents.length <= 1
      ? `de la entidad receptora ${listaEnt}`
      : `de las entidades receptoras ${listaEnt}`;
  return (
    `Certificación (Art. 18 Acuerdo MEF-MEF-2026-0012-A): la máxima autoridad financiera del GAD ` +
    `${config.nombreGAD || '—'} y la máxima autoridad financiera ${fraseEnt} CERTIFICAN que el ` +
    `monto efectivamente devengado por ${ents.length <= 1 ? 'la entidad receptora' : 'las entidades receptoras'} ` +
    `con cargo a los recursos transferidos del Grupo 88 asciende a ${fmtUSD(totDev)}, aplicado en ` +
    `${apps.length ? apps.join('; ') : '(sin especificar)'}. Las certificaciones que no incluyan la ` +
    `totalidad de las especificaciones requeridas no serán válidas ni tomadas en cuenta para el ` +
    `cómputo del cumplimiento.`
  );
}

// Explicación del Anexo C en función de los resultados (fase devengado).
function textoExplicacionC(r) {
  const fc = r.faseClave;
  const base =
    `Explicación de los resultados: en la fase devengado (base de la verificación definitiva, ` +
    `Art. 13-14), el indicador de cumplimiento es ${fmtPct(fc.indicador)} frente al umbral legal de ` +
    `${fc.umbral}%; el gasto computable de inversión (${fmtUSD(fc.numeradorValidado)}) representa ese ` +
    `porcentaje de los egresos no financieros (${fmtUSD(fc.denominador)}).`;
  return fc.cumple
    ? `${base} El GAD CUMPLE la Regla de Asignación Mínima Prioritaria, con un margen de ` +
        `${fmtPct(Math.max(0, Math.round((fc.indicador - fc.umbral) * 100) / 100))} sobre el mínimo exigido.`
    : `${base} El GAD NO CUMPLE: faltan ${fmtPct(fc.brecha)} (aprox. ${fmtUSD(fc.brechaUSD)} de gasto ` +
        `computable devengado adicional) para alcanzar el umbral.`;
}

// Nota del Anexo D: explicación del cumplimiento de los Art. 15 y 16 según resultados.
function textoNotaD(r) {
  const s = r.sigad;
  const base =
    'Art. 15: el gasto computable de naturaleza 7 (grupos 73, 75 y 77) de la cédula se contrasta ' +
    'con los proyectos de inversión registrados en el SIGAD. Art. 16: ese gasto no podrá exceder el ' +
    'monto agregado de los proyectos del SIGAD en ninguna fase del ciclo.';
  if (!s.hayDatos)
    return `${base} Resultado: aún no se registran proyectos SIGAD; regístrelos para validar la consistencia (Art. 16).`;
  const nat7 = s.naturaleza7?.devengado ?? s.naturaleza7Dev ?? 0;
  return s.valido
    ? `${base} Resultado: CONSISTENTE — el gasto de naturaleza 7 devengado (${fmtUSD(nat7)}) no supera ` +
        `el total devengado de los proyectos SIGAD (${fmtUSD(s.totalSIGAD.devengado)}); se cumple el Art. 16.`
    : `${base} Resultado: INCONSISTENTE — el gasto de naturaleza 7 supera los proyectos del SIGAD en: ` +
        `${(s.fasesExceso || []).join(', ')}. Debe corregirse (registrar o ajustar proyectos) antes de remitir el anexo.`;
}

// Firmas del Art. 18: la máxima autoridad financiera del GAD y una por cada
// entidad receptora. Cada firma muestra el nombre, el cargo y la entidad (los
// nombres se llenan en "Firmas de Responsabilidad").
function firmas18(config, transferencias88 = [], firmas = {}, firmasReceptoras = {}) {
  const arr = [
    {
      nombre: firmas.financiera?.nombre || '',
      cargo: firmas.financiera?.cargo || '',
      entidad: config.nombreGAD || '',
    },
  ];
  entidadesReceptoras(transferencias88).forEach((ent) =>
    arr.push({
      nombre: firmasReceptoras[ent]?.nombre || '',
      cargo: firmasReceptoras[ent]?.cargo || '',
      entidad: ent,
    })
  );
  return arr;
}

// Versión "string USD" para PDF/HTML (formatea los importes).
const aUSD = ({ head, body, colFmt }) => ({
  head,
  body: body.map((row) => row.map((v, i) => (colFmt[i] === 'usd' ? fmtUSD(v) : colFmt[i] === 'pct1' ? fmtPct(v) : colFmt[i] === 'pct0' ? `${v}%` : v))),
});

// =============================================================================
//  EXCEL (.xlsx) — con el diseño del PDF
// =============================================================================
const NUMFMT = { usd: '"$"#,##0.00', pct1: '0.0"%"', pct0: '0"%"' };
const borde = { style: 'thin', color: { rgb: 'CBD5E1' } };
const BORDES = { top: borde, bottom: borde, left: borde, right: borde };
const AZUL_MED = '4B4FB5';
const ST = {
  titulo: { font: { bold: true, sz: 14, color: { rgb: AZUL_HEX } } },
  // Bandas de cabecera (celda combinada A:J con relleno).
  tituloBand: {
    font: { bold: true, sz: 15, color: { rgb: 'FFFFFF' } },
    fill: { patternType: 'solid', fgColor: { rgb: AZUL_HEX } },
    alignment: { vertical: 'center', horizontal: 'left', indent: 1 },
  },
  subBand: {
    font: { sz: 9.5, color: { rgb: 'FFFFFF' } },
    fill: { patternType: 'solid', fgColor: { rgb: AZUL_MED } },
    alignment: { vertical: 'center', horizontal: 'left', indent: 1 },
  },
  sub: { font: { sz: 9, color: { rgb: '64748B' } } },
  meta: { font: { sz: 10, color: { rgb: '1E293B' } } },
  metaBold: { font: { sz: 10, bold: true, color: { rgb: '334155' } } },
  kpiLabel: { font: { sz: 9, color: { rgb: '64748B' } }, alignment: { vertical: 'center' } },
  kpiNum: { font: { bold: true, sz: 12, color: { rgb: AZUL_HEX } }, alignment: { vertical: 'center' } },
  seccion: { font: { bold: true, sz: 11, color: { rgb: AZUL_HEX } } },
  // Banda de sección (celda combinada A:J con relleno claro y filete inferior).
  seccionBand: {
    font: { bold: true, sz: 11, color: { rgb: AZUL_HEX } },
    fill: { patternType: 'solid', fgColor: { rgb: 'EEF0FB' } },
    alignment: { vertical: 'center', indent: 1 },
    border: { bottom: { style: 'medium', color: { rgb: AZUL_HEX } } },
  },
  th: {
    font: { bold: true, color: { rgb: 'FFFFFF' } },
    fill: { patternType: 'solid', fgColor: { rgb: AZUL_HEX } },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: BORDES,
  },
  td: { border: BORDES, alignment: { vertical: 'center' } },
  tdAlt: { border: BORDES, alignment: { vertical: 'center' }, fill: { patternType: 'solid', fgColor: { rgb: 'F3F4FB' } } },
  tdNum: { border: BORDES, alignment: { horizontal: 'right', vertical: 'center' } },
  tdNumAlt: { border: BORDES, alignment: { horizontal: 'right', vertical: 'center' }, fill: { patternType: 'solid', fgColor: { rgb: 'F3F4FB' } } },
  total: { font: { bold: true }, border: BORDES, fill: { patternType: 'solid', fgColor: { rgb: 'DDE0F6' } } },
  totalNum: { font: { bold: true }, border: BORDES, alignment: { horizontal: 'right' }, fill: { patternType: 'solid', fgColor: { rgb: 'DDE0F6' } } },
  ok: { font: { bold: true, color: { rgb: '15803D' } } },
  bad: { font: { bold: true, color: { rgb: 'B91C1C' } } },
  clausula: { font: { sz: 8.5, color: { rgb: '475569' } } },
  firmaNombre: { font: { bold: true, sz: 10 }, alignment: { horizontal: 'center' }, border: { top: { style: 'thin', color: { rgb: '475569' } } } },
  firmaCargo: { font: { sz: 9, color: { rgb: '475569' } }, alignment: { horizontal: 'center' } },
  firmaBase: { font: { sz: 8, color: { rgb: '94A3B8' } }, alignment: { horizontal: 'center', wrapText: true } },
};

function celda(v, s, z) {
  const c = { v: v == null ? '' : v, s };
  c.t = typeof v === 'number' ? 'n' : 's';
  if (z) c.z = z;
  return c;
}

function bloqueEncabezado(config, r) {
  const corte = CORTES[config.corte]?.label || config.corte;
  // El indicador/umbral/estado se reporta en el Anexo C, no en el encabezado.
  return [
    [celda('Anexo de Cumplimiento — Regla de Asignación Mínima Prioritaria', ST.tituloBand)],
    [celda('Art. 198.1–198.6 COOTAD · D.E. 392 · Acuerdo MEF-MEF-2026-0012-A', ST.subBand)],
    [],
    [celda('GAD:', ST.metaBold), celda(config.nombreGAD || '—', ST.meta), null, celda('Tipo:', ST.metaBold), celda(config.tipo || '—', ST.meta)],
    [celda('Ejercicio:', ST.metaBold), celda(String(config.anio), ST.meta), null, celda('Corte:', ST.metaBold), celda(corte, ST.meta)],
    [celda('Generado:', ST.metaBold), celda(fmtFecha(), ST.meta)],
    [],
    // Cifras ejecutivas (fase devengado): denominador [A] y numerador [B].
    [
      celda('Egresos no financieros [A]', ST.kpiLabel),
      celda(r?.anexoA?.computable?.devengado || 0, ST.kpiNum, NUMFMT.usd),
      null,
      celda('Gasto computable de inversión [B]', ST.kpiLabel),
      celda(r?.anexoB?.total?.devengado || 0, ST.kpiNum, NUMFMT.usd),
    ],
    [],
  ];
}

// Decora la hoja: combina las bandas de título/subtítulo/sección (A:J) y fija
// alturas de fila para un acabado más ejecutivo. Devuelve merges + alturas.
function decorarHoja(rows) {
  const merges = [];
  const rowsH = [];
  rows.forEach((row, r) => {
    if (!row) return;
    const c0 = row[0];
    if (c0 && (c0.s === ST.tituloBand || c0.s === ST.subBand || c0.s === ST.seccion)) {
      if (c0.s === ST.seccion) c0.s = ST.seccionBand;
      merges.push({ s: { r, c: 0 }, e: { r, c: 9 } });
      rowsH[r] = { hpt: c0.s === ST.tituloBand ? 26 : c0.s === ST.subBand ? 16 : 20 };
    }
    if (row.some((c) => c && c.s === ST.th)) rowsH[r] = { hpt: 24 };
  });
  return { merges, rowsH };
}

function bloqueTabla(titulo, articulo, { head, body, colFmt }) {
  const rows = [];
  rows.push([celda(titulo, ST.seccion)]);
  if (articulo) rows.push([celda(articulo, ST.sub)]);
  rows.push(head.map((h) => celda(h, ST.th)));
  body.forEach((r, ri) => {
    const esTotal = /^\[|^TOTAL/.test(String(r[0] || ''));
    const alt = ri % 2 === 1;
    rows.push(
      r.map((v, ci) => {
        const fmt = colFmt[ci];
        const esNum = fmt === 'usd' || fmt === 'pct1' || fmt === 'pct0';
        const z = NUMFMT[fmt];
        let s;
        if (esTotal) s = esNum ? ST.totalNum : ST.total;
        else if (fmt === 'estado') s = v === 'CUMPLE' ? { ...ST.td, ...ST.ok } : { ...ST.td, ...ST.bad };
        else if (esNum) s = alt ? ST.tdNumAlt : ST.tdNum;
        else s = alt ? ST.tdAlt : ST.td;
        return celda(v, s, z);
      })
    );
  });
  rows.push([]);
  return rows;
}

function bloqueFirmas(firmas, r, start, config) {
  // Mismo formato de firma que el Anexo E: nombre, cargo y entidad (sin la
  // etiqueta "Máxima Autoridad").
  const filas = [
    [celda('Certificación y Firmas de Responsabilidad', ST.seccion)],
    [celda('Art. 198.3 lit. d) COOTAD · Art. 6 Acuerdo MEF-MEF-2026-0012-A', ST.sub)],
    [celda(certArt6(config), ST.clausula)],
    [],
  ];
  const fe = bloqueEspaciosFirma(listaFirmas(firmas, r, config), start + filas.length);
  fe.filas.forEach((x) => filas.push(x));
  return { filas, merges: fe.merges };
}

// Firmas a partir de un arreglo { nombre, cargo, entidad }. Hasta 4 por fila;
// cada bloque = línea de firma (con el nombre debajo) + cargo + entidad.
function bloqueEspaciosFirma(arr, start) {
  const filas = [];
  const merges = [];
  const POR_FILA = 4;
  for (let off = 0; off < arr.length; off += POR_FILA) {
    const grupo = arr.slice(off, off + POR_FILA);
    const r0 = start + filas.length; // fila del nombre (sobre la línea de firma)
    const nombres = [];
    const cargos = [];
    const ents = [];
    grupo.forEach((s, i) => {
      const c0 = i * 2;
      nombres[c0] = celda(s.nombre || ' ', ST.firmaNombre);
      cargos[c0] = celda(s.cargo || '', ST.firmaCargo);
      ents[c0] = celda(s.entidad || '', ST.firmaBase);
      for (let k = 0; k < 3; k++) merges.push({ s: { r: r0 + k, c: c0 }, e: { r: r0 + k, c: c0 + 1 } });
    });
    filas.push(nombres, cargos, ents, []);
  }
  return { filas, merges };
}

function rowsToSheet(rows, cols, merges, rowsH) {
  const ws = {};
  let maxC = 0;
  rows.forEach((row, r) => {
    (row || []).forEach((c, ci) => {
      if (c == null) return;
      ws[XLSX.utils.encode_cell({ r, c: ci })] = c;
      if (ci > maxC) maxC = ci;
    });
  });
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, rows.length - 1), c: Math.max(maxC, 7) } });
  ws['!cols'] = cols;
  if (merges?.length) ws['!merges'] = merges;
  if (rowsH?.length) ws['!rows'] = rowsH;
  return ws;
}

const COLS_DOC = [{ wch: 14 }, { wch: 46 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 34 }];

// Construye la hoja-documento (mismo orden y diseño que el PDF).
function construirHoja({ results: r, config, sigadProyectos = [], transferencias88 = [], firmas = {}, firmasReceptoras = {}, soloAnexo = null }) {
  const rows = [];
  const merges = [];
  bloqueEncabezado(config, r).forEach((x) => rows.push(x));

  const add = (titulo, articulo, datos) => bloqueTabla(titulo, articulo, datos).forEach((x) => rows.push(x));
  if (!soloAnexo || soloAnexo === 'A') add('Anexo A — Egresos No Financieros', 'Art. 198.1 COOTAD · Art. 7 Acuerdo MEF', datosA(r));
  if (!soloAnexo || soloAnexo === 'B') add('Anexo B — Detalle del Gasto Computable', 'Art. 198.2 COOTAD · Art. 8 Acuerdo MEF', datosB(r));
  if (!soloAnexo || soloAnexo === 'C') {
    add('Anexo C — Matriz de Seguimiento y Evaluación', 'Art. 198.3 COOTAD · Art. 9-10 Acuerdo MEF', datosC(r));
    rows.push([celda(textoExplicacionC(r), ST.clausula)]);
    rows.push([]);
  }
  if ((!soloAnexo && sigadProyectos.length) || soloAnexo === 'D') {
    add('Anexo D — Consistencia con SIGAD', 'Art. 15-16 Acuerdo MEF', datosD(r, sigadProyectos));
    rows.push([celda('Nota — Art. 15 y 16 del Acuerdo MEF-MEF-2026-0012-A', ST.seccion)]);
    rows.push([celda(textoNotaD(r), ST.clausula)]);
    rows.push([]);
  }
  if ((!soloAnexo && r.tieneGrupo88) || soloAnexo === 'E') {
    add('Anexo E — Transferencias de Capital (Grupo 88)', 'Art. 17-18 Acuerdo MEF', datosE(r, transferencias88));
    add('Comparación del Grupo 88 por fase del ciclo (cédula vs Anexo E)', 'Diferencia = desagregado − cédula', datosComp88(r));
    rows.push([celda('Certificación', ST.seccion)]);
    rows.push([celda(textoCert18(config, transferencias88), ST.clausula)]);
    rows.push([]);
    rows.push([celda('Firmas', ST.seccion)]);
    rows.push([]);
    const fe = bloqueEspaciosFirma(firmas18(config, transferencias88, firmas, firmasReceptoras), rows.length);
    fe.filas.forEach((x) => rows.push(x));
    merges.push(...fe.merges);
  }

  if (!soloAnexo || soloAnexo === 'FIRMAS') {
    const { filas, merges: m } = bloqueFirmas(firmas, r, rows.length, config);
    filas.forEach((x) => rows.push(x));
    merges.push(...m);
  }
  const dec = decorarHoja(rows);
  merges.push(...dec.merges);
  return rowsToSheet(rows, COLS_DOC, merges, dec.rowsH);
}

function nombreArchivo(config, sufijo, ext = 'xlsx') {
  const gad = (config.nombreGAD || 'GAD').replace(/[^\w]+/g, '_').slice(0, 30);
  return `RAMP_${gad}_${config.anio}_${config.corte}${sufijo}.${ext}`;
}

export function exportarAnexo(letra, r, config, extra = {}) {
  const wb = XLSX.utils.book_new();
  const ws = construirHoja({
    results: r,
    config,
    sigadProyectos: extra.sigadProyectos || [],
    transferencias88: extra.transferencias88 || [],
    firmas: extra.firmas || {},
    firmasReceptoras: extra.firmasReceptoras || {},
    soloAnexo: letra,
  });
  XLSX.utils.book_append_sheet(wb, ws, `Anexo ${letra}`);
  XLSX.writeFile(wb, nombreArchivo(config, `_Anexo${letra}`));
}

// Paquete completo: un anexo por hoja (pestaña) + una hoja de certificación/firmas.
export function exportarPaqueteCompleto(payload) {
  const { results: r, config, sigadProyectos = [], transferencias88 = [], firmas = {}, firmasReceptoras = {} } = payload;
  const wb = XLSX.utils.book_new();
  const hoja = (soloAnexo, nombre) => {
    const ws = construirHoja({ results: r, config, sigadProyectos, transferencias88, firmas, firmasReceptoras, soloAnexo });
    XLSX.utils.book_append_sheet(wb, ws, nombre);
  };
  hoja('A', 'Anexo A');
  hoja('B', 'Anexo B');
  hoja('C', 'Anexo C');
  if (sigadProyectos.length) hoja('D', 'Anexo D');
  if (r.tieneGrupo88) hoja('E', 'Anexo E');
  hoja('FIRMAS', 'Certificación y Firmas');
  XLSX.writeFile(wb, nombreArchivo(config, '_Completo'));
}

// =============================================================================
//  PDF (jsPDF + autotable) — listo para impresión (sin logo ni marca COMAGA)
// =============================================================================
export async function exportarPDF({
  results: r,
  config,
  sigadProyectos = [],
  transferencias88 = [],
  firmas = {},
  firmasReceptoras = {},
}) {
  const [{ jsPDF }, autoMod] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  // Interop ESM/CJS: en el bundle del navegador la función es autoMod.default;
  // bajo Node ESM queda anidada en autoMod.default.default.
  const autoTable = typeof autoMod.default === 'function' ? autoMod.default : autoMod.default.default;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  // Banda azul de portada (página 1): título en blanco sobre fondo institucional.
  const bandaPortada = () => {
    doc.setFillColor(...AZUL_RGB);
    doc.rect(0, 0, W, 60, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(255, 255, 255);
    doc.text('Anexo de Cumplimiento — Regla de Asignación Mínima Prioritaria', 40, 28);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(214, 216, 244);
    doc.text('Art. 198.1–198.6 COOTAD · D.E. 392 · Acuerdo MEF-MEF-2026-0012-A', 40, 46);
  };
  // Cabecera compacta en páginas siguientes: barra delgada con título + GAD.
  const headerCompacto = () => {
    doc.setFillColor(...AZUL_RGB);
    doc.rect(0, 0, W, 30, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text('Anexo de Cumplimiento — RAMP', 40, 19);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(214, 216, 244);
    doc.text(config.nombreGAD || '', W - 40, 19, { align: 'right' });
  };
  const nuevaPag = () => {
    doc.addPage();
    headerCompacto();
    y = 46;
  };
  // Título de sección con barra de acento azul a la izquierda.
  const tituloSeccion = (titulo) => {
    doc.setFillColor(...AZUL_RGB);
    doc.rect(40, y + 4, 4, 13, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...AZUL_RGB);
    doc.text(titulo, 51, y + 15);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30);
  };

  bandaPortada();
  // Franja de metadatos.
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60);
  doc.text(
    `GAD: ${config.nombreGAD || '—'}     Tipo: ${config.tipo}     Ejercicio: ${config.anio}     Corte: ${
      CORTES[config.corte]?.label || config.corte
    }     Generado: ${fmtFecha()}`,
    40,
    80
  );

  // Tarjetas ejecutivas (fase devengado): [A] egresos y [B] gasto computable.
  let y = 94;
  const tarjetas = [
    { label: 'Egresos no financieros [A]', val: fmtUSD(r.anexoA.computable.devengado) },
    { label: 'Gasto computable de inversión [B]', val: fmtUSD(r.anexoB.total.devengado) },
  ];
  const cardW = (W - 80 - 16) / 2;
  tarjetas.forEach((c, i) => {
    const x = 40 + i * (cardW + 16);
    doc.setFillColor(243, 244, 251);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, y, cardW, 48, 5, 5, 'FD');
    doc.setFillColor(...AZUL_RGB);
    doc.rect(x, y, 4, 48, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(c.label, x + 16, y + 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...AZUL_RGB);
    doc.text(c.val, x + 16, y + 38);
  });
  y = y + 48 + 14;

  // Cada anexo inicia en su propia página (nuevaPagina = true). El primero (A)
  // continúa en la página de portada.
  const seccion = (titulo, datos, foot = [], nuevaPagina = true) => {
    if (nuevaPagina) nuevaPag();
    else if (y > H - 150) nuevaPag();
    tituloSeccion(titulo);
    const t = aUSD(datos);
    const colStyles = {};
    datos.colFmt.forEach((f, i) => {
      if (f === 'usd' || f === 'pct1' || f === 'pct0') colStyles[i] = { halign: 'right' };
      else if (f === 'estado') colStyles[i] = { halign: 'center' };
    });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30);
    autoTable(doc, {
      startY: y + 22,
      head: [t.head],
      body: t.body,
      margin: { left: 40, right: 40, bottom: 36 },
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 4, overflow: 'linebreak', lineColor: [226, 232, 240], lineWidth: 0.5, textColor: [30, 41, 59] },
      headStyles: { fillColor: AZUL_RGB, textColor: 255, fontStyle: 'bold', halign: 'center', valign: 'middle', lineColor: AZUL_RGB },
      alternateRowStyles: { fillColor: [243, 244, 251] },
      columnStyles: colStyles,
      didParseCell: (d) => {
        if (d.section !== 'body') return;
        if (/^\[|^TOTAL/i.test(String(d.row.raw[0] || ''))) {
          d.cell.styles.fontStyle = 'bold';
          d.cell.styles.fillColor = [221, 224, 246];
          d.cell.styles.textColor = [26, 31, 87];
        }
        if (datos.colFmt[d.column.index] === 'estado') {
          d.cell.styles.fontStyle = 'bold';
          d.cell.styles.textColor = d.cell.raw === 'CUMPLE' ? [21, 128, 61] : [185, 28, 28];
        }
      },
    });
    y = doc.lastAutoTable.finalY + 12;
    foot.forEach((line) => {
      doc.setFontSize(8);
      doc.setTextColor(90);
      doc.text(line, 40, y);
      y += 12;
    });
    doc.setTextColor(30);
  };

  // Párrafo de texto con ajuste de línea (notas y cláusulas de certificación).
  const parrafo = (texto) => {
    if (y > H - 80) nuevaPag();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60);
    const lineas = doc.splitTextToSize(texto, W - 80);
    doc.text(lineas, 40, y + 6);
    y += lineas.length * 11 + 10;
    doc.setTextColor(30);
  };

  // Dibuja las firmas (línea + nombre + cargo + entidad), hasta 3 por fila.
  // Cada campo se envuelve con splitTextToSize y se apila según sus líneas
  // reales (nada de posiciones fijas), para que los textos largos no se
  // sobremonten entre sí ni con la firma vecina.
  const dibujarEspaciosFirma = (arr) => {
    const POR_FILA = 3;
    for (let off = 0; off < arr.length; off += POR_FILA) {
      const grupo = arr.slice(off, off + POR_FILA);
      const colW = (W - 80) / grupo.length;
      const anchoTexto = colW - 24;
      // Pre-medir las líneas envueltas de cada campo.
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      const nombres = grupo.map((s) => doc.splitTextToSize(s.nombre || ' ', anchoTexto));
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      const cargos = grupo.map((s) => (s.cargo ? doc.splitTextToSize(s.cargo, anchoTexto) : []));
      const ents = grupo.map((s) => (s.entidad ? doc.splitTextToSize(s.entidad, anchoTexto) : []));
      // Altura del bloque = línea + campos apilados (la mayor de la fila).
      const altura = Math.max(
        ...grupo.map((_, i) => 14 + nombres[i].length * 10 + cargos[i].length * 9 + ents[i].length * 9)
      );
      const RUBRICA = 40; // espacio en blanco para firmar sobre la línea
      if (y + RUBRICA + altura > H - 36) nuevaPag();
      y += RUBRICA;
      grupo.forEach((s, i) => {
        const x = 40 + i * colW;
        const cx = x + colW / 2;
        doc.setDrawColor(120);
        doc.line(x + 12, y, x + colW - 12, y);
        let yy = y + 12;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(20);
        doc.text(nombres[i], cx, yy, { align: 'center' });
        yy += nombres[i].length * 10;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        if (cargos[i].length) {
          doc.setTextColor(90);
          doc.text(cargos[i], cx, yy, { align: 'center' });
          yy += cargos[i].length * 9;
        }
        if (ents[i].length) {
          doc.setTextColor(130);
          doc.text(ents[i], cx, yy, { align: 'center' });
        }
        doc.setTextColor(30);
      });
      y += altura;
    }
  };

  seccion(
    'Anexo A — Egresos No Financieros (denominador)',
    datosA(r),
    ['Art. 198.1 COOTAD · Art. 7 Acuerdo MEF — [A] = Total egresos − exclusiones'],
    false
  );
  seccion('Anexo B — Detalle del Gasto Computable (numerador)', datosB(r), ['Art. 198.2 COOTAD · Art. 8 Acuerdo MEF']);
  seccion('Anexo C — Matriz de Seguimiento y Evaluación', datosC(r), [
    'Indicador (%) = (Gasto computable [B] / Egresos no financieros [A]) × 100 — Art. 10 Acuerdo MEF',
  ]);
  parrafo(textoExplicacionC(r));
  if (sigadProyectos.length) {
    seccion('Anexo D — Consistencia con SIGAD', datosD(r, sigadProyectos), [
      `Consistencia con la cédula (Art. 16): ${
        r.sigad.valido
          ? 'CONSISTENTE'
          : 'INCONSISTENTE — exceso en ' + (r.sigad.fasesExceso || []).join(', ')
      }.`,
    ]);
    parrafo('Nota — Art. 15 y 16 del Acuerdo MEF-MEF-2026-0012-A: ' + textoNotaD(r));
  }
  if (r.tieneGrupo88) {
    seccion('Anexo E — Transferencias de Capital (Grupo 88)', datosE(r, transferencias88), [
      `Consistencia con la cédula (Grupo 88): ${r.consistente88 ? 'CONSISTENTE' : 'INCONSISTENTE'}.`,
      `Grupo 88: ${r.grupo88Computable ? 'computado' : 'no computado'} en el indicador.`,
    ]);
    seccion(
      'Comparación del Grupo 88 por fase del ciclo (cédula vs Anexo E)',
      datosComp88(r),
      ['Diferencia = desagregado − cédula. Un valor positivo indica inconsistencia en esa fase.'],
      false
    );
    parrafo('Certificación: ' + textoCert18(config, transferencias88));
    if (y > H - 60) nuevaPag();
    tituloSeccion('Firmas');
    y += 8;
    dibujarEspaciosFirma(firmas18(config, transferencias88, firmas, firmasReceptoras));
  }

  // Certificación y firmas de responsabilidad (en su propia página).
  const firmasArr = listaFirmas(firmas, r, config);
  nuevaPag();
  tituloSeccion('Certificación y Firmas de Responsabilidad');
  y += 36; // deja aire bajo el título (baseline del título = y+15)

  // Cláusula de certificación general (Art. 6). La del Art. 18 consta en el Anexo E.
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70);
  const lineas = doc.splitTextToSize(certArt6(config), W - 80);
  doc.text(lineas, 40, y, { lineHeightFactor: 1.45 });
  y += lineas.length * 12.3 + 8;
  doc.setTextColor(30);
  dibujarEspaciosFirma(firmasArr);

  // Pie de página en todas las hojas: filete + GAD/ejercicio + numeración.
  const total = doc.internal.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(40, H - 26, W - 40, H - 26);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(150);
    doc.text(`${config.nombreGAD || ''} · RAMP ${config.anio}`, 40, H - 14);
    doc.text(`Página ${i} de ${total}`, W - 40, H - 14, { align: 'right' });
  }

  doc.save(nombreArchivo(config, '_Anexos', 'pdf'));
}

// =============================================================================
//  HTML imprimible (Imprimir → Guardar como PDF) — sin logo ni marca COMAGA
// =============================================================================
const esNumFmt = (f) => f === 'usd' || f === 'pct1' || f === 'pct0';
function tablaHTML(titulo, articulo, datos) {
  const { head, body } = aUSD(datos);
  const ths = head.map((h, i) => `<th class="${esNumFmt(datos.colFmt[i]) ? 'n' : ''}">${h}</th>`).join('');
  const trs = body
    .map((row) => {
      const esTotal = /^\[|^TOTAL/i.test(String(row[0] || ''));
      const tds = row
        .map((c, i) => {
          const f = datos.colFmt[i];
          const cls = esNumFmt(f) ? 'n' : f === 'estado' ? (c === 'CUMPLE' ? 'ok center' : 'bad center') : '';
          return `<td class="${cls}">${c}</td>`;
        })
        .join('');
      return `<tr class="${esTotal ? 'tot' : ''}">${tds}</tr>`;
    })
    .join('');
  return `<section class="anexo"><h2>${titulo}</h2><div class="sub">${articulo}</div>
    <div class="tablewrap"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div></section>`;
}

// Bloque de firmas HTML reutilizable (nombre / cargo / entidad).
const firmasHTMLde = (arr) =>
  `<div class="firmas">${arr
    .map(
      (s) => `<div class="firma"><div class="linea"></div>` +
        `<div class="nombre">${s.nombre || '&nbsp;'}</div>` +
        `<div class="cargo">${s.cargo || ''}</div>` +
        `<div class="ent">${s.entidad || ''}</div></div>`
    )
    .join('')}</div>`;

export function exportarHTMLImprimible(payload) {
  const w = window.open('', '_blank');
  const { results: r, config, sigadProyectos = [], transferencias88 = [], firmas = {}, firmasReceptoras = {} } = payload;

  const firmasHTML = firmasHTMLde(listaFirmas(firmas, r, config));

  let secciones =
    tablaHTML('Anexo A — Egresos No Financieros', 'Art. 198.1 COOTAD · Art. 7 Acuerdo MEF', datosA(r)) +
    tablaHTML('Anexo B — Detalle del Gasto Computable', 'Art. 198.2 COOTAD · Art. 8 Acuerdo MEF', datosB(r)) +
    tablaHTML('Anexo C — Matriz de Seguimiento y Evaluación', 'Art. 198.3 COOTAD · Art. 9-10 Acuerdo MEF', datosC(r)) +
    `<p class="clausula">${textoExplicacionC(r)}</p>`;
  if (sigadProyectos.length)
    secciones +=
      tablaHTML('Anexo D — Consistencia con SIGAD', 'Art. 15-16 Acuerdo MEF', datosD(r, sigadProyectos)) +
      `<p class="clausula"><b>Nota — Art. 15 y 16:</b> ${textoNotaD(r)}</p>`;
  if (r.tieneGrupo88)
    secciones +=
      tablaHTML('Anexo E — Transferencias de Capital (Grupo 88)', 'Art. 17-18 Acuerdo MEF', datosE(r, transferencias88)) +
      tablaHTML('Comparación del Grupo 88 por fase del ciclo (cédula vs Anexo E)', 'Diferencia = desagregado − cédula', datosComp88(r)) +
      `<h2>Certificación</h2>` +
      `<p class="clausula">${textoCert18(config, transferencias88)}</p>` +
      `<h2>Firmas</h2>` +
      firmasHTMLde(firmas18(config, transferencias88, firmas, firmasReceptoras));

  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">
  <title>Anexo RAMP — ${config.nombreGAD || ''}</title>
  <style>
    :root{--azul:#2e3192;--azul-d:#1a1f57;--azul-med:#4b4fb5;--tinta:#1e293b;--gris:#64748b;--linea:#e2e8f0;--zebra:#f5f6fc;}
    *{box-sizing:border-box;}
    body{font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:var(--tinta);margin:0;padding:0 28px 40px;font-size:12px;line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
    header{background:linear-gradient(110deg,var(--azul) 0%,var(--azul-med) 100%);color:#fff;margin:0 -28px 0;padding:22px 28px;}
    h1{font-size:18px;margin:0;font-weight:700;letter-spacing:.2px;}
    header .sub{color:#dfe1f6;font-size:11px;margin-top:4px;}
    h2{font-size:13.5px;color:var(--azul);margin:26px 0 4px;padding-left:10px;border-left:4px solid var(--azul);line-height:1.1;}
    .anexo{break-inside:avoid;}
    .sub{color:var(--gris);font-size:10.5px;margin-bottom:6px;}
    .meta{font-size:11px;margin:14px 0 4px;color:#334155;} .meta b{color:var(--azul-d);}
    .meta span{display:inline-block;margin-right:18px;}
    .kpi{display:flex;gap:14px;margin:14px 0 4px;flex-wrap:wrap;}
    .kpi .card{flex:1;min-width:220px;border:1px solid var(--linea);border-left:4px solid var(--azul);border-radius:10px;padding:12px 16px;background:#fbfbfe;box-shadow:0 1px 2px rgba(15,23,42,.05);}
    .kpi .lbl{font-size:10.5px;color:var(--gris);} .kpi .val{font-size:20px;font-weight:700;color:var(--azul);margin-top:3px;font-variant-numeric:tabular-nums;}
    .tablewrap{border:1px solid var(--linea);border-radius:10px;overflow:hidden;margin-top:6px;box-shadow:0 1px 2px rgba(15,23,42,.04);}
    table{border-collapse:collapse;width:100%;font-size:10.5px;}
    th,td{padding:6px 9px;text-align:left;border-bottom:1px solid var(--linea);}
    th{background:var(--azul);color:#fff;font-weight:600;border-bottom:0;text-align:center;}
    th:first-child,td:first-child{text-align:left;}
    td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;} td.center{text-align:center;}
    tbody tr:nth-child(even){background:var(--zebra);}
    tbody tr.tot{background:#dde0f6;font-weight:700;color:var(--azul-d);}
    tbody tr.tot td{border-bottom:0;}
    tbody tr:last-child td{border-bottom:0;}
    .ok{color:#15803d;font-weight:700;} .bad{color:#b91c1c;font-weight:700;}
    .clausula{font-size:10.5px;color:#475569;margin:8px 0;text-align:justify;background:#f8fafc;border:1px solid var(--linea);border-radius:8px;padding:10px 12px;}
    .firmas{display:flex;gap:28px;margin:36px 0 8px;flex-wrap:wrap;break-inside:avoid;}
    .firma{flex:1;min-width:200px;text-align:center;padding-top:30px;}
    .firma .linea{border-top:1.5px solid #475569;margin-bottom:6px;}
    .firma .nombre{font-weight:700;font-size:11.5px;} .firma .cargo{font-size:10.5px;color:#475569;margin-top:1px;}
    .firma .ent{font-size:9.5px;color:#94a3b8;margin-top:1px;}
    @media print{.noprint{display:none;} body{padding:0 0 14mm;} header{margin:0 0 0;}}
    button{background:var(--azul);color:#fff;border:0;border-radius:6px;padding:8px 16px;cursor:pointer;}
  </style></head><body>
  <header>
    <h1>Anexo de Cumplimiento — Regla de Asignación Mínima Prioritaria</h1>
    <div class="sub">Art. 198.1–198.6 COOTAD · D.E. 392 · Acuerdo MEF-MEF-2026-0012-A</div>
  </header>
  <div class="meta"><span><b>GAD:</b> ${config.nombreGAD || '—'}</span><span><b>Tipo:</b> ${config.tipo}</span>
     <span><b>Ejercicio:</b> ${config.anio}</span><span><b>Corte:</b> ${CORTES[config.corte]?.label || config.corte}</span>
     <span><b>Generado:</b> ${fmtFecha()}</span></div>
  <div class="kpi">
    <div class="card"><div class="lbl">Egresos no financieros [A]</div><div class="val">${fmtUSD(r.anexoA.computable.devengado)}</div></div>
    <div class="card"><div class="lbl">Gasto computable de inversión [B]</div><div class="val">${fmtUSD(r.anexoB.total.devengado)}</div></div>
  </div>
  ${secciones}
  <h2>Certificación y Firmas de Responsabilidad</h2>
  <div class="sub">Art. 198.3 lit. d) COOTAD · Art. 6 Acuerdo MEF-MEF-2026-0012-A</div>
  <p class="clausula">${certArt6(config)}</p>
  ${firmasHTML}
  <p class="noprint" style="margin-top:18px;color:#64748b;font-size:11px;">Use Ctrl/Cmd + P para imprimir o guardar como PDF si el diálogo no se abre automáticamente.</p>
  </body></html>`;

  if (w) {
    w.document.write(html);
    w.document.close();
    // La impresión se dispara desde la ventana padre (código propio, 'self'),
    // evitando scripts en línea en el documento para ser compatible con CSP estricta.
    w.focus();
    setTimeout(() => {
      try {
        w.print();
      } catch {
        /* el usuario puede imprimir manualmente (Ctrl/Cmd + P) */
      }
    }, 600);
  }
}
