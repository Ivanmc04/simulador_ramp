// =============================================================================
//  Lectura y mapeo de la cédula presupuestaria (Excel e-SIGEF / e-SIGAD)
// -----------------------------------------------------------------------------
//  Usa SheetJS (xlsx). Mapea automáticamente las columnas a partir de sus
//  encabezados y limpia los valores monetarios. Todo ocurre en el navegador.
// =============================================================================
import XLSXmod from 'xlsx-js-style';
import { parseMonto } from './formato.js';

// xlsx-js-style es CommonJS: tomar el módulo por defecto (interop Node/Vite).
const XLSX = XLSXmod.default ?? XLSXmod;
import { normalizarCodigo } from '../constants/clasificador.js';

// Encabezados esperados (en minúsculas y sin tildes) por campo de destino.
// Orden = prioridad: el primer alias que aparezca gana. Incluye los nombres
// reales de las cédulas e-SIGEF/e-SIGAD (cta_presupuesto, modificado, ejecutado…).
const COLUMNAS_ESPERADAS = {
  // 'cta_presupuesto' (510105) es el código más limpio; se prioriza sobre
  // 'cta_codigo' (5,1,01,05&1,1,1) y sobre los genéricos.
  codigo: [
    'cta_presupuesto',
    'cta presupuesto',
    'codigo presupuestario',
    'partida presupuestaria',
    'cta_codigo',
    'cta codigo',
    'partida',
    'codigo',
    'item',
    'cuenta',
  ],
  descripcion: [
    'cta_pre_nombre',
    'cta pre nombre',
    'nombre cuenta',
    'descripcion',
    'detalle del gasto',
    'detalle',
    'nombre',
    'concepto',
  ],
  inicial: ['p. inicial', 'presupuesto inicial', 'asignacion inicial', 'inicial', 'pi'],
  // En la cédula real, las reformas se registran como 'modificado'.
  reformas: ['reformas', 'reforma', 'modificado', 'modificaciones', 'modificacion'],
  codificado: ['codificado', 'p. codificado', 'presupuesto codificado', 'vigente', 'pc'],
  devengado: ['devengado acumulado', 'devengado', 'dev.', 'dev'],
  // En la cédula real, 'ejecutado' corresponde al pagado (devengado pagado).
  pagado: ['pagado acumulado', 'pagado', 'ejecutado', 'pago', 'pag.'],
};

// Quita tildes/diacríticos (rango combinante U+0300–U+036F) construyendo el
// patrón por código para evitar caracteres combinantes en el código fuente.
const RE_DIACRITICOS = new RegExp('[\\u0300-\\u036f]', 'g');
const sinTildes = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(RE_DIACRITICOS, '')
    .trim();

/** Lee un File y devuelve el workbook + lista de hojas. */
export async function leerWorkbook(file) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  return { wb, hojas: wb.SheetNames };
}

// Empareja cada encabezado de la hoja con un campo de destino.
// Estrategia field-major con prioridad de alias: primero intenta coincidencia
// exacta (respetando el orden de los alias) y luego por inclusión. Cada columna
// se asigna a un solo campo, evitando que columnas similares (p. ej.
// 'f_pre_nombre') roben el destino de la correcta ('cta_pre_nombre').
function mapearColumnas(encabezados) {
  const limpios = encabezados.map(sinTildes);
  const mapa = {};
  const usados = new Set();
  const buscar = (alias, test) => {
    for (const a of alias) {
      const idx = limpios.findIndex((h, i) => !usados.has(i) && h && test(h, a));
      if (idx !== -1) return idx;
    }
    return -1;
  };
  for (const [campo, alias] of Object.entries(COLUMNAS_ESPERADAS)) {
    let idx = buscar(alias, (h, a) => h === a); // 1) coincidencia exacta
    if (idx === -1) idx = buscar(alias, (h, a) => h.includes(a)); // 2) inclusión
    if (idx !== -1) {
      mapa[campo] = idx;
      usados.add(idx);
    }
  }
  return mapa;
}

// Detecta la fila de encabezado: la primera con al menos 'codigo' y un monto.
function detectarFilaEncabezado(filas) {
  for (let i = 0; i < Math.min(filas.length, 15); i++) {
    const mapa = mapearColumnas(filas[i] || []);
    if (mapa.codigo != null && (mapa.codificado != null || mapa.devengado != null || mapa.inicial != null)) {
      return { fila: i, mapa };
    }
  }
  return { fila: 0, mapa: mapearColumnas(filas[0] || []) };
}

// Código presupuestario normalizado: segmentos de 2 dígitos, de grupo (1
// segmento) hasta subítem profundo (hasta 5 segmentos, p. ej. 97.01.01.01.01).
const RE_CODIGO = /^\d{2}(\.\d{2}){1,4}$/;

/**
 * Convierte una hoja del workbook en un arreglo de partidas.
 * Ignora filas de totales (código vacío o que contenga "TOTAL").
 */
export function parsearHoja(wb, nombreHoja) {
  const sheet = wb.Sheets[nombreHoja];
  const filas = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false });
  if (!filas.length) return { partidas: [], advertencias: ['La hoja está vacía.'] };

  const { fila, mapa } = detectarFilaEncabezado(filas);
  const advertencias = [];
  if (mapa.codigo == null)
    advertencias.push('No se detectó la columna de código. Verifique los encabezados.');

  const get = (row, campo, texto = false) => {
    const idx = mapa[campo];
    if (idx == null) return texto ? '' : 0;
    const v = row[idx];
    return texto ? String(v ?? '').trim() : parseMonto(v);
  };

  const partidas = [];
  let ignoradas = 0;
  for (let i = fila + 1; i < filas.length; i++) {
    const row = filas[i];
    if (!row || !row.length) continue;
    const codigoRaw = get(row, 'codigo', true);
    const descripcion = get(row, 'descripcion', true);
    // Ignorar totales y filas sin código válido.
    if (!codigoRaw || /total/i.test(codigoRaw) || /total/i.test(descripcion)) {
      ignoradas++;
      continue;
    }
    const codigo = normalizarCodigo(codigoRaw);
    if (!RE_CODIGO.test(codigo)) {
      ignoradas++;
      continue;
    }
    partidas.push({
      codigo,
      descripcion,
      inicial: get(row, 'inicial'),
      reformas: get(row, 'reformas'),
      codificado: get(row, 'codificado'),
      devengado: get(row, 'devengado'),
      pagado: get(row, 'pagado'),
    });
  }

  if (!partidas.length)
    advertencias.push('No se reconocieron partidas con código presupuestario válido.');
  if (ignoradas) advertencias.push(`${ignoradas} fila(s) ignorada(s) (totales o sin código válido).`);

  return { partidas, advertencias, columnasDetectadas: mapa };
}
