# Simulador RAMP

**Simulador Interactivo de Cumplimiento de la Regla de Asignación Mínima
Prioritaria (RAMP)** para los Gobiernos Autónomos Descentralizados provinciales
y municipales del Ecuador.

Aplicación web estática (React + Vite), sin backend, sin base de datos y sin
almacenamiento local: **los datos del GAD nunca salen del navegador**.

## Fundamento legal

- **Art. 198.1 – 198.6 COOTAD** (reforma publicada en el R.O. No. 229, Sexto
  Suplemento, 23 de febrero de 2026).
- **Decreto Ejecutivo No. 392** de 22 de mayo de 2026 (Reglamento General).
- **Acuerdo Ministerial MEF-MEF-2026-0012-A** de 28 de mayo de 2026
  (Lineamientos Técnicos — formato estandarizado de los Anexos A–E).

### Regla y umbrales

| Ejercicio | Umbral mínimo | Base |
|-----------|---------------|------|
| 2026 | **65 %** | Devengado del período 1 jun – 30 nov 2026 (verificación el 1 dic 2026) |
| 2027 | **68 %** | Gradualidad — D.T. Primera |
| 2028 + | **70 %** | Porcentaje definitivo — Art. 198.1 |

`Indicador (%) = (Gasto computable [B] / Egresos no financieros [A]) × 100`

- **[A] Denominador** — Art. 198.1: total de egresos **menos** los grupos
  56, 87, 96, 97, 98 y 99.
- **[B] Numerador** — Art. 198.2: grupos 73 (subgrupos habilitados, sin los
  ítems 73.02.05/21/48/49), 75, 77, 84 y 88.

## Funcionalidades

- **Configuración** del GAD, ejercicio y corte (T1/T2/T3/Anual/Excepcional 2026).
- **Carga de datos**: ingreso manual, importación de Excel (cédula e-SIGEF, con
  mapeo automático de columnas) y extracción desde PDF (PDF.js).
- **Anexo A** — Egresos No Financieros (denominador).
- **Anexo B** — Detalle del Gasto Computable (numerador), con desagregación del
  Grupo 73 por subgrupos.
- **Anexo C** — Matriz de seguimiento por fase (inicial, codificado, devengado,
  pagado) con indicador *bruto* y *validado*.
- **Anexo D** — Consistencia con SIGAD (Art. 16): el gasto de naturaleza 7
  (grupos 73+75+77) no puede exceder el agregado de proyectos de inversión.
- **Anexo E** — Desagregación del Grupo 88 + checklist de certificación
  (Art. 18). Sin certificación válida, el Grupo 88 **no se computa**.
- **Tablero** — semáforo (CUMPLE / EN RIESGO / NO CUMPLE), tarjetas métricas,
  gráfico por fase y alertas automáticas.
- **Exportación** — anexos individuales y paquete completo en Excel (.xlsx) y
  versión HTML imprimible (→ PDF).

## Stack

React 18 · Vite · Tailwind CSS · Recharts · SheetJS (xlsx) · PDF.js (CDN).

## Uso

```bash
npm install
npm run dev      # desarrollo
npm run build    # genera /dist para desplegar
```

Pulse **“Cargar datos de ejemplo”** en la pantalla de inicio para ver un GAD
ficticio cuyo indicador (≈ 67 %) cae en la zona de riesgo de 2026.

## Despliegue

Ver [`DEPLOY.md`](./DEPLOY.md) — instrucciones para AWS S3 + CloudFront, Azure
Blob + CDN, Google Cloud Storage + Cloud CDN, Netlify y Vercel.

## Aviso

Herramienta de **apoyo referencial**. No reemplaza la verificación oficial del
ente rector de las finanzas públicas (MEF) ni la información de los sistemas
e-SIGEF / SIGAD. La responsabilidad sobre la información reportada es del GAD
(Art. 6 Acuerdo MEF-MEF-2026-0012-A).

## Estructura

```
simulador-ramp/
├── index.html
├── vite.config.js · tailwind.config.js · postcss.config.js · package.json
└── src/
    ├── main.jsx · App.jsx · index.css
    ├── constants/   clasificador.js · umbrales.js · cortes.js
    ├── data/        ejemplo.js
    ├── hooks/       usePresupuesto.js · useRamp.js
    ├── components/  ui.jsx
    ├── modules/     Configuracion · CargaDatos · AnexoA..E · Dashboard
    └── utils/       formato.js · parsearExcel.js · parsearPDF.js · exportar.js
```
