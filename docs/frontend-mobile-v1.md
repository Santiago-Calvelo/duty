# Frontend mobile v1 — decisiones, verificación y desviaciones

**Estado:** primera versión funcional del frontend mobile (21 de diciembre de 2026). Solo interfaz con datos de ejemplo locales: sin autenticación, backend ni integración con Hevy.

## Alcance entregado

- Inicio: marca, programa activo, próxima sesión, volumen e intensidad, progresión de volumen.
- Detalle de programa (`/programs/hipertrofia-q1`): Resumen / Semanas / Sesiones (control segmentado funcional), objetivo, métricas, progresión del mesociclo, semana actual.
- Navegación inferior (Inicio, Programa, Análisis, Hevy) y navegación apilada hacia el detalle con botón Volver.
- Análisis y Hevy: estados explícitos de “no disponible” (sin falsa funcionalidad).
- Gráficos SVG interactivos derivados de datos tipados: pulsa una semana para leer su dato.
- Sistema central de tokens (`src/theme`), componentes reutilizables (`src/components`), logotipo, iconos y fondos del kit `duty-assets/` (SVG originales y WebP).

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
| “Buen entrenamiento, Sokren” | Eliminado | La skill prohíbe saludos personales inventados; no hay autenticación ni nombre real. |
| Botón de perfil (arriba a la derecha) | Eliminado | Implicaría cuenta/autenticación, fuera de alcance. |
| Botón “⋯” del detalle | Eliminado | Sin acciones reales que ofrecer (no se inventan destinos). |
| Curva suavizada en la progresión de volumen | Segmentos rectos entre puntos | La skill pide no insinuar interpolación no respaldada por datos. |
| “+12 %” volumen y “+4 %” intensidad | “+16,7 % vs W02” derivado; sin variación de intensidad | El +12 % es decorativo; semana 3 vs 2 = 84 vs 72 = +16,7 %. No hay dato previo de intensidad. |
| “+12 % volumen total” (detalle) | “384 sets planificados” (suma de las semanas) | Misma razón: cifra derivada de los datos. |
| “78 % carga promedio” | “78 % · 1RM · planificada” | El fixture declara %1RM y que es planificada, no una media ejecutada. |
| Chevrones en filas de sesión | Sin chevron (filas informativas) | No existe pantalla de detalle de sesión en el alcance. La tarjeta “Próxima sesión” sí navega (a la pestaña Sesiones del programa). |
| Barras sin eje ni rótulos de estado | Valor rotulado bajo cada barra, eje desde 0, marca de semana actual, lectura del dato seleccionado | Gráficos honestos y accesibles (planificado vs. ejecutado, unidades, resumen accesible). |
| Estado/hora simulados y marco de teléfono | No se dibujan | Regla de layout de la skill. |
| Segmentos separados (mockup) vs. unidos (brand board) | Separados | Sigue el mockup de pantalla; ambos son referencias aprobadas. |
| Cards de vidrio con desenfoque del fondo | Superficies tonales translúcidas con luz ambiental (ver «Entorno y superficies»), sin blur ni sombras | El desenfoque es costoso y no portable, y se pidió evitar glassmorphism; la profundidad es tonal. |
| Números grandes en sans | Space Grotesk bold (cifras tabulares); IBM Plex Mono solo en datos pequeños | Coincide con el mockup sin perder la alineación técnica. |

## Logotipo y assets (kit `duty-assets/`)

Fuente única: `duty-assets/` (generado con herramienta externa, entregado por el usuario). Se reutiliza **sin regenerar ni redibujar**; guía: `duty-assets/docs/CLAUDE-ASSETS.md`. Se referencia en su sitio (no se copia).

