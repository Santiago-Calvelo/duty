# 01 — Investigación de Hevy e integración

**Estado:** investigación documental; pruebas autenticadas pendientes.  
**Consulta:** 21 de diciembre de 2026.

## 1. Objetivo de la integración

DUTY debe diseñar, organizar y evaluar ciclos completos, aprovechando Hevy para ejecutar y registrar sesiones. Las rutinas locales no necesitan existir simultáneamente en Hevy. La publicación bajo demanda depende de la API, permisos, cuota y condiciones de uso.

## 2. Autenticación

| Característica | API key personal | OAuth |
|---|---|---|
| Uso previsto | Scripts e integraciones personales | Aplicaciones para terceros |
| Hevy Pro | Necesario | Elegibilidad de usuarios gratuitos por verificar |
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
| `read-workout` | Sí | Historial, eventos y rendimiento |
| `modify-routine` | Sí | Leer, crear y actualizar rutinas y carpetas |
| `read-routine` | Incluido en modify-routine | Consultas de rutinas |
| `read-exercise` | Sí | Catálogo y notas disponibles |
| `modify-workout` | No | No modificar ni registrar entrenamientos en Hevy desde DUTY |
| Modificación de ejercicios | No inicialmente | Usar catálogo disponible |
| Mediciones corporales | No inicialmente | Fuera del alcance central |

Los scopes se eligen al crear la aplicación OAuth. La identidad básica del usuario está disponible según la documentación; las preferencias de unidades requieren verificar el payload.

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
| GET | `/v1/workouts` | Historial paginado |
| GET | `/v1/workouts/{workoutId}` | Detalle de entrenamiento |
| GET | `/v1/workouts/count` | Cantidad de entrenamientos |
| GET | `/v1/workouts/events` | Actualizaciones y eliminaciones desde una fecha |
| GET | `/v1/exercise_history/{exerciseTemplateId}` | Progresión por ejercicio |
| POST | `/v1/workouts` | Crear entrenamiento (fuera de MVP) |
| PUT | `/v1/workouts/{workoutId}` | Modificar entrenamiento (fuera de MVP) |
| GET | `/v1/routine_folders` | Consultar carpetas |
| GET | `/v1/routine_folders/{folderId}` | Detalle de carpeta |
| POST | `/v1/routine_folders` | Crear carpeta (opcional) |
| GET | `/v1/pinned_notes` | Notas fijadas (opcional) |
| GET | `/v1/body_measurements` | Mediciones (fuera de MVP) |
| POST | `/v1/body_measurements` | Crear mediciones (fuera de MVP) |
| PUT | `/v1/body_measurements/{date}` | Editar mediciones (fuera de MVP; confirmar ruta) |

La escritura de rutinas está documentada. Todavía hay que verificar payloads exactos para carga, repeticiones/rangos, tipo de serie, esfuerzo, descansos, notas y asociación a entrenamientos. DUTY conserva las variables no representables en la API.

## 4. Límites y consecuencias

| Restricción o condición | Impacto |
|---|---|
| Hevy gratuito: 4 rutinas; Pro: ilimitadas | Publicación selectiva, sin sobrescribir rutinas ajenas |
| Hevy gratuito: 7 ejercicios personalizados; Pro: ilimitados | Priorizar catálogo |
| Hevy gratuito: historial visible limitado a 3 meses | Verificar alcance del API; no asumir acceso total ni usarlo para evadir límites |
| Cuenta que baja de Pro | Puede conservar más de 4 rutinas sin poder crear más; no inferir cuota solo contando |
| API key y webhooks personales requieren Pro | OAuth como objetivo; webhooks OAuth pendientes |
| OAuth: 10 cuentas inicialmente | Revisión antes de distribución pública |
| No hay endpoints documentados para eliminar rutinas o entrenamientos | No depender de borrado remoto |
| No hay API documentada de periodización ni registro de entrenamientos en vivo | DUTY periodiza; importa resultados finalizados |
| No hay gestión de suscripciones ni acceso a wearables en la superficie analizada | Fuera del alcance |
| API pública con contrato susceptible de cambios | Aislar las dependencias y validar versiones al diseñar |
| Límites de frecuencia | Gestionar rate limiting y reintentos; confirmar con Hevy |

