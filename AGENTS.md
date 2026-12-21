# AGENTS.md

Reglas de trabajo para agentes de IA en este repositorio.

## Reglas de trabajo

1. **No realizar ediciones innecesarias.** Cambiar solo lo que la tarea exige. Nada de reformatear, renombrar ni "limpiar" código ajeno al pedido.
2. **Cuestionar el porqué antes de implementar.** Antes de aplicar una solicitud, verificar si tiene sentido y señalar objeciones o riesgos.
3. **Analizar distintos ángulos de solución.** Presentar cada opción con sus ventajas y desventajas antes de aplicar la que corresponda.
4. **Presentar un alcance claro antes de editar.** Indicar qué se agregará, modificará o eliminará y dónde. Esperar aprobación explícita antes de editar.
5. **Usar graphify para entender el código.** No leer el proyecto completo si se puede evitar.
6. **Validar decisiones de Hevy con la documentación oficial.** Toda decisión que involucre la API, contratos, límites, autenticación o reglas de uso de Hevy debe validarse contra su documentación oficial antes de implementarse. Si la documentación no cubre el caso, indicarlo y preguntar; no asumir.

## Fuentes oficiales de Hevy

- [Hevy Developers — Overview](https://developers.hevy.com/)
- [Hevy Developers — Authentication](https://developers.hevy.com/authentication)
- [Hevy Developers — API reference](https://developers.hevy.com/docs)
- [Hevy Labs — reglas y restricciones](https://developers.hevy.com/labs)

## Graphify

- Antes de explorar el código, consultar `graphify-out/` (skill `graphify`) para ubicar archivos, relaciones y comunidades.
- Mantener el grafo al día: después de cambios en el código, actualizarlo con graphify. No editar a mano los archivos generados en `graphify-out/`.
- Si `graphify-out/` no existe, indicarlo antes de explorar el proyecto completo.

## Contexto del proyecto

- Contexto de producto y decisiones: `docs/` (ver `docs/03-mvp-scope.md` y `docs/05-business-rules.md`).
- Descripción general: `README.md`.