| Uso | Cómo se integra |
|---|---|
| Logo, símbolo, iconos y scrims (SVG) | `npm run assets:build` empaqueta el texto de los SVG originales en `src/media/svg-sources.ts` (generado; solo se quitan `role`/`aria-label` de la raíz, que en web llegan como props inválidas). Se renderizan con `SvgXml` de `react-native-svg` (ya instalado): geometría intacta. |
| Logo en cabecera | `DutyLogo` (`horizontal`; también `stacked`, `signature`, `symbol`), ancho 150, proporción original. |
| Iconos | `Icon` mapea nombres semánticos a los 30 SVG del kit (retícula 24, trazo 1.7); el color se sustituye por token (`currentColor`). Pestaña Inicio activa usa `home-active`. Estados con icono propio además del color (check-circle, in-progress, planned, calendar-today). |
| Tarjeta del programa | `orca-program-hero` (WebP) + `hero-scrim.svg`, orca a la derecha y texto a la izquierda. |
| Encabezado de pantalla | `ocean-header` (WebP) alineado arriba, se desplaza con el contenido y se disuelve en Abyss con `header-scrim.svg`. No se usa en otras superficies. |
| Resoluciones WebP | `pickImage` elige 512/1024/1536 según ancho lógico × densidad (`PixelRatio`); no se empaquetan los PNG maestros. |
| Icono de app, adaptable, favicon, splash | `app.json` apunta a `duty-app-icon-1024.png`, `duty-adaptive-{foreground,background}-432.png`, `duty-app-icon-48.png` y `compat/duty-symbol-288.png`. |

Retirado por reemplazo: logo trazado con *potrace*, `brand-paths.ts`, `scripts/generate-brand-assets.mjs`, `assets/` (SVG/PNG propios), la escena SVG `OceanScene` y la imagen de fondo que yo generé con IA (`ocean-bg.webp`).

### Decisiones sobre el kit (no aprobadas explícitamente)

1. **Icono `minus`** (variación nula): el kit no lo incluye; se añadió uno en el mismo estilo, en `icon.tsx`.
2. **Sin icono monocromo de Android** (`monochromeImage`): el kit no trae uno; el anterior era mío y se quitó.
3. **No se usan** `ambient/{depth-field,light-rays,ocean-currents,orca-watermark}.svg` ni el logo monocromo (blanco fijo, no tintable): las fotos ya aportan la profundidad y se evita recargar. Están empaquetados y disponibles.
4. **`@/media`** como nombre de carpeta (`@/assets` choca con el alias de la plantilla Expo en ESLint).
5. **Pendiente de validar** (lo indica el propio kit): aceptación visual de la vectorización de la marca como arte final y máscaras reales de iconos en dispositivo.

## Entorno y superficies (pasada de refinamiento)

- **Fondo continuo** (`AmbientBackground`, capa fija tras el scroll): la foto del kit como `Image` nativa y, encima, una capa del color de base (`backgroundDeep`) que pasa de transparente a opaca en 7 pasos suavizados; al terminar opaca no hay borde. (Se probó antes una máscara SVG sobre la imagen y no cargaba bien en algunos navegadores: se retiró.) Parallax suave (0,4×; desactivado con «reducir movimiento»). Inicio usa `ocean-home-rays` (luz difusa); el resto usa `ocean-header` (cáusticas). Se elige con `Screen backdrop="rays" | "caustics"`.
- **Superficies** (`src/theme/surfaces.ts` + `SurfaceFill`): tonos `raised`, `inset`, `active` y `well`. Relleno vertical (la luz cae desde arriba) con un resplandor ambiental centrado en el borde superior; **bordes por lado** (el superior es el más intenso, los laterales a media luz, el inferior apagado; el tono `inset` invierte la luz). Sin sombras ni blur. Lo comparten tarjetas, filas de semana/sesión, navegación inferior, segmentos, botones, botón de icono y la columna seleccionada de los gráficos.
- **Hero**: la foto va sin filtro propio; solo el scrim del kit al 50 % protege el texto de la izquierda, así se conserva la iluminación de la imagen.
- **Gráfico de volumen**: los sets en barras y, encima, el % promedio del 1RM en una línea con su propio eje, que no parte de 0. Cada ejercicio de peso × reps cuenta una vez, sin calentamiento, con el 1RM del usuario o el estimado. Kg y RIR van en una línea. Las líneas son curvas monótonas (Fritsch–Carlson), que suavizan sin rebasar los datos.
- **Filas de sesión** como la referencia: una línea («Día 1 · Upper Body»), estado a la derecha y chevron; «hoy» con borde cian. Sin chevron en las filas (no hay detalle de sesión); el recuento de ejercicios de las filas pasó a la etiqueta accesible (la tarjeta destacada de Inicio lo sigue mostrando, con chevron porque navega).
- **Navegación inferior**: sin barra indicadora; el activo se marca con icono y etiqueta en cian. El anillo de foco solo aparece con teclado.
- **Densidad**: la lectura del gráfico pasa de 4–5 líneas a 2 (título + variación; plan · ejecutado) y los pies de gráfico caben en una línea.
- Decisión no aprobada: tokens `glass*` e `inset` retirados de `colors.ts` (reemplazados por `surfaces.ts`); `check-contrast.mjs` mide ahora el peor caso de `raised` y `active` sobre ≈ #2A5A66.

