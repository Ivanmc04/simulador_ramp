import React from 'react';
import { SectionTitle } from '../components/ui.jsx';

// Firmas de responsabilidad exigidas por la normativa RAMP.
// Estos datos se incorporan a los anexos exportados (Excel / PDF / impresión).
// Cuando el Anexo E está habilitado (Grupo 88), aquí se llenan también los
// nombres de la máxima autoridad financiera de cada entidad receptora (Art. 18).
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
function Campo({ titulo, base, cargoPlaceholder, nombre, cargo, onNombre, onCargo }) {
  return (
    <div className="card p-4">
      <div className="text-sm font-semibold text-ramp-900">{titulo}</div>
      {base && <p className="mt-0.5 text-xs text-slate-500">{base}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Nombres y apellidos</label>
          <input
            className="input"
            value={nombre || ''}
            onChange={(e) => onNombre(e.target.value)}
            placeholder="Ej. Eco. Juan Carlos Gómez"
          />
        </div>
        <div>
          <label className="label">Cargo</label>
          <input
            className="input"
            value={cargo || ''}
            onChange={(e) => onCargo(e.target.value)}
            placeholder={cargoPlaceholder}
          />
        </div>
      </div>
    </div>
  );
}

export default function Firmas({ presupuesto, results }) {
  const { firmas, updateFirma, firmasReceptoras, updateFirmaReceptora, transferencias88, config } =
    presupuesto;
  // El texto de la declaración se ata al nombre del GAD de la Configuración
  // (misma regla que los exportables): "del GAD …" / "del Gobierno …" / "de …".
  const nombreGAD = (config?.nombreGAD || '').trim();
  const entidadCert = nombreGAD
    ? /^(gad|gobierno)/i.test(nombreGAD)
      ? `del ${nombreGAD}`
      : `de ${nombreGAD}`
    : 'del Gobierno Autónomo Descentralizado';
  // Entidades receptoras distintas registradas en el Anexo E (Art. 18).
  const entidades = [
    ...new Set(transferencias88.map((t) => (t.entidadReceptora || '').trim()).filter(Boolean)),
  ];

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
          Quienes suscribimos, en calidad de máximas autoridades financiera y ejecutiva{' '}
          <strong>{entidadCert}</strong>, en ejercicio de nuestras competencias y bajo nuestra
          exclusiva responsabilidad, <strong>DECLARAMOS Y CERTIFICAMOS</strong> que la información
          contenida en el presente documento y en sus anexos es{' '}
          <strong>ÍNTEGRA, CONSISTENTE Y VERAZ</strong>; que guarda plena correspondencia con las
          cédulas presupuestarias y con los registros de los sistemas de administración financiera
          institucionales; y que ha sido elaborada de conformidad con los artículos 198.1 al 198.6
          del COOTAD, el Decreto Ejecutivo N.º 392 y el Acuerdo Ministerial N.º
          MEF-MEF-2026-0012-A, para los fines de reporte, seguimiento y verificación del
          cumplimiento de la Regla de Asignación Mínima Prioritaria ante el Ministerio de Economía
          y Finanzas.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {ROLES.map((r) => (
          <Campo
            key={r.rol}
            titulo={r.titulo}
            base={r.base}
            cargoPlaceholder={r.cargoPlaceholder}
            nombre={firmas[r.rol]?.nombre}
            cargo={firmas[r.rol]?.cargo}
            onNombre={(v) => updateFirma(r.rol, 'nombre', v)}
            onCargo={(v) => updateFirma(r.rol, 'cargo', v)}
          />
        ))}
      </div>

      {/* Firmas de las entidades receptoras (Art. 18) — sólo si hay Grupo 88 */}
      {results?.tieneGrupo88 && (
        <div className="mt-6">
          <h3 className="mb-1 text-sm font-semibold text-slate-700">
            Firmas de las entidades receptoras (Art. 18)
          </h3>
          <p className="mb-3 max-w-3xl text-xs text-slate-500">
            Una firma por cada entidad receptora registrada en el Anexo E. Estos nombres se
            incorporan a la certificación del Anexo E exportado.
          </p>
          {entidades.length === 0 ? (
            <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
              Registre la <strong>entidad receptora</strong> en el Anexo E para habilitar su firma.
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {entidades.map((ent) => (
                <Campo
                  key={ent}
                  titulo={ent}
                  base="Máxima autoridad financiera de la entidad receptora — Art. 18 Acuerdo MEF-MEF-2026-0012-A"
                  cargoPlaceholder="Ej. Gerente Financiero/a"
                  nombre={firmasReceptoras[ent]?.nombre}
                  cargo={firmasReceptoras[ent]?.cargo}
                  onNombre={(v) => updateFirmaReceptora(ent, 'nombre', v)}
                  onCargo={(v) => updateFirmaReceptora(ent, 'cargo', v)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
