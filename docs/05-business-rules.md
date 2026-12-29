# 05 — Reglas de negocio

**Estado:** especificación propuesta, sujeta a validación.  
Los identificadores se mantienen estables para facilitar trazabilidad con pruebas, decisiones y requisitos futuros.

## 1. Planificación y temporalidad

| ID | Regla |
|---|---|
| RN-01 | Un usuario puede mantener múltiples programas. |
| RN-02 | Para simplificar el MVP, se propone un solo programa activo simultáneamente. |
| RN-03 | Cada mesociclo tiene objetivo y duración. |
| RN-04 | Los mesociclos de un mismo macrociclo no se superponen. |
| RN-05 | Un microciclo tiene siete días en el MVP. |
| RN-06 | Una semana contiene días de entrenamiento y descanso. |
| RN-07 | Las semanas pueden duplicarse y editarse independientemente. |
| RN-08 | Una sesión puede reprogramarse sin perder su identidad. |
| RN-09 | Las sesiones completadas conservan su prescripción histórica. |
| RN-10 | Modificar una plantilla no altera retroactivamente sesiones ejecutadas. |
| RN-11 | Las sesiones futuras pueden modificarse; si estaban publicadas, debe reflejarse la divergencia. |
| RN-12 | La duración de un ciclo puede extenderse o reducirse sin borrar su historial. |

## 2. Volumen

### Métricas

| Métrica | Definición |
|---|---|
| Volumen por ejercicio | Número de series de trabajo del ejercicio. |
| Volumen muscular directo | Series de ejercicios donde el músculo es principal. |
| Volumen muscular indirecto | Series de ejercicios donde el músculo participa como secundario. |
| Volumen semanal | Total de series de trabajo de la semana. |
| Tonelaje | Suma de carga por repeticiones; solo con datos compatibles. |
| Frecuencia muscular | Número de días distintos con trabajo muscular; directo e indirecto diferenciables. |
| Variación semanal | Diferencia absoluta o relativa respecto a la semana anterior; si la base es cero, no calcular porcentaje. |

Una serie con múltiples grupos musculares no se duplica en el volumen total de sesión. No usar equivalencias arbitrarias entre series directas e indirectas. El volumen cuantifica trabajo, no mide por sí solo calidad de estímulo ni recuperación.

| ID | Regla |
|---|---|
| RN-13 | Las series de calentamiento no cuentan como series de trabajo. |
| RN-14 | Volumen directo e indirecto se contabilizan por separado. |
| RN-15 | El volumen se calcula automáticamente desde las sesiones. |
| RN-16 | El usuario puede establecer objetivos de volumen por grupo muscular. |
| RN-17 | Se muestran desviaciones respecto de los objetivos. |
| RN-18 | No se impone un volumen universal considerado óptimo. |
| RN-19 | Se distingue volumen planificado y ejecutado. |
| RN-20 | Se calcula tonelaje solo cuando hay carga y repeticiones compatibles. |

Ejemplo ilustrativo de series directas semanales, no prescripción:

| Grupo | S1 | S2 | S3 | S4 | S5 | S6 |
|---|---:|---:|---:|---:|---:|---:|
| Pecho | 10 | 12 | 14 | 16 | 16 | 6 |
| Espalda | 12 | 14 | 16 | 18 | 18 | 8 |
| Cuádriceps | 8 | 10 | 12 | 14 | 14 | 6 |
| Bíceps | 6 | 8 | 8 | 10 | 10 | 4 |

## 3. Intensidad y esfuerzo

| Variable | Representación |
|---|---|
| Carga absoluta | kg o lb |
| Carga relativa | % de 1RM de referencia |
| Esfuerzo percibido | RPE |
| Repeticiones en reserva | RIR |
| Repeticiones | Fijas o rango |
| Descanso | Segundos |

