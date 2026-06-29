import { useState, useCallback } from 'react';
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

// Firmas de responsabilidad exigidas por la normativa:
//  · financiera → máxima autoridad financiera del GAD (Art. 6 Acuerdo MEF).
//  · ejecutiva  → máxima autoridad ejecutiva del GAD (Art. 198.3 lit. d COOTAD).
const FIRMAS_VACIO = {
  financiera: { nombre: '', cargo: 'Director/a Financiero/a' },
  ejecutiva: { nombre: '', cargo: 'Alcalde / Prefecto' },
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
  const [firmas, setFirmas] = useState(FIRMAS_VACIO);
  // Art. 18: nombre y cargo de la máx. autoridad financiera de cada entidad
  // receptora (clave = nombre de la entidad). Se llenan en "Firmas".
  const [firmasReceptoras, setFirmasReceptoras] = useState({});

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
          // Art. 18: contenido de la certificación adicional obligatoria.
          devengadoReceptora: 0, // monto devengado por la entidad receptora
          aplicacion: '', // aplicación de los recursos transferidos
        },
      ]),
    []
  );
  const updateTransferencia88 = useCallback((id, campo, valor) => {
    const textos = ['itemPresupuestario', 'entidadReceptora', 'finalidad', 'aplicacion'];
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

  const updateFirma = useCallback((rol, campo, valor) => {
    setFirmas((prev) => ({ ...prev, [rol]: { ...prev[rol], [campo]: valor } }));
  }, []);

  const updateFirmaReceptora = useCallback((entidad, campo, valor) => {
    setFirmasReceptoras((prev) => ({
      ...prev,
      [entidad]: { ...prev[entidad], [campo]: valor },
    }));
  }, []);

  // --- Acciones globales ----------------------------------------------------
  const limpiarTodo = useCallback(() => {
    setPartidas([]);
    setSigadProyectos([]);
    setTransferencias88([]);
    setFirmas(FIRMAS_VACIO);
    setFirmasReceptoras({});
  }, []);

  return {
    config,
    setConfig,
    partidas,
    addPartida,
    updatePartida,
    removePartida,
    reemplazarPartidas,
    sigadProyectos,
    addProyectoSIGAD,
    updateProyectoSIGAD,
    removeProyectoSIGAD,
    transferencias88,
    addTransferencia88,
    updateTransferencia88,
    removeTransferencia88,
    firmas,
    updateFirma,
    firmasReceptoras,
    updateFirmaReceptora,
    limpiarTodo,
  };
}
