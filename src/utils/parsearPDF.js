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
import { parseMonto } from './formato.js';
import { normalizarCodigo } from '../constants/clasificador.js';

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

// Línea típica: "73.02.04  EDICION, IMPRESION ...  12.345,67  ...  9.000,00"
// Código al inicio, descripción, y de 1 a 5 importes al final.
const RE_LINEA = /^(\d{1,2}(?:[.\-]\d{1,2}){1,4})\s+(.+?)\s+([\d.,]+(?:\s+[\d.,]+){0,4})\s*$/;
const RE_NUMERO = /^[\d.,]+$/;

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

/** Analiza el texto extraído y devuelve partidas candidatas. */
export function parsearTextoPDF(paginas) {
  const partidas = [];
  let ignoradas = 0;
  paginas.flat().forEach((linea) => {
    if (/total/i.test(linea)) {
      ignoradas++;
      return;
    }
    const m = linea.match(RE_LINEA);
    if (!m) return;
    const codigo = normalizarCodigo(m[1]);
    const descripcion = m[2].trim();
    const numeros = m[3].split(/\s+/).filter((t) => RE_NUMERO.test(t)).map(parseMonto);
    if (!numeros.length) {
      ignoradas++;
      return;
    }
    // Asignación posicional: [inicial, reformas, codificado, devengado, pagado].
    // Si hay menos columnas, se rellena de forma conservadora.
    const [inicial = 0, reformas = 0, codificado = 0, devengado = 0, pagado = 0] =
      ajustarColumnas(numeros);
    partidas.push({ codigo, descripcion, inicial, reformas, codificado, devengado, pagado });
  });

  const advertencias = [];
  if (!partidas.length)
    advertencias.push(
      'No se reconocieron partidas. Revise el PDF o utilice el ingreso manual / Excel.'
    );
  if (ignoradas)
    advertencias.push(`${ignoradas} línea(s) descartada(s) (totales o sin importes).`);
  return { partidas, advertencias };
}

// Heurística de asignación de columnas según cuántos importes haya en la línea.
function ajustarColumnas(nums) {
  switch (nums.length) {
    case 1: // sólo codificado
      return [0, 0, nums[0], 0, 0];
    case 2: // codificado, devengado
      return [0, 0, nums[0], nums[1], 0];
    case 3: // codificado, devengado, pagado
      return [0, 0, nums[0], nums[1], nums[2]];
    case 4: // inicial, codificado, devengado, pagado
      return [nums[0], 0, nums[1], nums[2], nums[3]];
    default: // 5+: inicial, reformas, codificado, devengado, pagado
      return nums.slice(0, 5);
  }
}
