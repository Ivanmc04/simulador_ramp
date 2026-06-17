import { useState, useCallback } from 'react';
import {
  PARTIDAS_EJEMPLO,
  SIGAD_EJEMPLO,
  ANEXO_E_EJEMPLO,
  CERT88_EJEMPLO,
  FIRMAS_EJEMPLO,
  CONFIG_EJEMPLO,
} from '../data/ejemplo.js';
import { parseMonto } from '../utils/formato.js';

// Estado global del simulador. Todo vive en memoria (useState); no se utiliza
// localStorage/sessionStorage ni backend: los datos del GAD nunca salen del
// navegador (restricción de la consigna).

let _id = 0;
const nuevoId = () => `p${++_id}`;

const PARTIDA_VACIA = () => ({
  id: nuevoId(),
  codigo: '',
  descripcion: '',
  inicial: 0,
  reformas: 0,
  codificado: 0,
  devengado: 0,
  pagado: 0,
});

// Art. 18 Acuerdo MEF: el Grupo 88 requiere UNA sola certificación adicional,
// válida sólo si reúne la totalidad de las especificaciones exigidas.
const CERT88_VACIO = false;

// Firmas de responsabilidad exigidas por la normativa:
//  · financiera → máxima autoridad financiera del GAD (Art. 6 Acuerdo MEF).
//  · ejecutiva  → máxima autoridad ejecutiva del GAD (Art. 198.3 lit. d COOTAD).
//  · receptora88→ máx. autoridad financiera de la entidad receptora (Art. 18, Grupo 88).
const FIRMAS_VACIO = {
  financiera: { nombre: '', cargo: 'Director/a Financiero/a' },
  ejecutiva: { nombre: '', cargo: 'Alcalde / Prefecto' },
  receptora88: { nombre: '', cargo: 'Máx. Autoridad Financiera (entidad receptora)', entidad: '' },
};

const CONFIG_INICIAL = {
  nombreGAD: '',
  tipo: 'MUNICIPAL',
  anio: 2026,
  corte: 'EXC2026',
  fechaCorte: new Date().toISOString().slice(0, 10),
};

const withId = (arr) => arr.map((x) => ({ id: nuevoId(), ...x }));

export function usePresupuesto() {
  const [config, setConfig] = useState(CONFIG_INICIAL);
  const [partidas, setPartidas] = useState([]);
  const [sigadProyectos, setSigadProyectos] = useState([]);
  const [transferencias88, setTransferencias88] = useState([]);
  const [cert88, setCert88] = useState(CERT88_VACIO);
  const [firmas, setFirmas] = useState(FIRMAS_VACIO);

  // --- Partidas -------------------------------------------------------------
  const addPartida = useCallback(
    () => setPartidas((prev) => [...prev, PARTIDA_VACIA()]),
    []
  );

  const updatePartida = useCallback((id, campo, valor) => {
    setPartidas((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const actualizado = {
          ...p,
          [campo]:
            campo === 'codigo' || campo === 'descripcion'
              ? valor
              : parseMonto(valor),
        };
        return actualizado;
      })
    );
  }, []);

  const removePartida = useCallback(
    (id) => setPartidas((prev) => prev.filter((p) => p.id !== id)),
    []
  );

  /** Reemplaza todas las partidas (carga Excel/PDF). Asigna id interno. */
  const reemplazarPartidas = useCallback((nuevas) => {
    setPartidas(withId(nuevas));
  }, []);

  /** Agrega partidas sin borrar las existentes (carga incremental). */
  const agregarPartidas = useCallback((nuevas) => {
    setPartidas((prev) => [...prev, ...withId(nuevas)]);
  }, []);

  // --- Anexo D: proyectos SIGAD --------------------------------------------
  const addProyectoSIGAD = useCallback(
    () =>
      setSigadProyectos((prev) => [
        ...prev,
        {
          id: nuevoId(),
          codigoSENPLADES: '',
          nombreProyecto: '',
          codificado: 0,
          devengado: 0,
          pagado: 0,
        },
      ]),
    []
  );
  const updateProyectoSIGAD = useCallback((id, campo, valor) => {
    setSigadProyectos((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              [campo]:
                campo === 'codigoSENPLADES' || campo === 'nombreProyecto'
                  ? valor
                  : parseMonto(valor),
            }
          : p
      )
    );
  }, []);
  const removeProyectoSIGAD = useCallback(
    (id) => setSigadProyectos((prev) => prev.filter((p) => p.id !== id)),
    []
  );

  // --- Anexo E: transferencias Grupo 88 ------------------------------------
  const addTransferencia88 = useCallback(
    () =>
      setTransferencias88((prev) => [
        ...prev,
        {
          id: nuevoId(),
          itemPresupuestario: '',
          entidadReceptora: '',
          finalidad: '',
          inicial: 0,
          reformas: 0,
          codificado: 0,
          devengado: 0,
          pagado: 0,
        },
      ]),
    []
  );
  const updateTransferencia88 = useCallback((id, campo, valor) => {
    const textos = ['itemPresupuestario', 'entidadReceptora', 'finalidad'];
    setTransferencias88((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, [campo]: textos.includes(campo) ? valor : parseMonto(valor) }
          : t
      )
    );
  }, []);
  const removeTransferencia88 = useCallback(
    (id) => setTransferencias88((prev) => prev.filter((t) => t.id !== id)),
    []
  );

  const toggleCert88 = useCallback(() => setCert88((v) => !v), []);

  const updateFirma = useCallback((rol, campo, valor) => {
    setFirmas((prev) => ({ ...prev, [rol]: { ...prev[rol], [campo]: valor } }));
  }, []);

  // --- Acciones globales ----------------------------------------------------
  const cargarEjemplo = useCallback(() => {
    setConfig(CONFIG_EJEMPLO);
    setPartidas(withId(PARTIDAS_EJEMPLO));
    setSigadProyectos(withId(SIGAD_EJEMPLO));
    setTransferencias88(withId(ANEXO_E_EJEMPLO));
    setCert88(CERT88_EJEMPLO);
    setFirmas(FIRMAS_EJEMPLO);
  }, []);

  const limpiarTodo = useCallback(() => {
    setPartidas([]);
    setSigadProyectos([]);
    setTransferencias88([]);
    setCert88(CERT88_VACIO);
    setFirmas(FIRMAS_VACIO);
  }, []);

  return {
    config,
    setConfig,
    partidas,
    addPartida,
    updatePartida,
    removePartida,
    reemplazarPartidas,
    agregarPartidas,
    sigadProyectos,
    addProyectoSIGAD,
    updateProyectoSIGAD,
    removeProyectoSIGAD,
    transferencias88,
    addTransferencia88,
    updateTransferencia88,
    removeTransferencia88,
    cert88,
    toggleCert88,
    setCert88,
    firmas,
    updateFirma,
    cargarEjemplo,
    limpiarTodo,
  };
}
