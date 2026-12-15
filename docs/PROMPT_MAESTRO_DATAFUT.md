# Datafut — inventario funcional y prompt maestro

> Documento editable para describir el proyecto a una persona o asistente de IA. Resume el estado visible en el código del repositorio; distingue las funciones conectadas de las pantallas de muestra y de los pendientes.

## 1. Resumen del proyecto

**Datafut** es una aplicación web de desarrollo futbolístico. El jugador crea una cuenta, completa su perfil, define sus posiciones y obtiene una tarjeta con atributos y valoración general. La aplicación incluye un panel de progreso y desafíos; también tiene interfaces iniciales para comunidad, ranking y gestión técnica de un equipo.

El idioma de la interfaz es español. El diseño está pensado para escritorio y móvil, con estética de fútbol/academia, fondos oscuros y acentos verdes.

## 2. Tecnologías

- Next.js 16.4.6 con App Router y TypeScript.
- React 19.3.
- Tailwind CSS 4 con integración de Turbopack.
- Supabase Auth, Postgres y Storage; clientes SSR y de navegador.
- MediaPipe Tasks Vision para intentar quitar el fondo de la foto en el navegador.
- Resend envía un correo de bienvenida al confirmar el registro, si están configurados la clave de API y un remitente autorizado.
- Lucide React para iconos; Geist como tipografía.
- Render tiene una configuración inicial en `render.yaml`; el repositorio no demuestra que el servicio o el dominio ya estén desplegados.

## 3. Funciones que ya están en el código

### Cuenta y acceso

- Registro e inicio de sesión con correo y contraseña mediante Supabase Auth.
- Validación y normalización del correo y validación de contraseña.
- Confirmación de correo y retorno a la aplicación por `/auth/callback`.
- Recuperación de contraseña mediante `/forgot-password` y cambio en `/reset-password`.
- Cierre de sesión.
- El destino tras iniciar sesión depende de si el usuario completó el onboarding.
- Rutas privadas consultan al usuario autenticado en el servidor.

### Onboarding y perfil del jugador

- Asistente de onboarding para configurar el perfil del jugador.
- Campo de apodo.
- Selector visual de posiciones sobre un campo. Hay 12 códigos: POR, DFC, LI, LD, MCD, MC, MCO, MI, MD, EI, ED y DC.
- Permite hasta tres posiciones en total: una principal y hasta dos secundarias.
- Carga y preparación de fotografía. Se aceptan JPG, PNG, WEBP y, según el navegador, HEIC/HEIF/AVIF; las imágenes se reducen para el límite de Storage.
- El código intenta recortar el fondo con MediaPipe en el navegador y ofrece errores al usuario.
- La foto del jugador se sube al bucket `player-avatars` de Supabase Storage y la URL se guarda en el perfil.
- El perfil incluye posición principal, posiciones secundarias, apodo, avatar y estado de onboarding.

**Estado a tener presente:** se corrigió la selección de la máscara para no asumir que la clase `1` representa a la persona. Si el modelo no identifica píxeles de la persona, la app conserva la fotografía original y muestra un mensaje en vez de guardar una imagen transparente vacía. Falta validar esta corrección en el dispositivo que reportó el problema.

### Tarjeta, atributos y valoración

- Tarjeta visual de jugador con foto, posición, atributos, valoración y rareza.
- Atributos: ritmo, tiro, pase, regate, defensa y físico.
- OVR calculado con ponderaciones distintas según la posición principal.
- Rarezas: Bronce, Plata y Oro; los umbrales están en el código de valoración.
- Validación de atributos entre 1 y 99.
- Indicador de avance hacia la siguiente rareza.

### Panel del jugador

- `/dashboard`: saludo, tarjeta/resumen del jugador, atributo destacado y accesos a otras secciones.
- `/dashboard/progreso`: desglose de atributos, valoración general y progreso de rareza.
- `/dashboard/desafios`: catálogo semanal de desafíos para entrenar atributos.
- `/dashboard/entrenar`: redirige a la sección de desafíos.
- El registro de un desafío llama al RPC de Supabase `complete_player_challenge` y espera actualizar el progreso y los atributos.
- `/dashboard/comunidad` incluye votaciones semanales de “Jugador experto” y “Jugador del partido”. Cada usuario puede emitir un voto por categoría y cambiarlo durante esa semana; se muestran los conteos agregados.
- El líder provisional ve el diseño MVP mientras dura la semana. Al comenzar otra semana, el primer acceso a las votaciones consolida al ganador anterior; ese reconocimiento queda guardado en `player_awards` y su tarjeta especial persiste.

**Dependencia de base de datos:** el repositorio incluye migraciones para las posiciones secundarias y el bucket de fotos. No se encontró en `supabase/migrations/` una migración para crear `complete_player_challenge` ni todas las tablas de perfil/estadísticas/historial que consume la aplicación. Esa parte debe confirmarse en el proyecto Supabase antes de considerar los desafíos completamente habilitados.

