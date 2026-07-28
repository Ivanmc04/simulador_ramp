// Valida el reconocimiento de códigos y formatos de cédula.
//  1) normalizarCodigo: separadores punto/coma/espacio/concatenado -> 6 dígitos.
//  2) Si están disponibles, parsea las cédulas reales de la carpeta Ejemplos/.
import XLSXmod from 'xlsx-js-style';
import fs from 'node:fs';
import { normalizarCodigo, clasificarPartida, esCodigoEgreso } from '../src/constants/clasificador.js';
import { parsearHoja } from '../src/utils/parsearExcel.js';
import { parsearTextoPDF } from '../src/utils/parsearPDF.js';
const XLSX = XLSXmod.default ?? XLSXmod;

let ok = true;
const check = (n, c) => {
  console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`);
  if (!c) ok = false;
};

console.log('===== normalizarCodigo: un ítem tiene 6 dígitos (Art. Clasificador) =====');
// Todas estas formas deben dar el mismo ítem 51.01.05.
for (const c of ['5.1.01.05', '5,1,01,05', '5 1 01 05', '510105', '51.01.05', '5-1-01-05'])
  check(`'${c}' -> 51.01.05`, normalizarCodigo(c) === '51.01.05');
check("'73.02.05' -> 73.02.05", normalizarCodigo('73.02.05') === '73.02.05');
check("'5,1,01,05&1,1,1' (con fuente) -> 51.01.05", normalizarCodigo('5,1,01,05&1,1,1') === '51.01.05');
check("'53061201' -> 53.06.12.01 (subítem 8 díg.)", normalizarCodigo('53061201') === '53.06.12.01');
check("'5.3.06.12.01' -> 53.06.12.01", normalizarCodigo('5.3.06.12.01') === '53.06.12.01');
check("'7.1.05.10.069' -> 71.05.10.069 (subítem proyecto 3 díg.)", normalizarCodigo('7.1.05.10.069') === '71.05.10.069');
check(
  "'02.01.11.111.510105.000.A13...' (estructura+ítem) -> 51.01.05",
  normalizarCodigo('02.01.11.111.510105.000.A13.99.99.99.99.001') === '51.01.05'
);
check('clasifica 75.01.05 como computable', clasificarPartida('5.1.01.05') && clasificarPartida('75.01.05').esGastoComputable === true);

console.log('\n===== esCodigoEgreso: excluye códigos de función/programa =====');
check("'2.2.14.41' (función) NO es egreso", esCodigoEgreso('2.2.14.41') === false);
check("'1.2.11.02' (función) NO es egreso", esCodigoEgreso('1.2.11.02') === false);
check("'7.1.05.10.069' SÍ es egreso", esCodigoEgreso('7.1.05.10.069') === true);
check("'51.01.05' SÍ es egreso", esCodigoEgreso('5.1.01.05') === true);

// ----- Cédulas reales (si existen) -----
const DIR = 'C:\\Users\\ivanm\\Downloads\\Simulador COOTAD\\Ejemplos\\';
const casos = [
  { f: 'cedula gastos mayo logroño.xls', minPart: 500, modo: 'tabla' },
  { f: 'cédula de gastos a mayo 2026.xlsx', minPart: 130, modo: 'tabla', subtot: true },
  { f: 'cedula a mayo tiwintza.xls', minPart: 300, modo: 'reporte' },
  { f: 'Gastos Gualaquiza.xlsx', minPart: 900, modo: 'tabla', subtot: true },
  // GADM Tena: columna "ASIGNACION" (= inicial) y dos columnas "NOMBRE"
  // (producto e ítem). Las filas de subtotal tienen PARTIDA vacía (se descartan
  // como "sin código"), por eso no aplica el aviso de la regla de hojas.
  { f: 'Cédula - 2026-06-22 gastos.xls', minPart: 700, modo: 'tabla', inicialMin: 1 },
  // GAD Guano: encabezado con celdas combinadas (inicial sin encabezado, nombre
  // del ítem en otra columna). refinarMapa debe recuperar inicial y descripción.
  { f: 'CEDULA DE GASTOS 2026 GAD-GUANO.xls', minPart: 500, modo: 'tabla', subtot: true, inicialMin: 1000000, descTexto: true },
  // Cédula RAMP II Trim 2026: la partida "ADQUISICION DE ESTACION TOTAL Y
  // NIVEL" (equipo topográfico, $30.000) contiene la palabra "total" y NO debe
  // descartarse como fila de totales; el codificado debe cuadrar al centavo.
  { f: 'II TRIMESTRE 2026 - RAMP.xlsx', minPart: 550, modo: 'tabla', subtot: true,
    totalCodificado: 18519413.64, contieneDesc: 'ESTACION TOTAL' },
];
console.log('\n===== Cédulas reales (Ejemplos/) =====');
for (const c of casos) {
  if (!fs.existsSync(DIR + c.f)) {
    console.log(`SKIP  ${c.f} (no encontrado)`);
    continue;
  }
  const wb = XLSX.read(fs.readFileSync(DIR + c.f));
  const res = parsearHoja(wb, wb.SheetNames[0]);
  const codigosOk = res.partidas.every((p) => esCodigoEgreso(p.codigo));
  console.log(`# ${c.f}: ${res.partidas.length} partidas [${res.modo}]`);
  check(`  ${c.f}: reconoce >= ${c.minPart} partidas`, res.partidas.length >= c.minPart);
  check(`  ${c.f}: modo ${c.modo}`, res.modo === c.modo);
  check(`  ${c.f}: todos los códigos normalizados a 2 díg/segmento`, codigosOk);
  if (c.subtot)
    check(
      `  ${c.f}: omite subtotales (regla solo-hojas)`,
      res.advertencias.some((a) => /subtotal/i.test(a))
    );
  if (c.inicialMin != null) {
    const sumIni = res.partidas.reduce((s, p) => s + (p.inicial || 0), 0);
    check(`  ${c.f}: mapea la columna inicial/asignación (suma > 0)`, sumIni >= c.inicialMin);
  }
  if (c.descTexto) {
    const conTexto = res.partidas.slice(0, 40).filter((p) => /[A-Za-zÁ-Úá-úÑñ]/.test(p.descripcion || '')).length;
    check(`  ${c.f}: descripción es texto real (no subcódigo)`, conTexto >= 30);
  }
  if (c.totalCodificado != null) {
    const sumCod = res.partidas.reduce((s, p) => s + (p.codificado || 0), 0);
    check(
      `  ${c.f}: total codificado = ${c.totalCodificado.toLocaleString('es-EC')} (al centavo)`,
      Math.abs(sumCod - c.totalCodificado) < 0.01
    );
  }
  if (c.contieneDesc)
    check(
      `  ${c.f}: conserva la partida "${c.contieneDesc}"`,
      res.partidas.some((p) => (p.descripcion || '').includes(c.contieneDesc))
    );
}

