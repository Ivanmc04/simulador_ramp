import { useMemo } from 'react';
import {
  clasificarPartida,
  getGrupo,
  getSubgrupo,
  GRUPOS_EXCLUIDOS_198_1,
  DETALLE_EXCLUSIONES,
  GASTO_COMPUTABLE_198_2,
  ITEMS_PROHIBIDOS_73,
} from '../constants/clasificador.js';
import { getUmbral } from '../constants/umbrales.js';
import { CORTES } from '../constants/cortes.js';

// =============================================================================
//  MOTOR DE CÁLCULO RAMP  (Art. 198.1–198.3 COOTAD + Acuerdo MEF-MEF-2026-0012-A)
// -----------------------------------------------------------------------------
//  Produce, de forma memoizada, los Anexos A, B, C, la validación de
//  consistencia SIGAD (Anexo D / Art. 16), el cómputo del Grupo 88 (Anexo E /
//  Art. 18) y el conjunto de alertas e indicadores del tablero.
// =============================================================================

// Columnas de las fases presupuestarias (Anexos A y B).
const FASES_COL = ['inicial', 'reformas', 'codificado', 'devengado', 'pagado'];
// Fases con indicador propio en el Anexo C (no hay indicador de "reformas").
const FASES_IND = ['inicial', 'codificado', 'devengado', 'pagado'];
const ETIQUETA_FASE = {
  inicial: 'Asignación Inicial',
  codificado: 'Codificado',
  devengado: 'Devengado',
  pagado: 'Pagado',
};

const cero = () =>
  FASES_COL.reduce((o, f) => ((o[f] = 0), o), {});

// Plazos y obligaciones derivados del corte (Art. 198.4-198.5 COOTAD, Art. 12
// Acuerdo MEF). Devuelve fechas límite y días restantes a la fecha actual.
function computePlazos(fechaCorteISO) {
  if (!fechaCorteISO) return null;
  const corte = new Date(fechaCorteISO + 'T00:00:00');
  if (Number.isNaN(corte.getTime())) return null;
  const masDias = (n) => {
    const d = new Date(corte);
    d.setDate(d.getDate() + n);
    return d;
  };
  const dias = (d) => Math.round((d - new Date()) / 86400000);
  // Publicación del indicador (Art. 198.4): día 15 del mes siguiente al corte.
  const publicacion = new Date(corte.getFullYear(), corte.getMonth() + 1, 15);
  const reporteMEF = masDias(30); // Art. 12 Acuerdo MEF / Reglamento (D.E. 392)
  const seguimientoMEF = masDias(60); // Art. 198.5 COOTAD
  return {
    publicacion: { fecha: publicacion, dias: dias(publicacion) },
    reporteMEF: { fecha: reporteMEF, dias: dias(reporteMEF) },
    seguimientoMEF: { fecha: seguimientoMEF, dias: dias(seguimientoMEF) },
  };
}

const sumarEn = (acc, p) => {
  FASES_COL.forEach((f) => (acc[f] += Number(p[f]) || 0));
  return acc;
};

