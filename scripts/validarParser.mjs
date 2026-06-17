// Valida el parser de Excel contra la cédula presupuestaria REAL del GAD.
import XLSXmod from 'xlsx-js-style';
import fs from 'node:fs';
const XLSX = XLSXmod.default ?? XLSXmod;
import { parsearHoja } from '../src/utils/parsearExcel.js';
import { clasificarPartida, normalizarCodigo } from '../src/constants/clasificador.js';

const RUTA = 'C:\\Users\\ivanm\\Downloads\\Simulador COOTAD\\Ejemplo_cedula gastos 2026 excel.xlsx';
const wb = XLSX.read(fs.readFileSync(RUTA));
const res = parsearHoja(wb, 'tmp1C36');

console.log('Columnas detectadas:', res.columnasDetectadas);
console.log('Partidas reconocidas:', res.partidas.length);
console.log('Advertencias:', res.advertencias);
console.log('\nPrimeras 6 partidas:');
res.partidas.slice(0, 6).forEach((p) => {
  const c = clasificarPartida(p.codigo);
  console.log(
    `  ${p.codigo.padEnd(11)} cod=${String(p.codificado).padStart(10)} dev=${String(
      p.devengado
    ).padStart(9)} pag=${String(p.pagado).padStart(9)}  ${
      c.esGastoComputable ? 'COMPUTABLE' : 'no comp.'
    }  ${p.descripcion}`
  );
});

const sum = (k) => res.partidas.reduce((s, p) => s + (Number(p[k]) || 0), 0);
const r2 = (x) => Math.round(x * 100) / 100;
console.log('\n--- Totales (codificado) ---');
console.log('TOTAL codificado parser :', r2(sum('codificado')));
console.log('Esperado (Hoja5 GAD)    : 10783741.49');

// Reforma -> modificado; pagado -> ejecutado
console.log('\n--- Verificación de mapeo de columnas ---');
let ok = true;
const check = (n, c) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); if (!c) ok = false; };
check('Detecta columna codigo (cta_presupuesto)', res.columnasDetectadas.codigo === 4);
check('Detecta descripcion (cta_pre_nombre, no f_pre_nombre)', res.columnasDetectadas.descripcion === 5);
check('Detecta reformas = modificado (col 8)', res.columnasDetectadas.reformas === 8);
check('Detecta pagado = ejecutado (col 12)', res.columnasDetectadas.pagado === 12);
check('Reconoce >300 partidas', res.partidas.length > 300);
check('TOTAL codificado ~ 10.783.741,49', Math.abs(sum('codificado') - 10783741.49) < 1);
check('Normaliza 510105 -> 51.01.05', normalizarCodigo('510105') === '51.01.05');
check('Normaliza 53061201 -> 53.06.12.01', normalizarCodigo('53061201') === '53.06.12.01');
check('Normaliza 5,1,01,05&1,1,1 -> 51.01.05', normalizarCodigo('5,1,01,05&1,1,1') === '51.01.05');

console.log('\n' + (ok ? 'PARSER OK' : 'PARSER CON FALLAS'));
process.exit(ok ? 0 : 1);
