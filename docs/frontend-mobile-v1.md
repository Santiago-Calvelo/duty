# Frontend mobile v1 — decisiones, verificación y desviaciones

**Estado:** primera versión funcional del frontend mobile (21 de diciembre de 2026). Solo interfaz con datos de ejemplo locales: sin autenticación, backend ni integración con Hevy.

## Alcance entregado

- Inicio: marca, programa activo, próxima sesión, volumen e intensidad, progresión de volumen.
- Detalle de programa (`/programs/hipertrofia-q1`): Resumen / Semanas / Sesiones (control segmentado funcional), objetivo, métricas, progresión del mesociclo, semana actual.
- Navegación inferior (Inicio, Programa, Análisis, Hevy) y navegación apilada hacia el detalle con botón Volver.
- Análisis y Hevy: estados explícitos de “no disponible” (sin falsa funcionalidad).
- Gráficos SVG interactivos derivados de datos tipados: pulsa una semana para leer su dato.
- Sistema central de tokens (`src/theme`), componentes reutilizables (`src/components`), logotipo y assets en SVG real (`assets/brand`).

## Decisión aprobada

| Decisión | Aprobación |
|---|---|
| Stack: **Expo (SDK 58) + React Native + Expo Router + TypeScript** | Aprobada por el usuario antes de introducirla. El repositorio no tenía stack definido. |

## Decisiones NO aprobadas explícitamente (tomadas dentro del stack aprobado)

Requieren revisión; ninguna altera la marca.

1. **Tabs de JS con barra propia** (`expo-router/js-tabs` + `BottomNavigation`) en lugar de `NativeTabs`. La skill `expo-router` prefiere `NativeTabs`; se descartó porque la identidad exige iconos SVG propios y estados activos de marca, y `NativeTabs` usa símbolos del sistema.
2. **Dependencias añadidas:** `react-native-svg` (logo, iconos y gráficos), `@expo-google-fonts/{space-grotesk,geist,ibm-plex-mono}` (tipografías indicadas por la skill) y `@types/node` (solo para tipar el test). El resto viene de la plantilla Expo.
3. **Rutas:** `/programs` (pestaña “Programa”) y `/programs/[programId]` (detalle). El nombre de ruta no está definido en los documentos de producto.
4. **Pestaña “Programa”:** lista con el único programa de ejemplo y un aviso de que crear/editar no está disponible. Es lo mínimo para que el destino no esté vacío.
5. **Selector de semana en “Sesiones”:** segundo control segmentado (W01–W05) para ver sesiones por semana; las semanas sin detalle muestran un estado vacío explícito.
6. **Ancho máximo de contenido (560)** centrado en pantallas anchas (web/tablet).
7. **Colores/dimensiones provisionales de la skill** (texto atenuado, acción primaria, borde, estados, radios, espaciado) usados tal cual; el color extra `#12354A` (“Interactivo”) procede del brand board.

## Desviaciones respecto del mockup (con motivo)

| Mockup | Implementación | Motivo |
|---|---|---|
| Fotografía de orca en el hero y fondo submarino fotográfico | Haces de luz y corrientes en SVG vectorial; sin fotografía | El moodboard es solo inspiración, no imagen de producción; no hay foto aprobada/optimizada. |
| “Buen entrenamiento, Sokren” | Eliminado | La skill prohíbe saludos personales inventados; no hay autenticación ni nombre real. |
| Botón de perfil (arriba a la derecha) | Eliminado | Implicaría cuenta/autenticación, fuera de alcance. |
| Botón “⋯” del detalle | Eliminado | Sin acciones reales que ofrecer (no se inventan destinos). |
| Próxima sesión al final de Inicio | Sube a justo después del programa activo | Mejor usabilidad: la acción siguiente es visible sin hacer scroll. |
| Curva suavizada en la progresión de volumen | Segmentos rectos entre puntos | La skill pide no insinuar interpolación no respaldada por datos. |
| “+12 %” volumen y “+4 %” intensidad | “+16,7 % vs W02” derivado; sin variación de intensidad | El +12 % es decorativo; semana 3 vs 2 = 84 vs 72 = +16,7 %. No hay dato previo de intensidad. |
| “+12 % volumen total” (detalle) | “384 sets planificados” (suma de las semanas) | Misma razón: cifra derivada de los datos. |
| “78 % carga promedio” | “78 % · 1RM · planificada” | El fixture declara %1RM y que es planificada, no una media ejecutada. |
| Chevrones en filas de sesión | Sin chevron (filas informativas) | No existe pantalla de detalle de sesión en el alcance. La tarjeta “Próxima sesión” sí navega (a la pestaña Sesiones del programa). |
| Barras sin eje ni rótulos de estado | Valor rotulado bajo cada barra, eje desde 0, marca de semana actual, lectura del dato seleccionado | Gráficos honestos y accesibles (planificado vs. ejecutado, unidades, resumen accesible). |
| Estado/hora simulados y marco de teléfono | No se dibujan | Regla de layout de la skill. |
| Segmentos separados (mockup) vs. unidos (brand board) | Separados | Sigue el mockup de pantalla; ambos son referencias aprobadas. |