export function useRamp({
  partidas = [],
  config = {},
  sigadProyectos = [],
  transferencias88 = [],
  cert88 = false,
}) {
  return useMemo(() => {
    const anio = Number(config.anio) || 2026;
    const corte = config.corte || 'ANUAL';
    const umbral = getUmbral(anio, corte);
    const corteInfo = CORTES[corte] || CORTES.ANUAL;

    // -----------------------------------------------------------------------
    //  ANEXO A — Determinación de Egresos No Financieros (denominador) [A]
    //  Art. 198.1 COOTAD + Art. 7 Acuerdo MEF: A = Total egresos − exclusiones.
    // -----------------------------------------------------------------------
    const totalEgresos = cero();
    const exclusionesPorGrupo = {};
    [...GRUPOS_EXCLUIDOS_198_1].forEach((g) => (exclusionesPorGrupo[g] = cero()));

    // Agregados estadísticos por naturaleza del gasto (primer dígito del grupo):
    //  5 = corriente · 7 y 8 = inversión/capital · 9 = aplicación del financiamiento.
    const corriente = cero();
    const inversion = cero();
    const otros = cero();

    partidas.forEach((p) => {
      sumarEn(totalEgresos, p);
      const g = getGrupo(p.codigo);
      if (GRUPOS_EXCLUIDOS_198_1.has(g)) sumarEn(exclusionesPorGrupo[g], p);
      const nat = g ? Math.floor(g / 10) : 0;
      if (nat === 5) sumarEn(corriente, p);
      else if (nat === 7 || nat === 8) sumarEn(inversion, p);
      else sumarEn(otros, p);
    });

    const resumen = {
      numPartidas: partidas.length,
      presupuestoTotal: totalEgresos, // codificado/devengado por fase
      corriente,
      inversion,
      otros,
    };

    const totalExclusiones = cero();
    Object.values(exclusionesPorGrupo).forEach((e) =>
      FASES_COL.forEach((f) => (totalExclusiones[f] += e[f]))
    );

    const denominadorA = cero();
    FASES_COL.forEach(
      (f) => (denominadorA[f] = totalEgresos[f] - totalExclusiones[f])
    );

    const anexoA = {
      totalEgresos,
      exclusiones: [...GRUPOS_EXCLUIDOS_198_1].map((g) => ({
        grupo: g,
        nombre: DETALLE_EXCLUSIONES[g],
        valores: exclusionesPorGrupo[g],
      })),
      totalExclusiones,
      computable: denominadorA, // [A]
    };

    // -----------------------------------------------------------------------
    //  ANEXO B — Detalle del Gasto Computable (numerador) [B]
    //  Art. 198.2 COOTAD + Art. 8 Acuerdo MEF.
    // -----------------------------------------------------------------------
    const grupos = {}; // { 73: { nombre, total, subgrupos:{...} }, 75:..., 88:... }
    const totalComputable = cero();
    const naturaleza7 = cero(); // grupos computables 73, 75, 77 (Anexo D)
    const grupo84 = cero();
    const grupo88 = cero();

    partidas.forEach((p) => {
      const c = clasificarPartida(p.codigo);
      if (!c.esGastoComputable) return;
      const g = c.grupo;
      const cfg = GASTO_COMPUTABLE_198_2[g];
      if (!grupos[g])
        grupos[g] = { grupo: g, nombre: cfg?.nombre || `Grupo ${g}`, total: cero(), subgrupos: {} };
      sumarEn(grupos[g].total, p);
      // Detalle por subgrupo para el grupo 73 (el Anexo B lo desagrega).
      const sg = c.subgrupo;
      if (!grupos[g].subgrupos[sg])
        grupos[g].subgrupos[sg] = {
          subgrupo: sg,
          nombre: cfg?.subgruposHabilitados?.[sg] || c.subgrupoNombre || '',
          total: cero(),
        };
      sumarEn(grupos[g].subgrupos[sg].total, p);

      sumarEn(totalComputable, p);
      if (c.esComputableNaturaleza7) sumarEn(naturaleza7, p);
      if (g === 84) sumarEn(grupo84, p);
      if (g === 88) sumarEn(grupo88, p);
    });

    // El Anexo B debe listar SIEMPRE todos los grupos y subgrupos habilitados por
    // el Art. 198.2 (formato oficial del Art. 8 Acuerdo MEF), aun con monto cero,
    // para que el reporte considere explícitamente la totalidad de los rubros
    // computables (no solo los que aparecen en la cédula cargada).
    [73, 75, 77, 84, 88].forEach((g) => {
      const cfg = GASTO_COMPUTABLE_198_2[g];
      if (!grupos[g])
        grupos[g] = { grupo: g, nombre: cfg?.nombre || `Grupo ${g}`, total: cero(), subgrupos: {} };
      if (g === 73 && cfg?.subgruposHabilitados)
        Object.entries(cfg.subgruposHabilitados).forEach(([sg, nombre]) => {
          if (!grupos[g].subgrupos[sg])
            grupos[g].subgrupos[sg] = { subgrupo: sg, nombre, total: cero() };
        });
    });

    const anexoB = { grupos, total: totalComputable };

    // -----------------------------------------------------------------------
    //  ANEXO D — Consistencia con SIGAD (Art. 15-16 Acuerdo MEF)
    //  El gasto computable de naturaleza 7 (grupos 73+75+77) no puede exceder
    //  el monto agregado de proyectos de inversión registrados en SIGAD.
    // -----------------------------------------------------------------------
    const totalSIGAD = { codificado: 0, devengado: 0, pagado: 0 };
    sigadProyectos.forEach((pr) => {
      totalSIGAD.codificado += Number(pr.codificado) || 0;
      totalSIGAD.devengado += Number(pr.devengado) || 0;
      totalSIGAD.pagado += Number(pr.pagado) || 0;
    });
    const hayDatosSIGAD = sigadProyectos.length > 0;
    // Art. 16: el gasto computable de naturaleza 7 (de la cédula) no puede exceder
    // el monto agregado de proyectos SIGAD. Se controla en TODO el ciclo con datos
    // SIGAD (codificado, devengado, pagado), no solo en el devengado.
    const FASES_SIGAD = ['codificado', 'devengado', 'pagado'];
    const excesoPorFase = {};
    FASES_SIGAD.forEach((f) => {
      excesoPorFase[f] = Math.max(0, (naturaleza7[f] || 0) - (totalSIGAD[f] || 0));
    });
    const fasesExcesoSIGAD = FASES_SIGAD.filter((f) => excesoPorFase[f] > 0.005);
    const sigad = {
      totalSIGAD,
      naturaleza7: {
        codificado: naturaleza7.codificado,
        devengado: naturaleza7.devengado,
        pagado: naturaleza7.pagado,
      },
      naturaleza7Dev: naturaleza7.devengado,
      hayDatos: hayDatosSIGAD,
      excesoPorFase,
      fasesExceso: fasesExcesoSIGAD,
      exceso: excesoPorFase.devengado,
      valido: !hayDatosSIGAD || fasesExcesoSIGAD.length === 0,
      mensaje:
        hayDatosSIGAD && fasesExcesoSIGAD.length > 0
          ? `El gasto computable de naturaleza 7 supera el total de proyectos SIGAD en: ${fasesExcesoSIGAD.join(
              ', '
            )} (Art. 16 Acuerdo MEF-MEF-2026-0012-A).`
          : null,
    };

    // -----------------------------------------------------------------------
    //  ANEXO E / Grupo 88 — gating por certificación (Art. 18 Acuerdo MEF)
    //  Si la certificación no está completa, el Grupo 88 NO se computa.
    // -----------------------------------------------------------------------
    const tieneGrupo88 = grupo88.devengado !== 0 || grupo88.codificado !== 0;
    // Art. 18: la certificación adicional sólo es válida si reúne la TOTALIDAD de
    // las especificaciones. Aquí se exige, además de la atestación suscrita
    // (cert88), que el Anexo E desagregue las transferencias y que en cada una
    // conste la APLICACIÓN de los recursos transferidos (proyectos de inversión o
    // adquisición/mantenimiento/reposición/mejora de bienes y activos de capital).
    // Sin esas especificaciones la certificación no se considera válida y, en
    // consecuencia, el Grupo 88 no se computa.
    const cert88Datos =
      transferencias88.length > 0 && transferencias88.every((t) => !!t.aplicacion);
    const cert88Completa = !!cert88 && cert88Datos;

    // Desagregado del Anexo E (lo reportado por entidad receptora) y validación
    // de consistencia: el Grupo 88 desagregado NO puede superar el Grupo 88 de la
    // cédula presupuestaria (datos cargados). Se controla por codificado y
    // devengado.
    const grupo88Desg = cero();
    transferencias88.forEach((t) => sumarEn(grupo88Desg, t));
    const hayDesg88 = transferencias88.length > 0;
    // La consistencia se controla en TODO el ciclo presupuestario: el desagregado
    // del Anexo E no puede superar el Grupo 88 de la cédula en ninguna fase
    // (inicial, reformas, codificado, devengado, pagado).
    const exceso88 = cero();
    FASES_COL.forEach((f) => {
      exceso88[f] = Math.max(0, (grupo88Desg[f] || 0) - (grupo88[f] || 0));
    });
    const fasesExceso = FASES_COL.filter((f) => exceso88[f] > 0.005);
    const consistente88 = !hayDesg88 || fasesExceso.length === 0;

    const grupo88Computable = !tieneGrupo88 || cert88Completa;

    // -----------------------------------------------------------------------
    //  ANEXO C — Indicador por fase (Art. 198.3 + Art. 9-10 Acuerdo MEF)
    //  Indicador (%) = (Gasto computable / Egresos no financieros) × 100.
    //  Se reportan dos valores:
    //   · BRUTO     → numerador tal como se registra.
    //   · VALIDADO  → numerador ajustado por el tope SIGAD (Art. 16) y por la
    //                 certificación del Grupo 88 (Art. 18). Es el legalmente
    //                 oponible para el cumplimiento.
    // -----------------------------------------------------------------------
    const indicadores = FASES_IND.map((fase) => {
      const denom = denominadorA[fase];
      const numBruto = totalComputable[fase];

      // Componentes validados.
      const aplicaTopeSIGAD =
        hayDatosSIGAD && ['codificado', 'devengado', 'pagado'].includes(fase);
      const nat7Validado = aplicaTopeSIGAD
        ? Math.min(naturaleza7[fase], totalSIGAD[fase])
        : naturaleza7[fase];
      const g88Validado = grupo88Computable ? grupo88[fase] : 0;
      const numValidado = nat7Validado + grupo84[fase] + g88Validado;

      const indBruto = denom > 0 ? (numBruto / denom) * 100 : 0;
      const indValidado = denom > 0 ? (numValidado / denom) * 100 : 0;
      const redondear = (x) => Math.round(x * 100) / 100;

      return {
        fase,
        etiqueta: ETIQUETA_FASE[fase],
        numeradorBruto: numBruto,
        numeradorValidado: numValidado,
        denominador: denom,
        indicadorBruto: redondear(indBruto),
        indicador: redondear(indValidado), // operativo = validado
        umbral,
        cumple: indValidado >= umbral,
        brecha: Math.max(0, redondear(umbral - indValidado)),
        brechaUSD: Math.max(0, (umbral / 100) * denom - numValidado),
      };
    });

    // Fase clave para el tablero: devengado (base de la verificación definitiva,
    // Art. 13-14 Acuerdo MEF; y única base válida para 2026).
    const faseClave = indicadores.find((i) => i.fase === 'devengado') || indicadores[0];

    // -----------------------------------------------------------------------
    //  ALERTAS AUTOMÁTICAS
    // -----------------------------------------------------------------------
    const alertas = [];

    const codigosProhibidos = partidas
      .map((p) => clasificarPartida(p.codigo).codigo)
      .filter((cod) => ITEMS_PROHIBIDOS_73[cod]);
    if (codigosProhibidos.length) {
      alertas.push({
        id: 'itemsProhibidos',
        severidad: 'advertencia',
        titulo: 'Ítems excluidos detectados',
        mensaje: `Las partidas ${[...new Set(codigosProhibidos)].join(
          ', '
        )} están expresamente excluidas del gasto computable por el Art. 198.2 COOTAD.`,
        accion: 'Revisar su clasificación en el Anexo B',
      });
    }

    if (!sigad.valido) {
      alertas.push({
        id: 'inconsistenciaSIGAD',
        severidad: 'error',
        titulo: 'Inconsistencia con proyectos SIGAD',
        mensaje: `El gasto computable de naturaleza 7 (grupos 73+75+77) de la cédula supera el monto de proyectos registrados en SIGAD en: ${sigad.fasesExceso.join(
          ', '
        )} (Art. 16 Acuerdo MEF-MEF-2026-0012-A).`,
        accion: 'Revisar el Anexo D',
      });
    }

    if (tieneGrupo88 && !cert88Completa) {
      const faltaDatos = !cert88Datos;
      alertas.push({
        id: 'grupo88SinCertificacion',
        severidad: 'advertencia',
        titulo: 'Grupo 88 sin certificación válida',
        mensaje: faltaDatos
          ? 'Se registran transferencias de capital (Grupo 88) pero el Anexo E aún no especifica, por cada entidad receptora, la APLICACIÓN de los recursos transferidos que exige la certificación del Art. 18. Mientras falte esa especificación, la certificación no es válida y el Grupo 88 NO se computa.'
          : 'Se registran transferencias de capital (Grupo 88) pero la certificación adicional del Art. 18 no consta como suscrita/válida. Mientras no reúna la totalidad de las especificaciones, el Grupo 88 NO se computa (Art. 18 Acuerdo MEF).',
        accion: 'Completar la certificación del Art. 18 en el Anexo E',
      });
    }

    if (tieneGrupo88 && !consistente88) {
      alertas.push({
        id: 'grupo88Excede',
        severidad: 'error',
        titulo: 'Anexo E excede la cédula presupuestaria',
        mensaje:
          'La desagregación de transferencias del Grupo 88 (Anexo E) supera los montos del Grupo 88 registrados en la cédula presupuestaria. El detalle no puede ser mayor a lo reportado en la cédula.',
        accion: 'Ajustar los montos del Anexo E',
      });
    }

    const tieneNaturaleza7 = naturaleza7.devengado !== 0 || naturaleza7.codificado !== 0;
    if (corteInfo.obligatorioDE && tieneNaturaleza7 && !hayDatosSIGAD) {
      alertas.push({
        id: 'anexoDFaltante',
        severidad: 'advertencia',
        titulo: 'Anexo D obligatorio sin datos',
        mensaje: `Para el corte "${corteInfo.label}" el Anexo D (consistencia SIGAD) es obligatorio (Art. 12 Acuerdo MEF) y no registra proyectos.`,
        accion: 'Completar el Anexo D',
      });
    }

    if ((partidas.length > 0) && faseClave.indicador < umbral) {
      alertas.push({
        id: 'incumplimiento',
        severidad: 'critico',
        titulo: 'Riesgo de incumplimiento de la RAMP',
        mensaje: `Indicador devengado ${faseClave.indicador
          .toFixed(1)
          .replace('.', ',')}% < umbral ${umbral}%. Art. 198.6 COOTAD: ante incumplimiento definitivo, el MEF aplicará los porcentajes del Art. 271 de la Constitución e informará a la Contraloría General del Estado.`,
        accion: 'Reprogramar gasto de inversión antes del cierre',
      });
    }

    // Plazo de reporte: 30 días tras el fin del trimestre (Art. 12 Acuerdo MEF).
    let diasParaVencimiento = null;
    if (config.fechaCorte) {
      const limite = new Date(config.fechaCorte);
      limite.setDate(limite.getDate() + 30);
      diasParaVencimiento = Math.round(
        (limite - new Date()) / 86400000
      );
      if (diasParaVencimiento < 0) {
        alertas.push({
          id: 'plazoVencido',
          severidad: 'error',
          titulo: 'Plazo de reporte vencido',
          mensaje: `El plazo de 30 días para remitir los anexos al MEF venció hace ${Math.abs(
            diasParaVencimiento
          )} días (Art. 12 Acuerdo MEF).`,
          accion: 'Remitir los anexos a la brevedad',
        });
      } else if (diasParaVencimiento <= 10) {
        alertas.push({
          id: 'plazoReporte',
          severidad: 'advertencia',
          titulo: 'Plazo de reporte próximo a vencer',
          mensaje: `Faltan ${diasParaVencimiento} días para el límite de remisión de anexos al MEF (Art. 12 Acuerdo MEF: 30 días posteriores al cierre del trimestre).`,
          accion: 'Remitir Anexos A, B, C, D al MEF',
        });
      }
    }

    // Plazos legales (Art. 198.4, 198.5; Art. 12 Acuerdo MEF).
    const plazos = computePlazos(config.fechaCorte);

    // Consecuencia del incumplimiento sobre las transferencias del PGE
    // (Art. 192 COOTAD: 21%/10% → Art. 271 Constitución: ≤15%/5%).
    const consecuencia = {
      cumple: faseClave.indicador >= umbral,
      permanenteActual: 21,
      permanenteReducido: 15,
      noPermanenteActual: 10,
      noPermanenteReducido: 5,
    };

    // Alerta de publicación del indicador (Art. 198.4 COOTAD).
    if (plazos && partidas.length > 0) {
      const dp = plazos.publicacion.dias;
      if (dp < 0) {
        alertas.push({
          id: 'publicacionVencida',
          severidad: 'advertencia',
          titulo: 'Publicación del indicador vencida',
          mensaje: `Art. 198.4 COOTAD: el indicador trimestral debía publicarse en el portal institucional hasta el día 15 del mes siguiente al trimestre (venció hace ${Math.abs(
            dp
          )} días).`,
          accion: 'Publicar el indicador y su composición por ítems',
        });
      } else if (dp <= 7) {
        alertas.push({
          id: 'publicacionProxima',
          severidad: 'advertencia',
          titulo: 'Publicación del indicador próxima',
          mensaje: `Art. 198.4 COOTAD: faltan ${dp} días para publicar el indicador en el portal institucional (hasta el día 15 del mes siguiente al trimestre).`,
          accion: 'Preparar la publicación en el portal y mecanismos de participación',
        });
      }
    }

    return {
      anio,
      corte,
      corteInfo,
      umbral,
      plazos,
      consecuencia,
      resumen,
      anexoA,
      anexoB,
      naturaleza7,
      grupo84,
      grupo88,
      tieneGrupo88,
      cert88Completa,
      cert88Datos,
      grupo88Computable,
      grupo88Desg,
      exceso88,
      fasesExceso,
      consistente88,
      hayDesg88,
      sigad,
      indicadores,
      faseClave,
      alertas,
      diasParaVencimiento,
      hayDatos: partidas.length > 0,
      tieneNaturaleza7,
      fasesCol: FASES_COL,
      fasesInd: FASES_IND,
    };
  }, [partidas, config, sigadProyectos, transferencias88, cert88]);
}
