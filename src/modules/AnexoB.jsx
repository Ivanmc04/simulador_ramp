import React from 'react';
import { SectionTitle, VacioHint, Badge } from '../components/ui.jsx';
import { fmtUSD } from '../utils/formato.js';
import { exportarAnexo } from '../utils/exportar.js';

const COLS = ['inicial', 'reformas', 'codificado', 'devengado', 'pagado'];
const ENC = ['P. Inicial', 'Reformas', 'P. Codificado', 'Devengado', 'Pagado'];

// Anexo B — Detalle del Gasto Computable (numerador [B]).
// Art. 198.2 COOTAD + Art. 8 Acuerdo MEF.
export default function AnexoB({ results, config }) {
  if (!results.hayDatos)
    return (
      <>
        <SectionTitle titulo="Anexo B — Gasto Computable" articulo="Art. 198.2 COOTAD · Art. 8 Acuerdo MEF" />
        <VacioHint>Cargue partidas para calcular el numerador [B].</VacioHint>
      </>
    );

  const grupos = Object.values(results.anexoB.grupos).sort((a, b) => a.grupo - b.grupo);
  const Celdas = ({ v }) =>
    COLS.map((f) => (
      <td key={f} className="td text-right tabular-nums">
        {fmtUSD(v[f])}
      </td>
    ));

  return (
    <div>
      <SectionTitle
        titulo="Anexo B — Detalle del Gasto Computable"
        articulo="Art. 198.2 COOTAD · Art. 8 Acuerdo MEF — grupos 73, 75, 77, 84 y 88"
      >
        <button className="btn-secondary" onClick={() => exportarAnexo('B', results, config)}>
          Exportar Anexo B
        </button>
      </SectionTitle>

      {grupos.length === 0 ? (
        <VacioHint>
          Ninguna de las partidas cargadas integra el gasto computable del Art. 198.2.
        </VacioHint>
      ) : (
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
              {grupos.map((g) => (
                <React.Fragment key={g.grupo}>
                  <tr className="bg-slate-50 font-semibold text-ramp-900">
                    <td className="td font-mono">{g.grupo}</td>
                    <td className="td">
                      {g.nombre}
                      {g.grupo === 88 && (
                        <span className="ml-2">
                          <Badge tono="ambar">Requiere Anexo E</Badge>
                        </span>
                      )}
                    </td>
                    <Celdas v={g.total} />
                  </tr>
                  {g.grupo === 73 &&
                    Object.values(g.subgrupos)
                      .sort((a, b) => a.subgrupo.localeCompare(b.subgrupo))
                      .map((sg) => (
                        <tr key={sg.subgrupo} className="text-slate-600">
                          <td className="td pl-6 font-mono text-xs">{sg.subgrupo}</td>
                          <td className="td pl-6 text-sm">{sg.nombre}</td>
                          <Celdas v={sg.total} />
                        </tr>
                      ))}
                </React.Fragment>
              ))}
              <tr className="bg-ramp-50 font-bold text-ramp-900">
                <td className="td">[B]</td>
                <td className="td">TOTAL GASTO COMPUTABLE DE INVERSIÓN</td>
                <Celdas v={results.anexoB.total} />
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-xs text-slate-500">
        El valor [B] es el <strong>numerador</strong> del indicador. El Grupo 73 sólo
        computa en los subgrupos habilitados y excluye los ítems 73.02.05, 73.02.21,
        73.02.48 y 73.02.49 (Art. 198.2).
      </p>
    </div>
  );
}
