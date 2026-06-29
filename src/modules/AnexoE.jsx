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

// Aplicaciones admitidas por el Art. 18 para los recursos transferidos.
const APLICACIONES = [
  'Proyectos de inversión',
  'Adquisición de bienes y activos de capital',
  'Mantenimiento de bienes y activos de capital',
  'Reposición de bienes y activos de capital',
  'Mejora de bienes y activos de capital',
];

const TXT = ['itemPresupuestario', 'entidadReceptora', 'finalidad'];

// Anexo E — Desagregación de Transferencias o Donaciones de Capital (Grupo 88).
// Art. 17-18 Acuerdo MEF. Si la certificación única no es válida, el Grupo 88
// no se computa para el cumplimiento de la regla.
const FASES_CICLO = [
  ['inicial', 'Asignación Inicial'],
  ['reformas', 'Reformas'],
  ['codificado', 'Codificado'],
  ['devengado', 'Devengado'],
  ['pagado', 'Pagado'],
];

export default function AnexoE({ results, config, presupuesto }) {
  const {
    transferencias88,
    addTransferencia88,
    updateTransferencia88,
    removeTransferencia88,
    cert88,
    toggleCert88,
    firmas,
    updateFirma,
    firmasReceptoras,
    updateFirmaReceptora,
  } = presupuesto;

  const totalDevengadoReceptora = transferencias88.reduce(
    (s, t) => s + (t.devengadoReceptora || 0),
    0
  );
  const sinAplicacion = transferencias88.filter((t) => !t.aplicacion).length;
  // Entidades receptoras distintas (para una firma por cada una — Art. 18).
  const entidades = [
    ...new Set(transferencias88.map((t) => (t.entidadReceptora || '').trim()).filter(Boolean)),
  ];
  // Aplicaciones distintas declaradas (para el texto de certificación).
  const aplicaciones = [...new Set(transferencias88.map((t) => t.aplicacion).filter(Boolean))];

  // Coherencia presupuestaria de cada transferencia en todo el ciclo:
  // codificado ≥ devengado ≥ pagado.
  const errorCeldaE = (t, c) => {
    if (c === 'devengado' && (t.devengado || 0) > (t.codificado || 0) + 0.005)
      return 'El devengado no puede superar el codificado.';
    if (c === 'pagado' && (t.pagado || 0) > (t.devengado || 0) + 0.005)
      return 'El pagado no puede superar el devengado.';
    if (c === 'devengadoReceptora' && (t.devengadoReceptora || 0) > (t.devengado || 0) + 0.005)
      return 'El devengado de la entidad receptora no puede superar lo transferido por el GAD (devengado).';
    return null;
  };
  const erroresCoherencia = transferencias88.flatMap((t) => {
    const id = t.itemPresupuestario || t.entidadReceptora || 'Transferencia sin identificar';
    const e = [];
    if ((t.devengado || 0) > (t.codificado || 0) + 0.005)
      e.push(`${id}: el devengado supera el codificado.`);
    if ((t.pagado || 0) > (t.devengado || 0) + 0.005)
      e.push(`${id}: el pagado supera el devengado.`);
    if ((t.devengadoReceptora || 0) > (t.devengado || 0) + 0.005)
      e.push(`${id}: el devengado de la entidad receptora supera lo transferido por el GAD.`);
    return e;
  });
  const ETIQ_FASE = {
    inicial: 'inicial',
    reformas: 'reformas',
    codificado: 'codificado',
    devengado: 'devengado',
    pagado: 'pagado',
  };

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
              exportarAnexo('E', results, config, {
                transferencias88,
                cert88,
                firmas,
                firmasReceptoras,
              })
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
                <th className="th text-right">Devengado receptora<div className="text-[9px] font-normal normal-case text-slate-400">Art. 18</div></th>
                <th className="th">Aplicación de los recursos<div className="text-[9px] font-normal normal-case text-slate-400">Art. 18</div></th>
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
                  {['inicial', 'reformas', 'codificado', 'devengado', 'pagado'].map((c) => {
                    const err = errorCeldaE(t, c);
                    return (
                      <td key={c} className="td text-right">
                        <NumberInput
                          className={`input w-24 text-right ${
                            err ? 'border-rose-500 bg-rose-50 text-rose-700' : ''
                          }`}
                          value={t[c]}
                          onChange={(n) => updateTransferencia88(t.id, c, n)}
                          title={err || undefined}
                        />
                      </td>
                    );
                  })}
                  <td className="td text-right">
                    {(() => {
                      const errRec = errorCeldaE(t, 'devengadoReceptora');
                      return (
                        <NumberInput
                          className={`input w-24 text-right ${
                            errRec ? 'border-rose-500 bg-rose-50 text-rose-700' : ''
                          }`}
                          value={t.devengadoReceptora}
                          onChange={(n) => updateTransferencia88(t.id, 'devengadoReceptora', n)}
                          title={
                            errRec ||
                            'Monto efectivamente devengado por la entidad receptora con cargo a los recursos transferidos (Art. 18)'
                          }
                        />
                      );
                    })()}
                  </td>
                  <td className="td">
                    <select
                      className={`input w-48 ${
                        !t.aplicacion ? 'border-amber-400 bg-amber-50 text-amber-800' : ''
                      }`}
                      value={t.aplicacion}
                      onChange={(e) => updateTransferencia88(t.id, 'aplicacion', e.target.value)}
                      title="Aplicación de los recursos transferidos (Art. 18)"
                    >
                      <option value="">— Especificar (Art. 18) —</option>
                      {APLICACIONES.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </td>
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

      {/* Errores de coherencia presupuestaria (codificado ≥ devengado ≥ pagado) */}
      {erroresCoherencia.length > 0 && (
        <div className="mt-3 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
          <div className="font-semibold">
            Errores de coherencia en el ciclo presupuestario ({erroresCoherencia.length})
          </div>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
            {erroresCoherencia.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs">
            Regla presupuestaria en todo el ciclo: <strong>codificado ≥ devengado ≥ pagado</strong>.
            No se puede devengar más de lo codificado ni pagar más de lo devengado. Corrija los
            valores resaltados en rojo.
          </p>
        </div>
      )}

      {/* Validación de consistencia con la cédula presupuestaria (Grupo 88) */}
      {transferencias88.length > 0 && (
        <div
          className={`mt-4 rounded-lg border p-4 ${
            results.consistente88
              ? 'border-emerald-200 bg-emerald-50'
              : 'border-rose-300 bg-rose-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">
              Consistencia con la cédula presupuestaria (Grupo 88)
            </span>
            <Badge tono={results.consistente88 ? 'verde' : 'rojo'}>
              {results.consistente88 ? 'CONSISTENTE' : 'INCONSISTENTE'}
            </Badge>
          </div>
          {/* Cuadro comparativo por fase del ciclo presupuestario (como Anexo D) */}
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="th text-left">Fase del ciclo</th>
                  <th className="th text-right">Grupo 88 (cédula)</th>
                  <th className="th text-right">Anexo E (desagregado)</th>
                  <th className="th text-right">Diferencia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {FASES_CICLO.map(([f, label]) => {
                  const ced = results.grupo88[f] || 0;
                  const des = results.grupo88Desg[f] || 0;
                  const dif = des - ced;
                  return (
                    <tr key={f}>
                      <td className="td">{label}</td>
                      <td className="td text-right tabular-nums">{fmtUSD(ced)}</td>
                      <td className="td text-right tabular-nums">{fmtUSD(des)}</td>
                      <td
                        className={`td text-right tabular-nums ${
                          dif > 0.005 ? 'font-semibold text-rose-700' : 'text-slate-400'
                        }`}
                      >
                        {fmtUSD(dif)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            La <strong>diferencia</strong> es el desagregado del Anexo E menos el Grupo 88 de la
            cédula. Un valor positivo (en rojo) indica que el detalle supera lo reportado en la
            cédula en esa fase, lo cual es inconsistente.
          </p>
          {!results.consistente88 && (
            <p className="mt-2 text-sm text-rose-700">
              El detalle del Anexo E supera el Grupo 88 de la cédula en:{' '}
              {(results.fasesExceso || []).map((f, i) => (
                <span key={f}>
                  {i > 0 ? ', ' : ''}
                  {ETIQ_FASE[f]} ({fmtUSD(results.exceso88[f])})
                </span>
              ))}
              . La desagregación por entidad receptora no puede ser mayor a lo reportado en la
              cédula presupuestaria en ninguna fase del ciclo; ajuste los montos.
            </p>
          )}
        </div>
      )}

      {/* Certificación adicional (Art. 18) */}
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
          El Art. 18 exige una <strong>certificación adicional</strong> que debe contener las
          siguientes especificaciones:
        </p>
        <ul className="mt-2 space-y-1">
          {REQUISITOS_CERT.map((r, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
              <span className="mt-0.5 text-ramp-600">•</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>

        {/* Verificación de que el formato porta el contenido del Art. 18 */}
        <div
          className={`mt-3 rounded-lg border p-3 text-sm ${
            results.cert88Datos
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-300 bg-amber-50 text-amber-800'
          }`}
        >
          {results.cert88Datos ? (
            <span>
              ✓ Cada transferencia especifica la <strong>aplicación</strong> de los recursos. El
              Anexo E porta el contenido exigido por el Art. 18; total devengado por las entidades
              receptoras: <strong>{fmtUSD(totalDevengadoReceptora)}</strong>.
            </span>
          ) : transferencias88.length === 0 ? (
            <span>
              ⚠ Aún no se desagregan las transferencias del Grupo 88. Agréguelas y especifique en
              cada una la <strong>aplicación de los recursos</strong> (Art. 18); de lo contrario la
              certificación no es válida y el Grupo 88 no se computa.
            </span>
          ) : (
            <span>
              ⚠ Falta especificar la <strong>aplicación de los recursos</strong> (Art. 18) en{' '}
              {sinAplicacion} transferencia(s). Sin esa especificación la certificación no es válida
              y el Grupo 88 no se computa, aunque marque la casilla.
            </span>
          )}
        </div>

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
            Declaro que la <strong>certificación adicional</strong> del Art. 18 se encuentra
            debidamente suscrita por ambas máximas autoridades financieras (GAD y entidad
            receptora) y se adjunta al anexo.
          </span>
        </label>

        <p className="mt-2 text-xs text-slate-500">
          El texto de la certificación y las firmas constan a continuación, en este mismo
          formulario.
        </p>

        {!results.grupo88Computable && (
          <p className="mt-2 text-xs text-rose-700">
            Mientras la certificación no conste como válida, el monto del Grupo 88 (
            {fmtUSD(results.grupo88.devengado)} devengado) se excluye del numerador
            (Art. 18: las certificaciones que no incluyen la totalidad de las
            especificaciones no se consideran válidas).
          </p>
        )}
      </div>

      {/* Texto de certificación del Art. 18 + firmas (en el mismo formulario) */}
      <div className="mt-4 card p-4">
        <h3 className="text-sm font-semibold text-slate-700">
          Certificación del Art. 18 — Acuerdo MEF-MEF-2026-0012-A
        </h3>
        <p className="mt-2 rounded-lg border border-ramp-200 bg-ramp-50 p-3 text-sm leading-relaxed text-slate-700">
          En cumplimiento del <strong>Art. 18 del Acuerdo MEF-MEF-2026-0012-A</strong>, la máxima
          autoridad financiera del Gobierno Autónomo Descentralizado{' '}
          <strong>{config.nombreGAD || '—'}</strong> y la máxima autoridad financiera de{' '}
          {entidades.length === 1 ? 'la entidad receptora' : 'cada entidad receptora'}{' '}
          <strong>CERTIFICAN</strong> que el monto efectivamente devengado por{' '}
          {entidades.length <= 1 ? 'la entidad receptora' : 'las entidades receptoras'} con cargo a
          los recursos transferidos del Grupo 88 asciende a{' '}
          <strong>{fmtUSD(totalDevengadoReceptora)}</strong>, aplicado en{' '}
          <strong>
            {aplicaciones.length
              ? aplicaciones.join('; ').toLowerCase()
              : '(especifique la aplicación de los recursos en la tabla)'}
          </strong>
          . Las certificaciones que no incluyan la totalidad de las especificaciones requeridas no
          serán consideradas válidas y, en consecuencia, no serán tomadas en cuenta para efectos del
          cómputo del cumplimiento.
        </p>

        <h4 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Firmas de la certificación ({1 + entidades.length})
        </h4>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {/* Máxima autoridad financiera del GAD */}
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-xs font-semibold text-ramp-900">
              Máxima Autoridad Financiera del GAD
            </div>
            <div className="mt-2 grid gap-2">
              <input
                className="input"
                placeholder="Nombres y apellidos"
                value={firmas.financiera?.nombre || ''}
                onChange={(e) => updateFirma('financiera', 'nombre', e.target.value)}
              />
              <input
                className="input"
                placeholder="Cargo"
                value={firmas.financiera?.cargo || ''}
                onChange={(e) => updateFirma('financiera', 'cargo', e.target.value)}
              />
            </div>
          </div>
          {/* Una firma por cada entidad receptora (Art. 18) */}
          {entidades.map((ent) => (
            <div key={ent} className="rounded-lg border border-slate-200 p-3">
              <div className="text-xs font-semibold text-ramp-900">
                Máx. Autoridad Financiera — {ent}
              </div>
              <div className="mt-2 grid gap-2">
                <input
                  className="input"
                  placeholder="Nombres y apellidos"
                  value={firmasReceptoras[ent]?.nombre || ''}
                  onChange={(e) => updateFirmaReceptora(ent, 'nombre', e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Cargo"
                  value={firmasReceptoras[ent]?.cargo || ''}
                  onChange={(e) => updateFirmaReceptora(ent, 'cargo', e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>
        {entidades.length === 0 && (
          <p className="mt-2 text-xs text-amber-700">
            ⚠ Registre la <strong>entidad receptora</strong> en la tabla para habilitar su firma.
            El Art. 18 exige una firma por cada entidad receptora.
          </p>
        )}
      </div>
    </div>
  );
}
