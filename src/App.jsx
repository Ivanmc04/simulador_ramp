import React, { useState, useMemo } from 'react';
import { UserButton, useUser } from '@clerk/clerk-react';
import { usePresupuesto } from './hooks/usePresupuesto.js';
import { useRamp } from './hooks/useRamp.js';
import { CORTES, TIPOS_GAD, cortesDisponibles, normalizarCorte } from './constants/cortes.js';
import { ANIOS_DISPONIBLES, getUmbral } from './constants/umbrales.js';
import { exportarPaqueteCompleto, exportarPDF } from './utils/exportar.js';
import { Logo, FranjaCOMAGA } from './components/ui.jsx';

import Configuracion from './modules/Configuracion.jsx';
import CargaDatos from './modules/CargaDatos.jsx';
import AnexoA from './modules/AnexoA.jsx';
import AnexoB from './modules/AnexoB.jsx';
import AnexoC from './modules/AnexoC.jsx';
import AnexoD from './modules/AnexoD.jsx';
import AnexoE from './modules/AnexoE.jsx';
import Firmas from './modules/Firmas.jsx';
import Dashboard from './modules/Dashboard.jsx';

const NAV = [
  ['config', 'Configuración'],
  ['carga', 'Carga de datos'],
  ['anexoA', 'Anexo A'],
  ['anexoB', 'Anexo B'],
  ['anexoC', 'Anexo C'],
  ['anexoD', 'Anexo D'],
  ['anexoE', 'Anexo E'],
  ['firmas', 'Firmas'],
  ['dashboard', 'Tablero'],
];

const DOT = {
  gris: 'bg-slate-300',
  verde: 'bg-emerald-500',
  amarillo: 'bg-amber-500',
  rojo: 'bg-rose-500',
};

