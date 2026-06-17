// Identidad institucional COMAGA. Centralizado para usarlo tanto en la UI
// (componentes React) como en la generación de exportables (utils).

// Logotipo servido desde /public. Con base relativa (vite base './'),
// import.meta.env.BASE_URL asegura que la ruta funcione en cualquier CDN.
export const LOGO_URL = `${import.meta.env.BASE_URL}comaga-logo.jpeg`;

export const MARCA = {
  sigla: 'COMAGA',
  nombre: 'Consorcio de Municipios Amazónicos y Galápagos',
};

// Colores del emblema COMAGA (para gráficos y documentos exportados).
export const COLORES = {
  azul: '#2e3192',
  naranja: '#f4a51c',
  verde: '#5cb947',
  rojo: '#e1251b',
};