| ID | Regla |
|---|---|
| RN-21 | Cada serie puede tener objetivos individuales. |
| RN-22 | La prescripción puede usar rangos de repeticiones. |
| RN-23 | RIR y RPE representan esfuerzo, no intensidad de carga. |
| RN-24 | No se admiten objetivos RIR y RPE contradictorios; si se convierten, usar una escala explícita y aproximada. |
| RN-25 | La carga puede quedar sin definir durante planificación inicial. |
| RN-26 | El esfuerzo observado puede diferir del planificado. |
| RN-27 | Las variables no soportadas por Hevy permanecen en DUTY. |

No confundir carga nula, desconocida o no aplicable (por ejemplo, ejercicios basados en duración). Normalizar unidades antes de comparar.

## 4. Progresión

| Método | Comportamiento |
|---|---|
| Manual | El usuario ajusta prescripciones semana a semana. |
| Por peso (lineal) | Propone subir la carga en saltos de un valor configurado, cuando el crecimiento acumulado (2,5 % por semana) alcanza para el salto. |
| Por reps (doble progresión) | Suma repeticiones cada semana con el mismo peso. El mesociclo siguiente sube la carga, si el salto es realista (mismo criterio), y las repeticiones vuelven al inicio. |
| Por % de 1RM | La carga de cada semana es un porcentaje del 1RM, que el usuario escribe o DUTY estima desde la rutina (fórmula de Epley sobre la serie con menos repeticiones; una sola estimación por ejercicio en todo el programa). Si las repeticiones de la rutina no son posibles con ese peso y el RIR de la semana, DUTY las baja; nunca las sube. Solo en ejercicios de peso y repeticiones. |
| De volumen | Propone aumentar series según regla configurada. Sin implementar. |

El salto propuesto es de 1 kg y el usuario lo cambia (mínimo 1 kg). Los pesos que propone DUTY son múltiplos de 1 kg (al sumar un salto se conserva el medio kilo); con saltos de 2,5 o 1,25 kg, del salto. El peso inicial es el de la rutina y lo que escribe el usuario no se redondea.

La unidad es la que el usuario eligió en Hevy. En libras, el salto propuesto es de 5 lb (mínimo 2,5) y los pesos son múltiplos de 5, 2,5 o 1 lb según el salto. En la base y hacia Hevy todo va en kilos.

Ejemplo matemático: con saltos de 2,5 kg y tres semanas de carga, 100 kg generan 100; 102,5; 105; 107,5 kg, y el mesociclo siguiente empieza en 102,5. Con 80 kg, la primera semana de carga espera: suma una rep y el salto llega en la segunda. No constituye recomendación de carga ni garantía de que sea apropiada.

Un programa se arma con los tres niveles juntos. El usuario elige un objetivo y sus rutinas; DUTY completa el resto y el usuario lo revisa. Todos los números se pueden cambiar: son puntos de partida, no recomendaciones (RN-18).

| Nivel | Qué se configura | Propuesta |
|---|---|---|
| Microciclo | Cómo es cada tipo de semana: qué sube en las de carga (reps, peso o % de 1RM) y, por tipo, reps, series y RIR. | Normal: RIR 3 y las series de la rutina. Carga: RIR 1. Descarga: RIR 4 y 2 series menos. Las series se dicen de más o de menos que en la rutina, y queda al menos una por ejercicio. Por reps: +1 rep y +1 serie en carga, −2 reps en descarga. Por peso: +1 kg (o 5 lb) y −1 rep en carga, 10 % menos de peso en descarga. Por % de 1RM: 75, 80 y 65 %, y cada semana de carga después de la primera suma 2,5 %. |
| Mesociclo | Cuántas semanas hay de cada tipo, siempre en el orden normal, carga y descarga; hasta 8 en total. | 1 normal, 3 de carga y 1 de descarga. |
| Macrociclo | Cuántos mesociclos, hasta 12. Cualquiera puede tener sus propias reglas y su propia cantidad de semanas. | 3. Músculo repite el mismo. Mantenimiento repite 4 semanas normales, con una serie menos, y una descarga. Fuerza va por % de 1RM y termina en un pico (2 semanas de carga desde 87,5 % y una serie menos); antes, alterna con mesociclos por reps. |

