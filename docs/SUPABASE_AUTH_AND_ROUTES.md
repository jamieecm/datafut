# Supabase Auth y rutas protegidas — Datafut

## Configuración del proyecto Supabase

1. En **Authentication → Sign In / Providers**, habilita **Email**.
2. En **Authentication → URL Configuration** configura:
   - **Site URL:** `https://datafut.cl`
   - **Redirect URLs**:
     - `https://datafut.cl/auth/callback`
     - `https://*.datafut.cl/auth/callback`
     - `http://localhost:3000/**`
     - `http://*.localhost:3000/**`
3. Si la confirmación de correo está activa, confirma que las URL de confirmación conservan la ruta de callback. El código construye el callback sobre el mismo host donde se registró o inició recuperación de contraseña.
4. En Render deben estar configuradas las variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. La aplicación no necesita exponer una `service_role` key.

## Protección implementada en la aplicación

- `src/lib/supabase/client.ts` crea el cliente de navegador.
- `src/lib/supabase/server.ts` crea el cliente de servidor con cookies.
- `src/proxy.ts` delega en `src/lib/supabase/proxy.ts` la renovación de sesión; el Proxy valida/renueva claims, pero no es la única barrera de autorización.
- `src/lib/auth/get-authenticated-profile.ts` vuelve a verificar el JWT con `auth.getClaims()`, obtiene el perfil desde `public.profiles` y dirige usuarios sin perfil o sin onboarding a su flujo correcto.
- `getAuthenticatedPlayer()` permite el dashboard de jugador; `getAuthenticatedCoach()` restringe el espacio técnico al rol `coach`.
- El layout `/dashboard` vuelve a validar sesión y perfil para todas las rutas anidadas. La gestión requiere rol `owner`.
- Los datos siguen protegidos en Supabase por RLS; el control de páginas no reemplaza esas políticas.

Las decisiones de rol se leen desde `public.profiles.role`. `user_metadata` solo contiene la selección inicial que el usuario hizo al registrarse; no se usa como fuente de autorización después de crear el perfil.
