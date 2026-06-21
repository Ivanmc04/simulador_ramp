import React from 'react';
import { SignIn } from '@clerk/clerk-react';
import { Logo, FranjaCOMAGA } from '../components/ui.jsx';

// =============================================================================
//  Pantalla de inicio de sesión (acceso restringido)
// -----------------------------------------------------------------------------
//  Se muestra cuando el usuario NO ha iniciado sesión. El simulador queda
//  totalmente detrás de este portón: nadie ve los datos sin autenticarse.
//  El alta de usuarios la realiza el administrador desde el panel de Clerk
//  (no hay auto-registro: la instancia está en modo "Restricted").
// =============================================================================
export default function Login() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-ramp-900 to-ramp-700 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
        <FranjaCOMAGA />
        <div className="px-6 pb-6 pt-7">
          {/* Encabezado de marca */}
          <div className="mb-5 flex flex-col items-center text-center">
            <Logo className="h-14 w-14" />
            <h1 className="mt-2 text-xl font-bold text-ramp-900">SIMULADOR RAMP</h1>
            <p className="text-xs text-slate-500">
              Regla de Asignación Mínima Prioritaria
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-comaga-azul">
              Consorcio de Municipios Amazónicos y Galápagos · COMAGA
            </p>
            <div className="mt-3 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-700">
              Acceso restringido — ingrese con sus credenciales
            </div>
          </div>

          {/* Formulario de Clerk (login + recuperación de contraseña) */}
          <div className="flex justify-center">
            <SignIn
              appearance={{
                elements: {
                  rootBox: 'w-full',
                  cardBox: 'w-full shadow-none',
                  card: 'shadow-none border border-slate-200',
                  footer: 'hidden',
                },
              }}
            />
          </div>

          <p className="mt-4 text-center text-[11px] text-slate-400">
            ¿No tiene acceso? Solicítelo al administrador del sistema. Toda la
            información se procesa en su navegador y no se envía a ningún servidor.
          </p>
        </div>
      </div>
    </div>
  );
}
