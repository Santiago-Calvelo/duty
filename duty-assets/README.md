# DUTY — Asset Kit 1.0

**Silent strength · Oceanic depth · Technical precision**

Recursos reutilizables para la aplicación mobile de planificación de entrenamiento. No son capturas ni recortes del mockup: la UI debe construirse con componentes reales.

## Empezar

1. Abrir `preview.html` en un navegador para inspeccionar el kit sin instalar nada.
2. Copiar las carpetas `brand`, `app-icon`, `icons`, `ambient`, `images/webp` y, si hace falta, `compat` a la carpeta de assets del proyecto (respetar su configuración).
3. Conservar `images/masters` fuera del bundle de producción si no se necesitan en runtime.
4. Leer `docs/CLAUDE-ASSETS.md` junto con la skill `duty-design`.

## Qué utilizar

| Uso | Asset recomendado |
|---|---|
| Encabezado mobile | `brand/duty-logo-horizontal.svg` |
| Logo apilado | `brand/duty-logo.svg` |
| Logo de marca con tagline | `brand/duty-logo-signature.svg` |
| Símbolo sin texto | `brand/duty-symbol.svg` |
| Sobre fondo claro | variantes `*-dark.svg` |
| Monocromo sobre fondo oscuro | variantes `*-monochrome.svg` |
| App icon | `app-icon/duty-app-icon-1024.png` (o el SVG maestro donde sea compatible) |
| Icono adaptable Android | foreground y background independientes en `app-icon/` |
| Tarjeta del programa activo | `images/webp/orca-program-hero-1024.webp` |
| Fondo del encabezado | `images/webp/ocean-header-1024.webp` |
| Overlay para legibilidad | `ambient/hero-scrim.svg` / `header-scrim.svg` |
| Fondo sin fotografía | `ambient/depth-field.svg` |
| Detalle ambiente escalable | `ambient/light-rays.svg`, `ocean-currents.svg`, `orca-watermark.svg` |
| Navegación e indicadores | `icons/` |

## Formatos y resolución

- **SVG**: fuente vectorial para logo, wordmark, iconos y decoración abstracta. Mantener el aspecto con el viewBox; no hay imágenes rasterizadas, fuentes externas ni texto vivo en los logos. Se pueden escalar a cualquier densidad de píxel de pantalla.
- **PNG**: maestros fotográficos sin recompresión adicional, ambos 1536 × 1024 px nativos; exportaciones de marca con transparencia; iconos cuadrados para empaquetado mobile.
- **WebP**: imágenes fotográficas optimizadas a calidad 92, en anchos de 512, 1024 y 1536 píxeles. El PNG maestro preserva la máxima calidad generada. No se han inventado versiones 4K por reescalado artificial.
- **Compatibilidad**: si el renderer nativo no soporta SVG directamente, utilizar una integración SVG compatible con el stack o los PNG de `compat/`. Para fotografía, recurrir al PNG si WebP no está soportado.

Seleccionar la variante raster cuyo ancho cubra el ancho lógico mostrado × densidad de píxel. Por ejemplo, para un hero de 340 unidades a densidad 3, la variante de 1024 px es adecuada. Evitar ampliar el bitmap más allá de su resolución nativa. Mantener SVG como fuente de verdad.

## Composición mobile

- Logo horizontal: ancho orientativo 148–176 unidades lógicas; conservar su aspecto, sin deformar ni agregar efectos al SVG.
- Hero: imagen 3:2, con la orca hacia la derecha. Usar modo cover, recorte centrado/ligeramente hacia la derecha; sobreponer texto y scrim. Comprobar que la aleta y la cabeza no queden cortadas en la relación elegida.
- Header: usar modo cover alineado hacia arriba/derecha; el fondo debe desaparecer gradualmente hacia Abyss. Evitar colocarlo detrás de texto sin verificar contraste.
- Iconos: retícula 24 × 24, trazo 1.7 y extremos redondeados; usar a 20/24 unidades lógicas, con área táctil mayor. Teñir mediante el token de estado; el SVG tiene un color por defecto.
- App icon: el maestro es cuadrado. No aplicar esquinas redondeadas al archivo; dejar que el sistema utilice su propia máscara. Las capas adaptables se deben probar con las máscaras reales del sistema.
- No usar la textura de agua en todas las superficies. Reservarla para encabezados y momentos de marca.

## Paleta base

| Token | Hex |
|---|---|
| Orca Black | #02090E |
| Abyss | #03111C |
| Deep Ocean | #062331 |
| Pelagic Blue | #0B4158 |
| Ocean Cyan | #247E96 |
| Glacial Cyan | #8CD5DF |
| Orca White | #E3F5F5 |

## Procedencia y estado

El símbolo y las letras DUTY fueron reconstruidos a mano con curvas Bézier a partir del concepto aprobado de la orca. El resultado mantiene su dirección, aleta dorsal, manchas y espacio negativo; es una vectorización artística, no un calco píxel a píxel. La variante con tagline utiliza trazados tipográficos, no una fuente requerida en runtime. Las fotografías se generaron como assets independientes desde la dirección artística y las referencias aprobadas; no son capturas del mockup. La iconografía y overlays son vectores propios de este kit.

Revisar la marca a tamaños reales y aceptar visualmente la vectorización antes de declarar este kit como arte final. Los assets se comprobaron como archivos y se renderizaron fuera de la app; la integración, el contraste sobre la UI definitiva y las máscaras específicas de cada plataforma requieren pruebas en el dispositivo.