Valores reportados en la investigación inicial por una implementación comunitaria, **sin fuente recuperada ni verificación oficial**: crear rutinas 40/5 min; actualizar rutinas 20/5 min; crear carpetas 20/5 min; registrar entrenamientos 1.000/24 h. No son garantías ni requisitos de implementación; obtener límites vigentes antes de producción.

## 5. Publicación bajo demanda

Un mesociclo de seis semanas con cuatro sesiones semanales contiene 24 sesiones locales. Una posible modalidad es publicar únicamente las sesiones pertinentes, reutilizando una rutina remota mediante PUT si Hevy lo permite.

| Modalidad | Comportamiento | Prioridad |
|---|---|---|
| Individual | Publicar una sesión elegida, creando o actualizando rutina autorizada | P0 |
| Semanal | Publicar varias sesiones según cuota y rutinas autorizadas disponibles | P1 |
| Personalizada | Elegir sesiones y destino remoto explícitamente | P1 como flujo múltiple; destino explícito requerido en P0 |

No fijar cuatro espacios como restricción del dominio. El usuario puede tener más días por semana o rutinas que desea preservar. Un espacio disponible podría bastar para la publicación individual, sujeto a las validaciones.

Antes de publicar: comprobar permisos y estado remoto, identificar destino, obtener autorización, informar conflictos y conservar una instantánea de lo enviado. Una rutina remota puede representar diferentes sesiones en diferentes momentos, pero ello no debe destruir la trazabilidad.

**Condición de cumplimiento:** respetar cuotas, permisos y reglas de Hevy Labs. La reutilización debe servir a una planificación legítima y nunca prometer eludir restricciones comerciales. Confirmar explícitamente la modalidad de rotación y las condiciones de almacenamiento/retención con Hevy (V-15 y V-16). Si no está autorizada, limitar publicación a los usos permitidos y mantener la planificación local independiente.

## 6. Seguimiento

- Importar entrenamientos paginados y detalle.
- Utilizar eventos de cambios y bajas para mantener el historial consistente.
- Consultar historial por ejercicio cuando resulte útil.
- Identificar cada entrenamiento por su ID de Hevy.
- Vincular los resultados con la sesión original mediante referencias disponibles y contexto de publicación; no asumir que el ID de rutina distingue todas las sesiones.
- Ante evidencia insuficiente, ofrecer asociación manual.
- Webhooks como mejora P1 solo si el acceso OAuth y las condiciones los admiten.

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
- [Hevy Labs](https://developers.hevy.com/labs) — revisar reglas y restricciones completas antes del lanzamiento.
- [Hevy Help Centre — API personal](https://help.hevyapp.com/hc/en-us/articles/44834585028375-How-to-Access-and-Use-the-Hevy-API)
- [Hevy Help Centre — límites Free/Pro](https://help.hevyapp.com/hc/en-us/articles/35119778922263-Hevy-Pro-Subscription-How-to-get-Pro-and-What-Does-It-Include)
- [Hevy Help Centre — cambio de Pro a Free](https://help.hevyapp.com/hc/en-us/articles/38279350428695-What-will-happen-to-my-account-if-I-switch-from-Pro-to-the-free-version)
- [Boostcamp — Program Builder](https://www.boostcamp.app/features/program-builder)
- [RP Hypertrophy — Building a Mesocycle](https://hypertrophy.zendesk.com/hc/en-us/articles/43746811808023-Building-a-Mesocycle)

No se ejecutaron solicitudes autenticadas ni se inspeccionaron todos los esquemas de respuesta. Los límites reportados por terceros, el alcance efectivo OAuth Free y la compatibilidad de campos siguen pendientes. Ver [validaciones](06-hevy-validation.md).
