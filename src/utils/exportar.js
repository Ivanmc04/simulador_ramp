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

// Declaraciones de certificación de las autoridades (parte del formato).
const CERT_ART6 =
  'Las autoridades que suscriben, en ejercicio de nuestras competencias y bajo nuestra responsabilidad, declaramos y certificamos que la información contenida en el presente anexo es íntegra, consistente y veraz, y guarda correspondencia con las cédulas presupuestarias y los registros de los sistemas financieros institucionales del Gobierno Autónomo Descentralizado.';

// --- Firmas de responsabilidad (lista común a PDF/HTML/Excel) -----------------
function listaFirmas(firmas = {}, results, config = {}) {
  const arr = [
    {
      titulo: 'Máxima Autoridad Financiera del GAD',
      base: 'Art. 6 Acuerdo MEF',
      f: firmas.financiera,
      cargo: firmas.financiera?.cargo || '',
    },
    {
      titulo: 'Máxima Autoridad Ejecutiva del GAD',
      base: 'Art. 198.3 lit. d) COOTAD',
      f: firmas.ejecutiva,
      cargo: firmas.ejecutiva?.cargo || '',
    },
  ];
  // Las firmas de las entidades receptoras (Art. 18) NO van aquí: constan en el
  // Anexo E (con su certificación), una por cada entidad receptora.
  return arr.map((x) => ({
    titulo: x.titulo,
    base: x.base,
    nombre: x.f?.nombre || '',
    cargo: x.cargo,
    entidad: x.f?.entidad || '',
  }));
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
const ST = {
  titulo: { font: { bold: true, sz: 14, color: { rgb: AZUL_HEX } } },
  sub: { font: { sz: 9, color: { rgb: '64748B' } } },
  meta: { font: { sz: 10, color: { rgb: '1E293B' } } },
  metaBold: { font: { sz: 10, bold: true, color: { rgb: '334155' } } },
  seccion: { font: { bold: true, sz: 11, color: { rgb: AZUL_HEX } } },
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
  firmaRol: { font: { sz: 8.5 }, alignment: { horizontal: 'center', wrapText: true } },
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
    [celda('Anexo de Cumplimiento — Regla de Asignación Mínima Prioritaria', ST.titulo)],
    [celda('Art. 198.1–198.6 COOTAD · D.E. 392 · Acuerdo MEF-MEF-2026-0012-A', ST.sub)],
    [],
    [celda('GAD:', ST.metaBold), celda(config.nombreGAD || '—', ST.meta), null, celda('Tipo:', ST.metaBold), celda(config.tipo || '—', ST.meta)],
    [celda('Ejercicio:', ST.metaBold), celda(String(config.anio), ST.meta), null, celda('Corte:', ST.metaBold), celda(corte, ST.meta)],
    [celda('Generado:', ST.metaBold), celda(fmtFecha(), ST.meta)],
    [],
  ];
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
  const arr = listaFirmas(firmas, r, config);
  const filas = [
    [celda('Certificación y Firmas de Responsabilidad', ST.seccion)],
    [celda('Art. 198.3 lit. d) COOTAD · Art. 6 Acuerdo MEF-MEF-2026-0012-A', ST.sub)],
    [celda(CERT_ART6, ST.clausula)],
  ];
  filas.push([], []);
  const baseRow = start + filas.length; // fila de nombres (absoluta)
  const nombres = [];
  const cargos = [];
  const roles = [];
  const bases = [];
  const merges = [];
  arr.forEach((s, i) => {
    const c0 = i * 2;
    nombres[c0] = celda(s.nombre || ' ', ST.firmaNombre);
    cargos[c0] = celda(s.cargo || '', ST.firmaCargo);
    roles[c0] = celda(s.titulo, ST.firmaRol);
    bases[c0] = celda(s.base + (s.entidad ? ' · ' + s.entidad : ''), ST.firmaBase);
    for (let k = 0; k < 4; k++) merges.push({ s: { r: baseRow + k, c: c0 }, e: { r: baseRow + k, c: c0 + 1 } });
  });
  filas.push(nombres, cargos, roles, bases);
  return { filas, merges };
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

function rowsToSheet(rows, cols, merges) {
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
  return rowsToSheet(rows, COLS_DOC, merges);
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
  const autoTable = autoMod.default;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...AZUL_RGB);
  doc.text('Anexo de Cumplimiento — Regla de Asignación Mínima Prioritaria', 40, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90);
  doc.text('Art. 198.1–198.6 COOTAD · D.E. 392 · Acuerdo MEF-MEF-2026-0012-A', 40, 54);

  doc.setFontSize(9);
  doc.setTextColor(30);
  doc.text(
    `GAD: ${config.nombreGAD || '—'}    Tipo: ${config.tipo}    Ejercicio: ${config.anio}    Corte: ${
      CORTES[config.corte]?.label || config.corte
    }    Generado: ${fmtFecha()}`,
    40,
    74
  );
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30);

  // El indicador/umbral/estado se reporta en el Anexo C, no en el encabezado.
  let y = 82;
  // Cada anexo inicia en su propia página (nuevaPagina = true). El primero (A)
  // continúa en la página de portada/encabezado.
  const seccion = (titulo, datos, foot = [], nuevaPagina = true) => {
    if (nuevaPagina) {
      doc.addPage();
      y = 50;
    } else if (y > H - 130) {
      doc.addPage();
      y = 50;
    }
    const t = aUSD(datos);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...AZUL_RGB);
    doc.text(titulo, 40, y + 16);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30);
    autoTable(doc, {
      startY: y + 22,
      head: [t.head],
      body: t.body,
      margin: { left: 40, right: 40 },
      styles: { fontSize: 8, cellPadding: 3, overflow: 'linebreak' },
      headStyles: { fillColor: AZUL_RGB, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [243, 244, 251] },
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
    if (y > H - 80) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(60);
    const lineas = doc.splitTextToSize(texto, W - 80);
    doc.text(lineas, 40, y + 6);
    y += lineas.length * 11 + 10;
    doc.setTextColor(30);
  };

  // Dibuja las firmas (línea + nombre + cargo + entidad), hasta 3 por fila.
  const dibujarEspaciosFirma = (arr) => {
    const POR_FILA = 3;
    for (let off = 0; off < arr.length; off += POR_FILA) {
      const grupo = arr.slice(off, off + POR_FILA);
      if (y > H - 100) {
        doc.addPage();
        y = 50;
      }
      y += 34; // espacio para firmar sobre la línea
      const colW = (W - 80) / grupo.length;
      grupo.forEach((s, i) => {
        const x = 40 + i * colW;
        doc.setDrawColor(120);
        doc.line(x + 10, y, x + colW - 10, y);
        doc.setFontSize(8);
        doc.setTextColor(20);
        doc.text(s.nombre || ' ', x + 10, y + 12, { maxWidth: colW - 20 });
        doc.setFontSize(7.5);
        doc.setTextColor(90);
        if (s.cargo) doc.text(s.cargo, x + 10, y + 22, { maxWidth: colW - 20 });
        doc.setTextColor(130);
        if (s.entidad) doc.text(s.entidad, x + 10, y + 32, { maxWidth: colW - 20 });
        doc.setTextColor(30);
      });
      y += 44;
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
    if (y > H - 60) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...AZUL_RGB);
    doc.text('Firmas', 40, y + 4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30);
    y += 10;
    dibujarEspaciosFirma(firmas18(config, transferencias88, firmas, firmasReceptoras));
  }

  // Certificación y firmas de responsabilidad (en su propia página).
  const firmasArr = listaFirmas(firmas, r, config);
  doc.addPage();
  y = 50;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...AZUL_RGB);
  doc.text('Certificación y Firmas de Responsabilidad', 40, y + 16);
  y += 28;

  // Cláusula de certificación general (Art. 6). La del Art. 18 consta en el Anexo E.
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(70);
  const clausulas = [CERT_ART6];
  clausulas.forEach((cl) => {
    const lineas = doc.splitTextToSize(cl, W - 80);
    if (y > H - 90) {
      doc.addPage();
      y = 50;
    }
    doc.text(lineas, 40, y);
    y += lineas.length * 10 + 4;
  });

  doc.setTextColor(30);
  y += 22;
  const colW = (W - 80) / firmasArr.length;
  firmasArr.forEach((s, i) => {
    const x = 40 + i * colW;
    doc.setDrawColor(120);
    doc.line(x + 10, y, x + colW - 10, y);
    doc.setFontSize(8.5);
    doc.setTextColor(20);
    doc.text(s.nombre || '__________________', x + 10, y + 14, { maxWidth: colW - 20 });
    doc.setTextColor(90);
    doc.setFontSize(7.5);
    doc.text(s.cargo || '', x + 10, y + 26, { maxWidth: colW - 20 });
    doc.text(s.titulo, x + 10, y + 38, { maxWidth: colW - 20 });
    doc.setTextColor(140);
    doc.text(s.base, x + 10, y + 56, { maxWidth: colW - 20 });
    if (s.entidad) doc.text(s.entidad, x + 10, y + 68, { maxWidth: colW - 20 });
  });

  const total = doc.internal.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(150);
    doc.text(`Página ${i} de ${total}`, W - 90, H - 16);
  }

  doc.save(nombreArchivo(config, '_Anexos', 'pdf'));
}

