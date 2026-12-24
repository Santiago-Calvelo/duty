# 07 — Esquema de base de datos (borrador)

**Estado:** borrador para revisión. No es `schema.prisma`; define tablas, claves y decisiones de sincronización. Parte de `04-domain-model.md` y `05-business-rules.md`.

## Decisiones

| Decisión | Valor | Motivo |
|---|---|---|
| Motor / ORM | PostgreSQL + Prisma (solo en el backend) | La app móvil nunca accede a la DB; habla con el backend por HTTP. |
| Hosting | VPS propia | Postgres escucha solo en localhost o red privada; backups automáticos externos y probados. |
| Identidad | OAuth de Hevy; Duty emite su propia sesión (JWT) | El `client_secret` solo vive en el backend. Usuario único por `hevy_user_id`. |
| IDs | UUID generado en el cliente en toda entidad editable sin conexión | Permite offline sin colisiones. |
| Offline | SQLite local en el dispositivo + sync push/pull propio | Fase 2 completa; el esquema ya la contempla. |
| Conflictos (datos de Duty) | Last-write-wins por fila con `updated_at` y `version` | Un usuario, datos mayormente propios. |
| Datos de Hevy | Solo servidor → cliente | Hevy es fuente de verdad de lo registrado allí (RN-38). |

## Columnas comunes (entidades editables offline)

`id uuid PK`, `user_id uuid FK`, `created_at`, `updated_at`, `deleted_at NULL` (borrado lógico), `version int`.

## Tablas

### Identidad

| Tabla | Columnas relevantes |
|---|---|
| `user` | `id`, `hevy_user_id` **UNIQUE**, `username`, `profile_pic_url NULL`, `weight_unit NULL` (`kg` o `lbs`; NULL = sin leer), `created_at` |
| `hevy_credential` | `user_id` PK/FK, `access_token_enc`, `refresh_token_enc`, `expires_at`, `scopes`, `refresh_pending_since NULL` (un refresh quedó sin respuesta) |

El refresh token de Hevy es de un solo uso: el refresh se serializa por usuario (fila bloqueada) y el token nuevo se guarda antes de usar el access token.

### Planificación (Duty es la fuente de verdad, RN-37)

| Tabla | Columnas relevantes |
|---|---|
| `program` | `name`, `objective NULL` |
| `macrocycle` | `program_id`, `objective`, `start_date NULL`, `weeks` |
| `mesocycle` | `macrocycle_id`, `ordinal`, `phase`, `objective`, `weeks`, `deload_optional bool`, `progression jsonb` (reglas con las que se generaron las semanas) |
| `microcycle` | `mesocycle_id`, `week_index`, `status` |
| `routine_template` | `name`, `program_id NULL`, `hevy_routine_id NULL`, `content jsonb` (rutina original de Hevy, para restaurarla) |
| `planned_session` | `microcycle_id`, `template_id NULL`, `day`, `title`, `scheduled_date NULL`, `execution_status` |
| `planned_exercise` | `session_id`, `exercise_template_id`, `position`, `notes NULL`, `superset_id NULL`, `rest_seconds NULL` |
| `planned_set` | `exercise_id`, `position`, `set_type`, `reps_min NULL`, `reps_max NULL`, `load_kind NULL`, `load_value NULL`, `rpe NULL`, `rir NULL`, `rest_seconds NULL`, `duration_seconds NULL`, `distance_meters NULL`, `custom_metric NULL` |

`execution_status`: `planned | pending | completed | partial | skipped | cancelled`. Los valores ausentes son `NULL`, nunca 0 (RN-60). `load_kind` distingue absoluto y `%1RM`.

### Catálogo

| Tabla | Columnas relevantes |
|---|---|
| `exercise_template` | `hevy_id` **UNIQUE por usuario**, `title`, `type`, `primary_muscle_group`, `one_rep_max_kg NULL` (lo escribe el usuario; la sync no lo toca), `is_custom`, `raw jsonb` (caché de Hevy) |

### Rutinas de Hevy (solo lectura)

| Tabla | Columnas relevantes |
|---|---|
| `hevy_routine` | `hevy_id` **UNIQUE por usuario**, `title`, `folder_id NULL`, `hevy_updated_at`, `deleted_at NULL`, `raw jsonb` (rutina completa de Hevy: ejercicios, descansos, sets) |

Caché de las rutinas del usuario; Programs las usa como base y las actualiza cuando el usuario envía una semana. Hevy no tiene eventos de rutinas: cada sync relee la lista. Una baja en Hevy marca `deleted_at` y purga `raw` (RN-57). El historial de entrenamientos ya no se importa; las tablas `performed_*` quedan sin uso hasta la evaluación de Fase 2.

### Ejecución importada de Hevy (RN-51/52)

