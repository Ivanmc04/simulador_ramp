// =============================================================================
//  Extracción de partidas desde una cédula presupuestaria en PDF
// -----------------------------------------------------------------------------
//  Usa PDF.js AUTOHOSPEDADO en /vendor/pdfjs (sin CDN externo). La librería se
//  carga de forma diferida sólo cuando el usuario importa un PDF, inyectando un
//  <script> de mismo origen (compatible con una CSP estricta: script-src 'self').
//  Extrae el texto página por página y aplica expresiones regulares para
//  reconocer líneas con código presupuestario y valores. El parseo es
//  heurístico: siempre se muestra una previsualización antes de importar.
// =============================================================================
import { parseMonto, esRotuloTotal } from './formato.js';
import { normalizarCodigo, esCodigoEgreso } from '../constants/clasificador.js';
import { sanearCoherencia } from './parsearExcel.js';

// Carga diferida de PDF.js desde el propio origen. Resuelve las rutas con
// document.baseURI para que funcione tanto en la raíz como en un subdirectorio.
let _pdfjsPromise = null;
function cargarPdfjs() {
  if (typeof window !== 'undefined' && window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (_pdfjsPromise) return _pdfjsPromise;
  _pdfjsPromise = new Promise((resolve, reject) => {
    const base = document.baseURI;
    const script = document.createElement('script');
    script.src = new URL('vendor/pdfjs/pdf.min.js', base).href;
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          'vendor/pdfjs/pdf.worker.min.js',
          base
        ).href;
        resolve(window.pdfjsLib);
      } else {
        reject(new Error('PDF.js no se inicializó correctamente.'));
      }
    };
    script.onerror = () =>
      reject(new Error('No se pudo cargar PDF.js (vendor/pdfjs/pdf.min.js).'));
    document.head.appendChild(script);
  });
  return _pdfjsPromise;
}

// Token monetario (con separadores de miles/decimales, opcional signo o %).
const esNumero = (t) => /\d/.test(t) && /^-?[\d.,]+%?$/.test(t);

// Une un signo negativo separado por espacio con su monto ("- 4,115.00" →
// "-4,115.00"); algunos PDF lo emiten como dos tokens y rompía la fila de montos.
function unirSignos(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === '-' && i + 1 < tokens.length && esNumero(tokens[i + 1])) {
      out.push('-' + tokens[i + 1]);
      i++;
    } else out.push(tokens[i]);
  }
  return out;
}
// ¿El token inicial parece un código? (separadores, con subítem de hasta 3
// dígitos, o dígitos concatenados de 4 a 11).
const esTokenCodigo = (t) =>
  /^\d{1,2}([.,]\d{1,3}){1,7}$/.test(t) || /^\d{4,11}$/.test(t);

// Extrae el código de EGRESO del inicio de una línea. Admite separación por
// punto, coma, espacio o dígitos concatenados. Rechaza los códigos de
// función/programa (naturaleza 1–4). Devuelve { codigo, resto } o null.
function extraerCodigo(tokens) {
  if (!tokens.length) return null;
  // e-SIGEF "por funciones": código concatenado largo (≥ 18 díg.) que embebe el
  // ítem presupuestario (estructura + '510105' + relleno de ceros) y que PDF.js
  // puede entregar pegado a la denominación, p. ej.
  // '11151010500000000000000001REMUNERACIONES'. El ítem es la primera ventana de
  // 6 dígitos que empieza en naturaleza 5–9. Se exige el relleno de ceros del
  // formato (≥6 ceros consecutivos) para NO confundir un RUC u otro
  // identificador largo (p. ej. '1460001770001' del pie de página) con un código.
  const mLargo = tokens[0].match(/^(\d{18,})(\D.*)?$/);
  if (mLargo) {
    if (!/0{6,}/.test(mLargo[1])) return null;
    // Estructura e-SIGEF "por funciones": 3 díg. de función + 6 díg. del ítem +
    // relleno. El ítem está SIEMPRE en el offset 3 (no la primera ventana 5–9,
    // que falla cuando la función empieza en 5–9, p. ej. '511'+'560201').
    const item = mLargo[1].slice(3, 9);
    const codigo = normalizarCodigo(item);
    if (!codigo || !esCodigoEgreso(codigo)) return null;
    const resto = mLargo[2] ? [mLargo[2], ...tokens.slice(1)] : tokens.slice(1);
    // 'largo' marca el formato e-SIGEF "por funciones": permite el patrón
    // "código + montos / denominación" sólo para estas cédulas, sin alterar el
    // parseo de los formatos de dos líneas (SIG-AME) con código corto.
    return { codigo, resto, largo: true };
  }
  if (esTokenCodigo(tokens[0])) {
    const codigo = normalizarCodigo(tokens[0]);
    return esCodigoEgreso(codigo) ? { codigo, resto: tokens.slice(1) } : null;
  }
  // Código separado por espacios: tokens consecutivos de 1–2 dígitos.
  if (/^\d{1,2}$/.test(tokens[0])) {
    let i = 0;
    let digits = '';
    while (i < tokens.length && /^\d{1,2}$/.test(tokens[i]) && digits.length < 11) {
      digits += tokens[i];
      i++;
    }
    if (digits.length >= 4 && i < tokens.length) {
      const codigo = normalizarCodigo(digits);
      if (esCodigoEgreso(codigo)) return { codigo, resto: tokens.slice(i) };
    }
  }
  return null;
}

