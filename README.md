# DUTY

Planificador de ciclos de entrenamiento complementario a [Hevy](https://hevy.com). DUTY planifica y periodiza; Hevy conserva la ejecución y el registro de entrenamientos. Identidad: *Silent strength. Deep focus. Technical precision.*

**Estado:** en desarrollo (21 de diciembre de 2026). Participa en Hevy Labs, por eso usa OAuth.

## Qué hay hoy

| Área | Estado |
|---|---|
| Login con Hevy (OAuth) y sesión propia | Implementado |
| Pestaña Hevy: cuenta conectada y rutinas del usuario, con detalle (ejercicios, descansos, sets), solo lectura | Implementado, datos reales |
| Sincronización con Hevy: automática, con límite de peticiones y cooldown; el usuario no la controla | Implementado |
| Programs: programa de microciclos, mesociclos y macrociclo armado automáticamente sobre las rutinas de Hevy, editable semana a semana antes de crearlo (progresión por peso, reps o % de 1RM, RIR, descargas), series por músculo, volumen en kg y envío semanal a Hevy con un botón | Implementado; el envío se probó con una cuenta real |
| Analysis: lo planificado y lo hecho por mesociclo y ejercicio, con récords y resumen | Implementado |
| Uso offline con cola de escritura | Pendiente |

## Arquitectura

- **App** (`src/`): Expo + React Native + Expo Router, TypeScript. Web, iOS y Android; temas Abyss (oscuro) y Surface (claro).
- **Backend** (`backend/`): Fastify + Prisma + PostgreSQL. OAuth con Hevy, tokens de Hevy cifrados (AES-256-GCM), sesión con JWT. Todos los endpoints de datos exigen sesión; solo `/health` y el flujo OAuth son públicos. Los listados siempre son paginados.
- **Hevy**: las rutinas y el catálogo de ejercicios se cachean en Postgres. El cliente respeta el límite de Hevy (1000 peticiones cada 5 min por IP, compartido) con un limitador propio y reintentos ante 429.

## Ejecutar en desarrollo

Requisitos: Node 24, Docker y una app OAuth de Hevy (panel de developers).

```powershell
npm install
npm --prefix backend install
copy backend\.env.example backend\.env   # completar credenciales de Hevy y claves
npm --prefix backend run db:up           # Postgres en Docker (127.0.0.1:5433)
npm --prefix backend run db:migrate
npm --prefix backend run dev             # API en :3011, con recarga
npx expo start --web --port 3010         # app web en :3010, con recarga
```

El secreto de la app de Hevy vive solo en `backend/.env` (fuera de git); nunca va en la app.

Comprobaciones:

```powershell
npm run typecheck; npm run lint; npm test
npm --prefix backend run typecheck; npm --prefix backend test
```

Los tests del backend usan una base aparte (`duty_test`, en el mismo Postgres), que `npm test` crea y actualiza sola. La base de la app no se toca.

## Documentación

| Documento | Contenido |
|---|---|
| [01 — Investigación](docs/01-hevy-research.md) | API, autenticación, límites y referencias de mercado |
| [02 — Producto](docs/02-product-definition.md) | Problema, público, propuesta y principios |
| [03 — MVP](docs/03-mvp-scope.md) | Alcance, prioridades y criterios de aceptación |
| [04 — Dominio](docs/04-domain-model.md) | Conceptos, relaciones y estados |
| [05 — Reglas de negocio](docs/05-business-rules.md) | Reglas de planificación, periodización, sincronización y seguimiento |
| [06 — Validaciones](docs/06-hevy-validation.md) | Pruebas y decisiones abiertas sobre Hevy |
| [07 — Esquema de base de datos](docs/07-database-schema.md) | Tablas, decisiones y alcance por fase |
| [08 — Despliegue](docs/08-deploy.md) | Backend en la VPS y APK de prueba |
| [Frontend mobile v1](docs/frontend-mobile-v1.md) | Decisiones de interfaz, desviaciones y limitaciones |

Convenciones: *Documentado* = en fuente oficial de Hevy, no necesariamente probado; *Pendiente* = requiere ensayo o confirmación; *Propuesto* = decisión funcional revisable. Los documentos de producto no son un contrato de datos definitivo. Reglas de trabajo para agentes de IA: [AGENTS.md](AGENTS.md).
