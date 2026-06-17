import React from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  LabelList,
} from 'recharts';
import { SectionTitle, Kpi, Semaforo, Alerta, VacioHint } from '../components/ui.jsx';
import MarcoNormativo from '../components/MarcoNormativo.jsx';
import { fmtUSD, fmtPct } from '../utils/formato.js';
import {
  exportarPaqueteCompleto,
  exportarHTMLImprimible,
  exportarPDF,
} from '../utils/exportar.js';

// Semáforo principal (Módulo 6).
function estadoSemaforo(indicador, umbral) {
  if (indicador >= umbral)
    return { color: 'green', estado: 'CUMPLE', mensaje: `Indicador ${fmtPct(indicador)} ≥ umbral ${umbral}%` };
  if (indicador >= umbral - 5)
    return {
      color: 'yellow',
      estado: 'EN RIESGO',
      mensaje: `Indicador ${fmtPct(indicador)} — faltan ${(umbral - indicador).toFixed(1)} puntos`,
    };
  return { color: 'red', estado: 'NO CUMPLE', mensaje: `Indicador ${fmtPct(indicador)} bajo el umbral ${umbral}%` };
}

const colorBarra = (ind, umbral) =>
  ind >= umbral ? '#10b981' : ind >= umbral - 5 ? '#f59e0b' : '#f43f5e';

export default function Dashboard({ results, config, presupuesto }) {
  if (!results.hayDatos)
    return (
      <>
        <SectionTitle titulo="Tablero" articulo="Semáforo · alertas · exportación" />
        <VacioHint>Cargue datos para ver el tablero de cumplimiento.</VacioHint>
      </>
    );

  const A = results.anexoA;
  const B = results.anexoB;
  const fc = results.faseClave; // devengado
  const sem = estadoSemaforo(fc.indicador, results.umbral);

  const chartData = results.indicadores.map((i) => ({
    fase: i.etiqueta,
    indicador: i.indicador,
    umbral: i.umbral,
  }));

  return (
    <div className="space-y-5">
      <SectionTitle
        titulo="Tablero de Cumplimiento RAMP"
        articulo={`${config.nombreGAD || 'GAD'} · ${config.anio} · ${results.corteInfo.label}`}
      >
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-secondary"
            onClick={() =>
              exportarHTMLImprimible({
                results,
                config,
                sigadProyectos: presupuesto.sigadProyectos,
                transferencias88: presupuesto.transferencias88,
                firmas: presupuesto.firmas,
              })
            }
          >
            Imprimir
          </button>
          <button
            className="btn-secondary"
            onClick={() =>
              exportarPDF({
                results,
                config,
                sigadProyectos: presupuesto.sigadProyectos,
                transferencias88: presupuesto.transferencias88,
                cert88: presupuesto.cert88,
                firmas: presupuesto.firmas,
              })
            }
          >
            Descargar PDF
          </button>
          <button
            className="btn-primary"
            onClick={() =>
              exportarPaqueteCompleto({
                results,
                config,
                sigadProyectos: presupuesto.sigadProyectos,
                transferencias88: presupuesto.transferencias88,
                cert88: presupuesto.cert88,
                firmas: presupuesto.firmas,
              })
            }
          >
            Exportar Excel
          </button>
        </div>
      </SectionTitle>

      {/* Tarjetas métricas */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi titulo="Total egresos institucionales" valor={A.totalEgresos.devengado} sub="Art. 198.1 (devengado)" />
        <Kpi titulo="Exclusiones legales" valor={A.totalExclusiones.devengado} sub="Grupos 56,87,96–99" />
        <Kpi titulo="Egresos no financieros [A]" valor={A.computable.devengado} sub="Denominador" />
        <Kpi titulo="Gasto computable [B]" valor={B.total.devengado} sub="Numerador validado" />
      </div>

      {/* Indicador principal */}
      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Indicador RAMP — fase devengado
            </div>
            <div className="mt-1 flex items-end gap-3">
              <span className="text-4xl font-bold text-ramp-900">{fmtPct(fc.indicador)}</span>
              <span className="pb-1 text-sm text-slate-500">
                bruto {fmtPct(fc.indicadorBruto)}
              </span>
            </div>
          </div>
          <div className="w-full sm:w-auto sm:min-w-[260px]">
            <Semaforo {...sem} />
          </div>
        </div>

        {/* barra de progreso hacia el umbral */}
        <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.min(100, fc.indicador)}%`,
              backgroundColor: colorBarra(fc.indicador, results.umbral),
            }}
          />
          <div
            className="absolute top-0 h-full border-r-2 border-slate-700"
            style={{ left: `${Math.min(100, results.umbral)}%` }}
            title={`Umbral ${results.umbral}%`}
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
          <span>
            Umbral {config.anio}: <strong>{results.umbral}%</strong>
          </span>
          {!fc.cumple && (
            <>
              <span>
                Brecha: <strong>{fc.brecha.toFixed(1)} puntos</strong>
              </span>
              <span>
                Faltante: <strong>{fmtUSD(fc.brechaUSD)}</strong>
              </span>
            </>
          )}
          {results.diasParaVencimiento != null && (
            <span>
              Plazo de reporte:{' '}
              <strong>
                {results.diasParaVencimiento >= 0
                  ? `${results.diasParaVencimiento} días`
                  : 'vencido'}
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* Gráfico por fase */}
      <div className="card p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-700">
          Indicador por fase presupuestaria vs. umbral
        </h3>
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
              <XAxis dataKey="fase" tick={{ fontSize: 12 }} />
              <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => fmtPct(v)} />
              <ReferenceLine
                y={results.umbral}
                stroke="#0f172a"
                strokeDasharray="4 4"
                label={{ value: `Umbral ${results.umbral}%`, position: 'right', fontSize: 11 }}
              />
              <Bar dataKey="indicador" radius={[4, 4, 0, 0]}>
                <LabelList dataKey="indicador" position="top" formatter={(v) => fmtPct(v)} fontSize={11} />
                {chartData.map((d, i) => (
                  <Cell key={i} fill={colorBarra(d.indicador, results.umbral)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Marco normativo, consecuencias y plazos */}
      <MarcoNormativo results={results} config={config} />

      {/* Alertas */}
      <div className="card p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-700">
          Alertas automáticas ({results.alertas.length})
        </h3>
        {results.alertas.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            Sin alertas: no se detectan inconsistencias en los datos cargados.
          </div>
        ) : (
          <div className="space-y-2">
            {results.alertas.map((a) => (
              <Alerta key={a.id} alerta={a} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