## Temas: Abyss (oscuro) y Surface (claro)

- **Abyss** es la identidad aprobada. **Surface** es la variante clara pedida por el usuario: `duty-design` solo definía lo oscuro, así que sus valores son **provisionales** (no son cambios de marca aprobados). La skill se actualizó: `.claude/skills/duty-design/references/themes.md` (más referencias en `SKILL.md`, tokens, identidad, iconografía y revisión visual).
- **Tema en contexto** (`src/theme/theme.tsx`): `DutyThemeProvider` sigue la preferencia del sistema (claro → Surface, oscuro → Abyss; `userInterfaceStyle: automatic`). `useTheme()` da colores, tonos de superficie y bordes; `createStyles((t) => ...)` crea estilos dependientes del tema. Los componentes no importan colores estáticos. `colors.ts`: `abyssColors` / `surfaceColors`; `surfaces.ts`: `abyssTones` / `surfaceTones`.
- **Assets de Surface del kit**: fotos `ocean-home-rays-surface` (Inicio) y `ocean-header-surface` (detalle y resto), y logos `*-surface` (horizontal, apilado y símbolo). El entorno es el mismo mecanismo en ambos temas: foto + capa del color de base (`ambientBase`) que se apaga hasta quedar opaca, sin corte. Se retiró el fondo claro hecho con SVG (los SVG de rayos y corrientes ya no se usan en el tema claro).
- **La tarjeta del programa sigue oscura** en ambos temas (es fotografía): usa los tokens `photo*`.
- **Superficies Surface**: paneles casi blancos con borde de tinta turquesa; la luz cae desde arriba (borde superior blanco, inferior más marcado). Segmento seleccionado y botón primario en turquesa profundo, con el contraste que exige el texto blanco.
- **Interruptor de tema**: icono de perfil en Inicio → pantalla Perfil → Apariencia (Sistema / Claro / Oscuro). La elección se guarda solo en el dispositivo (`@react-native-async-storage/async-storage`; `localStorage` en web). La dependencia se añadió porque el usuario pidió guardarla localmente. Sin cuenta ni backend; Perfil no tiene más contenido.
- **Correcciones de la revisión del usuario**: círculo de reproducción turquesa con icono blanco (Surface); filas «Hoy» y hundidas en aguamarina claro con borde turquesa brillante; tarjeta de la orca sin scrim ni filtro (la foto se ve con su luz natural); segmento seleccionado con degradado y borde de un solo color, en forma de píldora; botones sin seleccionar (segmentos, volver, secundario) opacos en ambos temas mediante el tono `control`.
- **Fondo de Surface**: en todas las pantallas, la banda superior (rayos en Inicio, cáusticas en el resto) que se apaga hacia la base, con `ocean-home-depth-surface` (9:16, pantalla completa, fija) fusionado encima al 45 % (valor pedido por el usuario, a ajustar). En pantallas anchas (≈816 px) el recorte `cover` pierde parte de los rayos del borde superior (no se probó en dispositivo). Abyss no usa este fondo.
- **Opacidad de tarjetas**: un único estándar (`raised`, Surface 0,38→0,30) en todas las pantallas; controles sin seleccionar algo más densos (≈0,5; Abyss ≈0,75). Causa de la transparencia «en todos lados menos en Inicio»: ids de degradado SVG repetidos (el primero vivía en Inicio, oculta al navegar); ahora son únicos por instancia.
- **Deviación conocida (aceptada por el usuario)**: el segmento seleccionado de Surface usa el turquesa de la referencia (`#1FB2BE`→`#0A8E9C`); el texto blanco llega a ~3,2:1 en el punto medio, por debajo de AA 4,5. `check-contrast.mjs` lo marca con umbral 3.
- `check-contrast.mjs` evalúa Abyss y Surface (peor caso de cada superficie translúcida sobre la zona más saturada de la foto).