- Cada mesociclo empieza un paso más pesado que como empezó el anterior, con las reps de la rutina, también por % de 1RM. No sigue desde el peso máximo, porque con el RIR de una semana normal no saldría. Si el salto todavía no es realista, empieza con el mismo peso y una rep más. Sin semanas de carga, repite.

Combinaciones que DUTY no propone:

| Caso | Qué hace |
|---|---|
| En una semana sube el peso | Las reps quedan iguales o bajan, y no se suman series. Las series extra son solo del modo por reps. |
| Suben las reps | El peso no se mueve en todo el mesociclo. |
| El salto de peso es muy grande para el ejercicio | El peso espera y suben las reps. Cuando salta, las reps vuelven al inicio. |
| Carga más fácil que una semana normal (más RIR) | No se permite. |
| Descarga con más peso, series o reps, o con menos RIR que una normal | No se permite. |
| El % y el RIR no permiten las reps de la rutina | Bajan las reps, no el peso. Nunca suben hasta el máximo posible. |
| No queda ninguna repetición posible (95 % con RIR 4) | No se permite: se muestra el RIR más alto que entra. |
| % de descarga, normal y carga desordenados | No se permite: siempre de menor a mayor. |
| Asistidos | Progresar es quitar ayuda; la descarga la devuelve. |
| Peso corporal sin kilos | Suben las reps en los tres modos. |
| Por tiempo o distancia | Se mantienen; solo bajan las series en la descarga. |

En las reglas, los botones se frenan en el límite y explican por qué. Al editar una semana a mano se avisa y se ofrece el arreglo, pero se puede guardar igual.

- Cada ejercicio de una rutina es principal o complementario. DUTY propone complementario con 12 reps o más, y el usuario lo cambia. En las semanas de carga, los complementarios siguen como en una normal o solo suman una rep, según elija; la descarga vale para todos.
- Antes de crear el programa se ven todas las semanas y se pueden editar peso, reps, series y RIR, en una semana o también en las siguientes. Lo editado se conserva si después cambian las reglas y sigue a su semana aunque cambie de número. Si un cambio quita una semana editada, se pregunta antes.
- Los sets de un ejercicio también se editan por tipo de semana, en un mesociclo: normal, carga y descarga, set por set y con el calentamiento. Vale antes de crear el programa y con el programa en curso.
  - Lo escrito son los sets de la primera semana de ese tipo que se puede cambiar; las anteriores no se tocan (RN-09). Las demás de ese tipo conservan la diferencia que tenían con ella.
  - En las de carga se puede elegir cuánto suma cada semana después de la primera: peso, reps o % de 1RM, según el modo del mesociclo. En asistidos, el peso que suma es ayuda que se quita. Por %, las reps bajan si no entran; nunca suben.
  - Puede ir también a los mesociclos que siguen: sus semanas se mueven la misma diferencia. El salto elegido vale en los que progresan de la misma forma.
  - Si la carga queda más liviana que la normal, o la descarga más pesada, se avisa y se ofrece el arreglo; se puede guardar igual.
  - Antes de crear, el cambio sigue a su tipo de semana si después cambian las reglas. Si el mesociclo se queda sin semanas de ese tipo, se pregunta antes.
