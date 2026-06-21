// =============================================================================
//  Configuración de autenticación (Clerk)
// -----------------------------------------------------------------------------
//  El acceso al simulador está restringido: sólo entran los usuarios que el
//  administrador cree/invite desde el panel de Clerk (modo "Restricted").
//
//  La PUBLISHABLE KEY es pública por diseño (viaja al navegador) y NO es un
//  secreto: identifica la instancia de Clerk, no concede privilegios. La clave
//  secreta (sk_...) jamás se incluye aquí.
//
//  Puede sobrescribirse en el despliegue con la variable de entorno
//  VITE_CLERK_PUBLISHABLE_KEY (Vercel → Settings → Environment Variables).
// =============================================================================
export const CLERK_PUBLISHABLE_KEY =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  'pk_test_bGl2ZS10b2FkLTY0LmNsZXJrLmFjY291bnRzLmRldiQ';
