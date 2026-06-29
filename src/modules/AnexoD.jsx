import React from 'react';
import { SectionTitle, Badge, VacioHint, NumberInput } from '../components/ui.jsx';
import { fmtUSD } from '../utils/formato.js';
import { exportarAnexo } from '../utils/exportar.js';

// Anexo D — Revisión de Consistencia de Egresos de Naturaleza 7 con SIGAD.
// Art. 15-16 Acuerdo MEF: el gasto computable de naturaleza 7 (grupos 73+75+77)
// no puede exceder el monto agregado de proyectos de inversión en SIGAD.
export default function AnexoD({ results, config, presupuesto }) {
  const { sigadProyectos, addProyectoSIGAD, updateProyectoSIGAD, removeProyectoSIGAD } =
    presupuesto;
  const s = results.sigad;
  const obligatorio = results.corteInfo.obligatorioDE;

  // Coherencia presupuestaria de cada proyecto: codificado ≥ devengado ≥ pagado.
  const errorCelda = (p, c) => {
    if (c === 'devengado' && (p.devengado || 0) > (p.codificado || 0) + 0.005)
      return 'El devengado no puede superar el codificado.';
    if (c === 'pagado' && (p.pagado || 0) > (p.devengado || 0) + 0.005)
      return 'El pagado no puede superar el devengado.';
    return null;
  };
  const erroresProyectos = sigadProyectos.flatMap((p) => {
    const id = p.codigoSENPLADES || p.nombreProyecto || 'Proyecto sin código';
    const e = [];
    if ((p.devengado || 0) > (p.codificado || 0) + 0.005)
      e.push(`${id}: el devengado (${fmtUSD(p.devengado)}) supera el codificado (${fmtUSD(p.codificado)}).`);
    if ((p.pagado || 0) > (p.devengado || 0) + 0.005)
      e.push(`${id}: el pagado (${fmtUSD(p.pagado)}) supera el devengado (${fmtUSD(p.devengado)}).`);
    return e;
  });

  return (
    <div>
      <SectionTitle
        titulo="Anexo D — Consistencia con SIGAD"
        articulo="Art. 15-16 Acuerdo MEF · naturaleza 7 (grupos 73+75+77)"
      >
        <div className="flex gap-2">
          <button className="btn-primary" onClick={addProyectoSIGAD}>
            + Agregar proyecto
          </button>
          <button
            className="btn-secondary"
            onClick={() => exportarAnexo('D', results, config, { sigadProyectos })}
          >
            Exportar Anexo D
          </button>
        </div>
      </SectionTitle>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <Badge tono={obligatorio ? 'rojo' : 'gris'}>
          {obligatorio ? 'OBLIGATORIO en este corte' : 'Opcional en este corte'}
        </Badge>
        <span className="text-slate-500">
          {obligatorio
            ? 'Anexos D y E son obligatorios para el tercer y cuarto trimestre (Art. 12 Acuerdo MEF).'
            : 'Anexo D opcional para el primer y segundo trimestre.'}
        </span>
      </div>

      <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
        <p>
          <strong>¿Para qué sirve?</strong> Este anexo contrasta el gasto computable de{' '}
          <strong>naturaleza 7</strong> (grupos 73, 75 y 77) con los proyectos de inversión
          registrados en SIGAD. La consistencia se cumple cuando el total devengado de los
          proyectos es <strong>igual o mayor</strong> al gasto de naturaleza 7 (Art. 16 Acuerdo MEF).
        </p>
        <p className="mt-1 text-xs text-sky-800">
          Registre cada proyecto de inversión con su monto codificado y devengado. Al agregar una
          fila nueva, complete sus montos: una fila vacía cuenta como $0,00 y hará que la regla
          aparezca temporalmente como inconsistente.
        </p>
      </div>

      {sigadProyectos.length === 0 ? (
        <VacioHint>
          No hay proyectos SIGAD registrados. Agregue proyectos para validar la
          consistencia del gasto de naturaleza 7.
        </VacioHint>
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="th">Código SENPLADES</th>
                <th className="th">Nombre del Proyecto</th>
                <th className="th text-right">Codificado</th>
                <th className="th text-right">Devengado</th>
                <th className="th text-right">Pagado</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sigadProyectos.map((p) => (
                <tr key={p.id}>
                  <td className="td">
                    <input
                      className="input w-32"
                      value={p.codigoSENPLADES}
                      onChange={(e) =>
                        updateProyectoSIGAD(p.id, 'codigoSENPLADES', e.target.value)
                      }
                    />
                  </td>
                  <td className="td">
                    <input
                      className="input min-w-[220px]"
                      value={p.nombreProyecto}
                      onChange={(e) =>
                        updateProyectoSIGAD(p.id, 'nombreProyecto', e.target.value)
                      }
                    />
                  </td>
                  {['codificado', 'devengado', 'pagado'].map((c) => {
                    const err = errorCelda(p, c);
                    return (
                      <td key={c} className="td text-right">
                        <NumberInput
                          className={`input w-28 text-right ${
                            err ? 'border-rose-500 bg-rose-50 text-rose-700' : ''
                          }`}
                          value={p[c]}
                          onChange={(n) => updateProyectoSIGAD(p.id, c, n)}
                          title={err || undefined}
                        />
                      </td>
                    );
                  })}
                  <td className="td">
                    <button
                      className="btn-ghost text-rose-600"
                      onClick={() => removeProyectoSIGAD(p.id)}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold">
                <td className="td">TOTAL</td>
                <td className="td"></td>
                <td className="td text-right">{fmtUSD(s.totalSIGAD.codificado)}</td>
                <td className="td text-right">{fmtUSD(s.totalSIGAD.devengado)}</td>
                <td className="td text-right">{fmtUSD(s.totalSIGAD.pagado)}</td>
                <td className="td"></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Errores de coherencia presupuestaria de los proyectos */}
      {erroresProyectos.length > 0 && (
        <div className="mt-3 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
          <div className="font-semibold">
            Errores de coherencia en los proyectos ({erroresProyectos.length})
          </div>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
            {erroresProyectos.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs">
            Regla presupuestaria: <strong>codificado ≥ devengado ≥ pagado</strong>. No se puede
            devengar más de lo codificado ni pagar más de lo devengado. Corrija los valores
            resaltados en rojo.
          </p>
        </div>
      )}

      {/* Validación de consistencia (Art. 16) */}
      <div
        className={`mt-4 rounded-lg border p-4 ${
          s.valido
            ? 'border-emerald-200 bg-emerald-50'
            : 'border-rose-300 bg-rose-50'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">
            Regla de consistencia (Art. 16 Acuerdo MEF)
          </span>
          <Badge tono={s.valido ? 'verde' : 'rojo'}>
            {s.valido ? 'CONSISTENTE' : 'INCONSISTENTE'}
          </Badge>
        </div>
        {/* Comparación en todo el ciclo presupuestario (Art. 16) */}
        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="th text-left">Fase</th>
                <th className="th text-right">Naturaleza 7 (cédula)</th>
                <th className="th text-right">Proyectos SIGAD</th>
                <th className="th text-right">Exceso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {['codificado', 'devengado', 'pagado'].map((f) => {
                const ex = s.excesoPorFase?.[f] || 0;
                return (
                  <tr key={f}>
                    <td className="td capitalize">{f}</td>
                    <td className="td text-right">{fmtUSD(s.naturaleza7?.[f] || 0)}</td>
                    <td className="td text-right">{fmtUSD(s.totalSIGAD[f] || 0)}</td>
                    <td
                      className={`td text-right ${ex > 0.005 ? 'font-semibold text-rose-700' : 'text-slate-400'}`}
                    >
                      {fmtUSD(ex)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {s.valido ? (
          s.hayDatos && (
            <p className="mt-2 text-xs text-emerald-700">
              El gasto computable de naturaleza 7 (grupos 73, 75 y 77) de la cédula no supera el
              total de proyectos SIGAD en ninguna fase del ciclo. Cumple el Art. 16.
            </p>
          )
        ) : (
          <div className="mt-2 space-y-1.5 text-sm text-rose-700">
            <p>
              <strong>¿Qué significa?</strong> El gasto de inversión de naturaleza 7 (grupos 73, 75 y
              77) de la cédula supera el monto agregado de los proyectos SIGAD en:{' '}
              <strong>
                {(s.fasesExceso || [])
                  .map((f) => `${f} (${fmtUSD(s.excesoPorFase[f])})`)
                  .join(', ')}
              </strong>
              . El Art. 16 exige que ese gasto no exceda los proyectos de inversión en SIGAD en
              ninguna fase del ciclo presupuestario.
            </p>
            {s.totalSIGAD.devengado === 0 ? (
              <p>
                <strong>Por qué cambió al agregar un proyecto:</strong> la(s) fila(s) recién
                agregada(s) aún no tienen montos, por lo que el total SIGAD es $0,00. Complete el{' '}
                <em>codificado</em>, <em>devengado</em> y <em>pagado</em> de cada proyecto.
              </p>
            ) : (
              <p>
                <strong>Cómo resolverlo:</strong> registre los proyectos de inversión faltantes o
                ajuste sus montos para que el total de SIGAD sea igual o mayor al gasto de naturaleza
                7 de la cédula en cada fase.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Explicación del cumplimiento de los Art. 15 y 16 según los resultados */}
      <div
        className={`mt-4 rounded-lg border p-4 text-xs ${
          !s.hayDatos
            ? 'border-slate-300 bg-slate-50 text-slate-600'
            : s.valido
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-rose-300 bg-rose-50 text-rose-900'
        }`}
      >
        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">
          Explicación del cumplimiento — Art. 15 y 16 del Acuerdo MEF-MEF-2026-0012-A
        </div>
        <p>
          <strong>Art. 15:</strong> este anexo contrasta el gasto computable de{' '}
          <strong>naturaleza 7</strong> (grupos 73, 75 y 77) de la cédula con los proyectos de
          inversión del <strong>SIGAD</strong>. <strong>Art. 16:</strong> ese gasto no puede exceder
          el monto agregado de los proyectos del SIGAD en ninguna fase del ciclo.
        </p>
        <p className="mt-1.5">
          {!s.hayDatos ? (
            <>
              <strong>Resultado:</strong> aún no se registran proyectos SIGAD. El gasto de naturaleza
              7 devengado de la cédula es <strong>{fmtUSD(s.naturaleza7?.devengado ?? s.naturaleza7Dev)}</strong>;
              registre los proyectos de inversión para validar la consistencia exigida por el Art. 16.
            </>
          ) : s.valido ? (
            <>
              <strong>Resultado: CONSISTENTE.</strong> El gasto de naturaleza 7 devengado (
              {fmtUSD(s.naturaleza7?.devengado ?? s.naturaleza7Dev)}) no supera el total devengado de
              los proyectos SIGAD ({fmtUSD(s.totalSIGAD.devengado)}); por lo tanto, se{' '}
              <strong>cumple el Art. 16</strong> en todas las fases del ciclo.
            </>
          ) : (
            <>
              <strong>Resultado: INCONSISTENTE.</strong> El gasto de naturaleza 7 supera el monto
              agregado de los proyectos SIGAD en:{' '}
              <strong>
                {(s.fasesExceso || [])
                  .map((f) => `${f} (${fmtUSD(s.excesoPorFase[f])})`)
                  .join(', ')}
              </strong>
              . Se <strong>incumple el Art. 16</strong>; registre o ajuste los proyectos de inversión
              hasta que el total SIGAD sea ≥ al gasto de naturaleza 7 en cada fase.
            </>
          )}
        </p>
      </div>
    </div>
  );
}