// ----- PDF e-SIGEF "por funciones": código concatenado largo (GAD Baños) -----
console.log('\n===== PDF e-SIGEF "por funciones" (código largo) =====');
{
  // Código de 26 díg. que embebe el ítem 510105, pegado a la denominación.
  const linea =
    '11151010500000000000000001REMUNERACIONES UNIFICADAS 538,776.00 0.00 538,776.00 225,376.29 225,376.29 213,597.18 313,399.71 313,399.71';
  const r = parsearTextoPDF([[linea]]);
  const p = r.partidas[0];
  check('PDF largo: reconoce la partida', r.partidas.length === 1);
  check('PDF largo: extrae el ítem 51.01.05', !!p && p.codigo === '51.01.05');
  check('PDF largo: inicial = 538.776,00', !!p && Math.abs(p.inicial - 538776) < 0.5);
  check('PDF largo: devengado = 225.376,29', !!p && Math.abs(p.devengado - 225376.29) < 0.5);
  // Reforma negativa separada por espacio ("- 4.115,00").
  const r2 = parsearTextoPDF([
    ['11157010200000000000000001 TASAS 90,000.00 - 4,115.00 85,885.00 0 64,590.15 0 0 21,294.85'],
  ]);
  const p2 = r2.partidas[0];
  check('PDF reforma negativa: reformas = -4.115,00', !!p2 && Math.abs(p2.reformas + 4115) < 0.5);

  // Patrón "código + montos" en una línea y la denominación en la SIGUIENTE
  // (PDF.js entrega así muchas filas de la cédula del GAD Baños).
  const r3 = parsearTextoPDF([
    [
      '11151010500000000000000001 538,776.00 0.00 538,776.00 225,376.29 225,376.29 213,597.18 313,399.71 313,399.71',
      'REMUNERACIONES UNIFICADAS',
    ],
  ]);
  const p3 = r3.partidas[0];
  check('PDF código+montos/texto: reconoce la partida', r3.partidas.length === 1);
  check('PDF código+montos/texto: ítem 51.01.05', !!p3 && p3.codigo === '51.01.05');
  check('PDF código+montos/texto: inicial = 538.776,00', !!p3 && Math.abs(p3.inicial - 538776) < 0.5);
  check('PDF código+montos/texto: toma la denominación de la línea siguiente', !!p3 && /REMUNERACIONES/.test(p3.descripcion));
  check('PDF largo: pagado real (col F) = 213.597,18', !!p3 && Math.abs(p3.pagado - 213597.18) < 0.5);

  // Fila de deuda: prefijo de función empieza en 5–9 ('511'), ítem en offset 3
  // ('960201' = 96.02.01); el ID de proyecto en la denominación ('65756') NO
  // debe colarse como monto (se toman los últimos 8 números).
  const r5 = parsearTextoPDF([
    ['51196020100000000000900001 AMORTIZACIÓN PRESTAMO BDE 65756 27,584.27 0.00 27,584.27 19,569.90 19,569.90 19,569.90 8,014.37 8,014.37'],
  ]);
  const p5 = r5.partidas[0];
  check('PDF largo deuda: ítem 96.02.01 (offset 3)', !!p5 && p5.codigo === '96.02.01');
  check('PDF largo deuda: inicial = 27.584,27 (no el ID de proyecto)', !!p5 && Math.abs(p5.inicial - 27584.27) < 0.5);
  check('PDF largo deuda: pagado real (col F) = 19.569,90', !!p5 && Math.abs(p5.pagado - 19569.9) < 0.5);

  // Código con subítem de 4 díg. partido en dos (6 segmentos): '7.3.02.05.01.01'.
  const r6 = parsearTextoPDF([
    ['7.3.02.05.01.01 Espectáculos Culturales Y Sociales', '351.500,00 48.833,32 400.333,32 198.933,00 201.400,32 172.031,50 172.031,50 228.301,82'],
  ]);
  const p6 = r6.partidas[0];
  check('PDF 6 segmentos: código 73.02.05.0101', !!p6 && p6.codigo === '73.02.05.0101');
  check('PDF 6 segmentos: codificado = 400.333,32', !!p6 && Math.abs(p6.codificado - 400333.32) < 0.5);

  // Denominación que empieza con paréntesis/porcentaje (SACHA '75.05.01.12':
  // "(81% Del 5% Stctea) Mujer…"): se reconoce por tener letra en algún token.
  const r7 = parsearTextoPDF([
    ['7.5.05.01.12 (81% Del 5% Stctea) Mujer - Mantenimiento', '138.955,18 0,00 138.955,18 0,00 138.955,18 0,00 0,00 138.955,18'],
  ]);
  const p7 = r7.partidas[0];
  check('PDF nombre con paréntesis/%: reconoce 75.05.01.12', r7.partidas.length === 1 && !!p7 && p7.codigo === '75.05.01.12');
  check('PDF nombre con paréntesis/%: codificado = 138.955,18', !!p7 && Math.abs(p7.codificado - 138955.18) < 0.5);

  // El pie de página con RUC (13 díg.) + dirección NO debe tomarse como código
  // (antes extraía '60.00.17' y le pegaba el total institucional → duplicaba).
  const r4 = parsearTextoPDF([
    ['1460001770001 Santiago Lafebre y 10 de agosto municipiologrono@hotmail.com'],
    ['5,948,141.21 7,965,917.90 13,914,059.11 0.00 0.00 0.00 0.00 0.00'],
  ]);
  check('PDF pie de página (RUC) no genera partida falsa', !r4.partidas.some((p) => p.codigo === '60.00.17'));
}

console.log('\n' + (ok ? 'PARSER OK' : 'PARSER CON FALLAS'));
process.exit(ok ? 0 : 1);
