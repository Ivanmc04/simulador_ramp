import React, { useRef, useState } from 'react';
import { SectionTitle, Badge, VacioHint, NumberInput } from '../components/ui.jsx';
import { etiquetaPartida, clasificarPartida } from '../constants/clasificador.js';
import { fmtUSD } from '../utils/formato.js';
import { leerWorkbook, parsearHoja } from '../utils/parsearExcel.js';
import { extraerTextoPDF, parsearTextoPDF } from '../utils/parsearPDF.js';
import { fmtPct } from '../utils/formato.js';

const COLS = [
  ['inicial', 'P. Inicial'],
  ['reformas', 'Reformas'],
  ['codificado', 'P. Codificado'],
  ['devengado', 'Devengado'],
  ['pagado', 'Pagado'],
];

// Inconsistencias del ciclo presupuestario de una partida (codificado ≥
// devengado ≥ pagado; no puede haber devengado/pagado sin codificado). Devuelve
// la lista de problemas (vacía si la partida es coherente). Ej.: en la cédula de
// GUANO el ítem 5.1.01.11 sólo tiene pagado → inconsistente.
function inconsistenciasPartida(p) {
  const cod = p.codificado || 0;
  const dev = p.devengado || 0;
  const pag = p.pagado || 0;
  const e = [];
  if (dev > cod + 0.005) e.push('El devengado supera el codificado.');
  if (pag > dev + 0.005) e.push('El pagado supera el devengado.');
  if (pag > 0.005 && cod <= 0.005) e.push('Tiene pagado pero no tiene codificado.');
  else if (dev > 0.005 && cod <= 0.005) e.push('Tiene devengado pero no tiene codificado.');
  return e;
}

// Porcentaje de ejecución del ítem (devengado / codificado × 100).
function porcentajeEjecucion(p) {
  const cod = p.codificado || 0;
  if (cod <= 0) return null;
  return Math.round(((p.devengado || 0) / cod) * 10000) / 100;
}

