# 06 — Validaciones técnicas y decisiones abiertas

**Estado:** en curso. Revisado el 21 de diciembre de 2026 contra la documentación oficial de Hevy (ver [Fuentes](#fuentes)).

Con una cuenta real Free están aprobadas V-01 (conexión y lectura) y V-14 (revocación); ver [Evidencias](#evidencias).

**Decisión de producto (23 de diciembre de 2026):** DUTY lee los entrenamientos hechos desde rutinas de un programa, para mostrar avances en Analysis. Reemplaza la decisión del 21 de no solicitar el historial. El permiso ya estaba incluido en `modify-workout`.

## Estados

| Estado | Significado |
|---|---|
| Aprobada | Ensayada con una cuenta real y con evidencia registrada |
| Documentada | La fuente oficial la responde; no hace falta ensayo para decidir |
| Pendiente | Requiere ensayo con una cuenta de Hevy |
| Consultar a Hevy | La documentación no cubre el caso |
| Descartada | Ya no aplica por decisión de producto |

## Matriz

| ID | Prueba | Qué se sabe | Qué falta | Criticidad | Estado |
|---|---|---|---|---|---|
| V-01 | OAuth con cuenta Free | Los usuarios de Hevy pueden usar una integración aprobada sin Pro (Términos §4). Antes de la aprobación, la app admite hasta 10 cuentas. | Nada | Crítica | Aprobada |
| V-02 | OAuth con cuenta Pro | Mismo flujo y mismos permisos documentados. `is_pro` se lee en `GET /v1/user/info` con `read-profile`. | Conectar una cuenta Pro y registrar evidencia | Alta | Pendiente |
| V-03 | Crear rutina en cuenta Free | `POST /v1/routines` responde 201 con la rutina creada. | Ensayo; DUTY actualiza rutinas existentes, todavía no crea | Crítica | Pendiente |
| V-04 | Límite de rutinas Free | Máximo 4 rutinas; las que están dentro de programas de Hevy no cuentan. Al superarlo: 403 con `error: "routine-limit-exceeded"`. | Nada para decidir | Alta | Documentada |
| V-05 | Actualizar rutina con PUT | `PUT /v1/routines/{routineId}` responde 200 con la rutina; 404 si no existe o no es del usuario. | Nada | Crítica | Aprobada |
| V-06 | PUT con la cuota Free alcanzada | La referencia declara el 403 por cuota solo en POST, no en PUT. Es un indicio, no una confirmación. | Ensayo con una cuenta Free con 4 rutinas | Crítica | Pendiente |
| V-07 | Actualizar prescripción | Campos admitidos: ver [Campos de una rutina](#campos-de-una-rutina). | Nada; queda un [detalle de presentación](#cómo-publica-duty-un-programa) | Crítica | Aprobada |
| V-08 | Actualizar rutina previamente usada | No cubierto por la documentación. | Comparar en la app de Hevy un entrenamiento anterior, antes y después del cambio. No requiere leer el historial por API | Crítica | Pendiente |
| V-09 | Consultar entrenamiento ejecutado desde rutina | — | — | — | Descartada |
| V-10 | Distinguir dos entrenamientos de una misma rutina | — | — | — | Descartada |
| V-11 | RPE, RIR, rangos y tipos de series | Rangos de repeticiones: sí. Tipos: `warmup`, `normal`, `failure`, `dropset`. RPE: no existe en las rutinas, solo en entrenamientos. RIR: no existe en la API. | Nada para decidir | Alta | Documentada |
| V-12 | Eventos de edición y eliminación de entrenamientos | — | — | — | Descartada |
| V-13 | Webhook tras completar entrenamiento | Existe para OAuth y no requiere Pro, pero exige `read-workout` o `modify-workout` y solo avisa de entrenamientos nuevos. | — | — | Descartada |
| V-14 | Revocar OAuth | La revocación corta el acceso de inmediato (Términos §7) y obliga a borrar los datos obtenidos (§9). Ensayado: DUTY detecta la revocación, borra la cuenta y cierra la sesión. | Nada | Crítica | Aprobada |
| V-15 | Reutilizar (rotar) una rutina remota | Los Términos no la mencionan. Prohíben eludir límites (§6.f), y la sincronización continua que replica rutinas tiene menos probabilidad de aprobarse (§5). | Preguntar a Hevy antes de construirla | Crítica | Consultar a Hevy |
| V-16 | Almacenamiento y retención | Conservar los datos solo mientras sean necesarios; al desconectar, borrarlos de los sistemas activos sin demora indebida (Términos §9). Las copias de seguridad pueden esperar a su ciclo de purga. | Nada para decidir; la implementación va con V-14 | Alta | Documentada |

V-14 sube de Alta a Crítica porque el borrado es una obligación de los Términos, no solo un caso de error.

### Las que necesitan una cuenta de Hevy

| Cuándo | Pruebas | Qué hace falta |
|---|---|---|
| Ya | V-02 | Iniciar sesión en DUTY con una cuenta Pro y ver las rutinas |
| Cuando exista publicación | V-03, V-06 y V-08 | Una cuenta Free con rutinas de prueba, no las personales |

## Campos de una rutina

Según el esquema OpenAPI oficial, en lectura y escritura:

| Nivel | Campos |
|---|---|
| Rutina | título, carpeta. Las notas de la rutina solo figuran en escritura |
| Ejercicio | plantilla, superserie, descanso en segundos (`rest_seconds`), notas (`pinned_notes`) |
| Serie | tipo, peso en kg, repeticiones o rango, distancia, duración, métrica propia (pasos o pisos) |

Consecuencias para DUTY:

- El descanso es **por ejercicio**, no por serie. Un descanso distinto en cada serie se queda en DUTY (RN-27).
- RPE, RIR y % de 1RM se quedan en DUTY (RN-27).
- `notes` está obsoleto: usar `pinned_notes`. En un PUT reemplaza todas las notas del ejercicio.

## Cómo publica DUTY un programa

- Actualiza con `PUT` la misma rutina de Hevy, semana a semana. No crea rutinas. Solo envía cuando el usuario pulsa el botón (decisión del 22 de diciembre de 2026): los Términos dan menos probabilidad de aprobación a la sincronización continua (§5) y la prohíben sin aprobación expresa a las apps que reemplazan a Hevy (§6.a).
- Lee de Hevy (rutinas, catálogo y entrenos) solo cuando el usuario pulsa «Sync now», como máximo una vez cada 5 minutos, y al conectar la cuenta; al crear un programa relee las rutinas elegidas (decisión del 23 de diciembre de 2026, por el §5 de los Términos). Abrir pantallas muestra lo guardado.
- Antes de escribir lee la rutina: si cambió en Hevy desde el último envío, no la reemplaza hasta que el usuario lo permite en la app. Las notas del usuario se conservan.
- Envía solo campos propios de las rutinas: peso, reps o rango, series y su tipo, descanso y superseries. El RIR, el % de 1RM, las series por músculo y el volumen en kg se quedan en DUTY, sin notas (decisión del 22 de diciembre de 2026).
- Guarda la rutina original y puede restaurarla.
- **Sin confirmar:** si un `PUT` sin `notes` conserva las notas generales de la rutina (la API no las devuelve al leer).
- **Pendiente de corregir:** el editor web de Hevy usa un solo tipo de repeticiones por ejercicio. Si las series de trabajo llevan rango y otra serie (p. ej. el calentamiento) lleva repeticiones fijas, esa serie se ve vacía. Visto el 22 de diciembre de 2026 con FB Chest: calentamiento de 12 y series de 8 a 10. Propuesta, sin ensayar: si alguna serie del ejercicio lleva rango, enviar las fijas como rango igual (12 a 12) en `bodyFromPlan` (`backend/src/programs/plan.ts`) y comprobar cómo lo muestra Hevy.
- V-15 sigue abierta: la reutilización semanal de una rutina no está descrita en los Términos. Preguntar a Hevy antes de pedir la aprobación.

## Comprobaciones complementarias

| Tema | Estado | Detalle |
|---|---|---|
| Unidades e identidad | Documentada | `GET /v1/user/info` devuelve `id`, `weight_unit` (`kg` o `lbs`), `distance_unit` e `is_pro`. Los pesos de rutinas y entrenos van siempre en `weight_kg`. No documenta cómo redondea Hevy al mostrar libras: falta probarlo con una cuenta en `lbs` |
| Límites de frecuencia | Documentada | 1.000 peticiones / 5 min por IP; crear rutinas 40 / 5 min y actualizar 20 / 5 min por cuenta. Tabla completa en [07](07-database-schema.md) |
| Respuesta 429 | Documentada | Ventana fija, cuerpo vacío y **sin** `Retry-After`: hay que esperar a que termine la ventana |
| Paginación de rutinas | Documentada | Máximo 10 por página |
| Cuenta que baja de Pro | Pendiente | La ayuda de Hevy indica que puede conservar más de 4 rutinas; falta ver el efecto en PUT (junto con V-06) |
| Cambios simultáneos en Hevy | Pendiente | Hay `updated_at`, pero PUT no documenta ningún control de versión |
| POST con resultado incierto | Consultar a Hevy | No se documenta idempotencia; se asume que no existe |
| Alcance del historial | Descartada | DUTY no lo solicita |

## Comprobado sin cuenta real

El 21 de diciembre de 2026 se ejecutaron las pruebas automáticas del backend (`npm --prefix backend test`): 12 de 12 correctas. Usan un **Hevy simulado**, así que validan el código de DUTY y no el comportamiento de Hevy. Cubren el flujo OAuth, el refresco único del token, la importación paginada, las bajas, el 429, el borrado al revocar y el acceso a rutinas solo por su dueño.

## Diferencias encontradas en el código

Estado de cada una:

1. **Permiso `modify-workout`: se mantiene**, por decisión de producto, pensando en Programs. Permite leer, registrar y editar entrenamientos; crear y editar rutinas solo requiere `modify-routine`. Los Términos (§7) piden solicitar solo los permisos esenciales, así que conviene revisarlo antes de pedir la aprobación.
2. **Borrado al desconectar: implementado.** Si Hevy indica que el acceso fue revocado, se elimina la cuenta de DUTY con sus rutinas, catálogo y tokens. Se detecta al usar la app o, en cuentas sin uso, en una revisión cada hora de las que llevan más de un día inactivas. También borra los programas: contienen una copia de las rutinas de Hevy y los Términos (§9) obligan a borrar esos datos. Excepción: si antes un refresh quedó sin respuesta, el rechazo puede deberse a ese corte y no a una desconexión, porque cada refresh token sirve una vez. En ese caso se pide volver a entrar y los datos se conservan 7 días como máximo. Hevy no documenta este caso: el plazo es una interpretación nuestra de "sin demora indebida".
3. **Reintentos ante 429: sin corregir.** `backend/src/hevy/client.ts` reintenta a los 1, 2 y 4 segundos, pero la ventana de Hevy puede durar hasta 5 minutos. Esos reintentos casi siempre fallarán.

## Riesgo principal

Era vincular una sesión planificada con un entrenamiento importado; al no importar historial, ya no aplica.

Ahora es la **aprobación de Hevy**: sin ella DUTY queda limitada a 10 cuentas. La favorecen pedir solo los permisos necesarios (ver `modify-workout`), borrar los datos al desconectar (V-14) y no parecer una réplica de las rutinas de Hevy (V-15).

## Registro de evidencias

Copiar este bloque por prueba. No incluir tokens, credenciales, datos personales innecesarios ni secretos en logs o commits.

```text
ID:
Fecha:
Cuenta de prueba / plan:
Endpoint y método:
Condiciones previas:
Datos enviados (anonimizados):
Resultado / código HTTP:
Campos relevantes (anonimizados):
Evidencia:
Veredicto: aprobada / fallida / bloqueada
Implicaciones en MVP y reglas:
```

### Evidencias

```text
ID: V-01
Fecha: 21 de diciembre de 2026
Cuenta de prueba / plan: cuenta real de Santiago / Free
Endpoint y método: OAuth; GET /v1/exercise_templates y GET /v1/routines
Condiciones previas: acceso revocado antes (V-14); se volvió a autorizar DUTY
Resultado / código HTTP: conexión correcta y sincronización terminada sin recargar
Evidencia: observación de Santiago. La sincronización solo termina bien si Hevy responde
  a la lectura del catálogo y de las rutinas
Veredicto: aprobada
Implicaciones en MVP y reglas: una cuenta Free puede conectarse y leer sus rutinas
```

```text
ID: V-05 y V-07
Fecha: 22 de diciembre de 2026
Cuenta de prueba / plan: cuenta real de Santiago / Free
Endpoint y método: PUT /v1/routines/{routineId}
Condiciones previas: rutina FB Chest de 6 ejercicios; programa de prueba en DUTY
Resultado / código HTTP: 400 con `rep_range: null`, aunque el esquema lo admite. Al omitir
  el campo, la rutina se actualiza y conserva su ID
Evidencia: en hevy.com se vieron 82,5 kg × 9, el rango de 8 a 10 y, tras restaurar, los
  valores originales
Veredicto: aprobadas
Implicaciones en MVP y reglas: no enviar `rep_range` sin rango. Antes de comparar en
  hevy.com, entrar por la lista de rutinas: el editor abierto por URL mostró datos viejos
```

```text
ID: V-14
Fecha: 21 de diciembre de 2026
Cuenta de prueba / plan: cuenta real de Santiago / Free
Endpoint y método: POST https://hevy.com/api/token (refresh_token)
Condiciones previas: sesión iniciada en DUTY; acceso revocado desde Hevy
Resultado / código HTTP: DUTY cerró la sesión. No se capturó la respuesta de Hevy
Evidencia: observación de Santiago. El cierre de sesión se produce cuando la cuenta ya no
  existe en DUTY, y DUTY solo la borra si Hevy responde `invalid_grant`. La base de datos
  no se inspeccionó directamente
Veredicto: aprobada
Implicaciones en MVP y reglas: decidir qué se conserva de la planificación al crear Programs
```

## Criterios de cierre

1. Confirmar OAuth en cuentas Free y Pro (V-01 cumplida; falta V-02).
2. Confirmar publicación y actualización (V-05 y V-07 cumplidas; faltan V-03 y V-06).
3. Verificar que modificar una rutina no altera entrenamientos anteriores (V-08).
4. Tener respuesta de Hevy sobre V-15 antes de usar cualquier rotación; si no está permitida, redefinir la publicación.
5. Detectar la revocación y borrar los datos (V-14). **Cumplido.**
6. Actualizar los requisitos MVP y las reglas afectadas con resultados reales.

## Decisiones pendientes de producto

| Decisión | Propuesta inicial | Estado |
|---|---|---|
| Programas activos | Uno | Validar con equipo |
| Microciclo | Siete días | Validar con equipo |
| Progresión | Manual y reglas deterministas con aprobación | Validar con equipo |
| Rutinas remotas | Publicación individual P0; semanal P1 | Depende de V-03, V-06, V-08 y V-15 |
| Registro en vivo | Delegado a Hevy | Dirección propuesta |
| Historial de entrenamientos | Solo lo entrenado desde rutinas de un programa | **Decidido** (23 de diciembre de 2026) |
| Seguimiento | Solo avances (récords, 1RM estimado, totales), sin adherencia ni planificado contra hecho | **Decidido** (23 de diciembre de 2026): MVP-25 a MVP-31 y RN-53 a RN-62 quedan sin implementar |
| Campos no compatibles | Mantener en DUTY e informar la diferencia | Contrato conocido (V-11) |
| Retención | Borrar los datos de Hevy al desconectar | Exigido por los Términos (§9) |

## Fuentes

Consultadas el 21 de diciembre de 2026:

- [Authentication](https://developers.hevy.com/authentication): permisos, tokens y webhooks.
- [API reference](https://developers.hevy.com/docs) y su [esquema OpenAPI](https://developers.hevy.com/openapi.json): campos y errores.
- [Rate limits](https://developers.hevy.com/rate-limits)
- [Developer terms](https://developers.hevy.com/terms): Pro, permisos, aprobación, revocación y retención.
- [Hevy Labs](https://developers.hevy.com/labs)