// Quita la columna final de porcentaje de ejecución ("… 0 %" o "… 12%") que
// incluyen algunos formatos resumen y que NO es un monto. Así el último valor
// numérico vuelve a ser el "saldo por devengar".
function quitarPorcentaje(toks) {
  if (!toks.length) return toks;
  const ult = toks[toks.length - 1];
  if (ult === '%') return esNumero(toks[toks.length - 2]) ? toks.slice(0, -2) : toks.slice(0, -1);
  if (/^-?[\d.,]+%$/.test(ult)) return toks.slice(0, -1);
  return toks;
}

// Deriva las fases a partir de la secuencia de montos. Orden estándar de la
// cédula: [inicial, reformas, codificado, …, saldo por devengar]. El devengado
// se obtiene como codificado − (último monto = saldo por devengar), robusto ante
// las distintas columnas intermedias de cada formato. El pagado se aproxima al
// devengado al corte (la cédula PDF no siempre lo separa de forma fiable).
function armarPDF(codigo, descripcion, nums) {
  const inicial = nums[0] || 0;
  const reformas = nums[1] || 0;
  const codificado = nums[2] || 0;
  const ultimo = nums[nums.length - 1] || 0;
  const devengado = Math.max(0, codificado - ultimo);
  // Pagado: columna real según el número de columnas del formato.
  //  · 8 cols (SIG-AME): Ini Ref Cod Compromiso SaldoComp Devengado Pagado SaldoDev → idx 6
  //  · 10 cols (resumen e-SIGEF / Pastaza): … Dev.Acum Pago.Acum SaldoComp SaldoDev → idx 7
  // En otros formatos no se puede ubicar con certeza: se aproxima al devengado.
  // Pagado: columna real según el número de columnas del formato.
  //  · 8 cols (SIG-AME): Ini Ref Cod Compromiso SaldoComp Devengado Pagado SaldoDev → idx 6
  //  · 11 cols (resumen e-SIGEF/Pastaza, sin la columna %): Ini Ref Cod CompP
  //    CompAcum DevP DevAcum PagP PagAcum SaldoComp SaldoDev → Pago Acumulado idx 8
  let pagado = devengado;
  if (nums.length === 8 && nums[6] != null) pagado = nums[6];
  else if (nums.length === 11 && nums[8] != null) pagado = nums[8];
  else if (nums.length === 10 && nums[7] != null) pagado = nums[7];
  return {
    codigo,
    descripcion: String(descripcion || '').trim(),
    inicial,
    reformas,
    codificado,
    devengado,
    pagado,
  };
}

// Cédula e-SIGEF "por funciones" (GAD Baños): 8 columnas en orden fijo
//   Inicial · Reformas · Codificado · Compromiso · Devengado · Pagado ·
//   Saldo por Comprometer · Saldo por Devengar.
// Se toman los ÚLTIMOS 8 montos (así los IDs de proyecto/préstamo que aparecen
// dentro de la denominación —p. ej. "PRESTAMO BDE 65756"— no se cuelan como
// montos) y se mapean las columnas reales de devengado y pagado.
function armarLargo(codigo, descripcion, nums) {
  const n = nums.slice(-8);
  return {
    codigo,
    descripcion: String(descripcion || '').trim(),
    inicial: n[0] || 0,
    reformas: n[1] || 0,
    codificado: n[2] || 0,
    devengado: n[4] || 0,
    pagado: n[5] || 0,
  };
}

/** Extrae el texto plano de cada página del PDF. */
export async function extraerTextoPDF(file) {
  const pdfjsLib = await cargarPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const paginas = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    // Reagrupa los fragmentos por línea aproximando con la coordenada Y.
    const lineas = agruparLineas(content.items);
    paginas.push(lineas);
  }
  return paginas;
}

