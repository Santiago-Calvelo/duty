# 03 — Alcance del MVP

**Estado:** propuesta funcional inicial.

La planificación semanal constituye la unidad operativa del MVP. Debe existir un ciclo completo con prescripciones semanales, publicación bajo demanda y retorno de datos reales desde Hevy.

P0 = esencial. P1 = deseable. Las funcionalidades ligadas a Hevy están condicionadas a las pruebas del documento 06.

## Requisitos

| ID | Módulo | Funcionalidad | Prioridad |
|---|---|---|---|
| MVP-01 | Cuenta | Conectar cuenta mediante OAuth de Hevy | P0 |
| MVP-02 | Cuenta | Importar identidad y preferencias de unidades disponibles; solicitar unidad si no se expone | P0 |
| MVP-03 | Ejercicios | Importar catálogo de ejercicios | P0 |
| MVP-04 | Ejercicios | Buscar y filtrar ejercicios | P0 |
| MVP-05 | Programas | Crear, editar y archivar programas | P0 |
| MVP-06 | Ciclos | Definir macrociclos | P0 |
| MVP-07 | Ciclos | Crear mesociclos con objetivos y duración | P0 |
| MVP-08 | Ciclos | Organizar microciclos semanales | P0 |
| MVP-09 | Planificación | Distribuir sesiones dentro de la semana | P0 |
| MVP-10 | Planificación | Crear y editar rutinas locales | P0 |
| MVP-11 | Planificación | Definir series, repeticiones y cargas | P0 |
| MVP-12 | Planificación | Definir RIR, RPE y descansos objetivo | P0 |
| MVP-13 | Planificación | Duplicar rutinas y semanas | P0 |
| MVP-14 | Planificación | Modificar semanas independientemente | P0 |
| MVP-15 | Periodización | Definir objetivos semanales | P0 |
| MVP-16 | Periodización | Calcular volumen por grupo muscular | P0 |
| MVP-17 | Periodización | Visualizar evolución del volumen | P0 |
| MVP-18 | Periodización | Planificar semanas de descarga | P0 |
| MVP-19 | Progresión | Definir reglas simples de progresión | P0 |
| MVP-20 | Sincronización | Consultar rutinas existentes en Hevy | P0 |
| MVP-21 | Sincronización | Publicar una rutina local | P0 |
| MVP-22 | Sincronización | Actualizar rutina remota autorizada | P0 |
| MVP-23 | Sincronización | Publicar una semana completa | P1 |
| MVP-24 | Sincronización | Importar rutinas de Hevy como plantillas | P1 |
| MVP-25 | Seguimiento | Importar historial accesible de entrenamientos | P0 |
| MVP-26 | Seguimiento | Asociar entrenamientos a sesiones planificadas | P0 |
| MVP-27 | Seguimiento | Comparar objetivos y resultados | P0 |
| MVP-28 | Seguimiento | Calcular cumplimiento semanal | P0 |
| MVP-29 | Seguimiento | Visualizar progresión por ejercicio | P0 |
| MVP-30 | Seguimiento | Evaluar resultados del mesociclo | P0 |
| MVP-31 | Seguimiento | Actualización por webhooks, si compatibles | P1 |
| MVP-32 | Historial | Consultar ciclos anteriores | P0 |
| MVP-33 | Historial | Duplicar un ciclo anterior | P1 |

## Excluido

| Funcionalidad | Motivo |
|---|---|
| Registro propio con contraseñas | OAuth como dirección |
| Registro de series en vivo y cronómetro | Hevy resuelve ejecución |
| Generación automática de programas con IA | Resolver primero planificación manual |
| Ajustes automáticos de fatiga | Requieren información y validación |
| Nutrición | Fuera del dominio |
| Wearables | No necesarios |
| Social | No aporta al flujo mínimo |
| Clientes y entrenadores | Extiende alcance |
| Monetización | No necesaria para validar en Hevy Labs |

La experiencia es móvil. La decisión de implementación nativa, híbrida o web no se cierra en esta etapa.

## Criterios de aceptación de extremo a extremo

| Caso | Resultado requerido |
|---|---|
| Conexión | El usuario autoriza Hevy, se identifica y accede a datos permitidos; la negativa o revocación se maneja sin borrar el plan. |
| Planificación | Puede crear un macrociclo, un mesociclo con objetivo y varias semanas; programar sesiones, prescripciones y descanso. |
| Reutilización | Puede duplicar una semana y ajustar una sesión futura sin alterar la original ni el historial. |
| Análisis previo | Se recalculan automáticamente volumen, frecuencia y objetivos al editar prescripciones; directos e indirectos separados. |
| Progresión | Puede definir reglas y revisar propuestas, aceptarlas o corregirlas. |
| Publicación | Puede crear o actualizar una rutina autorizada, de acuerdo con permisos y cuota, conservando el plan y lo enviado. |
| Límites y conflictos | Se informa falta de capacidad, incompatibilidad, cambio remoto o error; no se sobrescriben rutinas personales ni se pierde planificación. |
| Importación | Se importan entrenamientos accesibles, se evita duplicación y se reflejan eventos de modificación/baja. |
| Asociación | Vincular entrenamiento a sesión automáticamente cuando es inequívoco, o manualmente cuando no lo es. |
| Evaluación | Ver cumplimiento, diferencias de carga, repeticiones, series y datos faltantes por sesión, semana y mesociclo. |
| Historial | Consultar ciclos anteriores y sus prescripciones/resultados históricos. |

El MVP se considera funcional cuando permite recorrer todos los P0 de forma integrada. Los P1 no bloquean el flujo principal. Si OAuth Free o actualización de rutinas no son compatibles, revisar el alcance de integración antes de darlo por cerrado.
