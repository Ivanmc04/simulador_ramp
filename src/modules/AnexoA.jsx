import React from 'react';
import { SectionTitle, VacioHint } from '../components/ui.jsx';
import { fmtUSD } from '../utils/formato.js';
import { exportarAnexo } from '../utils/exportar.js';

const COLS = ['inicial', 'reformas', 'codificado', 'devengado', 'pagado'];
const ENC = ['P. Inicial', 'Reformas', 'P. Codificado', 'Devengado', 'Pagado'];

// Anexo A — Determinación de Egresos No Financieros (denominador [A]).
// Art. 198.1 COOTAD + Art. 7 Acuerdo MEF: [A] = Total egresos − exclusiones.
export default function AnexoA({ results, config }) {
  if (!results.hayDatos)
    return (
      <>
        <SectionTitle titulo="Anexo A — Egresos No Financieros" articulo="Art. 198.1 COOTAD · Art. 7 Acuerdo MEF" />
        <VacioHint>Cargue partidas para calcular el denominador [A].</VacioHint>
      </>
    );

  const A = results.anexoA;
  const Fila = ({ cod, nombre, valores, clase = '' }) => (
    <tr className={clase}>
      <td className="td font-mono text-xs">{cod}</td>
      <td className="td">{nombre}</td>
      {COLS.map((f) => (
        <td key={f} className="td text-right tabular-nums">
          {fmtUSD(valores[f])}
        </td>
      ))}
    </tr>
  );

  return (
    <div>
      <SectionTitle
        titulo="Anexo A — Egresos No Financieros"
        articulo="Art. 198.1 COOTAD · Art. 7 Acuerdo MEF — [A] = Total egresos − exclusiones"
      >
        <button className="btn-secondary" onClick={() => exportarAnexo('A', results, config)}>
          Exportar Anexo A
        </button>
      </SectionTitle>

      <div className="card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Código</th>
              <th className="th">Detalle del Gasto</th>
              {ENC.map((e) => (
                <th key={e} className="th text-right">
                  {e}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <Fila
              cod="[1]"
              nombre="TOTAL EGRESOS INSTITUCIONALES (100%)"
              valores={A.totalEgresos}
              clase="font-semibold"
            />
            {A.exclusiones.map((e) => (
              <Fila
                key={e.grupo}
                cod={e.grupo}
                nombre={`(-) ${e.nombre}`}
                valores={e.valores}
                clase="text-slate-500"
              />
            ))}
            <Fila
              cod="[2]"
              nombre="TOTAL EXCLUSIONES LEGALES (Art. 198.1)"
              valores={A.totalExclusiones}
              clase="font-semibold text-slate-600"
            />
            <Fila
              cod="[A]"
              nombre="PRESUPUESTO COMPUTABLE (A = 1 − 2)"
              valores={A.computable}
              clase="bg-ramp-50 font-bold text-ramp-900"
            />
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        El valor [A] es el <strong>denominador</strong> del indicador RAMP en cada fase.
      </p>
    </div>
  );
}
