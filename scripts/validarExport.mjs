// Verifica el Excel exportado: (1) sin "COMAGA", (2) con el diseño del PDF
// (encabezados azules con relleno y formato moneda en los importes).
import XLSXmod from 'xlsx-js-style';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { exportarPaqueteCompleto } from '../src/utils/exportar.js';

const XLSX = XLSXmod.default ?? XLSXmod;
const f = (x) => ({ inicial: x, reformas: 0, codificado: x, devengado: x, pagado: x });

const results = {
  umbral: 65,
  faseClave: { indicador: 67.34, cumple: true },
  anexoA: {
    totalEgresos: f(1085000),
    exclusiones: [
      { grupo: 56, nombre: 'Egresos Financieros', valores: f(35000) },
      { grupo: 96, nombre: 'Amortización de la Deuda Pública', valores: f(55000) },
    ],
    totalExclusiones: f(90000),
    computable: f(995000),
  },
  anexoB: {
    grupos: {
      73: {
        grupo: 73,
        nombre: 'Bienes y Servicios para Inversión',
        total: f(115000),
        subgrupos: { '73.04': { subgrupo: '73.04', nombre: 'Instalación, Mantenimiento y Reparación', total: f(45000) } },
      },
      75: { grupo: 75, nombre: 'Obras Públicas', total: f(405000), subgrupos: {} },
    },
    total: f(670000),
  },
  indicadores: [
    { etiqueta: 'Asignación Inicial', numeradorValidado: 670000, denominador: 995000, indicador: 67.34, umbral: 65, cumple: true },
    { etiqueta: 'Devengado', numeradorValidado: 670000, denominador: 995000, indicador: 67.34, umbral: 65, cumple: true },
  ],
  sigad: { totalSIGAD: { codificado: 0, devengado: 0, pagado: 0 }, valido: true, exceso: 0 },
  naturaleza7: f(520000),
  tieneGrupo88: false,
  grupo88Computable: true,
};
const config = { nombreGAD: 'GAD Municipal de Prueba', tipo: 'MUNICIPAL', anio: 2026, corte: 'EXC2026' };
const firmas = {
  elaborado: { nombre: 'Ing. Prueba', cargo: 'Analista' },
  financiera: { nombre: 'Eco. Prueba', cargo: 'Director Financiero' },
  ejecutiva: { nombre: 'Sr. Prueba', cargo: 'Alcalde' },
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ramp-'));
process.chdir(tmp);
exportarPaqueteCompleto({ results, config, sigadProyectos: [], transferencias88: [], firmas });

const archivo = fs.readdirSync(tmp).find((n) => n.endsWith('.xlsx'));
const wb = XLSX.readFile(path.join(tmp, archivo), { cellStyles: true });

let hayCOMAGA = false;
let thAzul = false;
let usdFmt = false;
let numerico = false;
// Se recorren TODAS las hojas (un anexo por hoja).
for (const nombre of wb.SheetNames) {
  const ws = wb.Sheets[nombre];
  for (const addr of Object.keys(ws)) {
    if (addr[0] === '!') continue;
    const c = ws[addr];
    const val = String(c.v ?? '');
    if (/COMAGA/i.test(val)) hayCOMAGA = true;
    if (val === 'P. Inicial' && JSON.stringify(c.s || {}).toUpperCase().includes('2E3192')) thAzul = true;
    if (c.z && String(c.z).includes('$')) usdFmt = true;
    if (c.t === 'n' && c.v === 995000) numerico = true;
  }
}

// Un anexo por hoja + hoja de certificación/firmas.
const hojasEsperadas = ['Anexo A', 'Anexo B', 'Anexo C', 'Certificación y Firmas'];
const tieneHojas = hojasEsperadas.every((h) => wb.SheetNames.includes(h));

let ok = true;
const check = (n, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${n}`); if (!cond) ok = false; };
console.log('Archivo:', archivo, '| hojas:', wb.SheetNames.join(', '));
check('NO contiene la palabra COMAGA', !hayCOMAGA);
check('Un anexo por hoja + hoja de firmas', tieneHojas);
check('Encabezado de tabla con relleno azul 2E3192', thAzul);
check('Importes con formato moneda ($)', usdFmt);
check('Denominador almacenado como número (995000)', numerico);

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
console.log('\n' + (ok ? 'EXPORT EXCEL OK' : 'EXPORT EXCEL CON FALLAS'));
process.exit(ok ? 0 : 1);
