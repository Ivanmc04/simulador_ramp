// =============================================================================
//  Lectura y mapeo de la cédula presupuestaria (Excel e-SIGEF / e-SIGAD / SIG-AME)
// -----------------------------------------------------------------------------
//  Usa SheetJS (xlsx-js-style). Reconoce distintos formatos reales de GAD:
//   · Tabla plana con encabezados (cta_presupuesto / Código / Partida…).
//   · Códigos con punto, coma, espacio o concatenados → normalizarCodigo.
//   · Filas de subtotal (grupo/subgrupo) → se descartan (regla de "solo hojas").
//   · Reportes donde el código y los montos van en filas distintas (modo reporte).
//  Todo ocurre en el navegador.
// =============================================================================
import XLSXmod from 'xlsx-js-style';
import { parseMonto } from './formato.js';
import { normalizarCodigo, esCodigoEgreso } from '../constants/clasificador.js';

// xlsx-js-style es CommonJS: tomar el módulo por defecto (interop Node/Vite).
const XLSX = XLSXmod.default ?? XLSXmod;

// Encabezados esperados (en minúsculas y sin tildes) por campo de destino.
// Orden = prioridad: el primer alias que aparezca gana. Incluye los nombres
// reales de varias cédulas (cta_presupuesto, Código, modificado, ejecutado,
// Devengado Acumulado, Pago Acumulado…).
const COLUMNAS_ESPERADAS = {
  // El código se prioriza por columnas explícitas; 'partida' va al final porque
  // en algunos formatos 'Partida' es la DESCRIPCIÓN, no el código.
  codigo: [
    'cta_presupuesto',
    'cta presupuesto',
    'codigo presupuestario',
    'partida presupuestaria',
    'codigo',
    'cta_codigo',
    'cta codigo',
    'item',
    'cuenta',
    'partida',
  ],
  descripcion: [
    'cta_pre_nombre',
    'cta pre nombre',
    'denominacion',
    'partida',
    'descripcion',
    'detalle del gasto',
    'detalle',
    'nombre',
    'concepto',
  ],
  // 'asignacion' a secas equivale al presupuesto inicial (p. ej. cédula GADM
  // Tena: columna "ASIGNACION"). El alias más específico va primero.
  inicial: ['asignacion inicial', 'asignacion', 'presupuesto inicial', 'p. inicial', 'inicial', 'pi'],
  // Las reformas pueden venir como 'modificado'.
  reformas: ['reformas', 'reforma', 'modificado', 'modificaciones', 'modificacion'],
  codificado: ['codificado', 'presupuesto codificado', 'p. codificado', 'vigente', 'pc'],
  // Se prioriza el DEVENGADO ACUMULADO al corte sobre el del período.
  devengado: ['devengado acumulado', 'devengado', 'dev.', 'dev'],
  // 'ejecutado' y 'pago acumulado' equivalen al pagado acumulado.
  pagado: ['pago acumulado', 'pagado acumulado', 'pagado', 'ejecutado', 'pago', 'pag.'],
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

// Empareja cada encabezado de la hoja con un campo de destino (field-major con
// prioridad de alias: primero coincidencia exacta, luego por inclusión).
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
    let idx = -1;
    // La descripción suele ir inmediatamente a la derecha del código
    // ("código, denominación"). Si esa columna es un encabezado de nombre, se
    // prefiere sobre otras coincidencias; así, cuando hay varias columnas
    // "NOMBRE" (p. ej. nombre del producto y nombre del ítem), se toma el del
    // ítem y no el del rubro padre.
    if (campo === 'descripcion' && mapa.codigo != null) {
      const j = mapa.codigo + 1;
      if (
        j < limpios.length &&
        !usados.has(j) &&
        limpios[j] &&
        alias.some((a) => limpios[j] === a || limpios[j].includes(a))
      )
        idx = j;
    }
    if (idx === -1) idx = buscar(alias, (h, a) => h === a);
    if (idx === -1) idx = buscar(alias, (h, a) => h.includes(a));
    if (idx !== -1) {
      mapa[campo] = idx;
      usados.add(idx);
    }
  }
  return mapa;
}

// Detecta la fila de encabezado: la primera con 'codigo' y al menos un monto.
function detectarFilaEncabezado(filas) {
  for (let i = 0; i < Math.min(filas.length, 20); i++) {
    const mapa = mapearColumnas(filas[i] || []);
    if (
      mapa.codigo != null &&
      (mapa.codificado != null || mapa.devengado != null || mapa.inicial != null)
    ) {
      return { fila: i, mapa };
    }
  }
  return { fila: 0, mapa: mapearColumnas(filas[0] || []) };
}

