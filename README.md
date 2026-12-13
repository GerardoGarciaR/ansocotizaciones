# ANSO Cotizaciones

Aplicación web con Expo + React Native Web, Supabase y generación de PDF con jsPDF.

## Incluye
- Inicio de sesión con Supabase Auth (correo y contraseña).
- Alta, consulta, edición y eliminación de cotizaciones.
- Partidas editables: cantidad, descripción y precio unitario.
- Cálculo automático de importes, subtotal y total.
- Exportación PDF en tamaño carta, con diseño inspirado en el formato ANSO de referencia.
- Diseño adaptable a escritorio, tablet y móvil.

## 1. Requisitos
- Node.js LTS
- Cuenta de Supabase
- Cuenta de Vercel

## 2. Instalar
```bash
npm install
cp .env.example .env
```
Edita `.env` con la URL y la clave `anon`/publishable de tu proyecto Supabase. En Expo, las variables públicas deben comenzar con `EXPO_PUBLIC_`.

## 3. Configurar Supabase
1. Crea un proyecto en Supabase.
2. Abre **SQL Editor** y ejecuta `supabase/schema.sql`.
3. En **Authentication > Providers**, habilita Email.
4. Crea un usuario desde **Authentication > Users** o habilita el registro según tu operación.
5. Usa la URL del proyecto y la clave pública (anon/publishable) en `.env`.

La tabla aplica RLS: cada usuario solo puede consultar y modificar sus propias cotizaciones. No pongas `service_role` en el frontend.

## 4. Ejecutar localmente
```bash
npm run web
```

## 5. Publicar en Vercel
1. Sube este proyecto a un repositorio Git.
2. En Vercel importa el repositorio.
3. Build command: `npx expo export --platform web`
4. Output directory: `dist`
5. Agrega `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` en Environment Variables.
6. Deploy.

También puedes usar:
```bash
npm run build:web
vercel
```

## Notas
- El PDF se genera en el navegador y se descarga directamente.
- La información comercial de ANSO se precargó a partir del formato proporcionado. Verifica teléfonos, correo, RFC, CURP y domicilio antes de usarlo oficialmente.
- El número de cotización se propone automáticamente en el navegador; la restricción única en Supabase evita duplicados por usuario.
- Esta primera versión guarda los datos de cada cotización en una fila con partidas JSONB, para facilitar edición y mantenimiento.


### Logotipo en el PDF
El PDF incorpora el mismo archivo `assets/anso-logo.png` que utiliza la interfaz, manteniendo sus proporciones y los colores oficiales de ANSO.
