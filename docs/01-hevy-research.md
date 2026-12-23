# 01 — Investigación de Hevy e integración

**Estado:** investigación documental, revisada con la documentación oficial; estado de las pruebas en [06](06-hevy-validation.md).  
**Consulta:** 21 de diciembre de 2026.

## 1. Objetivo de la integración

DUTY debe diseñar, organizar y evaluar ciclos completos, aprovechando Hevy para ejecutar y registrar sesiones. Las rutinas locales no necesitan existir simultáneamente en Hevy. La publicación bajo demanda depende de la API, permisos, cuota y condiciones de uso.

## 2. Autenticación

| Característica | API key personal | OAuth |
|---|---|---|
| Uso previsto | Scripts e integraciones personales | Aplicaciones para terceros |
| Hevy Pro | Necesario | No lo necesitan los usuarios de una integración aprobada (Términos §4); ensayo en V-01 |
| Cuenta | Una | Varias |
| Consentimiento y scopes | No granular | Sí |
| Acceso inicial | Titular de la clave | Hasta 10 cuentas |
| Distribución amplia | No aplicable | Sujeta a revisión de Hevy |
| Elección de DUTY | Solo eventual prueba técnica | Integración objetivo |

La documentación de desarrolladores presenta OAuth para iniciar sesión con Hevy. La ayuda de Hevy indica que la API personal requiere Pro. No se debe inferir que OAuth ofrece todas las operaciones a cuentas gratuitas: validar V-01 a V-06.

Flujo conceptual: redirigir al consentimiento de Hevy, recibir código de autorización, comprobar el estado, intercambiar el código por tokens, identificar al usuario y operar dentro de los permisos. El rechazo o revocación debe manejarse sin perder la planificación. No solicitar contraseñas de Hevy ni crear un sistema de contraseñas propio. La gestión técnica de sesión, secretos, tokens, callback y almacenamiento queda para arquitectura.

### Permisos

| Scope | MVP | Uso |
|---|---|---|
| `read-workout` | Incluido en `modify-workout` | No se pide aparte. Desde el 23 de diciembre de 2026 DUTY lee los entrenamientos hechos desde rutinas de un programa |
| `modify-routine` | Sí | Leer, crear y actualizar rutinas y carpetas |
| `read-routine` | Incluido en modify-routine | Consultas de rutinas |
| `read-exercise` | Sí | Catálogo y notas disponibles |
| `read-profile` | Sí | Unidades preferidas y si la cuenta es Pro |
| `modify-workout` | Se mantiene | Decisión de producto, pensando en Programs. Sin uso hoy; editar rutinas solo requiere `modify-routine` |
| Modificación de ejercicios | No inicialmente | Usar catálogo disponible |
| Mediciones corporales | No inicialmente | Fuera del alcance central |

Los scopes se eligen al crear la aplicación OAuth. El nombre de usuario y la foto se reciben siempre; las unidades y el plan requieren `read-profile`. Los Términos (§7) obligan a pedir solo los permisos esenciales.

## 3. Superficie de la API

Base: `https://api.hevyapp.com`. Contrastar la referencia OpenAPI antes de implementar tipos, paginación y contratos.

| Método | Endpoint | Uso potencial |
|---|---|---|
| GET | `/v1/user/info` | Identidad |
| GET | `/v1/routines` | Listar rutinas |
| GET | `/v1/routines/{routineId}` | Consultar y detectar cambios |
| POST | `/v1/routines` | Publicar una rutina nueva |
| PUT | `/v1/routines/{routineId}` | Modificar rutina autorizada |
| GET | `/v1/exercise_templates` | Catálogo de ejercicios |
| GET | `/v1/exercise_templates/{exerciseTemplateId}` | Detalle de ejercicio |
| POST | `/v1/exercise_templates` | Crear ejercicio personalizado (fuera de MVP) |
| GET | `/v1/workouts` | Historial paginado (fuera de alcance) |
| GET | `/v1/workouts/{workoutId}` | Detalle de entrenamiento (fuera de alcance) |
| GET | `/v1/workouts/count` | Cantidad de entrenamientos (fuera de alcance) |
| GET | `/v1/workouts/events` | Actualizaciones y eliminaciones desde una fecha (lo usa Analysis, `pageSize` máx. 10) |
| GET | `/v1/exercise_history/{exerciseTemplateId}` | Progresión por ejercicio (fuera de alcance) |
| POST | `/v1/workouts` | Crear entrenamiento (fuera de MVP) |
| PUT | `/v1/workouts/{workoutId}` | Modificar entrenamiento (fuera de MVP) |
| GET | `/v1/routine_folders` | Consultar carpetas |
| GET | `/v1/routine_folders/{folderId}` | Detalle de carpeta |
| POST | `/v1/routine_folders` | Crear carpeta (opcional) |
| GET | `/v1/pinned_notes` | Notas fijadas (opcional) |
| GET | `/v1/body_measurements` | Mediciones (fuera de MVP) |
| POST | `/v1/body_measurements` | Crear mediciones (fuera de MVP) |
| PUT | `/v1/body_measurements/{date}` | Editar mediciones (fuera de MVP; confirmar ruta) |

La escritura de rutinas está documentada: carga, repeticiones o rangos, tipo de serie, descanso por ejercicio y notas. No admite RPE ni RIR. Falta ensayarla (V-07). DUTY conserva las variables no representables en la API.

## 4. Límites y consecuencias