- Los programas ya creados conservan la progresión con la que se armaron. Los anteriores a los tipos de semana se editan solo semana a semana.
- Un programa creado sobre una rutina que tiene en Hevy una semana de otro parte de los sets y reps de la rutina original, con el mejor peso enviado fuera de las descargas (las semanas por % de 1RM no cuentan). Restaurar devuelve siempre la original. Si en Hevy cambiaron los ejercicios, vale la rutina de ahora.
- El reparto en días busca que cada músculo entrene dos veces por semana y que no se repita en días seguidos. Si uno entrena una sola vez, se avisa y se sugiere un día libre.
- Referencias: [ACSM 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/) (carga, series y frecuencia), [consenso sobre descargas](https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/) y [revisión sobre la puesta a punto](https://pmc.ncbi.nlm.nih.gov/articles/PMC7552788/). La evidencia no muestra que periodizar dé siempre mejores resultados: la app no lo promete. El largo de los mesociclos, los cambios de series y los topes son elecciones de DUTY.

Cada semana se muestra lo que cambia en Hevy respecto a la anterior (en la primera, respecto a la rutina original). Un ajuste rápido suma la misma diferencia a esa semana o también a las siguientes; las descargas conservan sus series.

| ID | Regla |
|---|---|
| RN-28 | Las reglas son configurables. |
| RN-29 | Una regla puede aplicarse a un ejercicio durante un mesociclo. |
| RN-30 | Las reglas generan propuestas para sesiones futuras. |
| RN-31 | El usuario puede aceptar o modificar propuestas. |
| RN-32 | La progresión puede depender del rendimiento anterior. |
| RN-33 | Si falta información suficiente, no se aplica progresión dependiente de rendimiento. |
| RN-34 | Una regla nunca modifica entrenamientos históricos. |
| RN-35 | La descarga permite reducir carga, volumen o ambos. |
| RN-36 | La descarga es opcional en cada mesociclo. |

## 5. Sincronización con Hevy

| ID | Regla |
|---|---|
| RN-37 | La planificación local es fuente de verdad de sesiones futuras. |
| RN-38 | Hevy es fuente de verdad de entrenamientos registrados allí. |
| RN-39 | Una rutina local puede existir sin rutina remota. |
| RN-40 | Publicar una sesión no elimina ni modifica su planificación original. |
| RN-41 | Una rutina remota puede reutilizarse para sesiones autorizadas únicamente si Hevy lo permite. |
| RN-42 | No se sobrescriben rutinas personales sin consentimiento explícito. |
| RN-43 | Antes de actualizar una rutina se comprueba el estado remoto. |
| RN-44 | Ante modificaciones externas, se informa el conflicto. |
| RN-45 | Un fallo de sincronización no implica pérdida de planificación. |
| RN-46 | Reintentar publicación no debe crear duplicados innecesarios; ante resultado incierto, comprobar antes de repetir. |
| RN-47 | Cada publicación conserva la prescripción enviada y el contexto necesario para reconstruirla; sujeto a los términos de retención. |
| RN-48 | Una modificación local no se publica automáticamente. |
| RN-49 | Se respetan los límites de rutina, permisos y condiciones de la cuenta. |
| RN-50 | Si una publicación semanal falla parcialmente, se informan las sesiones sincronizadas y las fallidas. |

### Comportamientos de referencia

- **Crear:** el usuario elige publicar una sesión, se verifica el estado de cuenta y se crea solo si existe capacidad autorizada.
- **Actualizar:** el usuario elige destino, el sistema verifica estado remoto y muestra cambios/conflictos. Una vez autorizados, envía la actualización; conserva la versión publicada.
- **Error:** no perder los datos locales; mostrar el motivo, posibilidad de reintento y estado real o incierto.
- **Campos incompatibles:** mantenerlos en DUTY e informar qué parte de la prescripción no se representa en Hevy.
- **Rotación:** sujeta a aprobación/condiciones; no realizar sustituciones automáticas.

## 6. Evaluación y seguimiento

| ID | Regla |
|---|---|
| RN-51 | Cada entrenamiento importado conserva ID de Hevy. |
| RN-52 | Importaciones repetidas no generan duplicados. |
| RN-53 | Un entrenamiento puede asociarse a una sesión planificada. |
| RN-54 | La asociación automática exige evidencia suficiente; un ID de rutina reutilizable puede no bastar. |
| RN-55 | El usuario puede corregir manualmente una asociación. |
| RN-56 | Un entrenamiento no planificado forma parte del historial accesible. |
| RN-57 | Se reflejan las modificaciones y bajas de Hevy; manejar eliminaciones de datos conforme a términos y privacidad. |
| RN-58 | Se conserva diferencia entre objetivos y resultados. |
| RN-59 | Una sesión omitida no equivale a una sesión incompleta. |
| RN-60 | Datos faltantes no se interpretan como cero. |
| RN-61 | La evaluación puede hacerse por sesión, semana o ciclo. |
| RN-62 | Los resultados históricos orientan la planificación del siguiente ciclo. |

### Cálculos de referencia

- Adherencia de sesiones = sesiones completadas / sesiones planificadas elegibles.
- Comparación de series = series ejecutadas / series previstas para el conjunto comparable.
- Comparación de tonelaje = tonelaje ejecutado / tonelaje planificado comparable.
- Diferenciar retrasadas, parciales, omitidas, canceladas y no asociadas; no confundir no sincronizado con no entrenado.
- Si no hay denominador válido, mostrar «no aplicable» o «sin datos».
- Los porcentajes de series o tonelaje pueden superar 100 %; esto no equivale automáticamente a mejor rendimiento.

Ejemplo coherente de evaluación semanal (ilustrativo): 3 sesiones completadas de 4 planificadas = 75 %; 54 series ejecutadas de 68 previstas ≈ 79 %. Tonelaje comparable: 92 %.

| Grupo | Series previstas | Series realizadas |
|---|---:|---:|
| Pecho | 14 | 14 |
| Espalda | 16 | 14 |
| Cuádriceps | 12 | 8 |
| Isquiotibiales | 10 | 6 |
| Bíceps | 8 | 6 |
| Tríceps | 8 | 6 |

Para este ejemplo los grupos se consideran disjuntos en el cálculo; en datos reales evitar doble conteo de una misma serie. Estos resultados cuantifican adherencia, no calidad fisiológica.

### Analysis (implementado, 29 de diciembre de 2026)

La pestaña compara, un mesociclo a la vez, lo planificado con lo hecho, y muestra también lo que bajó. Reemplaza la decisión anterior de mostrar solo avances. RN-53 a RN-56, RN-59 y los cálculos de referencia siguen sin implementar: se compara por semana y ejercicio, no por sesión.

- Cuentan los entrenamientos hechos desde rutinas del programa, dentro de sus semanas y en la hora local. Sin series de calentamiento y sin usar RPE.
- **Gráfico semanal** (también en Inicio): todos los ejercicios, solo los principales o uno. Solo suma ejercicios del plan; los agregados en Hevy se informan aparte, en el resumen.
- **Volumen en kilos:** peso × reps, con la misma cuenta para lo planificado y lo hecho. Solo donde el peso es toda la carga; un rango de reps planificado cuenta por su punto medio.
- **Peso máximo:** el set más pesado de la semana, solo con un ejercicio elegido, porque entre varios ganaría siempre el más pesado. Las semanas sin entrenar que faltan, incluida la que está en curso, muestran el planificado; las terminadas sin entrenar quedan vacías. Incluye la descarga. Aparece desde el primer peso registrado en el programa; los asistidos quedan fuera.
- **Récord:** más peso, o más repeticiones con el mismo peso, que antes dentro del programa. El primer entrenamiento de cada ejercicio no cuenta. Los ejercicios asistidos quedan fuera.
- **1RM estimado** (Epley, series de hasta 12 reps), el mejor de cada semana. El cambio va de la primera a la última semana del mesociclo, sin descargas, suba o baje.
- **Sin datos no es cero (RN-60):** las semanas posteriores a la última lectura de Hevy, o anteriores a la creación del programa, no muestran sets hechos.
- **Resumen del mesociclo:** solo semanas terminadas y leídas de Hevy por completo. La semana en curso no cuenta.

## 7. Decisiones propuestas y pendientes

- Un único programa activo (RN-02).
- Microciclo fijo de siete días (RN-05).
- Progresión asistida mediante propuestas aceptadas por usuario.
- Publicación manual bajo autorización y sin modificación de entrenamientos históricos desde DUTY.
- Validar tratamiento exacto de cancelaciones, sesiones parciales, tipos de series especiales, cardio, intervalos, ausencias y cambios de unidad antes de implementar métricas definitivas.
- Validar condiciones de asociación de sesiones y entrenamiento dividido o combinado.
