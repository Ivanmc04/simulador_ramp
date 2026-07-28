// Formateo monetario y numérico para USD con convención local:
// separador de MILES = punto (.) y separador de DECIMALES = coma (,).
// Ej.: 1234567.5 -> "1.234.567,50".
//
// Se formatea con Intl en-US (miles ',' / decimales '.') y luego se INTERCAMBIAN
// los separadores, garantizando el resultado en cualquier entorno/ICU.
function intercambiarSeparadores(s) {
  return s.replace(/[.,]/g, (m) => (m === ',' ? '.' : ','));
}

/** Formatea un número con punto de miles y coma decimal (N decimales). */
export function fmtNum(n, decimales = 2) {
  const v = Number(n);
  const x = Number.isFinite(v) ? v : 0;
  const s = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(x);
  return intercambiarSeparadores(s);
}

/** Formatea un número como USD: 1234567.5 -> "$1.234.567,50" */
export function fmtUSD(n) {
  const v = Number(n);
  const x = Number.isFinite(v) ? v : 0;
  return (x < 0 ? '-$' : '$') + fmtNum(Math.abs(x), 2);
}

/** Formatea un porcentaje con coma decimal: 67.345 -> "67,3%" */
export function fmtPct(n, decimales = 1) {
  return `${fmtNum(n, decimales)}%`;
}

/** Número con coma decimal SIN separador de miles (para "puntos", %, etc.). */
export function fmtDec(n, decimales = 1) {
  const v = Number(n);
  return (Number.isFinite(v) ? v : 0).toFixed(decimales).replace('.', ',');
}

/**
 * Convierte un valor de texto (con $, separadores de miles, coma decimal)
 * a número. Soporta formatos "1.234.567,89" y "1,234,567.89".
 */
export function parseMonto(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  if (valor == null) return 0;
  let s = String(valor).trim();
  if (!s) return 0;
  s = s.replace(/\$/g, '').replace(/\s/g, '').replace(/USD/gi, '');

  const tieneComa = s.includes(',');
  const tienePunto = s.includes('.');
  if (tieneComa && tienePunto) {
    // El último separador es el decimal.
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.'); // formato europeo
    } else {
      s = s.replace(/,/g, ''); // formato anglosajón
    }
  } else if (tieneComa) {
    // Sólo coma: si hay 2 dígitos tras la última coma, es decimal.
    const partes = s.split(',');
    if (partes[partes.length - 1].length === 2) {
      s = partes.slice(0, -1).join('') + '.' + partes[partes.length - 1];
    } else {
      s = s.replace(/,/g, '');
    }
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Detecta rótulos de fila de TOTAL/SUBTOTAL («Totales=>», «TOTAL GENERAL»,
 * «Subtotal Grupo 51»…). Anclado al INICIO del texto para no confundir
 * descripciones de partida que CONTIENEN la palabra, p. ej.
 * «ADQUISICION DE ESTACION TOTAL Y NIVEL» (equipo topográfico) es una partida
 * real, no una fila de totales. Admite símbolos/espacios previos («=> Total»).
 */
const RE_ROTULO_TOTAL = /^[^0-9a-záéíóúñü]*(?:sub)?total(?:es)?\b/i;
export const esRotuloTotal = (s) => RE_ROTULO_TOTAL.test(String(s || ''));

/** Fecha legible es-EC. */
export function fmtFecha(d = new Date()) {
  return new Intl.DateTimeFormat('es-EC', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}
