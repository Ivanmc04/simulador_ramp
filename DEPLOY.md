# Despliegue del Simulador RAMP

Aplicación **100 % estática** (HTML + JS + CSS). No requiere backend, base de
datos ni servidor de aplicaciones. Los datos del GAD nunca salen del navegador.

---

## 1. Construir la aplicación

```bash
npm install
npm run build
```

Esto genera la carpeta **`dist/`** con `index.html` + `assets/`, lista para
subir a cualquier hosting de archivos estáticos o CDN.

Para probar localmente antes de desplegar:

```bash
npm run dev       # servidor de desarrollo (http://localhost:5173)
npm run preview   # sirve el build de producción
```

---

## 2A. AWS S3 + CloudFront

```bash
# Subir el build
aws s3 sync dist/ s3://nombre-bucket --delete

# 1. Habilitar "Static Website Hosting" en el bucket S3
#    (documento de índice: index.html)
# 2. Crear una distribución CloudFront apuntando al bucket
# 3. Default root object: index.html
```

Costo estimado: **$1–3/mes** para ~50 usuarios.

---

## 2B. Azure Blob Storage + CDN

```bash
# Habilitar Static Website en la cuenta de almacenamiento (contenedor $web)
az storage blob upload-batch -d '$web' -s dist/ --account-name miCuenta

# Crear un perfil de Azure CDN apuntando al endpoint web estático
```

Costo estimado: **$1–3/mes** para ~50 usuarios.

---

## 2C. Google Cloud Storage + Cloud CDN

```bash
gsutil rsync -R dist/ gs://nombre-bucket

# 1. Habilitar acceso público de lectura al bucket
# 2. Configurar MainPageSuffix = index.html
# 3. Crear un backend bucket en Cloud CDN
```

Costo estimado: **$1–3/mes** para ~50 usuarios.

---

## 2D. Netlify / Vercel (alternativa sin configurar CDN)

- **Netlify:** arrastrar la carpeta `dist/` a https://app.netlify.com/drop, o
  conectar el repositorio (build command `npm run build`, publish dir `dist`).
- **Vercel:** `vercel --prod` (framework detectado: Vite). Output dir `dist`.

---

## 3. Dominio personalizado (opcional)

```text
# Registrar un CNAME:
simulador-ramp.tudominio.gob.ec  →  URL del CDN

# Habilitar HTTPS (certificado SSL gratuito incluido en los cuatro proveedores)
```

---

## 4. Notas de configuración

- `vite.config.js` usa `base: './'` (rutas relativas), de modo que la app
  funciona tanto en la raíz del dominio como en un subdirectorio del CDN.
- **PDF.js** está **autohospedado** en `public/vendor/pdfjs/` (se copia a
  `dist/vendor/pdfjs/` en el build) y se carga de forma diferida desde el mismo
  origen. No requiere ningún CDN externo, por lo que admite una *Content
  Security Policy* estricta (`script-src 'self'`). Ver `PRODUCCION.md`.
- No se utiliza `localStorage` ni `sessionStorage`: al recargar la página el
  estado se reinicia (requisito de la consigna).

## URL final de acceso para los GAD

```text
https://simulador-ramp.tudominio.gob.ec
```
