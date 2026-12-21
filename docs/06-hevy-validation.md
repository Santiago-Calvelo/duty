# 06 — Plan de validaciones técnicas y decisiones abiertas

**Estado:** pendiente. No se han ejecutado solicitudes autenticadas.

Objetivo: cerrar incertidumbres de integración antes de seleccionar arquitectura o comprometer funcionalidad dependiente de Hevy. Las pruebas pueden realizarse con una aplicación OAuth de desarrollo y cuentas de prueba autorizadas, sin construir frontend ni sistemas de autenticación definitivos.

## Matriz

| ID | Prueba | Criterio esperado / dato a obtener | Criticidad | Estado |
|---|---|---|---|---|
| V-01 | OAuth con cuenta Free | Obtener acceso autorizado y comprobar operaciones permitidas | Crítica | Pendiente |
| V-02 | OAuth con cuenta Pro | Obtener acceso autorizado y contrastar permisos | Alta | Pendiente |
| V-03 | Crear rutina en cuenta Free | Rutina visible en Hevy dentro de cuota | Crítica | Pendiente |
| V-04 | Límite de rutinas Free | Confirmar rechazo al intentar crear por encima de la cuota y error devuelto, sin sortear el límite | Alta | Pendiente |
| V-05 | Actualizar rutina con PUT | Cambios visibles en Hevy conservando su ID | Crítica | Pendiente |
| V-06 | PUT cuando cuenta Free alcanzó cuota | Confirmar si actualización está permitida y en qué condiciones | Crítica | Pendiente |
| V-07 | Actualizar prescripción | Confirmar ejercicios, series, carga, repeticiones y descansos | Crítica | Pendiente |
| V-08 | Actualizar rutina previamente usada | Confirmar integridad de entrenamientos históricos | Crítica | Pendiente |
| V-09 | Consultar entrenamiento ejecutado desde rutina | Identificar qué referencia a la rutina y qué contexto expone | Crítica | Pendiente |
| V-10 | Reutilizar rutina autorizada en dos sesiones de prueba, si permitido | Distinguir ambos entrenamientos sin asociaciones erróneas | Crítica | Pendiente |
| V-11 | Campos RPE, RIR, rangos y tipos de series | Identificar campos compatibles en escritura y lectura | Alta | Pendiente |
| V-12 | Eventos de edición y eliminación | Reflejar el historial local con paginación correcta | Alta | Pendiente |
| V-13 | Webhook tras completar entrenamiento | Confirmar acceso para OAuth, contrato y recepción | Media | Pendiente |
| V-14 | Revocar OAuth | Detectar revocación y proteger los datos disponibles | Alta | Pendiente |
| V-15 | Términos de Hevy Labs y modalidad de reutilización | Confirmar que la publicación selectiva cumple condiciones, sin eludir cuotas | Crítica | Pendiente |
| V-16 | Términos de almacenamiento y retención | Determinar datos que se pueden conservar, duración y tratamiento de bajas/revocación | Alta | Pendiente |

## Comprobaciones complementarias

- Alcance del historial accesible mediante OAuth Free y Pro; confirmar cómo se aplica el límite de tres meses de la app.
- Preferencias de unidades e identidad estable en respuesta del usuario.
- Paginación, datos incompletos y tipos de errores en endpoints relevantes.
- Límites de frecuencia para operaciones de lectura y escritura; comportamiento al recibir 429 e instrucciones de reintento.
- Cambios de cuenta/plan (por ejemplo, cuenta que mantiene rutinas tras bajar de Pro).
- Efecto de modificaciones concurrentes en Hevy, disponibilidad de marcas temporales/versiones y estrategia de detección de conflictos.
- Respuesta ante éxito incierto de POST: cómo verificar que no se crea duplicado.

## Riesgo principal

La planificación es independiente de Hevy y viable como dominio propio. El riesgo de integración más considerable es vincular una sesión planificada con un entrenamiento importado cuando la misma rutina remota ha cambiado o se ha reutilizado.

Evidencia posible a comprobar: identificador de entrenamiento, referencia a la rutina, marcas temporales, contenido de la prescripción y contexto de publicación. No se debe definir un algoritmo definitivo hasta conocer el contrato real. Mantener asociación manual cuando haya ambigüedad.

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

## Criterios de cierre

1. Confirmar funcionamiento de OAuth, publicación y actualización en cuentas objetivo.
2. Resolver V-15 antes de utilizar cualquier rotación de rutinas; si no está permitida, redefinir la publicación.
3. Verificar que modificar una rutina no compromete el historial.
4. Determinar cómo asociar sesiones y resultados de forma fiable o manual.
5. Identificar los campos de prescripción realmente soportados.
6. Confirmar límites de frecuencia, historial y retención.
7. Actualizar requisitos MVP y reglas afectadas con resultados reales.

## Decisiones pendientes de producto

| Decisión | Propuesta inicial | Estado |
|---|---|---|
| Programas activos | Uno | Validar con equipo |
| Microciclo | Siete días | Validar con equipo |
| Progresión | Manual y reglas deterministas con aprobación | Validar con equipo |
| Rutinas remotas | Publicación individual P0; semanal P1 | Depende de pruebas y términos |
| Registro en vivo | Delegado a Hevy | Dirección propuesta |
| Asociación | Automática con evidencia suficiente; alternativa manual | Detalles pendientes |
| Campos no compatibles | Mantener en DUTY e informar diferencia | Contrato pendiente |
| Retención | No asumir almacenamiento indefinido del historial remoto | Depende de términos |

## Estado de las primeras cinco etapas

| Etapa | Estado |
|---|---|
| Investigación | Documentalmente avanzada; validación pendiente |
| Definición del producto | Propuesta disponible |
| Definición MVP | 33 requisitos priorizados, sujetos a validación de integración |
| Modelado conceptual | Propuesta disponible |
| Reglas de negocio | 62 reglas iniciales, sujetas a ajustes |

Próximo paso: realizar las validaciones críticas; luego avanzar con diseño y arquitectura. No producir implementación de autenticación ni elegir stack solo para ejecutar estas pruebas.
