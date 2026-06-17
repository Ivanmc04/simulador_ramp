# Requisitos y configuración de la nube para producción

El **Simulador RAMP** es una aplicación **100 % estática** (solo `index.html` +
`assets/`). No tiene backend, base de datos, ni estado en servidor: todo el
procesamiento ocurre en el navegador y **los datos del GAD nunca salen del
equipo del usuario**. Por ello la infraestructura necesaria se reduce a
**almacenamiento de objetos + CDN con HTTPS**.

> PDF.js está **autohospedado** en `public/vendor/pdfjs/` (no se usa ningún CDN
> externo). Esto simplifica la Content-Security-Policy a `script-src 'self'` y
> evita dependencias de terceros.

---

## A. Tipo de infraestructura

**Necesario**
- Almacenamiento de objetos / hosting estático (AWS S3, Azure Blob `$web`, Google Cloud Storage, Netlify o Vercel).
- CDN con TLS al frente (CloudFront, Azure Front Door/CDN, Cloud CDN).
- Certificado TLS (gratuito en los cuatro proveedores).
- DNS / dominio (opcional, recomendado).

**NO necesario** (relevante para costos y contratación)
- Sin servidores de cómputo (EC2/VM/contenedores) ni funciones serverless.
- Sin base de datos, sin balanceador propio, sin VPC, sin autoescalado de cómputo.
- Sin variables de entorno ni secretos (no hay backend ni claves).
- **Costo estimado: USD 1–5/mes.**

---

## B. Requisitos mínimos
- Bucket/contenedor de objetos con lectura pública (o acceso restringido vía CloudFront OAC / Front Door).
- CDN con **TLS 1.2+** y **HTTP/2** (idealmente HTTP/3).
- Para compilar el artefacto (en CI o local): **Node 18+** y `npm ci && npm run build` → genera `dist/`.

---

## C. Configuración del hosting estático
- **Documento índice:** `index.html`.
- **Documento de error → `index.html` con HTTP 200** (fallback SPA). *Opcional:* la app navega por estado interno (no por rutas URL), pero se recomienda por robustez.
- **MIME types** correctos: `.js` → `text/javascript`, `.css` → `text/css`, `.json`, `.jpeg/.jpg` (logo).
- `vite.config.js` usa `base: './'` (rutas relativas): funciona en la raíz del dominio o en un subdirectorio del CDN.

---

## D. HTTPS / TLS y dominio
- **Forzar HTTPS** (redirección 301 HTTP → HTTPS).
- Certificado TLS administrado (ACM en `us-east-1` para CloudFront; certificado administrado de Azure/Google; automático en Netlify/Vercel).
- **HSTS:** `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
- Dominio personalizado vía **CNAME/ALIAS** al endpoint del CDN.

---

## E. Caché y compresión
| Recurso | Cabecera recomendada |
|--------|----------------------|
| `assets/*` (nombre con hash) | `Cache-Control: public, max-age=31536000, immutable` |
| `vendor/pdfjs/*` | `Cache-Control: public, max-age=31536000, immutable` |
| `index.html` | `Cache-Control: no-cache` (o `max-age=60`) |

- **Invalidar la caché del CDN** en cada despliegue (al menos `/index.html`).
- Habilitar **compresión Brotli/Gzip** en el CDN.
- En S3 el `Cache-Control` debe fijarse al subir (`aws s3 sync --cache-control ...`); no se infiere automáticamente.

---

## F. Encabezados de seguridad (recomendados)

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: DENY
Permissions-Policy: geolocation=(), microphone=(), camera=()
Content-Security-Policy: <ver abajo>
```

**Content-Security-Policy** (con PDF.js autohospedado, todo es de mismo origen):

```
default-src 'self';
script-src  'self';
worker-src  'self' blob:;
style-src   'self' 'unsafe-inline';
img-src     'self' data: blob:;
connect-src 'self';
font-src    'self';
object-src  'none';
base-uri    'self';
frame-ancestors 'none';
```

Notas:
- `worker-src 'self' blob:` → worker de PDF.js (mismo origen, con respaldo blob).
- `img-src data: blob:` → logo embebido (data URL) e impresión.
- `style-src 'unsafe-inline'` → estilos en línea de React/Recharts y de la hoja imprimible. (La impresión y la exportación PDF no usan scripts en línea, por lo que **no** se requiere `'unsafe-inline'` en `script-src`.)

---

## G. Despliegue / CI-CD
1. `npm ci`
2. `npm run build` → genera `dist/`
3. Sincronizar `dist/` al bucket (con los `Cache-Control` de la sección E)
4. Invalidar la caché del CDN (`/index.html`)

Recomendado: automatizar con GitHub Actions / Azure DevOps / Cloud Build.

---

## H. Operación y cumplimiento
- Logs de acceso del CDN (CloudFront / Front Door / Cloud Logging) — opcional.
- Alerta de presupuesto/costos.
- Región/proveedor acorde a las políticas del sector público ecuatoriano, si aplica.
- Sin analítica que capture datos del formulario (mantener la privacidad: los datos del GAD no deben salir del navegador).

---

## I. Checklist por proveedor

### AWS S3 + CloudFront
- [ ] Bucket S3 con *Block Public Access* ON y acceso vía **OAC** (Origin Access Control).
- [ ] CloudFront con `index.html` como *Default Root Object*.
- [ ] *Custom error responses* 403 y 404 → `/index.html` con código 200.
- [ ] Certificado **ACM en us-east-1** asociado a la distribución.
- [ ] *Response Headers Policy* con los encabezados de seguridad (sección F).
- [ ] *Cache Policy*: `index.html` sin caché; `assets/*` y `vendor/*` inmutables.
- [ ] Invalidación `/index.html` en cada despliegue.

### Azure Blob Storage + Front Door / CDN
- [ ] *Static website* habilitado (contenedor `$web`), documento índice y de error = `index.html`.
- [ ] Azure Front Door (o CDN) con **certificado administrado** y redirección a HTTPS.
- [ ] *Rules engine* para encabezados de seguridad y fallback a `index.html`.
- [ ] *Purge* del endpoint en cada despliegue.

### Google Cloud Storage + Cloud CDN
- [ ] Bucket con lectura pública; `MainPageSuffix=index.html`, `NotFoundPage=index.html`.
- [ ] **Balanceador de carga HTTPS externo + Cloud CDN** + certificado administrado (GCS por sí solo no ofrece HTTPS en dominio propio).
- [ ] Cabeceras de seguridad y caché vía *backend bucket* / *URL maps*.
- [ ] (Opcional) Cloud Armor.

### Netlify / Vercel (la vía más simple)
- [ ] *Build command*: `npm run build` · *Publish dir*: `dist`.
- [ ] HTTPS automático.
- [ ] **Netlify:** archivos `_headers` (encabezados de seguridad) y `_redirects` (`/* /index.html 200`).
- [ ] **Vercel:** `vercel.json` con `headers` y `rewrites` (SPA fallback).

---

## J. Ejemplo de `_headers` (Netlify)

```
/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/vendor/*
  Cache-Control: public, max-age=31536000, immutable
/index.html
  Cache-Control: no-cache
```

---

Ver también [`DEPLOY.md`](./DEPLOY.md) para los comandos de subida por proveedor.