// Módulo 1 — Tres vías de ingreso de la cédula presupuestaria.
export default function CargaDatos({ presupuesto }) {
  const [via, setVia] = useState('manual');
  return (
    <div>
      <SectionTitle
        titulo="Carga de datos"
        articulo="Cédula presupuestaria · ingreso manual, Excel (e-SIGEF) o PDF"
      >
        <div className="flex gap-1 rounded-lg bg-slate-200 p-1 text-sm">
          {[
            ['manual', 'Manual'],
            ['excel', 'Excel'],
            ['pdf', 'PDF'],
          ].map(([k, l]) => (
            <button
              key={k}
              onClick={() => setVia(k)}
              className={`rounded-md px-3 py-1 font-medium ${
                via === k ? 'bg-white text-ramp-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </SectionTitle>

      {via === 'excel' && <CargaExcel presupuesto={presupuesto} />}
      {via === 'pdf' && <CargaPDF presupuesto={presupuesto} />}

      <TablaPartidas presupuesto={presupuesto} via={via} />
    </div>
  );
}

// --- Tabla editable de partidas ---------------------------------------------
// El botón "Agregar partida" sólo aparece en modo manual; en Excel/PDF la
// tabla muestra las partidas cargadas (editables) sin permitir agregar a mano.
function TablaPartidas({ presupuesto, via }) {
  const { partidas, addPartida, updatePartida, removePartida } = presupuesto;
  const esManual = via === 'manual';
  const nInconsistentes = partidas.filter((p) => inconsistenciasPartida(p).length > 0).length;

  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-600">
          Partidas registradas ({partidas.length})
        </h3>
        {esManual && (
          <button className="btn-primary" onClick={addPartida}>
            + Agregar partida
          </button>
        )}
      </div>

      {nInconsistentes > 0 && (
        <div className="mb-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-800">
          ⚠ <strong>{nInconsistentes}</strong> ítem(s) con inconsistencias en el ciclo
          presupuestario (resaltados en ámbar): no cumplen{' '}
          <strong>codificado ≥ devengado ≥ pagado</strong>, o tienen devengado/pagado sin
          codificado. Pase el cursor sobre el ⚠ para ver el detalle. Los valores se conservan tal
          como constan en la cédula original.
        </div>
      )}

      {partidas.length === 0 ? (
        <VacioHint>
          {esManual
            ? 'No hay partidas. Use “+ Agregar partida” para ingresarlas una a una.'
            : 'No hay partidas. Pulse “Cargar archivo” para importar la cédula.'}
        </VacioHint>
      ) : (
        <>
        <LeyendaClasificacion />
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="th">Código</th>
                <th className="th">Clasificación</th>
                <th className="th">Descripción</th>
                {COLS.map(([, l]) => (
                  <th key={l} className="th text-right">
                    {l}
                  </th>
                ))}
                <th className="th text-right">% Ejec.</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {partidas.map((p) => {
                const et = etiquetaPartida(p.codigo);
                const c = clasificarPartida(p.codigo);
                const inc = inconsistenciasPartida(p);
                const pct = porcentajeEjecucion(p);
                return (
                  <tr
                    key={p.id}
                    className={
                      c.esItemProhibido ? 'bg-rose-50' : inc.length ? 'bg-amber-50' : ''
                    }
                  >
                    <td className="td">
                      <div className="flex items-center gap-1">
                        {inc.length > 0 && (
                          <span
                            className="flex-none cursor-help text-amber-600"
                            title={`Inconsistencia en el ciclo presupuestario:\n• ${inc.join('\n• ')}`}
                          >
                            ⚠
                          </span>
                        )}
                        <input
                          className="input w-24 py-1"
                          value={p.codigo}
                          placeholder="73.02.04"
                          onChange={(e) => updatePartida(p.id, 'codigo', e.target.value)}
                        />
                      </div>
                    </td>
                    <td className="td">
                      {p.codigo ? (
                        <div className="flex flex-col items-start gap-0.5">
                          <Badge tono={et.tono}>{et.texto}</Badge>
                          {!c.esCodigoOficial && (
                            <span
                              className="text-[10px] text-amber-600"
                              title="El código no consta en el Clasificador Presupuestario del MEF (2025)"
                            >
                              ⚠ no consta en clasificador
                            </span>
                          )}
                        </div>
                      ) : null}
                    </td>
                    {/* La descripción absorbe el ancho sobrante de la tabla */}
                    <td className="td w-full">
                      <input
                        className="input w-full min-w-[180px] py-1"
                        value={p.descripcion}
                        placeholder="Detalle del gasto"
                        onChange={(e) =>
                          updatePartida(p.id, 'descripcion', e.target.value)
                        }
                      />
                    </td>
                    {COLS.map(([campo]) => {
                      const malo =
                        (campo === 'devengado' && (p.devengado || 0) > (p.codificado || 0) + 0.005) ||
                        (campo === 'pagado' && (p.pagado || 0) > (p.devengado || 0) + 0.005);
                      return (
                        <td key={campo} className="td text-right">
                          <NumberInput
                            className={`input w-28 py-1 text-right ${
                              malo ? 'border-rose-500 bg-rose-50 text-rose-700' : ''
                            }`}
                            value={p[campo]}
                            onChange={(n) => updatePartida(p.id, campo, n)}
                          />
                        </td>
                      );
                    })}
                    <td className="td text-right tabular-nums text-slate-600">
                      {pct == null ? '—' : fmtPct(pct)}
                    </td>
                    <td className="td">
                      <button
                        className="btn-ghost text-rose-600"
                        title="Eliminar"
                        onClick={() => removePartida(p.id)}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}

// Leyenda de las clasificaciones (aclara que "fuera de base" es la exclusión
// legal del Art. 198.1, no un error de reconocimiento).
function LeyendaClasificacion() {
  const items = [
    ['verde', 'COMPUTABLE', 'Integra el numerador [B] — gasto de inversión computable (grupos 73 habilitado, 75, 77, 84, 88). Art. 198.2.'],
    ['ambar', 'NO COMPUTABLE', 'Integra el denominador [A] pero no es inversión computable (gasto corriente, personal de inversión, etc.).'],
    ['gris', 'FUERA DE BASE', 'Excluido del denominador por Art. 198.1: egresos financieros y de deuda/pasivos (grupos 56, 87, 96, 97, 98, 99). No es un error.'],
    ['rojo', 'EXCLUIDO', 'Ítem del Grupo 73 expresamente prohibido (73.02.05/21/48/49). Art. 198.2.'],
  ];
  // Plegada por defecto para ceder el espacio vertical a la tabla de partidas;
  // <details> nativo, sin estado adicional.
  return (
    <details className="mb-2 rounded-lg border border-slate-200 bg-slate-50">
      <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-700">
        ¿Qué significa cada clasificación? (ver leyenda)
      </summary>
      <div className="grid gap-1.5 px-3 pb-3 sm:grid-cols-2">
        {items.map(([tono, texto, desc]) => (
          <div key={texto} className="flex items-start gap-2 text-xs text-slate-600">
            <span className="mt-0.5 flex-none">
              <Badge tono={tono}>{texto}</Badge>
            </span>
            <span>{desc}</span>
          </div>
        ))}
      </div>
    </details>
  );
}

// --- Vía B: Carga Excel ------------------------------------------------------
function CargaExcel({ presupuesto }) {
  const inputRef = useRef(null);
  const [wb, setWb] = useState(null);
  const [hojas, setHojas] = useState([]);
  const [hoja, setHoja] = useState('');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');

  const onFile = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { wb, hojas } = await leerWorkbook(file);
      setWb(wb);
      setHojas(hojas);
      const primera = hojas[0];
      setHoja(primera);
      setPreview(parsearHoja(wb, primera));
    } catch (err) {
      setError('No se pudo leer el archivo: ' + err.message);
    }
  };

  const cambiarHoja = (nombre) => {
    setHoja(nombre);
    setPreview(parsearHoja(wb, nombre));
  };

  return (
    <div className="card space-y-3 p-4">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={onFile}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" onClick={() => inputRef.current?.click()}>
          Cargar archivo Excel
        </button>
        {hojas.length > 1 && (
          <select
            className="input w-auto"
            value={hoja}
            onChange={(e) => cambiarHoja(e.target.value)}
          >
            {hojas.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}
      {preview && <PreviewImport preview={preview} presupuesto={presupuesto} />}
    </div>
  );
}

// --- Vía C: Carga PDF --------------------------------------------------------
function CargaPDF({ presupuesto }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const onFile = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    setCargando(true);
    try {
      const paginas = await extraerTextoPDF(file);
      setPreview(parsearTextoPDF(paginas));
    } catch (err) {
      setError(
        'No se pudo procesar el PDF: ' +
          err.message +
          '. Sugerencia: utilice el ingreso manual o un archivo Excel.'
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="card space-y-3 p-4">
      <input ref={inputRef} type="file" accept=".pdf" className="hidden" onChange={onFile} />
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" onClick={() => inputRef.current?.click()}>
          Cargar archivo PDF
        </button>
      </div>
      {cargando && <p className="text-sm text-slate-500">Procesando PDF…</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {preview && <PreviewImport preview={preview} presupuesto={presupuesto} />}
    </div>
  );
}

// --- Previsualización + confirmación de importación --------------------------
function PreviewImport({ preview, presupuesto }) {
  const { partidas, advertencias } = preview;
  const total = partidas.reduce((s, p) => s + (p.codificado || 0), 0);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-700">
          {partidas.length} partida(s) detectada(s) · codificado {fmtUSD(total)}
        </span>
        <button
          className="btn-primary"
          disabled={!partidas.length}
          onClick={() => presupuesto.reemplazarPartidas(partidas)}
        >
          Importar partidas
        </button>
      </div>
      {presupuesto.partidas.length > 0 && (
        <p className="mb-1 text-xs text-amber-700">
          ⚠ Se reemplazarán las {presupuesto.partidas.length} partidas cargadas actualmente.
        </p>
      )}
      {advertencias?.map((a, i) => (
        <p key={i} className="text-xs text-amber-700">
          ⚠ {a}
        </p>
      ))}
      {partidas.length > 0 && (
        <div className="mt-2 max-h-48 overflow-auto rounded border border-slate-200 bg-white">
          <table className="min-w-full text-xs">
            <thead className="sticky top-0 bg-slate-100">
              <tr>
                <th className="th">Código</th>
                <th className="th">Descripción</th>
                <th className="th text-right">Codificado</th>
                <th className="th text-right">Devengado</th>
              </tr>
            </thead>
            <tbody>
              {partidas.slice(0, 50).map((p, i) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="td">{p.codigo}</td>
                  <td className="td">{p.descripcion}</td>
                  <td className="td text-right">{fmtUSD(p.codificado)}</td>
                  <td className="td text-right">{fmtUSD(p.devengado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
