# 02 — Definición de producto

**Producto:** DUTY (Training Cycle Planner).  
**Categoría objetivo:** Best Utility — Hevy Labs.  
**Estado:** definición funcional inicial.

## Problema

Una rutina describe un entrenamiento, pero no necesariamente la estrategia para lograr un objetivo a lo largo de varias semanas o meses. El usuario planificador necesita responder:

- ¿Qué persigue cada bloque y semana?
- ¿Cómo evolucionan volumen, intensidad, frecuencia y progresión?
- ¿Cómo se distribuye el estímulo entre grupos musculares?
- ¿Cuándo conviene cambiar las prescripciones o planificar una descarga?
- ¿Qué ocurrió realmente y cuánto se cumplió?
- ¿Qué modificar para el siguiente ciclo?

Hoy estas decisiones suelen quedar dispersas en hojas de cálculo, aplicaciones y notas adicionales. El usuario de Hevy debe coordinar la planificación con su herramienta habitual de registro.

## Propuesta de valor

Planificar ciclos completos, controlar su evolución y evaluar su cumplimiento utilizando Hevy para ejecutar y registrar entrenamientos, sin duplicar el registro.

DUTY es una capa de planificación y evaluación, no otro workout tracker. La rutina es una pieza de un ciclo, no el centro conceptual del producto.

## Público objetivo

| Segmento | Prioridad |
|---|---|
| Usuarios de Hevy interesados en planificar | Principal |
| Deportistas intermedios y avanzados | Principal |
| Objetivos de hipertrofia o fuerza | Principal |
| Principiantes que buscan estructura | Secundaria |
| Entrenadores personales | Futuro |
| Gimnasios y organizaciones deportivas | Fuera de MVP |

## Principios

| Principio | Implicación |
|---|---|
| Planning first | El ciclo y la semana orientan las decisiones. |
| Hevy como complemento | Delegar ejecución y registro de sesiones. |
| Planificación independiente | Prescripciones y rutinas locales existen sin publicación remota. |
| Sincronización explícita | Usuario elige cuándo y qué publicar. |
| Trazabilidad | Conservar el plan, lo publicado y lo realizado. |
| Flexibilidad | No imponer una única metodología de periodización. |
| Control del usuario | Ninguna propuesta de progresión altera automáticamente el plan sin autorización. |
| Continuidad | Evaluar y comparar ciclos anteriores de forma coherente. |
| Respeto del ecosistema | Operar dentro de cuotas, permisos y términos de Hevy. |
| Mobile-first | Experiencia de planificación diseñada para móvil; sin decidir aún tecnología. |

«Local» significa propiedad del producto, en contraste con los recursos de Hevy. No implica todavía almacenamiento exclusivo en el dispositivo, sincronización offline ni una base concreta.

## Flujo central

1. Conectar Hevy y obtener los datos permitidos.
2. Crear un ciclo y definir objetivo, duración y bloques.
3. Planificar semanas, sesiones, ejercicios y prescripciones.
4. Revisar volumen, frecuencia, intensidad y progresión prevista.
5. Publicar una sesión (o semana si está disponible) en Hevy.
6. Entrenar y registrar en Hevy.
7. Importar resultados y comparar contra el plan.
8. Ajustar semanas futuras y evaluar el ciclo.

## Éxito del MVP

El usuario puede completar el flujo anterior, aunque no pueda publicar todas sus sesiones simultáneamente. Puede saber qué debe entrenar, por qué está prescrito en esa semana, qué terminó ejecutando y qué modificaciones considera para el resto del bloque.

No se requiere IA, hardware externo, video ni registro en vivo. Las mejoras de recomendación avanzada y automatización quedan para una fase posterior.

## Decisiones abiertas

- Confirmar OAuth con cuentas no Pro, escritura de rutinas y términos.
- Confirmar el alcance práctico del historial.
- Elegir posteriormente tecnología móvil, arquitectura, persistencia y experiencia de interacción.
- Validar las prioridades P0/P1 y las simplificaciones del dominio con el equipo.
