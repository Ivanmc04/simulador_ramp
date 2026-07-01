import React from 'react';
import { SectionTitle } from '../components/ui.jsx';
import { TIPOS_GAD, cortesDisponibles, normalizarCorte } from '../constants/cortes.js';
import { ANIOS_DISPONIBLES, getUmbral, getUmbralInfo } from '../constants/umbrales.js';

// Módulo 0 — Datos del GAD, ejercicio fiscal y corte presupuestario.
export default function Configuracion({ config, setConfig }) {
  const set = (campo) => (e) =>
    setConfig((c) => {
      // Al cambiar el año, se normaliza el corte (la verificación excepcional
      // 2026 sólo aplica al ejercicio 2026).
      if (campo === 'anio') {
        const anio = Number(e.target.value);
        return { ...c, anio, corte: normalizarCorte(anio, c.corte) };
      }
      return { ...c, [campo]: e.target.value };
    });

  const umbral = getUmbral(config.anio, config.corte);
  const info = getUmbralInfo(config.anio);

  return (
    <div className="mx-auto max-w-3xl">
      <SectionTitle
        titulo="Configuración"
        articulo="Datos de la institución · Disposición Transitoria Primera · Art. 5 Acuerdo MEF"
      />

      <div className="card space-y-5 p-6">
        <div>
          <label className="label">Nombre del GAD</label>
          <input
            className="input"
            placeholder="Ej. GAD Municipal del Cantón…"
            value={config.nombreGAD}
            onChange={set('nombreGAD')}
          />
        </div>

        <div>
          <label className="label">Tipo de GAD</label>
          <div className="flex gap-3">
            {TIPOS_GAD.map((t) => (
              <label
                key={t.id}
                className={`flex flex-1 cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 text-sm ${
                  config.tipo === t.id
                    ? 'border-ramp-600 bg-ramp-50 font-semibold text-ramp-700'
                    : 'border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="tipo"
                  checked={config.tipo === t.id}
                  onChange={() => setConfig((c) => ({ ...c, tipo: t.id }))}
                />
                {t.label}
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">Ejercicio fiscal</label>
            <select className="input" value={config.anio} onChange={set('anio')}>
              {ANIOS_DISPONIBLES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Corte presupuestario</label>
            <select className="input" value={config.corte} onChange={set('corte')}>
              {cortesDisponibles(config.anio).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label} ({v.meses})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Fecha de corte</label>
            <input
              type="date"
              className="input"
              value={config.fechaCorte}
              onChange={set('fechaCorte')}
            />
          </div>
        </div>

        <div className="rounded-lg border border-ramp-200 bg-ramp-50 p-4 text-sm text-ramp-900">
          <div className="font-semibold">
            Umbral mínimo aplicable: {umbral}%
          </div>
          <p className="mt-1 text-ramp-700">{info?.nota}</p>
          {info?.base && (
            <p className="mt-1 text-xs text-ramp-700">Base de cálculo: {info.base}</p>
          )}
          {config.corte === 'EXC2026' && (
            <p className="mt-1 text-xs text-ramp-700">
              Período excepcional jun–nov 2026: línea base referencial con corte al 31 de
              mayo de 2026; verificación el 1 de diciembre de 2026.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