### Ranking y comunidad

- `/dashboard/ranking`: interfaz de rankings de OVR, goleadores y entrenamientos.
- `/dashboard/comunidad`: interfaz del vestuario, publicaciones y logros compartidos.

**Estado:** son pantallas de presentación con estados vacíos. El código indica que el ranking compartido y el feed de comunidad todavía no se guardan ni se alimentan con datos reales.

La votación sí tiene persistencia propia en Supabase; los votos individuales no se exponen directamente. Los candidatos son los perfiles con onboarding completo. El proyecto todavía no tiene una relación de jugadores por equipo/academia, así que los candidatos corresponden al conjunto de perfiles de Datafut. Si hay empate al cerrar la semana, cada líder empatado recibe el reconocimiento.

### Modo Técnico

- `/dashboard/tecnico`: prototipo de espacio para cuerpo técnico.
- Incluye pizarra con formaciones, jugadores arrastrables en formación personalizada, fases con/sin balón, estados de disponibilidad, roles, cargas, notas de rival, plan de partido, sustituciones e incidencias, cronología y microciclo semanal.
- El código incluye una plantilla de ejemplo con datos individuales por jugador y un microciclo semanal de muestra.
- La interfaz indica guardado en el navegador/dispositivo; no se debe describir como colaboración multiusuario ni como persistencia Supabase.

## 4. Datos y configuración

### Supabase

- Variables de entorno esperadas: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY` y `RESEND_FROM_EMAIL`.
- `profiles` almacena los datos de perfil que consume la aplicación.
- `player_stats` almacena los seis atributos del jugador.
- `player_challenge_completions` y el RPC `complete_player_challenge` se esperan para el historial y actualización de desafíos.
- La migración `supabase/migrations/20261215_player_awards.sql` crea votos y reconocimientos por categoría/semana, con un voto por usuario y categoría; incluye RPC protegidos para leer conteos, emitir/cambiar voto y recuperar la tarjeta ganadora.
- Migración presente: `supabase/migrations/20261201_add_secondary_positions.sql` agrega `profiles.secondary_positions`.
- Migración presente: `supabase/migrations/20261201_create_player_avatars_bucket.sql` configura el bucket público `player-avatars`, límite de 5 MB y políticas para que cada usuario suba/elimine objetos en su propia carpeta.
- Migración presente: `supabase/migrations/20261215_player_stats_permissions.sql` crea las estadísticas iniciales con una función protegida de Supabase; el navegador no necesita permiso directo de inserción en `player_stats`.
- Las migraciones deben aplicarse al proyecto Supabase objetivo; Render no las ejecuta automáticamente.

### Render y dominio

- `render.yaml` define un Web Service Node para Next.js, dominio `datafut.cl`, `npm ci && npm run build`, `npm start` y variables Supabase solicitadas al crear el Blueprint.
- El plan definido es Free: el servicio puede suspenderse por inactividad y no es una elección ideal para una aplicación de producción estable.
- `.node-version` fija Node 24.22.1.
- Para completar la publicación se necesita conectar el repositorio en Render, cargar las variables, configurar/validar DNS y configurar en Supabase la URL del sitio y sus redirecciones de Auth.
- No incluir secretos, claves privadas ni valores de `.env.local` en este documento, en prompts compartidos ni en Git.

## 5. Rutas principales

| Ruta | Función |
| --- | --- |
| `/` | Registro e inicio de sesión |
| `/forgot-password` | Solicitud de recuperación de contraseña |
| `/reset-password` | Cambio de contraseña |
| `/auth/callback` | Confirmación/retorno de autenticación |
| `/onboarding` | Perfil inicial, posiciones y fotografía |
| `/dashboard` | Inicio del jugador |
| `/dashboard/progreso` | Atributos y progreso |
| `/dashboard/desafios` | Desafíos de entrenamiento |
| `/dashboard/entrenar` | Redirección a desafíos |
| `/dashboard/ranking` | Interfaz inicial de clasificación |
| `/dashboard/comunidad` | Votación semanal y estado inicial del vestuario social |
| `/dashboard/tecnico` | Prototipo de herramientas para cuerpo técnico |

## 6. Pendientes y límites conocidos

1. Validar en móvil que la máscara conserva al jugador y elimina el fondo; la corrección local aún no está confirmada en el dispositivo afectado.
2. Verificar que los recursos de MediaPipe estén presentes en el despliegue. `scripts/prepare-mediapipe-wasm.mjs` los copia desde `node_modules` durante `predev` y `prebuild`.
3. Aplicar en Supabase `20261215_player_stats_permissions.sql` y `20261215_player_awards.sql`; confirmar además todas las tablas y RPC de desafíos.
4. Completar la conexión y validación real del dominio y Render. El archivo de configuración por sí solo no publica la aplicación.
5. Construir persistencia multiusuario para Modo Técnico si se quiere usar como herramienta compartida.
6. Conectar rankings y comunidad a datos reales si se desea pasar de prototipo a función activa.
7. Configurar `RESEND_API_KEY` y `RESEND_FROM_EMAIL` con un remitente autorizado en Resend para activar el correo de bienvenida.
8. Aplicar `supabase/migrations/20261215_player_awards.sql` en Supabase para activar votos y tarjetas especiales.

## 7. Prompt maestro editable

Copia este bloque y edita los campos entre corchetes antes de reutilizarlo.

```text
Actúa como desarrollador/a senior y colaborador/a del proyecto Datafut.

