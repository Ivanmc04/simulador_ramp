// Formateo monetario y numérico — USD con separador de miles (Intl.NumberFormat).
// Ecuador usa USD: separador de miles con coma y decimales con punto.

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formatea un número como USD: 1234567.5 -> "$1,234,567.50" */
export function fmtUSD(n) {
  const v = Number(n);
  return usdFormatter.format(Number.isFinite(v) ? v : 0);
}

/** Formatea un número con separador de miles y 2 decimales. */
export function fmtNum(n) {
  const v = Number(n);
  return numFormatter.format(Number.isFinite(v) ? v : 0);
}

/** Formatea un porcentaje: 67.345 -> "67.3%" */
export function fmtPct(n, decimales = 1) {
  const v = Number(n);
  return `${(Number.isFinite(v) ? v : 0).toFixed(decimales)}%`;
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
