// Validación de la lógica de cálculo RAMP (sin React) usando los módulos reales.
// Recalcula los Anexos A/B/C sobre los datos de ejemplo y verifica supuestos.
import {
  clasificarPartida,
  getGrupo,
  GRUPOS_EXCLUIDOS_198_1,
} from '../src/constants/clasificador.js';
import { getUmbral } from '../src/constants/umbrales.js';
import { PARTIDAS_EJEMPLO } from '../src/data/ejemplo.js';

const FASES = ['inicial', 'reformas', 'codificado', 'devengado', 'pagado'];
const cero = () => Object.fromEntries(FASES.map((f) => [f, 0]));
const add = (acc, p) => FASES.forEach((f) => (acc[f] += Number(p[f]) || 0));

// Anexo A
const totalEgresos = cero();
const totalExclusiones = cero();
PARTIDAS_EJEMPLO.forEach((p) => {
  add(totalEgresos, p);
  if (GRUPOS_EXCLUIDOS_198_1.has(getGrupo(p.codigo))) add(totalExclusiones, p);
});
const A = cero();
FASES.forEach((f) => (A[f] = totalEgresos[f] - totalExclusiones[f]));

// Anexo B
const B = cero();
const nat7 = cero();
PARTIDAS_EJEMPLO.forEach((p) => {
  const c = clasificarPartida(p.codigo);
  if (c.esGastoComputable) add(B, p);
  if (c.esComputableNaturaleza7) add(nat7, p);
});

const indDev = (B.devengado / A.devengado) * 100;
const umbral = getUmbral(2026, 'EXC2026');

let ok = true;
const check = (nombre, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${nombre}`);
  if (!cond) ok = false;
};

console.log('--- Anexo A (devengado) ---');
console.log('Total egresos:', totalEgresos.devengado);
console.log('Exclusiones  :', totalExclusiones.devengado);
console.log('Denominador A:', A.devengado);
console.log('--- Anexo B (devengado) ---');
console.log('Numerador  B :', B.devengado);
console.log('Naturaleza 7 :', nat7.devengado);
console.log('--- Indicador ---');
console.log('Indicador dev:', indDev.toFixed(2) + '%', '| umbral', umbral + '%');
console.log('');

check('Denominador A = 995000', A.devengado === 995000);
check('Numerador B = 670000', B.devengado === 670000);
check('Naturaleza 7 = 520000', nat7.devengado === 520000);
check('Indicador devengado en zona riesgo (66–68%)', indDev > 66 && indDev < 68);
check('Umbral 2026 = 65', umbral === 65);
check('Indicador >= umbral (cumple por poco)', indDev >= umbral);
check('73.02.05 NO computable', clasificarPartida('73.02.05').esGastoComputable === false);
check('73.02.05 marcado prohibido', clasificarPartida('73.02.05').esItemProhibido === true);
// Subítem desagregado del ítem prohibido (p. ej. SACHA '73.02.05.0101').
check('73.02.05.0101 (subítem) NO computable', clasificarPartida('73.02.05.0101').esGastoComputable === false);
check('73.02.05.0101 (subítem) marcado prohibido', clasificarPartida('73.02.05.0101').esItemProhibido === true);
check('75.01.05 computable', clasificarPartida('75.01.05').esGastoComputable === true);
check('84.01.03 computable', clasificarPartida('84.01.03').esGastoComputable === true);
check('88.01.01 requiere Anexo E', clasificarPartida('88.01.01').requiereAnexoE === true);
check('56.x excluido del denominador', clasificarPartida('56.02.01').esExcluidoDenominador === true);
check('73.07 (subgrupo no habilitado) NO computable', clasificarPartida('73.07.01').esGastoComputable === false);
check('51.x no computable y no excluido', (() => {
  const c = clasificarPartida('51.01.05');
  return !c.esGastoComputable && !c.esExcluidoDenominador;
})());

console.log('');
console.log(ok ? 'RESULTADO: TODOS LOS CHECKS PASARON' : 'RESULTADO: HAY FALLAS');
process.exit(ok ? 0 : 1);
