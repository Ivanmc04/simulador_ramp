import React, { useState, useEffect } from 'react';
import { fmtUSD, parseMonto } from '../utils/formato.js';
import { LOGO_URL } from '../constants/branding.js';

export { LOGO_URL };

/** Logotipo COMAGA con tamaño configurable. */
export function Logo({ className = 'h-12 w-12', rounded = true }) {
  return (
    <img
      src={LOGO_URL}
      alt="COMAGA — Consorcio de Municipios Amazónicos y Galápagos"
      className={`${className} ${rounded ? 'rounded-lg' : ''} object-contain`}
    />
  );
}

/** Franja de colores del emblema COMAGA (acento decorativo). */
export function FranjaCOMAGA({ className = '' }) {
  return (
    <div className={`flex h-1.5 w-full overflow-hidden ${className}`}>
      <span className="flex-1 bg-comaga-azul" />
      <span className="flex-1 bg-comaga-naranja" />
      <span className="flex-1 bg-comaga-verde" />
      <span className="flex-1 bg-comaga-rojo" />
    </div>
  );
}

/**
 * Campo numérico para montos. Mantiene el texto que el usuario escribe mientras
 * el campo tiene foco (para no perder el punto decimal al teclear "12.") y
 * propaga al padre el valor ya convertido a número con parseMonto.
 */
export function NumberInput({ value, onChange, className = '', ...rest }) {
  const [txt, setTxt] = useState(value === 0 || value == null ? '' : String(value));
  const [focus, setFocus] = useState(false);

  useEffect(() => {
    if (!focus) setTxt(value === 0 || value == null ? '' : String(value));
  }, [value, focus]);

  return (
    <input
      {...rest}
      inputMode="decimal"
      className={className}
      value={txt}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      onChange={(e) => {
        setTxt(e.target.value);
        onChange(parseMonto(e.target.value));
      }}
    />
  );
}

// Componentes de UI reutilizables (presentacionales, sin lógica de negocio).

const TONOS = {
  verde: 'bg-emerald-100 text-emerald-800',
  rojo: 'bg-rose-100 text-rose-800',
  ambar: 'bg-amber-100 text-amber-800',
  gris: 'bg-slate-200 text-slate-700',
  azul: 'bg-ramp-50 text-ramp-700',
};

export function Badge({ tono = 'gris', children }) {
  return <span className={`badge ${TONOS[tono] || TONOS.gris}`}>{children}</span>;
}

export function SectionTitle({ titulo, articulo, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-xl font-bold text-ramp-900">{titulo}</h2>
        {articulo && <p className="text-sm text-slate-500">{articulo}</p>}
      </div>
      {children}
    </div>
  );
}

/**
 * Tarjeta de dato estadístico, con barra de acento de color e ícono opcional.
 * Sin overflow-hidden: los montos largos ($18.519.413,64) se envuelven a una
 * segunda línea en vez de quedar recortados por el borde de la tarjeta.
 */
export function Stat({ label, value, sub, accent = 'bg-ramp-600', icon = null, moneda = true, centrado = false }) {
  const valor = moneda ? fmtUSD(value) : value;
  if (centrado)
    return (
      <div className="card relative flex min-w-0 flex-col items-center justify-center p-3 text-center transition hover:shadow-md">
        <span className={`absolute inset-y-0 left-0 w-1 rounded-l-xl ${accent}`} />
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <div className="my-1 break-words text-2xl font-bold leading-tight tabular-nums text-ramp-900">{valor}</div>
        {sub && <div className="text-xs text-slate-400">{sub}</div>}
      </div>
    );
  return (
    <div className="card group relative min-w-0 p-3 transition hover:shadow-md">
      <span className={`absolute inset-y-0 left-0 w-1 rounded-l-xl ${accent}`} />
      <div className="flex items-start justify-between gap-2 pl-1.5">
        <div className="text-[11px] font-semibold uppercase leading-tight tracking-wide text-slate-500">
          {label}
        </div>
        {icon && <div className="flex-none text-slate-300 transition group-hover:text-slate-400">{icon}</div>}
      </div>
      <div className="mt-1 min-w-0 break-words pl-1.5 text-xl font-bold leading-tight tabular-nums text-ramp-900">
        {valor}
      </div>
      {sub && <div className="mt-0.5 pl-1.5 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

export function Kpi({ titulo, valor, sub, tono = 'azul', moneda = true }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {titulo}
      </div>
      <div className="mt-1 text-2xl font-bold text-ramp-900">
        {moneda ? fmtUSD(valor) : valor}
      </div>
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

const SEMAFORO = {
  green: { dot: 'bg-emerald-500', text: 'text-emerald-700', ring: 'border-emerald-200 bg-emerald-50' },
  yellow: { dot: 'bg-amber-500', text: 'text-amber-700', ring: 'border-amber-200 bg-amber-50' },
  red: { dot: 'bg-rose-500', text: 'text-rose-700', ring: 'border-rose-200 bg-rose-50' },
};

export function Semaforo({ color = 'red', estado, mensaje }) {
  const s = SEMAFORO[color] || SEMAFORO.red;
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-4 ${s.ring}`}>
      <span className={`h-4 w-4 flex-none rounded-full ${s.dot}`} />
      <div>
        <div className={`text-sm font-bold ${s.text}`}>{estado}</div>
        <div className="text-xs text-slate-600">{mensaje}</div>
      </div>
    </div>
  );
}

const SEV = {
  error: 'border-rose-300 bg-rose-50 text-rose-800',
  critico: 'border-rose-400 bg-rose-100 text-rose-900',
  advertencia: 'border-amber-300 bg-amber-50 text-amber-800',
  info: 'border-sky-300 bg-sky-50 text-sky-800',
};

export function Alerta({ alerta }) {
  return (
    <div className={`rounded-lg border p-3 text-sm ${SEV[alerta.severidad] || SEV.info}`}>
      <div className="font-semibold">{alerta.titulo}</div>
      <div className="mt-0.5">{alerta.mensaje}</div>
      {alerta.accion && (
        <div className="mt-1 text-xs font-medium opacity-80">→ {alerta.accion}</div>
      )}
    </div>
  );
}

export function VacioHint({ children }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
      {children}
    </div>
  );
}
