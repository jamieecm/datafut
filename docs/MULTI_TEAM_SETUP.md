# Habilitar equipos y subdominios en Datafut

## Orden de puesta en marcha

1. Aplica las migraciones que falten en Supabase SQL Editor, en orden cronológico. La migración nueva es `supabase/migrations/20261216_multi_team_foundation.sql`; requiere las tablas `profiles`, `player_stats`, `player_award_votes` y `player_awards` que usa la aplicación. No vuelvas a ejecutar scripts antiguos ya aplicados sin revisar su idempotencia.
2. En Supabase → Authentication → URL Configuration, deja `https://datafut.cl` como Site URL y agrega `https://*.datafut.cl/**` a Redirect URLs. Para desarrollo local, agrega `http://localhost:3000/**` y `http://*.localhost:3000/**`.
3. Publica los cambios al repositorio conectado a Render y despliega el servicio web de Next.js.
4. En Render → servicio `datafut` → Settings → Custom Domains, agrega y verifica `*.datafut.cl` además de `datafut.cl`. Render debe mostrar los destinos DNS de validación de certificados para el comodín.
5. En el DNS de tu dominio, conserva el registro raíz que ya apunta a Render. Agrega `*` como CNAME al hostname `onrender.com` de tu servicio y configura exactamente los CNAME `_acme-challenge` y `_cf-custom-hostname` que Render muestre para el comodín. Elimina registros AAAA de los hosts que apuntan a Render.
6. Espera la propagación DNS y verifica el comodín en Render. Luego registra el primer equipo desde `https://datafut.cl`; el administrador recibe una pantalla para nombre, slug y escudo. Después comparte `https://<slug>.datafut.cl` para que jugadores y entrenadores se unan.

La migración crea el bucket público `team-logos`, tablas/columnas base, asociación de usuarios y reglas de lectura de miembros por equipo. El primer perfil antiguo se asigna al equipo legado `academia`; los demás perfiles antiguos quedan dentro de ese mismo equipo.

## Notas

- Los logos admitidos son PNG, JPG o WebP de hasta 5 MB. La paleta se toma de los colores dominantes del escudo, se guarda en `teams.colors` y el color principal aparece en el borde de la tarjeta del jugador.
- El subdominio se genera automáticamente desde el nombre y no se puede editar. Tiene entre 3 y 40 caracteres, en minúsculas, números y guiones; si el nombre produce uno reservado o demasiado corto, se ajusta con un sufijo.
- El comodín es DNS y hosting, no una provisión automática por registro: la aplicación resuelve el equipo consultando su `slug` en Supabase.
