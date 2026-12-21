# 04 — Modelo conceptual del dominio

**Estado:** modelo conceptual inicial; no es un modelo relacional ni define clases o servicios.

## Jerarquía

```mermaid
flowchart TD
    A[Programa] --> B[Macrociclo]
    B --> C[Mesociclo]
    C --> D[Microciclo semanal]
    D --> E[Sesión planificada]
    E --> F[Ejercicio planificado]
    F --> G[Serie planificada]
    T[Plantilla de rutina] -. origina .-> E
    E --> P[Publicación]
    P --> R[Rutina remota de Hevy]
    E -. asociación .-> H[Entrenamiento realizado]
    E --> V[Evaluación]
    H --> V
```

## Conceptos

| Concepto | Responsabilidad |
|---|---|
| Usuario | Propietario de los planes y conexión autorizada a Hevy. |
| Programa | Agrupación de la estrategia de entrenamiento. |
| Macrociclo | Período de largo alcance con un objetivo general. |
| Mesociclo | Bloque temporal con propósito específico y duración. |
| Microciclo | Unidad semanal de planificación en el MVP. |
| Sesión planificada | Entrenamiento previsto en una fecha o posición del microciclo. |
| Plantilla de rutina | Conjunto reutilizable de ejercicios y prescripciones, independiente de una fecha. |
| Ejercicio | Movimiento identificado por el catálogo de Hevy. |
| Ejercicio planificado | Aparición de un ejercicio dentro de una sesión, con orden y prescripción. |
| Serie planificada | Objetivos de carga, repeticiones, tipo y esfuerzo, según corresponda. |
| Objetivo | Resultado esperado, cuantitativo o cualitativo, dentro de un período. |
| Regla de progresión | Criterio de cambio de prescripciones futuras. |
| Publicación | Registro de una prescripción enviada o intentada en Hevy, asociado a sesión y destino. |
| Rutina remota | Recurso mutable de Hevy identificado por su ID. |
| Entrenamiento realizado | Registro de ejecución importado desde Hevy. |
| Evaluación | Comparación entre las prescripciones y la ejecución observada. |

## Relaciones

| Origen | Relación | Destino |
|---|---|---|
| Usuario | Posee 0..N | Programas |
| Programa | Contiene 1..N | Macrociclos |
| Macrociclo | Contiene 1..N | Mesociclos |
| Mesociclo | Contiene 1..N | Microciclos |
| Microciclo | Contiene 0..N | Sesiones planificadas |
| Plantilla de rutina | Puede originar 0..N | Sesiones planificadas |
| Sesión planificada | Contiene 1..N al estar lista | Ejercicios planificados |
| Ejercicio planificado | Referencia 1 | Ejercicio de catálogo |
| Ejercicio planificado | Contiene 1..N al estar listo | Series planificadas |
| Sesión planificada | Puede originar 0..N | Publicaciones |
| Publicación | Referencia una rutina remota cuando se confirma | Rutina de Hevy |
| Rutina de Hevy | Puede representar 0..N a lo largo del tiempo | Publicaciones |
| Sesión planificada | Puede asociarse a 0..1 inicialmente | Entrenamiento realizado |
| Entrenamiento realizado | Puede asociarse a 0..1 inicialmente | Sesión planificada |
| Evaluación | Compara | Planificación y ejecución |
| Objetivo | Puede vincularse a | Ciclo, semana o ejercicio |
| Regla de progresión | Puede aplicarse a | Ejercicio dentro de un mesociclo |

Las cardinalidades de asociación 0..1 son una simplificación propuesta: revisar entrenamientos divididos o combinados antes de ampliar alcance.

Las entidades pueden existir en borrador sin sus mínimos de completitud. No se define aún cómo persistirlas.

## Distinción crítica

| Concepto | Ejemplo |
|---|---|
| Plantilla | Upper A |
| Sesión planificada | Upper A — Semana 3 — Lunes |
| Rutina remota | Upper A publicada en Hevy |
| Entrenamiento realizado | Upper A ejecutada el 11 de enero |

- Dos sesiones derivadas de la misma plantilla pueden tener cargas, repeticiones u objetivos diferentes.
- Una rutina remota es mutable; no constituye el historial de un plan.
- Cada publicación conserva la prescripción que se envió, aunque el destino se actualice luego.
- Una ejecución representa un hecho histórico; los cambios posteriores del plan no la modifican. Las correcciones o bajas de Hevy sí se reflejan según las reglas de sincronización y retención.

## Variables de prescripción y evaluación

| Variable | Significado |
|---|---|
| Volumen | Número de series de trabajo y métricas por grupo muscular |
| Carga | Peso absoluto o relativo a un 1RM de referencia |
| Esfuerzo | RPE o RIR objetivo y observado, si existe |
| Repeticiones | Cantidad fija o rango objetivo; cantidad ejecutada |
| Descanso | Tiempo objetivo entre series |
| Frecuencia | Días con estímulo en la semana |
| Tonelaje | Carga por repeticiones, cuando son comparables |
| Adherencia | Diferencia observada entre prescripción y ejecución |

No asumir que Hevy devuelve todas estas variables. Separar datos no disponibles de valores cero.

## Estados independientes

| Dimensión | Estado | Significado |
|---|---|---|
| Ejecución | Planificada | Sesión futura o prevista |
| Ejecución | Pendiente | Sesión por ejecutar o asociar |
| Ejecución | Completada | Ejecución identificada como completa |
| Ejecución | Parcial | Ejecución identificada como incompleta |
| Ejecución | Omitida | No realizada, conservada para evaluación |
| Ejecución | Cancelada | Retirada explícitamente de la prescripción |
| Publicación | Local | Sin publicación actual |
| Publicación | Pendiente | Publicación solicitada sin confirmar |
| Publicación | Sincronizada | Versión enviada confirmada en Hevy |
| Publicación | Desactualizada | La versión local difiere de lo publicado |
| Publicación | Conflicto | Divergencia remota requiere decisión |
| Publicación | Error | La operación no pudo confirmarse |

Una sesión puede estar sincronizada y pendiente de ejecución. La modificación posterior de la rutina remota no altera la evaluación histórica de la sesión.

## Ejemplo de ciclo

Programa: hipertrofia y fuerza. Macrociclo: 16 semanas.

| Bloque | Semanas | Objetivo ilustrativo |
|---|---|---|
| Mesociclo 1 | 1–6 | Hipertrofia |
| Mesociclo 2 | 7–12 | Fuerza |
| Mesociclo 3 | 13–16 | Consolidación |

Mesociclo 1: cinco semanas de carga y una descarga opcional. Ejemplo de microciclo:

| Lunes | Martes | Miércoles | Jueves | Viernes | Sábado | Domingo |
|---|---|---|---|---|---|---|
| Upper A | Lower A | Descanso | Upper B | Lower B | Descanso | Descanso |

La estructura permite cambiar cada semana sin modificar retrospectivamente sesiones anteriores. El ejemplo no impone una metodología de entrenamiento.

## Fuentes de verdad

- DUTY: planificación local, objetivos, reglas, publicaciones, asociaciones y evaluaciones.
- Hevy: recursos remotos y resultados registrados allí, sujetos a los permisos disponibles.

El sistema debe distinguir origen, prescripción vigente al momento de entrenar y versión publicada.
