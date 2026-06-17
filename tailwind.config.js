/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta institucional COMAGA (azul corporativo del logotipo).
        ramp: {
          50: '#eef0fb',
          100: '#dde0f6',
          200: '#bcc1ee',
          600: '#3b40b0',
          700: '#2e3192', // azul COMAGA (color primario)
          800: '#232873',
          900: '#1a1f57',
        },
        // Acentos tomados del emblema COMAGA.
        comaga: {
          azul: '#2e3192',
          naranja: '#f4a51c',
          verde: '#5cb947',
          rojo: '#e1251b',
        },
      },
    },
  },
  plugins: [],
};