// Celda con un código separado por punto/coma/espacio (3+ segmentos; el último
// puede tener hasta 3 dígitos para los subítems de proyecto, p. ej. .069).
const RE_COD_CELDA = /^\d{1,2}([.,\s]\d{1,3}){2,4}$/;
// ¿La celda es un código de partida de egreso (formato + naturaleza 5–9)?
const esCodCelda = (s) => RE_COD_CELDA.test(s) && esCodigoEgreso(s);
// Celda que es un monto (sólo dígitos y separadores; no es un código).
const esNumCelda = (s) => /^-?\d[\d.,\s]*$/.test(s) && !RE_COD_CELDA.test(s);

// Arma una partida a partir de un código y una secuencia de montos.
// Orden estándar de la cédula: [inicial, reformas, codificado, …, saldoXDevengar].
// El devengado se deriva como codificado − (saldo por devengar = último monto),
// robusto frente a las distintas columnas intermedias de cada formato.
function armarPartida(codigoRaw, descripcion, nums) {
  const inicial = nums[0] || 0;
  const reformas = nums[1] || 0;
  const codificado = nums[2] || 0;
  const ultimo = nums[nums.length - 1] || 0;
  const devengado = Math.max(0, codificado - ultimo);
  // Pagado: columna real según el número de columnas (igual que en el PDF).
  //  · 8 cols (SIG-AME): … Devengado Pagado SaldoDev → idx 6
  //  · 10 cols (resumen e-SIGEF): … Dev.Acum Pago.Acum SaldoComp SaldoDev → idx 7
  let pagado = devengado;
  if (nums.length === 8 && nums[6] != null) pagado = nums[6];
  else if (nums.length === 10 && nums[7] != null) pagado = nums[7];
  return {
    codigo: normalizarCodigo(codigoRaw),
    descripcion: String(descripcion || '').trim(),
    inicial,
    reformas,
    codificado,
    devengado,
    pagado: Math.min(pagado, devengado),
  };
}

// Regla de "solo hojas": descarta filas de subtotal (grupo/subgrupo), es decir,
// todo código cuyo string de dígitos sea prefijo de otro código más largo.
function soloHojas(partidas) {
  const dig = partidas.map((p) => p.codigo.replace(/\D/g, ''));
  return partidas.filter(
    (p, i) => !dig.some((o, j) => j !== i && o.length > dig[i].length && o.startsWith(dig[i]))
  );
}

// Coherencia presupuestaria de la cadena de ejecución: codificado ≥ devengado ≥
// pagado. Se limita el pagado al devengado y se eleva el codificado al mayor de
// los tres, SIN alterar el devengado (el indicador RAMP se basa en el devengado).
export function sanearCoherencia(partidas) {
  let ajustadas = 0;
  const out = partidas.map((p) => {
    const dev = p.devengado || 0;
    const pag0 = p.pagado || 0;
    const cod0 = p.codificado || 0;
    const pag = Math.min(pag0, dev); // no se puede pagar más de lo devengado
    const cod = Math.max(cod0, dev, pag); // no se puede devengar/pagar más de lo codificado
    if (cod !== cod0 || pag !== pag0) {
      ajustadas++;
      return { ...p, codificado: cod, pagado: pag };
    }
    return p;
  });
  return { partidas: out, ajustadas };
}

// Refina el mapa con los DATOS cuando el encabezado está desalineado por celdas
// combinadas (p. ej. cédula del GAD Guano: el inicial no tiene encabezado y la
// columna "NOMBRE" del ítem trae un subcódigo numérico). Sólo actúa si detecta
// un problema, por lo que no altera los formatos que ya mapean bien.
function refinarMapa(filas, fila, mapa) {
  const datos = [];
  for (let i = fila + 1; i < filas.length && datos.length < 200; i++) {
    const row = filas[i];
    if (row && row.length && esCodigoEgreso(normalizarCodigo(String(row[mapa.codigo] ?? '')))) datos.push(row);
  }
  if (datos.length < 5) return mapa;
  const esTexto = (v) => /[A-Za-zÁ-Úá-úÑñ]/.test(String(v ?? ''));
  const esNum = (v) => v != null && v !== '' && /\d/.test(String(v)) && !Number.isNaN(parseMonto(v));
  const cuenta = (col, test) => (col == null ? 0 : datos.reduce((n, r) => n + (test(r[col]) ? 1 : 0), 0));
  const total = (col) => (col == null ? 0 : datos.reduce((s, r) => s + parseMonto(r[col]), 0));

  // (1) Descripción ausente o mayormente numérica → tomar la mejor columna de
  // texto (entre el código y el codificado): nombre real del ítem.
  if (mapa.descripcion == null || cuenta(mapa.descripcion, esTexto) < datos.length * 0.4) {
    const desde = (mapa.descripcion ?? mapa.codigo) + 1;
    const hasta = mapa.codificado ?? desde + 9;
    let mejor = -1, mejorN = 0;
    for (let c = desde; c < hasta; c++) {
      if (c === mapa.codigo) continue;
      const n = cuenta(c, esTexto);
      if (n > mejorN) { mejorN = n; mejor = c; }
    }
    if (mejor !== -1 && mejorN >= datos.length * 0.5) mapa.descripcion = mejor;
  }

  // (2) Si inicial+reformas no cuadra con el codificado, reinferir esas columnas
  // como las dos columnas numéricas inmediatas a la izquierda del codificado.
  if (mapa.codificado != null) {
    const cod = total(mapa.codificado);
    if (cod > 0 && Math.abs(total(mapa.inicial) + total(mapa.reformas) - cod) > cod * 0.01) {
      const colsNum = [];
      for (let c = 0; c < mapa.codificado; c++) {
        if (c !== mapa.codigo && cuenta(c, esNum) >= datos.length * 0.5) colsNum.push(c);
      }
      if (colsNum.length >= 2) {
        const ni = colsNum[colsNum.length - 2], nr = colsNum[colsNum.length - 1];
        if (Math.abs(total(ni) + total(nr) - cod) < cod * 0.02) { mapa.inicial = ni; mapa.reformas = nr; }
        else if (Math.abs(total(nr) - cod) < cod * 0.02) { mapa.inicial = nr; mapa.reformas = null; }
      } else if (colsNum.length === 1 && Math.abs(total(colsNum[0]) - cod) < cod * 0.02) {
        mapa.inicial = colsNum[0]; mapa.reformas = null;
      }
    }
  }
  return mapa;
}

