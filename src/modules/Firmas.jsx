import React from 'react';
import { SectionTitle } from '../components/ui.jsx';
import { cargoEjecutivo, TIPOS_GAD } from '../constants/cortes.js';

// Firmas de responsabilidad exigidas por la normativa RAMP.
// Estos datos se incorporan a los anexos exportados (Excel / PDF / impresión).
const ROLES = [
  {
    rol: 'financiera',
    titulo: 'Máxima Autoridad Financiera del GAD',
    base: 'Certifica la integridad, consistencia y veracidad de la información — Art. 6 Acuerdo MEF-MEF-2026-0012-A',
    campoEntidad: false,
  },
  {
    rol: 'ejecutiva',
    titulo: 'Máxima Autoridad Ejecutiva del GAD',
    base: 'Certifica la integridad técnica y veracidad de la información — Art. 198.3 lit. d) COOTAD',
    campoEntidad: false,
    // El cargo (Alcalde/Alcaldesa o Prefecto/Prefecta) se deriva del tipo de GAD.
    generoControl: true,
  },
];

// Tarjeta de una firma. Definida a nivel de módulo (NO dentro de Firmas) para que
// React no la remonte en cada render: si se define en línea, el input pierde el
// foco con cada tecla.
function Campo({ rol, titulo, base, campoEntidad, generoControl, firmas, updateFirma, config, tipoLabel }) {
  const genero = firmas[rol]?.genero || 'M';
  const cargoDerivado = generoControl ? cargoEjecutivo(config.tipo, genero) : null;
  return (
    <div className="card p-4">
      <div className="text-sm font-semibold text-ramp-900">{titulo}</div>
      <p className="mt-0.5 text-xs text-slate-500">{base}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Nombres y apellidos</label>
          <input
            className="input"
            value={firmas[rol]?.nombre || ''}
            onChange={(e) => updateFirma(rol, 'nombre', e.target.value)}
            placeholder="Ej. Eco. Juan Carlos Gómez"
          />
        </div>

        {generoControl ? (
          <>
            <div>
              <label className="label">Género de la autoridad</label>
              <div className="flex gap-2">
                {[
                  ['M', 'Masculino'],
                  ['F', 'Femenino'],
                ].map(([g, l]) => (
                  <label
                    key={g}
                    className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-center text-sm ${
                      genero === g
                        ? 'border-ramp-600 bg-ramp-50 font-semibold text-ramp-700'
                        : 'border-slate-300 text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={`genero-${rol}`}
                      checked={genero === g}
                      onChange={() => updateFirma(rol, 'genero', g)}
                    />
                    {l}
                  </label>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Cargo</label>
              <input className="input bg-slate-50 font-medium" value={cargoDerivado} readOnly />
              <p className="mt-1 text-xs text-slate-400">
                Se ajusta automáticamente al tipo de GAD ({tipoLabel}
                {config.tipo === 'PROVINCIAL' ? ' → Prefecto / Prefecta' : ' → Alcalde / Alcaldesa'}
                ) y al género seleccionado.
              </p>
            </div>
          </>
        ) : (
          <div>
            <label className="label">Cargo</label>
            <input
              className="input"
              value={firmas[rol]?.cargo || ''}
              onChange={(e) => updateFirma(rol, 'cargo', e.target.value)}
              placeholder={campoEntidad ? 'Ej. Director/a Financiero/a' : ''}
            />
          </div>
        )}

        {campoEntidad && (
          <div className="sm:col-span-2">
            <label className="label">Entidad receptora</label>
            <input
              className="input"
              value={firmas[rol]?.entidad || ''}
              onChange={(e) => updateFirma(rol, 'entidad', e.target.value)}
              placeholder="Nombre de la entidad que recibe la transferencia"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default function Firmas({ presupuesto, results }) {
  const { firmas, updateFirma, config } = presupuesto;
  const tipoLabel = TIPOS_GAD.find((t) => t.id === config.tipo)?.label || 'Municipal';
  const props = { firmas, updateFirma, config, tipoLabel };

  return (
    <div>
      <SectionTitle
        titulo="Firmas de Responsabilidad"
        articulo="Art. 198.3 lit. d) COOTAD · Art. 6 y 18 Acuerdo MEF-MEF-2026-0012-A"
      />
      <p className="mb-4 max-w-3xl text-sm text-slate-600">
        La normativa exige que la información del anexo se respalde con la certificación de
        las autoridades competentes. Estos datos se incorporan al pie de los anexos
        exportados (Excel, PDF e impresión).
      </p>

      {/* Cláusula de certificación exigida por el Art. 6 (parte del formato) */}
      <div className="mb-4 max-w-3xl rounded-lg border border-ramp-200 bg-ramp-50 p-4 text-sm text-slate-700">
        <div className="text-xs font-semibold uppercase tracking-wide text-ramp-700">
          Declaración de certificación (Art. 6 Acuerdo MEF-MEF-2026-0012-A)
        </div>
        <p className="mt-1">
          Las autoridades que suscriben, en ejercicio de nuestras competencias y bajo nuestra
          responsabilidad, <strong>declaramos y certificamos</strong> que la información contenida
          en el presente anexo es <strong>íntegra, consistente y veraz</strong>, y guarda
          correspondencia con las cédulas presupuestarias y los registros de los sistemas
          financieros institucionales del Gobierno Autónomo Descentralizado.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {ROLES.map((r) => (
          <Campo key={r.rol} {...r} {...props} />
        ))}
      </div>

      {/* Firma adicional del Grupo 88 (entidad receptora) — Art. 18 */}
      {results.tieneGrupo88 && (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">
            Certificación adicional del Grupo 88 (Art. 18 Acuerdo MEF)
          </h3>
          <div className="grid gap-4 lg:grid-cols-2">
            <Campo
              rol="receptora88"
              titulo="Máxima Autoridad Financiera de la Entidad Receptora"
              base="Certifica el monto efectivamente devengado con cargo a los recursos transferidos (Art. 18)."
              campoEntidad
              {...props}
            />
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              El Art. 18 exige una certificación suscrita por ambas máximas autoridades
              financieras (GAD y entidad receptora). Confirme la certificación en el Anexo E.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