| Tabla | Columnas relevantes |
|---|---|
| `performed_workout` | `hevy_workout_id` **UNIQUE (user_id, hevy_workout_id)**, `title`, `started_at`, `ended_at`, `hevy_updated_at`, `raw jsonb` |
| `performed_exercise` | `workout_id`, `exercise_template_id`, `position` |
| `performed_set` | `exercise_id`, `position`, `set_type`, `reps NULL`, `weight_kg NULL`, `rpe NULL`, `duration_seconds NULL`, `distance_m NULL` |

Una baja en Hevy (evento `deleted`) marca `deleted_at`; el tratamiento de retención queda pendiente (ver abierto 1).

Analysis usa solo `performed_workout` (lee `raw`) y `sync_cursor` (recurso `workouts`); `performed_exercise` y `performed_set` siguen sin uso. Las bajas y los entrenamientos de programas borrados se eliminan. `GET /programs/:id/analysis?utcOffset=` sincroniza (como mucho cada 5 minutos) y calcula al vuelo.

### Publicación hacia Hevy (RN-46/47/48)

| Tabla | Columnas relevantes |
|---|---|
| `publication` | `session_id`, `hevy_routine_id NULL`, `status`, `payload_snapshot jsonb`, `idempotency_key` **UNIQUE**, `last_error NULL`, `last_checked_remote_at NULL`, `published_at NULL` |

`status`: `local | pending | synced | outdated | conflict | error`. Ante resultado incierto, se consulta el remoto antes de reintentar. Una modificación local nunca se publica automáticamente.

### Sincronización

| Tabla | Propósito | Columnas relevantes |
|---|---|---|
| `sync_outbox` | Cola de operaciones hacia Hevy (Fase 2) | `entity`, `entity_id`, `op`, `payload jsonb`, `idempotency_key`, `status` (`pending/sent/failed`), `attempts`, `next_attempt_at` |
| `sync_cursor` | Último punto sincronizado por recurso | `user_id`, `resource`, `cursor` (p. ej. fecha para `/v1/workouts/events`) |
| `webhook_event` | Deduplicación de webhooks | `hevy_workout_id`, `hevy_user_id`, `received_at`, `processed_at NULL`; **UNIQUE** (`hevy_workout_id`, `type`) |

El webhook responde 200 en menos de 5 s: solo inserta en `webhook_event` y procesa en segundo plano. `/v1/workouts/events` es la red de seguridad si un webhook se pierde.

### Evaluación

| Tabla | Columnas relevantes |
|---|---|
| `session_link` | `session_id`, `performed_workout_id`, `origin` (`auto/manual`), `evidence jsonb` (RN-54/55) |
| `evaluation` | `scope` (`session/week/cycle`), `scope_id`, `metrics jsonb`, `computed_at` |

## Alcance por fase

| Fase | Tablas con lógica activa |
|---|---|
| 1 (Hevy Labs) | `user`, `hevy_credential`, planificación, `exercise_template`, `hevy_routine`, `publication`, `webhook_event`, `sync_cursor`, `session_link` |
| 2 | `sync_outbox` completo, sync offline de escritura, `evaluation` |

Las tablas de Fase 2 se crean desde el inicio para evitar migraciones costosas.

## Rate limits de Hevy

| Endpoint | Límite | Se cuenta por |
|---|---|---|
| Toda petición | 1.000 / 5 min | IP |
| `POST /v1/workouts` | 1.000 / 24 h | cuenta Hevy |
| `POST /v1/routines` | 40 / 5 min | cuenta Hevy |
| `PUT /v1/routines/{routineId}` | 20 / 5 min | cuenta Hevy |
| `POST /v1/routine_folders` | 20 / 5 min | cuenta Hevy |
| `POST /v1/pinned_notes` | 100 / 5 min | cuenta Hevy |
| `POST /v1/workouts/{workoutId}/images` | 100 / 24 h | cuenta Hevy |
| `PUT /v1/body_measurements/{date}/image` | 100 / 24 h | cuenta Hevy |

Implicaciones:
- Todas las peticiones salen desde la IP de la VPS, así que el límite de 1.000 / 5 min es **compartido por todos los usuarios**. El backend necesita un limitador global y por usuario, con cola.
- `sync_outbox.next_attempt_at` se calcula según estos límites; ante un 429 se reprograma, no se marca `failed`.
- Los pulls (`/workouts/events`, catálogo) se paginan y escalonan por usuario.

## Abiertos (no cubiertos por la documentación oficial de Hevy)

1. Términos de retención y privacidad de datos de Hevy cacheados (RN-57).
2. Idempotencia de los `POST` (se asume que **no** existe).
3. Cómo pasar del límite de 10 cuentas de una app OAuth sin revisión.

Fuentes: <https://developers.hevy.com/authentication>, <https://developers.hevy.com/docs>, <https://developers.hevy.com/labs>.
