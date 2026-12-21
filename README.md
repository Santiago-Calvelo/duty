# DUTY — Documentación de producto

**Estado:** definición inicial de producto (v0.1) · 21 de diciembre de 2026.

DUTY es un planificador de ciclos de entrenamiento complementario a Hevy. La planificación y periodización son responsabilidad de DUTY; Hevy conserva la ejecución y registro de entrenamientos.

## Documentos

| Documento | Contenido | Estado |
|---|---|---|
| [01 — Investigación](01-hevy-research.md) | API, autenticación, límites, integración y referencias de mercado | Investigación documental; validación práctica pendiente |
| [02 — Producto](02-product-definition.md) | Problema, público, propuesta y principios | Propuesta funcional |
| [03 — MVP](03-mvp-scope.md) | Alcance, prioridades, exclusiones y criterios de aceptación | Propuesta funcional |
| [04 — Dominio](04-domain-model.md) | Conceptos, relaciones, estados y ejemplos | Modelo conceptual inicial |
| [05 — Reglas de negocio](05-business-rules.md) | 62 reglas de planificación, periodización, sincronización y seguimiento | Propuesta a validar |
| [06 — Validaciones](06-hevy-validation.md) | Pruebas y decisiones abiertas antes de arquitectura | Pendiente |
| [Frontend mobile v1](docs/frontend-mobile-v1.md) | Primera versión de la interfaz: decisiones, desviaciones, verificación y limitaciones | Implementado con datos de ejemplo |

## Dirección acordada

- Planificar el ciclo completo, con la semana como unidad de trabajo del MVP.
- Conectar una cuenta de Hevy; evitar construir registro y contraseñas propios.
- Mantener rutinas y prescripciones independientes de Hevy y publicar cuando sea necesario.
- Importar entrenamientos y comparar lo previsto con lo ejecutado.
- Diseñar una experiencia mobile-first. Stack del frontend aprobado el 21 de diciembre de 2026: Expo + React Native + Expo Router (TypeScript). Almacenamiento, backend y arquitectura de datos siguen sin decidirse.
- Respetar los límites, permisos y condiciones de Hevy.

## Convenciones

- **Documentado:** aparece en una fuente oficial; no implica que haya sido probado usando credenciales.
- **Pendiente:** requiere investigación adicional, ensayo real o confirmación de Hevy.
- **Propuesto:** decisión funcional de esta especificación que todavía puede revisarse.
- **P0:** imprescindible para completar el flujo del MVP. **P1:** deseable, no bloqueante.
- Los ejemplos de entrenamiento son ilustrativos, no recomendaciones personalizadas.

Los documentos no son especificaciones de implementación ni un contrato de datos definitivo. Las decisiones técnicas se tomarán después de las validaciones.

## Ejecutar la app (frontend mobile v1)

```
npm install
npm run web      # navegador
npm start        # Expo (Expo Go / emuladores)
npm run typecheck && npm run lint && npm test
```

Solo interfaz con datos de ejemplo: sin autenticación, backend ni integración con Hevy. Ver [docs/frontend-mobile-v1.md](docs/frontend-mobile-v1.md).