// ---- Modo TABLA (cédula con encabezados) -----------------------------------
function parsearTabla(filas) {
  const { fila, mapa } = detectarFilaEncabezado(filas);
  if (mapa.codigo == null) return { partidas: [], mapa, ignoradas: 0 };
  refinarMapa(filas, fila, mapa);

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
    if (!codigoRaw || /total/i.test(codigoRaw) || /total/i.test(descripcion)) {
      ignoradas++;
      continue;
    }
    const codigo = normalizarCodigo(codigoRaw);
    if (!esCodigoEgreso(codigo)) {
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
  return { partidas, mapa, ignoradas };
}

// ---- Modo REPORTE (código y montos en filas distintas, p. ej. SIG-AME) -----
function parsearReporte(filas) {
  const partidas = [];
  let pend = null;
  for (const fila of filas) {
    const cells = (fila || []).map((c) => (c == null ? '' : String(c).trim())).filter((c) => c !== '');
    if (!cells.length) continue;
    if (cells.some((c) => /total/i.test(c))) {
      pend = null;
      continue;
    }
    const codeCell = cells.find(esCodCelda);
    const nums = cells.filter(esNumCelda).map(parseMonto);
    if (codeCell) {
      const nombre = cells.find((c) => /[A-Za-zÁ-Úá-úÑñ]/.test(c)) || '';
      if (nums.length >= 5) {
        partidas.push(armarPartida(codeCell, nombre, nums));
        pend = null;
      } else {
        pend = { codigo: codeCell, nombre };
      }
    } else if (pend && nums.length >= 5) {
      partidas.push(armarPartida(pend.codigo, pend.nombre, nums));
      pend = null;
    }
  }
  return partidas.filter((p) => esCodigoEgreso(p.codigo));
}

/**
 * Convierte una hoja del workbook en un arreglo de partidas.
 * Intenta primero el modo tabla y, si no reconoce nada, el modo reporte.
 */
export function parsearHoja(wb, nombreHoja) {
  const sheet = wb.Sheets[nombreHoja];
  const filas = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false });
  if (!filas.length) return { partidas: [], advertencias: ['La hoja está vacía.'] };

  const advertencias = [];
  let { partidas, mapa, ignoradas } = parsearTabla(filas);
  let modo = 'tabla';

  // Si el formato de tabla no reconoció partidas, intentar el modo reporte.
  if (partidas.length === 0) {
    const reporte = parsearReporte(filas);
    if (reporte.length > 0) {
      partidas = reporte;
      modo = 'reporte';
    }
  }

  const antes = partidas.length;
  partidas = soloHojas(partidas);
  const subtotales = antes - partidas.length;

  // Coherencia presupuestaria.
  const san = sanearCoherencia(partidas);
  partidas = san.partidas;

  if (!partidas.length)
    advertencias.push(
      'No se reconocieron partidas con código presupuestario válido. Verifique el archivo o use el ingreso manual.'
    );
  if (modo === 'reporte')
    advertencias.push('Formato tipo reporte detectado (código y montos en filas separadas).');
  if (subtotales > 0)
    advertencias.push(`${subtotales} fila(s) de subtotal (grupo/subgrupo) omitida(s) para evitar doble conteo.`);
  if (san.ajustadas > 0)
    advertencias.push(
      `${san.ajustadas} partida(s) con codificado menor al devengado/pagado: se ajustó el codificado por coherencia.`
    );
  if (ignoradas) advertencias.push(`${ignoradas} fila(s) ignorada(s) (totales o sin código válido).`);

  return { partidas, advertencias, columnasDetectadas: mapa, modo };
}