// =============================================================================
//  HTML imprimible (Imprimir → Guardar como PDF) — sin logo ni marca COMAGA
// =============================================================================
function tablaHTML(titulo, articulo, datos) {
  const { head, body } = aUSD(datos);
  const ths = head.map((h, i) => `<th class="${i >= 2 ? 'n' : ''}">${h}</th>`).join('');
  const trs = body
    .map((row) => `<tr>${row.map((c, i) => `<td class="${i >= 2 ? 'n' : ''}">${c}</td>`).join('')}</tr>`)
    .join('');
  return `<h2>${titulo}</h2><div class="sub">${articulo}</div>
    <table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}

export function exportarHTMLImprimible(payload) {
  const w = window.open('', '_blank');
  const { results: r, config, sigadProyectos = [], transferencias88 = [], firmas = {}, firmasReceptoras = {} } = payload;

  const firmasHTML = listaFirmas(firmas, r, config)
    .map(
      (s) => `<div class="firma">
        <div class="linea"></div>
        <div class="nombre">${s.nombre || '&nbsp;'}</div>
        <div class="cargo">${s.cargo || ''}</div>
        <div class="rol">${s.titulo}</div>
        <div class="base">${s.base}${s.entidad ? ' · ' + s.entidad : ''}</div>
      </div>`
    )
    .join('');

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
      `<div class="firmas">${firmas18(config, transferencias88, firmas, firmasReceptoras)
        .map(
          (s) => `<div class="firma"><div class="linea"></div>` +
            `<div class="nombre">${s.nombre || '&nbsp;'}</div>` +
            `<div class="cargo">${s.cargo || ''}</div>` +
            `<div class="base">${s.entidad || ''}</div></div>`
        )
        .join('')}</div>`;

  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">
  <title>Anexo RAMP — ${config.nombreGAD || ''}</title>
  <style>
    *{box-sizing:border-box;} body{font-family:Arial,Helvetica,sans-serif;color:#1e293b;margin:28px;}
    h1{font-size:16px;margin:0;color:#1a1f57;} h2{font-size:13px;color:#2e3192;margin:20px 0 2px;}
    header{border-bottom:2px solid #2e3192;padding-bottom:10px;}
    .sub{color:#64748b;font-size:11px;margin-bottom:4px;}
    .meta{font-size:11px;margin:10px 0;} .meta b{color:#334155;}
    .kpi{display:flex;gap:10px;margin:12px 0;flex-wrap:wrap;}
    .kpi div{border:1px solid #cbd5e1;border-radius:8px;padding:8px 12px;font-size:11px;min-width:150px;}
    .kpi b{display:block;font-size:16px;margin-top:2px;}
    table{border-collapse:collapse;width:100%;margin-top:4px;font-size:10.5px;}
    th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;} th{background:#2e3192;color:#fff;}
    td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;} tbody tr:nth-child(even){background:#f3f4fb;}
    .ok{color:#15803d;font-weight:700;} .bad{color:#b91c1c;font-weight:700;}
    .clausula{font-size:10px;color:#475569;max-width:100%;margin:6px 0;text-align:justify;}
    .firmas{display:flex;gap:24px;margin-top:32px;flex-wrap:wrap;}
    .firma{flex:1;min-width:180px;text-align:center;} .firma .linea{border-top:1px solid #475569;margin-bottom:6px;}
    .firma .nombre{font-weight:700;font-size:11px;} .firma .cargo{font-size:10px;color:#475569;}
    .firma .rol{font-size:10px;margin-top:2px;} .firma .base{font-size:9px;color:#94a3b8;}
    .foot{margin-top:24px;font-size:9px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:6px;}
    @media print{.noprint{display:none;} body{margin:12mm;}}
    button{background:#2e3192;color:#fff;border:0;border-radius:6px;padding:8px 16px;cursor:pointer;}
  </style></head><body>
  <header>
    <h1>Anexo de Cumplimiento — Regla de Asignación Mínima Prioritaria</h1>
    <div class="sub">Art. 198.1–198.6 COOTAD · D.E. 392 · Acuerdo MEF-MEF-2026-0012-A</div>
  </header>
  <div class="meta"><b>GAD:</b> ${config.nombreGAD || '—'} &nbsp; <b>Tipo:</b> ${config.tipo} &nbsp;
     <b>Ejercicio:</b> ${config.anio} &nbsp; <b>Corte:</b> ${CORTES[config.corte]?.label || config.corte} &nbsp;
     <b>Generado:</b> ${fmtFecha()}</div>
  <div class="kpi">
    <div>Egresos no financieros [A]<b>${fmtUSD(r.anexoA.computable.devengado)}</b></div>
    <div>Gasto computable [B]<b>${fmtUSD(r.anexoB.total.devengado)}</b></div>
  </div>
  ${secciones}
  <h2>Certificación y Firmas de Responsabilidad</h2>
  <div class="sub">Art. 198.3 lit. d) COOTAD · Art. 6 Acuerdo MEF-MEF-2026-0012-A</div>
  <p class="clausula">${CERT_ART6}</p>
  <div class="firmas">${firmasHTML}</div>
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