export default function App() {
  const presupuesto = usePresupuesto();
  const { user } = useUser();
  const { config, setConfig } = presupuesto;
  const [iniciado, setIniciado] = useState(false);
  const [activo, setActivo] = useState('dashboard');

  const results = useRamp({
    partidas: presupuesto.partidas,
    config,
    sigadProyectos: presupuesto.sigadProyectos,
    transferencias88: presupuesto.transferencias88,
  });

  // Estados (colores) de cada módulo para los indicadores de la barra lateral.
  const estados = useMemo(
    () => derivarEstados(results, config, presupuesto.firmas),
    [results, config, presupuesto.firmas]
  );

  if (!iniciado)
    return (
      <Landing
        config={config}
        setConfig={setConfig}
        onComenzar={() => {
          setIniciado(true);
          setActivo('carga');
        }}
      />
    );

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="no-print sticky top-0 flex h-screen w-64 flex-none flex-col border-r border-slate-200 bg-white">
        <FranjaCOMAGA />
        <div className="border-b border-slate-200 p-4">
          <div className="flex items-center gap-2.5">
            <Logo className="h-10 w-10" />
            <div>
              <div className="text-base font-bold leading-tight text-ramp-900">
                SIMULADOR RAMP
              </div>
              <div className="text-[10px] font-medium uppercase tracking-wide text-comaga-azul">
                COMAGA
              </div>
            </div>
          </div>
          <div className="mt-2 truncate text-sm font-medium text-slate-600" title={config.nombreGAD}>
            {config.nombreGAD || 'GAD sin nombre'}
          </div>
          <div className="text-xs text-slate-400">
            {config.anio} · {CORTES[config.corte]?.label} · umbral {getUmbral(config.anio, config.corte)}%
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-2">
          {NAV.map(([id, label]) => {
            const desactivado =
              (id === 'anexoD' && estados.anexoD === 'gris' && !results.tieneNaturaleza7) ||
              (id === 'anexoE' && !results.tieneGrupo88);
            return (
              <button
                key={id}
                onClick={() => setActivo(id)}
                className={`mb-0.5 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                  activo === id
                    ? 'bg-ramp-50 font-semibold text-ramp-700'
                    : desactivado
                    ? 'text-slate-400'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className={`h-2.5 w-2.5 flex-none rounded-full ${DOT[estados[id] || 'gris']}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          {(() => {
            const payload = {
              results,
              config,
              sigadProyectos: presupuesto.sigadProyectos,
              transferencias88: presupuesto.transferencias88,
              firmas: presupuesto.firmas,
              firmasReceptoras: presupuesto.firmasReceptoras,
            };
            return (
              <div className="flex gap-2">
                <button
                  className="btn-primary flex-1"
                  disabled={!results.hayDatos}
                  onClick={() => exportarPaqueteCompleto(payload)}
                >
                  Excel ↓
                </button>
                <button
                  className="btn-secondary flex-1"
                  disabled={!results.hayDatos}
                  onClick={() => exportarPDF(payload)}
                >
                  PDF ↓
                </button>
              </div>
            );
          })()}
          <button
            className="btn-ghost mt-2 w-full text-xs"
            onClick={presupuesto.limpiarTodo}
          >
            Limpiar datos
          </button>

          {/* Usuario en sesión + cerrar sesión (menú de Clerk) */}
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-50 p-2">
            <UserButton
              afterSignOutUrl="/"
              appearance={{ elements: { avatarBox: 'h-7 w-7' } }}
            />
            <div className="min-w-0 leading-tight">
              <div
                className="truncate text-xs font-medium text-slate-700"
                title={user?.primaryEmailAddress?.emailAddress}
              >
                {user?.fullName || user?.primaryEmailAddress?.emailAddress || 'Usuario'}
              </div>
              <div className="text-[10px] text-slate-400">Sesión activa</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Contenido: ancho completo (hasta 2xl) para que las tablas de la cédula
          y los anexos muestren todas sus columnas sin recortes. */}
      <main className="flex-1 overflow-x-hidden p-4 xl:p-5">
        <div className="mx-auto w-full max-w-screen-2xl">
          {activo === 'config' && <Configuracion config={config} setConfig={setConfig} />}
          {activo === 'carga' && <CargaDatos presupuesto={presupuesto} />}
          {activo === 'anexoA' && <AnexoA results={results} config={config} />}
          {activo === 'anexoB' && <AnexoB results={results} config={config} />}
          {activo === 'anexoC' && <AnexoC results={results} config={config} />}
          {activo === 'anexoD' && (
            <AnexoD results={results} config={config} presupuesto={presupuesto} />
          )}
          {activo === 'anexoE' && (
            <AnexoE results={results} config={config} presupuesto={presupuesto} />
          )}
          {activo === 'firmas' && <Firmas presupuesto={presupuesto} results={results} />}
          {activo === 'dashboard' && (
            <Dashboard results={results} config={config} presupuesto={presupuesto} />
          )}
        </div>
      </main>
    </div>
  );
}

// Deriva el color del indicador de estado de cada módulo de la barra lateral.
function derivarEstados(r, config, firmas = {}) {
  const e = {};
  e.config = config.nombreGAD ? 'verde' : 'amarillo';
  // Firmas: verde si están las dos certificantes (ejecutiva y financiera).
  const firmadoEjec = !!firmas.ejecutiva?.nombre;
  const firmadoFin = !!firmas.financiera?.nombre;
  e.firmas = firmadoEjec && firmadoFin ? 'verde' : firmadoEjec || firmadoFin ? 'amarillo' : 'gris';
  if (!r.hayDatos) {
    return {
      ...e,
      carga: 'gris',
      anexoA: 'gris',
      anexoB: 'gris',
      anexoC: 'gris',
      anexoD: 'gris',
      anexoE: 'gris',
      dashboard: 'gris',
    };
  }
  // Carga de datos: verde cuando hay partidas cargadas. Los ítems excluidos por
  // ley (p. ej. 73.02.05) se clasifican correctamente y NO son un error de carga.
  e.carga = 'verde';
  e.anexoA = 'verde';
  e.anexoB = 'verde';
  // Semáforo de cumplimiento (fase devengado): verde si cumple, amarillo en
  // zona de riesgo (a ≤5 puntos del umbral), rojo si no cumple.
  const semaforo = (ind, um) => (ind >= um ? 'verde' : ind >= um - 5 ? 'amarillo' : 'rojo');
  e.anexoC = semaforo(r.faseClave.indicador, r.umbral);
  // Anexo D
  if (!r.tieneNaturaleza7) e.anexoD = 'gris';
  else if (!r.sigad.hayDatos) e.anexoD = r.corteInfo.obligatorioDE ? 'amarillo' : 'gris';
  else e.anexoD = r.sigad.valido ? 'verde' : 'rojo';
  // Anexo E
  if (!r.tieneGrupo88) e.anexoE = 'gris';
  else e.anexoE = r.grupo88Computable ? 'verde' : 'amarillo';
  // Tablero: refleja el cumplimiento del indicador (mismo semáforo del tablero).
  e.dashboard = semaforo(r.faseClave.indicador, r.umbral);
  return e;
}

// --- Pantalla de bienvenida (Módulo 0) --------------------------------------
function Landing({ config, setConfig, onComenzar }) {
  const set = (campo) => (e) =>
    setConfig((c) => {
      // El año (proveniente de un <select>) se almacena como número; al cambiarlo
      // se normaliza el corte (la verificación excepcional 2026 sólo aplica a 2026).
      if (campo === 'anio') {
        const anio = Number(e.target.value);
        return { ...c, anio, corte: normalizarCorte(anio, c.corte) };
      }
      return { ...c, [campo]: e.target.value };
    });

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-ramp-900 to-ramp-700 p-4">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-xl">
        <FranjaCOMAGA />
        <div className="p-8">
        <div className="mb-4 flex items-center gap-4">
          <Logo className="h-16 w-16" />
          <div>
            <h1 className="text-2xl font-bold text-ramp-900">SIMULADOR RAMP</h1>
            <p className="text-sm text-slate-600">Regla de Asignación Mínima Prioritaria</p>
          </div>
        </div>
        <p className="text-xs text-slate-400">
          Art. 198.1–198.6 COOTAD · D.E. 392 · Acuerdo MEF-MEF-2026-0012-A
        </p>
        <p className="mt-1 text-xs font-medium text-comaga-azul">
          Consorcio de Municipios Amazónicos y Galápagos · COMAGA
        </p>

        <p className="mt-5 text-sm text-slate-600">
          Ingresa los datos de tu institución para comenzar. Toda la información se procesa
          en tu navegador: no se envía a ningún servidor.
        </p>

        <div className="mt-5 space-y-4">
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
            <label className="label">Tipo</label>
            <div className="flex gap-3">
              {TIPOS_GAD.map((t) => (
                <label
                  key={t.id}
                  className={`flex flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                    config.tipo === t.id
                      ? 'border-ramp-600 bg-ramp-50 font-semibold text-ramp-700'
                      : 'border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="tipoLanding"
                    checked={config.tipo === t.id}
                    onChange={() => setConfig((c) => ({ ...c, tipo: t.id }))}
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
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
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <button className="btn-primary w-full" onClick={onComenzar}>
            Comenzar →
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