function agruparLineas(items) {
  const filas = {};
  items.forEach((it) => {
    const y = Math.round(it.transform[5]); // posición vertical
    (filas[y] = filas[y] || []).push({ x: it.transform[4], str: it.str });
  });
  return Object.keys(filas)
    .sort((a, b) => b - a) // de arriba hacia abajo
    .map((y) =>
      filas[y]
        .sort((a, b) => a.x - b.x)
        .map((f) => f.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);
}

// Encabezados/pies repetidos por página (se descartan para no contaminar
// descripciones). Muy específicos para no chocar con denominaciones reales.
const ES_ENCABEZADO = new RegExp(
  '^(partida\\s+denominaci|cedula presupuestaria|periodo\\s+desde|gad\\.?\\s+municipal|' +
    '\\(a\\)\\s*\\(b\\)|g=\\(c-d\\))',
  'i'
);

/**
 * Analiza el texto extraído y devuelve partidas candidatas. Maneja varias
 * estructuras reales de cédula:
 *   · Una sola línea:        "510105 NOMBRE  inicial reformas codificado … saldo"
 *   · Dos líneas (SIG-AME):  "5.1.01.05 Nombre" y, debajo, la fila de montos.
 *   · Código + montos / texto (e-SIGEF "por funciones", GAD Baños): el código y
 *     los montos van en una línea y la denominación en la línea siguiente.
 */
export function parsearTextoPDF(paginas) {
  const partidas = [];
  let pend = null; // { codigo, nombre } a la espera de su fila de montos
  let sinDesc = null; // partida creada con montos, a la espera de su denominación
  let ignoradas = 0;

  for (const linea of paginas.flat()) {
    if (esRotuloTotal(linea)) {
      pend = null;
      sinDesc = null;
      continue;
    }
    if (ES_ENCABEZADO.test(linea)) continue;
    const tokens = unirSignos(linea.split(/\s+/).filter(Boolean));
    if (!tokens.length) continue;

    const ext = extraerCodigo(tokens);
    // Hay denominación si CUALQUIER token del resto tiene letra (no sólo el
    // primero): así se reconocen nombres que empiezan con un paréntesis o
    // porcentaje, p. ej. "(81% Del 5% Stctea) Mujer - Mantenimiento…".
    const restoEsTexto = ext && ext.resto.some((t) => /[A-Za-zÁ-Úá-úÑñ]/.test(t));

    if (ext && ext.largo) {
      // e-SIGEF "por funciones" (8 columnas fijas). Los montos son los ÚLTIMOS 8
      // tokens numéricos; la denominación es lo previo (puede ir en esta línea o,
      // si la línea sólo trae montos, en la línea de texto siguiente).
      const resto = quitarPorcentaje(ext.resto);
      const k = resto.length;
      if (k >= 8 && resto.slice(k - 8).every(esNumero)) {
        const nombre = resto.slice(0, k - 8).join(' ');
        const p = armarLargo(ext.codigo, nombre, resto.slice(k - 8).map(parseMonto));
        partidas.push(p);
        sinDesc = nombre ? null : p; // sin denominación: llegará en la línea siguiente
        pend = null;
      } else {
        pend = { codigo: ext.codigo, nombre: resto.filter((t) => !esNumero(t)).join(' '), largo: true };
        sinDesc = null;
      }
    } else if (ext && restoEsTexto) {
      // Línea con código + nombre (+ montos al final, sin la columna de %).
      const resto = quitarPorcentaje(ext.resto);
      let i = resto.length;
      while (i > 0 && esNumero(resto[i - 1])) i--;
      const nombre = resto.slice(0, i).join(' ');
      const nums = resto.slice(i).map(parseMonto);
      if (nums.length >= 5) {
        partidas.push(armarPDF(ext.codigo, nombre, nums));
        pend = null;
      } else {
        pend = { codigo: ext.codigo, nombre };
      }
      sinDesc = null;
    } else if (tokens.length >= 5 && tokens.every(esNumero)) {
      // Fila de sólo montos: corresponde al código pendiente.
      if (pend) {
        const arma = pend.largo ? armarLargo : armarPDF;
        partidas.push(arma(pend.codigo, pend.nombre, tokens.map(parseMonto)));
        pend = null;
      } else {
        ignoradas++;
      }
      sinDesc = null;
    } else if (!tokens.some(esNumero)) {
      // Texto puro: continuación del nombre del código pendiente (dos líneas) o
      // la denominación de la partida recién creada con montos (formato Baños).
      if (pend) pend.nombre = `${pend.nombre} ${linea}`.trim();
      else if (sinDesc && !sinDesc.descripcion) {
        sinDesc.descripcion = linea.trim();
        sinDesc = null;
      }
    } else {
      ignoradas++;
      sinDesc = null;
    }
  }

  // Regla de "solo hojas": descartar subtotales (código prefijo de otro).
  const validas = partidas.filter((p) => esCodigoEgreso(p.codigo));
  const dig = validas.map((p) => p.codigo.replace(/\D/g, ''));
  const hojas = validas.filter(
    (p, i) => !dig.some((o, j) => j !== i && o.length > dig[i].length && o.startsWith(dig[i]))
  );
  const san = sanearCoherencia(hojas);

  const advertencias = [];
  if (!san.partidas.length)
    advertencias.push(
      'No se reconocieron partidas. Revise el PDF o utilice el ingreso manual / Excel.'
    );
  const subtotales = validas.length - hojas.length;
  if (subtotales > 0)
    advertencias.push(`${subtotales} subtotal(es) omitido(s) para evitar doble conteo.`);
  if (san.ajustadas > 0)
    advertencias.push(
      `${san.ajustadas} partida(s) de la cédula con codificado < devengado o pagado > devengado (posible inconsistencia del archivo original). Se conservan los valores tal como constan.`
    );
  if (ignoradas) advertencias.push(`${ignoradas} línea(s) descartada(s).`);
  return { partidas: san.partidas, advertencias };
}