## Verificación realizada

| Comprobación | Resultado |
|---|---|
| `npx tsc --noEmit` | Pasa |
| `npx expo lint` | Pasa, sin avisos |
| `npm test` (cálculos de dominio: +16,7 %, base cero, totales, próxima sesión, eje desde 0) | 7/7 |
| `npx expo export` web / android / ios (compilación con Metro) | Pasan |
| `npx expo-doctor` | 20/20 |
| `node scripts/check-contrast.mjs` (todos los pares de texto y no texto en modo oscuro y claro, con el peor caso de cada superficie translúcida) | Todos cumplen |
| Ejecución en navegador (Expo Web, 390×844 y 320×640): navegación entre pestañas, abrir detalle, Volver, 3 segmentos, selector de semana + estado vacío, selección en ambos gráficos | Correcta, sin errores en consola, sin desbordamiento horizontal |
| Capturas | `docs/screenshots/` (01–09, 11), regeneradas con los assets del kit; `12-inicio-ancho-816.png` es nueva |

Comparación con `mobile-mockup.png` y `brand-board.png` (inspección visual): jerarquía, paleta, tarjetas tonales, métricas, gráficos, filas de sesión, navegación inferior y controles segmentados coinciden en composición; las diferencias son las de la tabla anterior.

### No probado / limitaciones

- **No se ejecutó en dispositivo ni emulador iOS/Android.** Solo en navegador (react-native-web) y compilación de los bundles nativos. Safe areas reales, hápticos, texto grande del sistema y lectores de pantalla (VoiceOver/TalkBack) están sin verificar; el código usa roles/etiquetas accesibles, `maxFontSizeMultiplier` y `useSafeAreaInsets`.
- Sin pruebas automáticas de UI; solo del dominio.
- “Reducir movimiento” implementado (fundido de segmentos) pero no probado con el ajuste del sistema.
- La serie “ejecutado” está implementada en ambos gráficos (barra interior/línea discontinua + leyenda) pero el fixture no tiene datos de ejecución (`actualSets: null`), por lo que hoy solo se ve “Ejecutado: sin datos”.
- En web, el anillo de foco aparece también tras un clic con ratón en la navegación inferior.
- Las fuentes se cargan con tope de 2,5 s; si fallan, se usa la del sistema (la composición puede variar ligeramente).
- Rendimiento no medido en dispositivos de gama baja (WebP de hasta 1536 px en el hero y 3:2 en cada cabecera). Surface es un único esquema derivado de la referencia clara del usuario; sin validación de marca.
- Hero: con el recorte actual la cola de la orca queda bajo el scrim; aleta y cabeza se ven completas a 320, 390 y 816 px. Texto grande del sistema sin probar sobre la foto.
- `npm audit` informa 6 avisos moderados en dependencias transitivas de la plantilla; no se aplicó `--force`.

## Cómo ejecutar

```
npm install
npm run web        # navegador
npm start          # Expo (QR para Expo Go / emuladores)
npm run typecheck && npm run lint && npm test
```
