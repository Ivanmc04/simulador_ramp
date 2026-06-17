import React from 'react';
import { SectionTitle, Badge, VacioHint, NumberInput } from '../components/ui.jsx';
import { fmtUSD } from '../utils/formato.js';
import { exportarAnexo } from '../utils/exportar.js';

// Art. 18 Acuerdo MEF: se exige UNA sola certificación adicional, que debe
// reunir la totalidad de las siguientes especificaciones para ser válida.
const REQUISITOS_CERT = [
  'Suscrita por la máxima autoridad financiera del GAD y por la máxima autoridad financiera de la entidad receptora.',
  'Consta el monto efectivamente devengado por la entidad receptora con cargo a los recursos transferidos.',
  'Especifica su aplicación en proyectos de inversión o en adquisición, mantenimiento, reposición o mejora de bienes y activos de capital.',
];

const TXT = ['itemPresupuestario', 'entidadReceptora', 'finalidad'];

// Anexo E — Desagregación de Transferencias o Donaciones de Capital (Grupo 88).
// Art. 17-18 Acuerdo MEF. Si la certificación única no es válida, el Grupo 88
// no se computa para el cumplimiento de la regla.
export default function AnexoE({ results, config, presupuesto }) {
  const {
    transferencias88,
    addTransferencia88,
    updateTransferencia88,
    removeTransferencia88,
    cert88,
    toggleCert88,
  } = presupuesto;

  if (!results.tieneGrupo88)
    return (
      <>
        <SectionTitle titulo="Anexo E — Transferencias Grupo 88" articulo="Art. 17-18 Acuerdo MEF" />
        <VacioHint>
          No se registran partidas del Grupo 88. El Anexo E sólo es requerido cuando
          existen transferencias o donaciones de capital.
        </VacioHint>
      </>
    );

  return (
    <div>
      <SectionTitle
        titulo="Anexo E — Transferencias o Donaciones de Capital (Grupo 88)"
        articulo="Art. 17-18 Acuerdo MEF"
      >
        <div className="flex gap-2">
          <button className="btn-primary" onClick={addTransferencia88}>
            + Agregar transferencia
          </button>
          <button
            className="btn-secondary"
            onClick={() =>
              exportarAnexo('E', results, config, { transferencias88, cert88 })
            }
          >
            Exportar Anexo E
          </button>
        </div>
      </SectionTitle>

      {transferencias88.length === 0 ? (
        <VacioHint>
          Desagregue por entidad receptora las transferencias del Grupo 88 registradas en
          el Anexo B ({fmtUSD(results.grupo88.devengado)} devengado).
        </VacioHint>
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="th">Ítem</th>
                <th className="th">Entidad Receptora</th>
                <th className="th">Finalidad</th>
                <th className="th text-right">Inicial</th>
                <th className="th text-right">Reformas</th>
                <th className="th text-right">Codificado</th>
                <th className="th text-right">Devengado</th>
                <th className="th text-right">Pagado</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transferencias88.map((t) => (
                <tr key={t.id}>
                  {TXT.map((c, idx) => (
                    <td key={c} className="td">
                      <input
                        className={`input ${idx === 0 ? 'w-24' : 'min-w-[160px]'}`}
                        value={t[c]}
                        onChange={(e) => updateTransferencia88(t.id, c, e.target.value)}
                      />
                    </td>
                  ))}
                  {['inicial', 'reformas', 'codificado', 'devengado', 'pagado'].map((c) => (
                    <td key={c} className="td text-right">
                      <NumberInput
                        className="input w-24 text-right"
                        value={t[c]}
                        onChange={(n) => updateTransferencia88(t.id, c, n)}
                      />
                    </td>
                  ))}
                  <td className="td">
                    <button
                      className="btn-ghost text-rose-600"
                      onClick={() => removeTransferencia88(t.id)}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Certificación única (Art. 18) */}
      <div className="mt-4 card p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-700">
            Certificación adicional obligatoria (Art. 18 Acuerdo MEF)
          </h3>
          <Badge tono={results.grupo88Computable ? 'verde' : 'rojo'}>
            {results.grupo88Computable ? 'Grupo 88 SE COMPUTA' : 'Grupo 88 NO SE COMPUTA'}
          </Badge>
        </div>

        <p className="text-sm text-slate-600">
          El Art. 18 exige <strong>una sola certificación</strong> adicional, que para ser
          válida debe reunir <strong>la totalidad</strong> de las siguientes especificaciones:
        </p>
        <ul className="mt-2 space-y-1">
          {REQUISITOS_CERT.map((r, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
              <span className="mt-0.5 text-ramp-600">•</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>

        <label
          className={`mt-3 flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${
            cert88 ? 'border-emerald-300 bg-emerald-50' : 'border-slate-300 bg-slate-50'
          }`}
        >
          <input
            type="checkbox"
            className="mt-0.5"
            checked={!!cert88}
            onChange={toggleCert88}
          />
          <span>
            Declaro que la <strong>certificación única</strong> se adjunta debidamente
            suscrita y reúne la totalidad de las especificaciones del Art. 18. (De lo
            contrario no es válida y el Grupo 88 no se computa.)
          </span>
        </label>

        <p className="mt-2 text-xs text-slate-500">
          Los firmantes (máxima autoridad financiera del GAD y de la entidad receptora) se
          registran en el módulo <strong>“Firmas”</strong>.
        </p>

        {!results.grupo88Computable && (
          <p className="mt-2 text-xs text-rose-700">
            Mientras la certificación única no conste como válida, el monto del Grupo 88 (
            {fmtUSD(results.grupo88.devengado)} devengado) se excluye del numerador
            (Art. 18: las certificaciones que no incluyen la totalidad de las
            especificaciones no se consideran válidas).
          </p>
        )}
      </div>
    </div>
  );
}