## Objetivo de esta tarea
[Describe aquí qué quieres cambiar, crear, investigar o corregir.]

## Contexto del producto
Datafut es una aplicación de desarrollo futbolístico en español. Los jugadores crean una cuenta, completan un perfil con apodo y hasta tres posiciones, suben su foto, ven su tarjeta y atributos, y pueden avanzar con desafíos. También existen pantallas iniciales de ranking y comunidad y un prototipo de Modo Técnico.

## Tecnologías y estructura
- Next.js 16.4.6 App Router, React 19.3, TypeScript y Tailwind CSS 4.
- Supabase Auth, Postgres y Storage.
- MediaPipe Tasks Vision para la extracción de fondo en el navegador.
- Render es el destino de despliegue planeado; `datafut.cl` es el dominio previsto.
- Rutas principales: `/`, `/forgot-password`, `/reset-password`, `/onboarding`, `/dashboard`, `/dashboard/progreso`, `/dashboard/desafios`, `/dashboard/ranking`, `/dashboard/comunidad` y `/dashboard/tecnico`.

## Reglas de trabajo
1. Antes de editar, inspecciona el código y el estado real del repositorio. No supongas que una función de interfaz ya está conectada a la base de datos.
2. Conserva cambios existentes del usuario y no reemplaces archivos completos si basta un cambio acotado.
3. Respeta la experiencia en español, móvil y escritorio, el flujo de autenticación y los datos de perfil.
4. Usa Supabase SSR/Auth y políticas RLS de forma segura. Nunca expongas secretos, claves privadas o valores de `.env.local`.
5. Si trabajas en Next.js, revisa las guías incluidas en `node_modules/next/dist/docs/` antes de cambiar APIs o configuración. Esta versión puede tener cambios incompatibles con versiones anteriores.
6. Distingue en tu respuesta entre código implementado, persistencia real, prototipos y configuraciones que aún requieren acciones externas.
7. No declares un despliegue, migración, subida de imagen o corrección validada si no se comprobó en el entorno correspondiente.
8. Mantén el alcance de esta tarea: [agrega aquí restricciones específicas].

## Estado conocido que debes considerar
- La extracción de fondo había seleccionado la clase equivocada cuando MediaPipe no devolvía etiquetas. El código ahora usa las etiquetas o infiere la clase de persona por su distribución y evita guardar una máscara vacía; falta validarlo en el móvil afectado.
- La creación inicial de `player_stats` usa el RPC `initialize_player_stats`; aplica `supabase/migrations/20261215_player_stats_permissions.sql` si Supabase indica que falta la función.
- El repositorio tiene migraciones para posiciones secundarias y el bucket `player-avatars`.
- Los desafíos esperan el RPC `complete_player_challenge`; verifica que exista en Supabase.
- Ranking y publicaciones de comunidad siguen siendo estados de interfaz sin feed/clasificación real. La votación semanal y las tarjetas de reconocimiento sí están conectadas a Supabase, una vez aplicada su migración.
- Resend envía el correo de bienvenida desde el callback de confirmación de cuenta; sin API key o remitente configurado, la confirmación continúa sin enviar el correo.
- Modo Técnico funciona como prototipo con guardado local, no como módulo multiusuario persistido en Supabase.
- `render.yaml` prepara Render, pero no confirma que el servicio, dominio, DNS ni redirecciones Auth estén configurados.

## Qué necesito como resultado
- Implementa o analiza: [resultado esperado].
- Archivos o áreas permitidas: [opcional].
- Criterios de aceptación: [lista verificable].
- Verificación deseada: [por ejemplo: revisión estática, build o prueba manual].

Al terminar, resume qué cambió, qué verificaste, qué queda pendiente y enlaza los archivos relevantes.
```

## 8. Cómo mantener este documento

- Actualiza el inventario cuando una función pase de prototipo a persistencia real o viceversa.
- Cambia los pendientes solo después de comprobarlos en el entorno indicado.
- Mantén el prompt base general y añade los requisitos particulares de cada nueva tarea en los campos editables.
