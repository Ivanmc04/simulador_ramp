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
            ? 'Anexo D obligatorio para el tercer y cuarto trimestre (Art. 12 Acuerdo MEF).'
            : 'Anexo D opcional para el primer y segundo trimestre.'}
        </span>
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
                  {['codificado', 'devengado', 'pagado'].map((c) => (
                    <td key={c} className="td text-right">
                      <NumberInput
                        className="input w-28 text-right"
                        value={p[c]}
                        onChange={(n) => updateProyectoSIGAD(p.id, c, n)}
                      />
                    </td>
                  ))}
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
        <div className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
          <div>
            <div className="text-xs text-slate-500">Gasto computable naturaleza 7 (dev.)</div>
            <div className="font-semibold">{fmtUSD(s.naturaleza7Dev)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Total proyectos SIGAD (dev.)</div>
            <div className="font-semibold">{fmtUSD(s.totalSIGAD.devengado)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Exceso</div>
            <div className={`font-semibold ${s.exceso > 0 ? 'text-rose-700' : ''}`}>
              {fmtUSD(s.exceso)}
            </div>
          </div>
        </div>
        {!s.valido && (
          <p className="mt-2 text-sm text-rose-700">{s.mensaje}</p>
        )}
      </div>
    </div>
  );
}
