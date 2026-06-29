import React from 'react';
import { SectionTitle } from '../components/ui.jsx';

// Firmas de responsabilidad exigidas por la normativa RAMP.
// Estos datos se incorporan a los anexos exportados (Excel / PDF / impresión).
// Las firmas de las entidades receptoras (Art. 18) se manejan en el Anexo E.
const ROLES = [
  {
    rol: 'financiera',
    titulo: 'Máxima Autoridad Financiera del GAD',
    base: 'Certifica la integridad, consistencia y veracidad de la información — Art. 6 Acuerdo MEF-MEF-2026-0012-A',
    cargoPlaceholder: 'Ej. Director/a Financiero/a',
  },
  {
    rol: 'ejecutiva',
    titulo: 'Máxima Autoridad Ejecutiva del GAD',
    base: 'Certifica la integridad técnica y veracidad de la información — Art. 198.3 lit. d) COOTAD',
    cargoPlaceholder: 'Ej. Alcalde / Alcaldesa / Prefecto / Prefecta',
  },
];

// Tarjeta de una firma. Definida a nivel de módulo (NO dentro de Firmas) para que
// React no la remonte en cada render (si se define en línea, el input pierde el foco).
function Campo({ rol, titulo, base, cargoPlaceholder, firmas, updateFirma }) {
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
        <div>
          <label className="label">Cargo</label>
          <input
            className="input"
            value={firmas[rol]?.cargo || ''}
            onChange={(e) => updateFirma(rol, 'cargo', e.target.value)}
            placeholder={cargoPlaceholder}
          />
        </div>
      </div>
    </div>
  );
}

export default function Firmas({ presupuesto }) {
  const { firmas, updateFirma } = presupuesto;

  return (
    <div>
      <SectionTitle
        titulo="Firmas de Responsabilidad"
        articulo="Art. 198.3 lit. d) COOTAD · Art. 6 Acuerdo MEF-MEF-2026-0012-A"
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
          <Campo key={r.rol} {...r} firmas={firmas} updateFirma={updateFirma} />
        ))}
      </div>

      <p className="mt-4 max-w-3xl text-xs text-slate-500">
        Las firmas de la certificación del <strong>Art. 18</strong> (máxima autoridad financiera de
        cada entidad receptora) se generan en el <strong>Anexo E</strong>, una por cada entidad
        receptora registrada.
      </p>
    </div>
  );
}
