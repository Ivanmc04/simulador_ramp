import React from 'react';

// Panel de marco normativo: consecuencias del (in)cumplimiento, plazos legales
// y obligaciones complementarias frecuentemente omitidas.

const fmtFechaCorta = (d) =>
  d
    ? new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: 'short', year: 'numeric' }).format(d)
    : '—';

function Plazo({ titulo, base, plazo }) {
  if (!plazo) return null;
  const vencido = plazo.dias < 0;
  const proximo = plazo.dias >= 0 && plazo.dias <= 10;
  const tono = vencido
    ? 'text-rose-700'
    : proximo
    ? 'text-amber-700'
    : 'text-slate-600';
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 last:border-0">
      <div>
        <div className="text-sm font-medium text-slate-700">{titulo}</div>
        <div className="text-xs text-slate-400">{base}</div>
      </div>
      <div className="text-right">
        <div className="text-sm font-semibold text-slate-800">{fmtFechaCorta(plazo.fecha)}</div>
        <div className={`text-xs ${tono}`}>
          {vencido ? `vencido hace ${Math.abs(plazo.dias)} d` : `en ${plazo.dias} días`}
        </div>
      </div>
    </div>
  );
}

export default function MarcoNormativo({ results, config }) {
  const c = results.consecuencia;
  const p = results.plazos;
  const esMunicipal = config.tipo === 'MUNICIPAL';

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Consecuencia sobre transferencias (Art. 192 COOTAD / Art. 271 CRE) */}
      <div
        className={`card p-5 ${
          c.cumple ? 'border-emerald-200' : 'border-rose-300 ring-1 ring-rose-200'
        }`}
      >
        <h3 className="text-sm font-semibold text-ramp-900">
          Consecuencia sobre las transferencias del PGE
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Art. 192 COOTAD · Art. 198.6 COOTAD · Art. 271 Constitución
        </p>
        {c.cumple ? (
          <p className="mt-3 text-sm text-emerald-800">
            Al cumplir la regla, el GAD conserva su participación del{' '}
            <strong>{c.permanenteActual}%</strong> de ingresos permanentes y{' '}
            <strong>{c.noPermanenteActual}%</strong> de no permanentes del Presupuesto
            General del Estado.
          </p>
        ) : (
          <div className="mt-3 text-sm text-rose-800">
            <p>
              Ante incumplimiento definitivo, el MEF aplicará los porcentajes del Art. 271
              de la Constitución e informará a la Contraloría (Art. 198.6). La
              participación se reduciría:
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-rose-50 p-2 text-center">
                <div className="text-xs text-rose-600">Ingresos permanentes</div>
                <div className="font-bold">
                  {c.permanenteActual}% → {c.permanenteReducido}%
                </div>
              </div>
              <div className="rounded-lg bg-rose-50 p-2 text-center">
                <div className="text-xs text-rose-600">Ingresos no permanentes</div>
                <div className="font-bold">
                  {c.noPermanenteActual}% → {c.noPermanenteReducido}%
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Plazos legales */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-ramp-900">Plazos y obligaciones</h3>
        <p className="mt-0.5 text-xs text-slate-500">Calculados desde la fecha de corte</p>
        <div className="mt-2">
          <Plazo
            titulo="Publicar indicador en el portal"
            base="Art. 198.4 COOTAD — hasta el día 15 del mes siguiente"
            plazo={p?.publicacion}
          />
          <Plazo
            titulo="Remitir anexos al MEF"
            base="Art. 12 Acuerdo MEF — 30 días tras el cierre del trimestre"
            plazo={p?.reporteMEF}
          />
          <Plazo
            titulo="Informe de seguimiento del MEF"
            base="Art. 198.5 COOTAD — dentro de 60 días"
            plazo={p?.seguimientoMEF}
          />
        </div>
      </div>

      {/* Obligaciones complementarias */}
      <div className="card p-5 lg:col-span-2">
        <h3 className="mb-2 text-sm font-semibold text-ramp-900">
          Reglas complementarias aplicables
        </h3>
        <ul className="grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
          <li>
            <strong>Verificación por fases (Art. 198.3):</strong> la regla es exigible en
            formulación, asignación, reformas, devengado y ejecución. El órgano legislativo
            aprueba la proforma y reformas sólo si el anexo demuestra el cumplimiento.
          </li>
          <li>
            <strong>Certificación (Art. 198.3 lit. d / Art. 6 Acuerdo MEF):</strong> el
            anexo requiere certificación de integridad, consistencia y veracidad suscrita
            por las autoridades competentes. Ver módulo “Firmas”.
          </li>
          <li>
            <strong>Trazabilidad (Art. 19 Acuerdo MEF):</strong> el MEF contrasta la
            información con e-SIGEF, cédulas presupuestarias y demás fuentes oficiales.
          </li>
          <li>
            <strong>Información adicional (Art. 20 Acuerdo MEF):</strong> el MEF puede
            requerir información complementaria, a remitirse en hasta 3 días laborables.
          </li>
          <li>
            <strong>Anexos D y E (Art. 12 Acuerdo MEF):</strong> obligatorios para el tercer
            y cuarto trimestre; opcionales en el primero y segundo.
          </li>
          <li>
            <strong>Línea base 2026 (D.T. Única Acuerdo MEF):</strong> remitir Anexos A, B y
            C con corte al 31 de mayo de 2026 (carácter referencial). Verificación del
            período 1 jun – 30 nov 2026 al umbral del 65%.
          </li>
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Aplicable a GAD {esMunicipal ? 'municipales' : 'provinciales'} (Art. 198.1 COOTAD).
        </p>
      </div>
    </div>
  );
}