## Logotipo y assets

- `assets/brand/`: `duty-symbol.svg`, `duty-logo.svg`, `duty-logo-monochrome.svg` (tinta clara), `duty-logo-monochrome-ink.svg` (tinta oscura), `duty-app-icon.svg`, `duty-app-icon-foreground.svg`, `duty-app-icon-monochrome.svg`. Se regeneran con `npm run brand:generate` desde `src/components/brand/brand-paths.ts` (misma fuente que los componentes).
- **Símbolo:** trazado vectorial por *potrace* del concepto aprobado `logo-concept.png`, sin rediseñar la silueta (aleta dorsal, manchas blancas, espacio negativo). Solo trazados, con `viewBox`, sin raster ni referencias externas ni filtros. **No es arte final validado por diseño:** curvas con más nodos de los deseables y sin revisión manual.
- **Wordmark DUTY:** construido a mano con primitivas geométricas (ya en trazados, sin fuente). Es una aproximación del wordmark ancho del concepto, no un calco; proporciones y grosor deben validarse.
- No incluye el eslogan “Train with purpose” (opcional según la skill).
- Los PNG de `assets/images/` (icono, icono adaptativo, favicon, splash) son rasterizaciones derivadas de esos SVG, exigidas por Expo.

## Verificación realizada

| Comprobación | Resultado |
|---|---|
| `npx tsc --noEmit` | Pasa |
| `npx expo lint` | Pasa, sin avisos |
| `npm test` (cálculos de dominio: +16,7 %, base cero, totales, próxima sesión, eje desde 0) | 7/7 |
| `npx expo export` web / android / ios (compilación con Metro) | Pasan |
| `npx expo-doctor` | 20/20 |
| `node scripts/check-contrast.mjs` (22 pares texto y UI no textual) | Todos cumplen |
| Ejecución en navegador (Expo Web, 390×844 y 320×640): navegación entre pestañas, abrir detalle, Volver, 3 segmentos, selector de semana + estado vacío, selección en ambos gráficos | Correcta, sin errores en consola, sin desbordamiento horizontal |
| Capturas | `docs/screenshots/` (01–11) |

Comparación con `mobile-mockup.png` y `brand-board.png` (inspección visual): jerarquía, paleta, tarjetas tonales, métricas, gráficos, filas de sesión, navegación inferior y controles segmentados coinciden en composición; las diferencias son las de la tabla anterior.

### No probado / limitaciones

- **No se ejecutó en dispositivo ni emulador iOS/Android.** Solo en navegador (react-native-web) y compilación de los bundles nativos. Safe areas reales, hápticos, texto grande del sistema y lectores de pantalla (VoiceOver/TalkBack) están sin verificar; el código usa roles/etiquetas accesibles, `maxFontSizeMultiplier` y `useSafeAreaInsets`.
- Sin pruebas automáticas de UI; solo del dominio.
- “Reducir movimiento” implementado (fundido de segmentos) pero no probado con el ajuste del sistema.
- La serie “ejecutado” está implementada en ambos gráficos (barra interior/línea discontinua + leyenda) pero el fixture no tiene datos de ejecución (`actualSets: null`), por lo que hoy solo se ve “Ejecutado: sin datos”.
- En web, el anillo de foco aparece también tras un clic con ratón en la navegación inferior.
- Las fuentes se cargan con tope de 2,5 s; si fallan, se usa la del sistema (la composición puede variar ligeramente).
- Sin fotografía de marca (ver desviaciones). Sin modo claro (la skill solo define identidad oscura).
- `npm audit` informa 6 avisos moderados en dependencias transitivas de la plantilla; no se aplicó `--force`.

## Cómo ejecutar

```
npm install
npm run web        # navegador
npm start          # Expo (QR para Expo Go / emuladores)
npm run typecheck && npm run lint && npm test
```
