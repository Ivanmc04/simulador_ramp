// Valida el reconocimiento de códigos y formatos de cédula.
//  1) normalizarCodigo: separadores punto/coma/espacio/concatenado -> 6 dígitos.
//  2) Si están disponibles, parsea las cédulas reales de la carpeta Ejemplos/.
import XLSXmod from 'xlsx-js-style';
import fs from 'node:fs';
import { normalizarCodigo, clasificarPartida, esCodigoEgreso } from '../src/constants/clasificador.js';
import { parsearHoja } from '../src/utils/parsearExcel.js';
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
}

console.log('\n' + (ok ? 'PARSER OK' : 'PARSER CON FALLAS'));
process.exit(ok ? 0 : 1);
