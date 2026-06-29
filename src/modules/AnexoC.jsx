import React from 'react';
import { SectionTitle, VacioHint, Badge } from '../components/ui.jsx';
import { fmtUSD, fmtPct } from '../utils/formato.js';
import { exportarAnexo } from '../utils/exportar.js';

// Anexo C — Matriz de Seguimiento y Evaluación del Cumplimiento.
// Art. 198.3 COOTAD + Art. 9-10 Acuerdo MEF.
// Indicador (%) = (Gasto computable [B] / Egresos no financieros [A]) × 100.
export default function AnexoC({ results, config }) {
  if (!results.hayDatos)
    return (
      <>
        <SectionTitle titulo="Anexo C — Seguimiento y Evaluación" articulo="Art. 198.3 COOTAD · Art. 9-10 Acuerdo MEF" />
        <VacioHint>Cargue partidas para evaluar el cumplimiento por fase.</VacioHint>
      </>
    );

  return (
    <div>
      <SectionTitle
        titulo="Anexo C — Matriz de Seguimiento y Evaluación"
        articulo={`Art. 198.3 COOTAD · Art. 9-10 Acuerdo MEF — umbral ${results.umbral}%`}
      >
        <button className="btn-secondary" onClick={() => exportarAnexo('C', results, config)}>
          Exportar Anexo C
        </button>
      </SectionTitle>

      <div className="card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Fase presupuestaria</th>
              <th className="th text-right">Valor B — Numerador</th>
              <th className="th text-right">Valor A — Denominador</th>
              <th className="th text-right">Indicador</th>
              <th className="th text-right">Umbral</th>
              <th className="th text-center">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {results.indicadores.map((i) => (
              <tr key={i.fase} className={i.fase === 'devengado' ? 'bg-ramp-50/60' : ''}>
                <td className="td font-medium">
                  {i.etiqueta}
                  {i.fase === 'devengado' && (
                    <span className="ml-2">
                      <Badge tono="azul">base de verificación</Badge>
                    </span>
                  )}
                </td>
                <td className="td text-right tabular-nums">{fmtUSD(i.numeradorValidado)}</td>
                <td className="td text-right tabular-nums">{fmtUSD(i.denominador)}</td>
                <td className="td text-right font-semibold tabular-nums">
                  {fmtPct(i.indicador)}
                </td>
                <td className="td text-right tabular-nums">{i.umbral}%</td>
                <td className="td text-center">
                  <Badge tono={i.cumple ? 'verde' : 'rojo'}>
                    {i.cumple ? 'CUMPLE' : 'NO CUMPLE'}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Explicación de los resultados obtenidos */}
      <ExplicacionResultados results={results} />

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
          <div className="font-semibold text-slate-700">Fórmula (Art. 10 Acuerdo MEF)</div>
          <p className="mt-1 font-mono text-xs text-slate-600">
            Indicador (%) = (Gasto computable [B] / Egresos no financieros [A]) × 100
          </p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          El numerador se reporta <strong>validado</strong>: ajustado por el tope de
          consistencia SIGAD (Art. 16) y por la certificación del Grupo 88 (Art. 18). El
          valor bruto puede consultarse en el tablero.
        </div>
      </div>
    </div>
  );
}

// Explicación dinámica del resultado obtenido (en función de los indicadores).
function ExplicacionResultados({ results }) {
  const fc = results.faseClave; // fase devengado (base de verificación)
  const ini = results.indicadores.find((i) => i.fase === 'inicial');
  const cod = results.indicadores.find((i) => i.fase === 'codificado');
  const cumple = fc.cumple;
  return (
    <div
      className={`mt-3 rounded-lg border p-4 text-sm ${
        cumple ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-300 bg-rose-50 text-rose-900'
      }`}
    >
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">
        Explicación de los resultados
      </div>
      <p>
        En la <strong>fase devengado</strong> (base de la verificación definitiva, Art. 13-14
        Acuerdo MEF), el indicador de cumplimiento es{' '}
        <strong>{fmtPct(fc.indicador)}</strong> frente al umbral legal de{' '}
        <strong>{fc.umbral}%</strong>: el gasto computable de inversión ({fmtUSD(fc.numeradorValidado)})
        representa ese porcentaje de los egresos no financieros ({fmtUSD(fc.denominador)}).{' '}
        {cumple ? (
          <>
            Por lo tanto, el GAD <strong>CUMPLE</strong> la Regla de Asignación Mínima Prioritaria,
            con un margen de <strong>{fmtPct(Math.max(0, Math.round((fc.indicador - fc.umbral) * 100) / 100))}</strong>{' '}
            sobre el mínimo exigido.
          </>
        ) : (
          <>
            Por lo tanto, el GAD <strong>NO CUMPLE</strong>: faltan{' '}
            <strong>{fmtPct(fc.brecha)}</strong> (aprox. <strong>{fmtUSD(fc.brechaUSD)}</strong> de
            gasto computable devengado adicional) para alcanzar el umbral.
          </>
        )}
      </p>
      <p className="mt-1.5 opacity-90">
        Evolución por fase: el indicador pasa de <strong>{ini ? fmtPct(ini.indicador) : '—'}</strong>{' '}
        en la asignación inicial a <strong>{cod ? fmtPct(cod.indicador) : '—'}</strong> en el
        codificado y <strong>{fmtPct(fc.indicador)}</strong> en el devengado, lo que refleja cómo la
        programación y la ejecución del gasto de inversión se acercan (o se alejan) del umbral a lo
        largo del ciclo presupuestario.
      </p>
    </div>
  );
}