| Restricción o condición | Impacto |
|---|---|
| Hevy gratuito: 4 rutinas (sin contar las de programas de Hevy); Pro: ilimitadas | Publicación selectiva, sin sobrescribir rutinas ajenas |
| Hevy gratuito: 7 ejercicios personalizados; Pro: ilimitados | Priorizar catálogo |
| Hevy gratuito: historial visible limitado a 3 meses | Analysis lee desde el inicio del programa y conserva lo ya leído |
| Cuenta que baja de Pro | Puede conservar más de 4 rutinas sin poder crear más; no inferir cuota solo contando |
| API key y webhooks personales requieren Pro | OAuth como objetivo; sus webhooks no requieren Pro, pero sí permiso sobre entrenamientos, así que no se usan |
| OAuth: 10 cuentas inicialmente | Revisión antes de distribución pública |
| No hay endpoints documentados para eliminar rutinas o entrenamientos | No depender de borrado remoto |
| No hay API documentada de periodización ni registro de entrenamientos en vivo | DUTY periodiza; Hevy registra la ejecución |
| No hay gestión de suscripciones ni acceso a wearables en la superficie analizada | Fuera del alcance |
| API pública con contrato susceptible de cambios | Aislar las dependencias y validar versiones al diseñar |
| Límites de frecuencia | Gestionar rate limiting; un 429 no trae `Retry-After`, hay que esperar a que termine la ventana |
| Al desconectar una cuenta hay que borrar sus datos (Términos §9) | Implementado y ensayado con una cuenta real (V-14) |

Límites oficiales principales: 1.000 peticiones/5 min por IP; crear rutinas 40/5 min, actualizar rutinas 20/5 min y crear carpetas 20/5 min por cuenta. Tabla completa en [07](07-database-schema.md).

## 5. Publicación bajo demanda

Un mesociclo de seis semanas con cuatro sesiones semanales contiene 24 sesiones locales. Una posible modalidad es publicar únicamente las sesiones pertinentes, reutilizando una rutina remota mediante PUT si Hevy lo permite.

| Modalidad | Comportamiento | Prioridad |
|---|---|---|
| Individual | Publicar una sesión elegida, creando o actualizando rutina autorizada | P0 |
| Semanal | Publicar varias sesiones según cuota y rutinas autorizadas disponibles | P1 |
| Personalizada | Elegir sesiones y destino remoto explícitamente | P1 como flujo múltiple; destino explícito requerido en P0 |

No fijar cuatro espacios como restricción del dominio. El usuario puede tener más días por semana o rutinas que desea preservar. Un espacio disponible podría bastar para la publicación individual, sujeto a las validaciones.

Antes de publicar: comprobar permisos y estado remoto, identificar destino, obtener autorización, informar conflictos y conservar una instantánea de lo enviado. Una rutina remota puede representar diferentes sesiones en diferentes momentos, pero ello no debe destruir la trazabilidad.

**Condición de cumplimiento:** respetar cuotas, permisos y reglas de Hevy Labs. La reutilización debe servir a una planificación legítima y nunca prometer eludir restricciones comerciales. Los Términos no mencionan la rotación: confirmarla con Hevy (V-15). La retención sí está definida (V-16). Si no está autorizada, limitar publicación a los usos permitidos y mantener la planificación local independiente.

## 6. Seguimiento

DUTY lee solo los entrenamientos hechos desde rutinas de un programa, para la pestaña Analysis (decisión del 23 de diciembre de 2026, que reemplaza la del 21 de no importar historial). No usa webhooks, porque solo avisan de entrenamientos nuevos: usa `/v1/workouts/events`, que también trae cambios y bajas.

Cómo se hará el seguimiento sin esos datos está sin definir (ver [06](06-hevy-validation.md)).

## 7. Referencias de mercado

| Producto | Capacidades relevantes | Aprendizaje para DUTY |
|---|---|---|
| Boostcamp | Programas de hasta 18 semanas, siete días por semana, repeticiones, RPE y porcentaje de 1RM | Editor por semanas y objetivos variables |
| RP Hypertrophy | Construcción de mesociclos a partir de estructura y prioridades de entrenamiento | Periodización y evaluación muscular |
| Hevy | Rutinas, ejecución, historial y estadísticas | No duplicar la experiencia de ejecución |

La diferenciación es la planificación contextual integrada al registro que el usuario ya mantiene en Hevy, no la invención de la periodización.

## 8. Fuentes y límites de evidencia

- [Hevy Developers — Overview](https://developers.hevy.com/)
- [Hevy Developers — Authentication](https://developers.hevy.com/authentication)
- [Hevy Developers — API reference](https://developers.hevy.com/docs)
- [Hevy Developers — Rate limits](https://developers.hevy.com/rate-limits)
- [Hevy Developers — Developer terms](https://developers.hevy.com/terms)
- [Hevy Labs](https://developers.hevy.com/labs) — revisar reglas y restricciones completas antes del lanzamiento.
- [Hevy Help Centre — API personal](https://help.hevyapp.com/hc/en-us/articles/44834585028375-How-to-Access-and-Use-the-Hevy-API)
- [Hevy Help Centre — límites Free/Pro](https://help.hevyapp.com/hc/en-us/articles/35119778922263-Hevy-Pro-Subscription-How-to-get-Pro-and-What-Does-It-Include)
- [Hevy Help Centre — cambio de Pro a Free](https://help.hevyapp.com/hc/en-us/articles/38279350428695-What-will-happen-to-my-account-if-I-switch-from-Pro-to-the-free-version)
- [Boostcamp — Program Builder](https://www.boostcamp.app/features/program-builder)
- [RP Hypertrophy — Building a Mesocycle](https://hypertrophy.zendesk.com/hc/en-us/articles/43746811808023-Building-a-Mesocycle)

Esta investigación es documental: no incluye solicitudes autenticadas. El funcionamiento real de OAuth Free y de la escritura de rutinas sigue pendiente de ensayo. Ver [validaciones](06-hevy-validation.md).
