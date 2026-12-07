"""Genera, desde UNA fuente, el sistema de diseño AUXO.  Uso: python3 design/auxo/generate.py
- design/auxo/out/project/...           → artefacto «Design System» (tokens.json, README, componentes, bundle.css, portada)
- design/auxo/auxo-brand-spec.json      → especificación legible por máquinas (entregable E)
- src/styles/auxo.css                   → tokens CSS + @theme de Tailwind v4 (entregable F)
Edita los valores AQUÍ y vuelve a generar; nunca a mano en los archivos generados.
Proveniencia: OBSERVADO (no hay captura: ninguno), DESCRITO (texto del prompt de marca), INFERIDO, PROPUESTO.
"""
import json, os, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(HERE, "out")  # archivos del artefacto «Design System» (no versionados)

def lum(h):
    h = h.lstrip('#')[:6]; r, g, b = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    f = lambda c: c/12.92 if c <= 0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def cr(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la+0.05)/(lb+0.05)

# ---------------------------------------------------------------- primitivos
# (name, hex, provenance, usage)
PRIMITIVES = [
    ("violet-950", "#1D142A", "OBSERVADO", "Fondo oscuro de marca (manual: fondos de logotipo, gráfica e iconografía). Nunca negro puro."),
    ("violet-900", "#261B37", "PROPUESTO", "Superficie elevada sobre violet-950 (paneles, filas resaltadas)."),
    ("violet-850", "#2E2242", "PROPUESTO", "Segunda elevación en oscuro (menús, popovers, inputs)."),
    ("violet-800", "#351D5C", "OBSERVADO", "Morado AUXO: color del logotipo y de la acción principal (manual: Colores)."),
    ("violet-600", "#6E5F8C", "PROPUESTO", "Bordes fuertes y controles sobre fondos oscuros (3,1:1 sobre violet-950)."),
    ("violet-500", "#5B3E92", "PROPUESTO", "Relleno de acción sobre fondos oscuros, donde el morado AUXO no se distingue del fondo."),
    ("graphite-900", "#2B2536", "OBSERVADO", "Grafito de marca (manual: Colores). Texto fuerte alternativo y superficies oscuras neutras."),
    ("teal-300", "#79E1DB", "OBSERVADO", "Turquesa de la iconografía: acento de texto y foco sobre oscuro."),
    ("blue-400", "#6A9EED", "OBSERVADO", "Azul de la iconografía: información sobre oscuro."),
    ("pink-300", "#F79FFF", "OBSERVADO", "Rosa de la iconografía: acento puntual sobre oscuro."),
    ("orange-400", "#F39526", "OBSERVADO", "Naranja de la iconografía: punto focal en iconos sobre oscuro. Nunca texto en claro."),
    ("white", "#FFFFFF", "OBSERVADO", "Fondo claro principal y logotipo sobre oscuro."),
    ("mist-50", "#F6F5F9", "PROPUESTO", "Superficie clara alternativa (fondo de la app)."),
    ("mist-100", "#EEEDF3", "PROPUESTO", "Superficie clara hundida (cabeceras de tabla, zonas de entrada)."),
    ("mist-200", "#E1E0E9", "OBSERVADO", "Lavanda claro de marca (manual: Colores): divisores y fondos suaves."),
    ("mist-300", "#C8C6D8", "OBSERVADO", "Lavanda del logotipo claro (manual): texto secundario sobre oscuro."),
    ("mist-400", "#ADABBA", "OBSERVADO", "Gris lavanda de marca (manual: Colores): texto terciario sobre oscuro."),
    ("mist-500", "#86839A", "PROPUESTO", "Bordes fuertes y controles sobre claro (≥ 3:1 sobre blanco)."),
    ("mist-700", "#575370", "OBSERVADO", "Texto secundario sobre claro (color de los textos del manual)."),
]
P = {n: h for n, h, *_ in PRIMITIVES}

# ---------------------------------------------------------------- semánticos (dark primero: identidad)
# name: (dark, light, provenance, usage, [grounds for text check])
SEMANTIC = [
    ("bg", "{violet-950}", "{white}", "INFERIDO", "Fondo de página. Oscuro = identidad (Expressive y Product oscuro); claro = secciones editoriales y Product claro."),
    ("surface-1", "{violet-900}", "{mist-50}", "PROPUESTO", "Paneles, tarjetas de datos y filas resaltadas sobre `bg`."),
    ("surface-2", "{violet-850}", "{mist-100}", "PROPUESTO", "Inputs, menús, cabeceras de tabla."),
    ("surface-accent", "{violet-800}", "{violet-800}", "DESCRITO", "Bloques de énfasis (CTA, banda de servicios). Texto `on-accent`."),
    ("ink", "{white}", "{violet-950}", "INFERIDO", "Texto principal sobre `bg`, `surface-1` y `surface-2`."),
    ("ink-muted", "{mist-300}", "{mist-700}", "PROPUESTO", "Descripciones y texto secundario sobre `bg`, `surface-1` y `surface-2`."),
    ("ink-subtle", "{mist-400}", "{mist-700}", "PROPUESTO", "Metadatos y etiquetas pequeñas sobre `bg`, `surface-1` y `surface-2`."),
    ("accent", "{teal-300}", "{violet-800}", "OBSERVADO", "Acento de texto, enlaces e iconos activos sobre `bg` y `surface-1`. Morado AUXO en claro, turquesa en oscuro."),
    ("accent-fill", "{violet-500}", "{violet-800}", "OBSERVADO", "Relleno del botón principal y de selecciones; texto encima: `on-accent`."),
    ("on-accent", "{white}", "{white}", "OBSERVADO", "Texto e iconos sobre `accent-fill` y `surface-accent` (logotipo blanco sobre morado en el manual)."),
    ("highlight", "{pink-300}", "{pink-300}", "OBSERVADO", "Acento puntual de la iconografía (un detalle por vista). Texto solo en oscuro; en claro, solo marcas grandes."),
    ("ambient-cyan", "{teal-300}", "{teal-300}", "OBSERVADO", "Luz fría de la gráfica «The Gem» e iconografía. En claro, decorativo: nunca texto."),
    ("line", "#FFFFFF1F", "#1D142A1F", "INFERIDO", "Trazos finos decorativos y divisores (no informativos)."),
    ("line-strong", "{violet-600}", "{mist-500}", "PROPUESTO", "Bordes de controles y divisores que separan información (≥ 3:1)."),
    ("focus-ring", "{teal-300}", "{violet-800}", "PROPUESTO", "Anillo de foco de 2px sólido, desplazado 2px; ≥ 3:1 sobre todas las superficies."),
    ("status-success", "#4ADE9B", "#17734C", "PROPUESTO", "Estado correcto (texto e icono) sobre `bg`, `surface-1` y `status-success-soft`. Siempre con etiqueta o icono."),
    ("status-success-soft", "#173A30", "#E8F6EF", "PROPUESTO", "Fondo de insignia de éxito."),
    ("status-warning", "#F5B544", "#8F5400", "PROPUESTO", "Advertencia sobre `bg`, `surface-1` y `status-warning-soft`. Siempre con etiqueta o icono."),
    ("status-warning-soft", "#3D2F17", "#FDF3E1", "PROPUESTO", "Fondo de insignia de advertencia."),
    ("status-danger", "#FF6B6B", "#C62F3A", "PROPUESTO", "Error o crítico sobre `bg`, `surface-1` y `status-danger-soft`. Distinto del magenta de marca."),
    ("status-danger-soft", "#3F1C26", "#FDECEE", "PROPUESTO", "Fondo de insignia de error."),
    ("status-info", "{blue-400}", "#2459B0", "PROPUESTO", "Información sobre `bg`, `surface-1` y `status-info-soft`."),
    ("status-info-soft", "#16304A", "#EAF1FC", "PROPUESTO", "Fondo de insignia informativa."),
]

def resolve(v):
    return P[v[1:-1]] if v.startswith("{") else v

# Comprobación de contraste: (texto, [fondos], mínimo) por tema
TEXT_CHECKS = [
    ("ink", ["bg", "surface-1", "surface-2"], 4.5), ("ink-muted", ["bg", "surface-1", "surface-2"], 4.5),
    ("ink-subtle", ["bg", "surface-1", "surface-2"], 4.5), ("accent", ["bg", "surface-1"], 4.5),
    ("on-accent", ["accent-fill", "surface-accent"], 4.5), ("line-strong", ["bg"], 3.0), ("focus-ring", ["bg", "surface-1", "surface-2"], 3.0),
    ("status-success", ["bg", "surface-1", "status-success-soft"], 4.5), ("status-warning", ["bg", "surface-1", "status-warning-soft"], 4.5),
    ("status-danger", ["bg", "surface-1", "status-danger-soft"], 4.5), ("status-info", ["bg", "surface-1", "status-info-soft"], 4.5),
]
S = {n: (d, l) for n, d, l, *_ in SEMANTIC}
report = []
for theme, idx in (("dark", 0), ("light", 1)):
    for fg, grounds, minimum in TEXT_CHECKS:
        for g in grounds:
            ratio = cr(resolve(S[fg][idx]), resolve(S[g][idx]))
            report.append((theme, fg, g, round(ratio, 2)))
            assert ratio >= minimum, f"{theme}: {fg} sobre {g} = {ratio:.2f} < {minimum}"
# colores de iconografía como texto en oscuro
for _c in ("pink-300", "teal-300", "blue-400", "orange-400"):
    assert cr(P[_c], P["violet-950"]) >= 4.5 and cr(P[_c], P["violet-900"]) >= 4.5, _c

# ---------------------------------------------------------------- tipografía (PROPUESTA: no hay fuentes oficiales)
FAMILIES = {
    "display": "Sora, \"Avenir Next\", \"Segoe UI\", system-ui, sans-serif",
    "sans": "Manrope, \"Avenir Next\", \"Segoe UI\", system-ui, sans-serif",
    "mono": "\"JetBrains Mono\", ui-monospace, \"SFMono-Regular\", Menlo, monospace",
}
GOOGLE_FONTS = "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Manrope:wght@400;500;600&family=Sora:wght@200;300;400&display=swap"
# name, family, size px, line, weight, letterSpacing, fluid clamp, sample, usage
TYPE = [
    ("Display", "display", [
        ("display", 96, 0.95, 200, "-0.03em", "clamp(3rem, 1.6rem + 6vw, 6rem)", "Ingeniería que se nota", "Hero Expressive. Peso ligero; nunca más de 300. Una por vista."),
        ("heading-xl", 64, 1.0, 300, "-0.02em", "clamp(2.5rem, 1.6rem + 3.6vw, 4rem)", "Diseñamos sistemas", "Títulos de sección Expressive."),
        ("heading-l", 44, 1.08, 300, "-0.015em", "clamp(2rem, 1.5rem + 2vw, 2.75rem)", "Proyectos recientes", "Título de página Product y subtítulos Expressive."),
        ("heading-m", 30, 1.15, 300, "-0.01em", "clamp(1.5rem, 1.3rem + 0.8vw, 1.875rem)", "Honorarios", "Encabezado de bloque."),
        ("heading-s", 20, 1.3, 400, "0", "1.25rem", "Resumen de permisos", "Títulos de tarjeta, panel y diálogo."),
    ]),
    ("Texto", "sans", [
        ("body-lg", 18, 1.6, 400, "0", "clamp(1.0625rem, 1rem + 0.25vw, 1.125rem)", "Construimos software a la medida con precisión de ingeniería.", "Entradillas y descripciones destacadas. Máx. 65 caracteres por línea."),
        ("body", 15, 1.6, 400, "0", "0.9375rem", "Registra las horas que estuviste fuera del trabajo.", "Texto corrido y UI general."),
        ("caption", 13, 1.45, 400, "0.01em", "0.8125rem", "Actualizado hace 3 minutos", "Ayudas, metadatos y notas al pie."),
        ("nav", 12, 1.3, 500, "0.14em", "0.75rem", "SERVICIOS", "Navegación principal y eyebrows. Siempre en MAYÚSCULAS (text-transform)."),
        ("button", 14, 1.2, 500, "0.02em", "0.875rem", "Hablemos", "Etiquetas de botón."),
    ]),
    ("Datos", "mono", [
        ("data-label", 11, 1.3, 500, "0.08em", "0.6875rem", "HORAS TRABAJADAS", "Encabezados de columna y etiquetas de métricas. MAYÚSCULAS."),
        ("data-value", 14, 1.4, 400, "0", "0.875rem", "72,00 h · USD 1.200,00", "Cifras en tablas: siempre tabular-nums."),
    ]),
]

SPACING = [("space-1", "4px", "Separación mínima (icono–texto)."), ("space-2", "8px", "Dentro de controles compactos."),
           ("space-3", "12px", "Padding vertical de inputs y celdas."), ("space-4", "16px", "Gutter móvil; padding de tarjeta Product."),
           ("space-5", "24px", "Separación entre campos y grupos."), ("space-6", "32px", "Padding de panel; gutter tablet."),
           ("space-7", "48px", "Entre bloques Product; gutter escritorio."), ("space-8", "64px", "Entre secciones Product."),
           ("space-9", "96px", "Entre secciones Expressive."), ("space-10", "160px", "Respiración editorial del hero.")]
RADIUS = [("radius-xs", "4px", "Insignias de datos y checkboxes."), ("radius-sm", "8px", "Inputs, celdas seleccionadas, menús (Product)."),
          ("radius-md", "14px", "Paneles y tarjetas Product."), ("radius-lg", "24px", "Imágenes y tarjetas de proyecto (Expressive)."),
          ("radius-pill", "999px", "Botones píldora, chips e insignias de estado.")]
SHADOW = [
    ("glow-electric", "0 0 64px 8px #5B3E9273", "0 0 64px 8px #351D5C40", "Brillo ambiental alrededor de un punto focal Expressive. Uno por vista."),
    ("glow-cyan", "0 0 40px 0 #79E1DB66", "0 0 40px 0 #79E1DB40", "Brillo de foco o hover de un CTA Expressive."),
    ("elevation-1", "0 1px 0 0 #FFFFFF0F, 0 12px 32px -16px #00000099", "0 1px 2px 0 #1D142A14, 0 12px 32px -16px #1D142A40", "Menús, popovers y diálogos Product. Nunca en tarjetas en reposo."),
]
OTHER = {
    "border-width": [("border-hairline", "1px", "Trazos finos decorativos y divisores."), ("border-control", "1.5px", "Botón outline y controles.")],
    "layout": [("container-max", "1280px", "Ancho máximo de contenido Product."), ("container-wide", "1440px", "Ancho máximo Expressive (las imágenes pueden sangrar)."),
               ("measure", "65ch", "Ancho máximo de texto corrido."), ("sidebar-width", "264px", "Navegación lateral Product (PROPUESTO).")],
    "breakpoint": [("bp-sm", "640px", "Teléfono grande: pasa de 1 a 2 columnas."), ("bp-md", "900px", "Tablet: aparece la navegación horizontal."),
                   ("bp-lg", "1200px", "Escritorio: grilla asimétrica completa."), ("bp-xl", "1536px", "Pantallas amplias: crece el margen, no el texto.")],
}
MOTION = {"duration": {"instant": "90ms", "fast": "160ms", "base": "240ms", "slow": "420ms", "ambient": "12s"},
          "easing": {"standard": "cubic-bezier(0.2, 0, 0, 1)", "enter": "cubic-bezier(0.05, 0.7, 0.1, 1)", "exit": "cubic-bezier(0.3, 0, 0.8, 0.15)"},
          "rules": ["Respetar prefers-reduced-motion: sin desplazamientos ni brillo animado; solo opacidad ≤ 160ms.",
                    "Movimiento ambiental (brillos) solo en Expressive, ≥ 12s, amplitud baja, nunca detrás de texto que se lee.",
                    "Product: solo transiciones de estado (hover, foco, apertura) entre 90 y 240ms."]}

# ---------------------------------------------------------------- tokens.json (forma del artefacto)
def entry(n, v, u): return {"name": n, "value": v, "usage": u}
color_tokens = [entry(n, h, f"[{p}] {u}") for n, h, p, u in PRIMITIVES]
color_tokens += [entry(n, {"dark": d, "light": l}, f"[{p}] {u}") for n, d, l, p, u in SEMANTIC]
tokens = {
    "name": "AUXO", "version": 1,
    "meta": {"source": "Prompt de marca AUXO (descripción textual; la captura no estaba disponible)", "provenance": "Cada usage indica [DESCRITO], [INFERIDO] o [PROPUESTO]."},
    "color": {"themes": [{"id": "dark", "name": "Oscuro (identidad)"}, {"id": "light", "name": "Claro (editorial / Product)"}], "tokens": color_tokens},
    "type": {"fonts": [], "families": FAMILIES, "groups": [
        {"name": g, "family": fam, "styles": [
            {"name": n, "fontSize": f"{px}px", "lineHeight": lh, "fontWeight": w, "letterSpacing": ls, "sample": s, "usage": f"[PROPUESTO] {u}"}
            for n, px, lh, w, ls, _fl, s, u in styles]} for g, fam, styles in TYPE]},
    "spacing": {"note": "[PROPUESTO] Escala base 4px; Expressive usa los pasos altos para el espacio negativo.", "tokens": [entry(*t) for t in SPACING]},
    "radius": {"note": "[INFERIDO] Píldora para acciones (descrita); radios moderados para Product (propuestos).", "tokens": [entry(*t) for t in RADIUS]},
    "shadow": {"note": "[PROPUESTO] Brillos (glow) solo en Expressive; elevación solo para capas flotantes Product.",
               "tokens": [entry(n, {"dark": d, "light": l}, u) for n, d, l, u in SHADOW]},
}
for fam, items in OTHER.items():
    tokens[fam] = {"tokens": [entry(*t) for t in items]}

# ---------------------------------------------------------------- spec JSON del repositorio (entregable E)
spec = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "brand": "AUXO", "specVersion": "1.0.0", "generated": datetime.date.today().isoformat(),
    "status": "Colores, logotipo, gráfica e iconografía tomados del manual de marca (Brandsheet). Tipografía oficial pendiente de nombre.",
    "provenanceLegend": {"OBSERVADO": "Tomado del manual de marca (Brandsheet.svg).",
                         "DESCRITO": "Tomado del texto del prompt de marca.", "INFERIDO": "Deducido razonablemente de la descripción.",
                         "PROPUESTO": "Decisión nueva para implementar; no es marca aprobada."},
    "modes": {"expressive": "Marketing, portafolio, presentaciones: tipografía grande ligera, brillos, asimetría, espacio negativo.",
              "product": "Plataformas operativas (AUXO OS): mismos colores, tipografía y bordes; efectos secundarios a la información."},
    "primitives": {"color": [{"name": n, "value": h, "provenance": p, "usage": u} for n, h, p, u in PRIMITIVES]},
    "semantic": {"color": [{"name": n, "dark": resolve(d), "light": resolve(l), "alias": {"dark": d, "light": l}, "provenance": p, "usage": u} for n, d, l, p, u in SEMANTIC]},
    "typography": {"provenance": "PROPUESTO (familias sustitutas; reemplazar por las oficiales cuando existan)",
                   "families": FAMILIES, "googleFonts": GOOGLE_FONTS,
                   "styles": [{"name": n, "family": fam, "fontSize": f"{px}px", "fluid": fl, "lineHeight": lh, "fontWeight": w, "letterSpacing": ls, "usage": u}
                              for g, fam, styles in TYPE for n, px, lh, w, ls, fl, s, u in styles]},
    "spacing": [{"name": n, "value": v, "usage": u} for n, v, u in SPACING],
    "radius": [{"name": n, "value": v, "usage": u} for n, v, u in RADIUS],
    "shadow": [{"name": n, "dark": d, "light": l, "usage": u} for n, d, l, u in SHADOW],
    **{k: [{"name": n, "value": v, "usage": u} for n, v, u in items] for k, items in OTHER.items()},
    "motion": MOTION,
    "contrastReport": [{"theme": t, "foreground": f, "background": g, "ratio": r} for t, f, g, r in report],
    "rules": {
        "must": ["Fondo violeta casi negro (`bg` oscuro) como principal elemento de reconocimiento.",
                 "Títulos grandes en peso ligero (200–300); nunca negritas en display.",
                 "Gradientes y brillos solo en puntos focales Expressive; nunca en botones, formularios ni tablas.",
                 "Acción principal: botón píldora; outline en Expressive, relleno `accent-fill` para la acción principal Product.",
                 "Texto ≥ 4,5:1 (WCAG 2.2 AA) en ambos temas; foco visible con `focus-ring`.",
                 "Estados siempre con texto o icono, no solo color.",
                 "Usar tokens semánticos; nada de hex sueltos en componentes."],
        "mustNot": ["Negro puro (#000) como fondo de marca.", "Morado AUXO como texto o relleno sobre el fondo oscuro (no se distingue).",
                    "Colores de la iconografía (turquesa, rosa, azul, naranja) como texto sobre claro.",
                    "Rosa de marca para errores (usar `status-danger`).",
                    "Todo en tarjetas con sombra: separar con espacio y trazos finos.", "Más de un brillo o un acento rosa por vista.",
                    "Alterar el logotipo (manual: usos incorrectos): rotarlo, apilar las letras, desalinearlas o darles colores distintos.",
                    "Gradiente «The Gem» en botones, formularios o tablas: solo en superficies de marca (login, portadas)."]},
}

# ---------------------------------------------------------------- CSS del repositorio (entregable F)
def css_block(selector, pairs, indent="  "):
    return selector + " {\n" + "".join(f"{indent}{k}: {v};\n" for k, v in pairs) + "}\n"

def alias_css(v, prefix):
    return f"var(--{prefix}{v[1:-1]})" if v.startswith("{") else v

prim = [(f"--auxo-{n}", h) for n, h, *_ in PRIMITIVES]
dark = [(f"--auxo-{n}", alias_css(d, "auxo-")) for n, d, l, *_ in SEMANTIC] + [(f"--auxo-{n}", d) for n, d, l, u in SHADOW]
light = [(f"--auxo-{n}", alias_css(l, "auxo-")) for n, d, l, *_ in SEMANTIC] + [(f"--auxo-{n}", l) for n, d, l, u in SHADOW]
scale = [(f"--auxo-{n}", v) for n, v, u in SPACING + RADIUS] + [(f"--auxo-{n}", v) for items in OTHER.values() for n, v, u in items]
scale += [(f"--auxo-font-{k}", v) for k, v in FAMILIES.items()]
scale += [(f"--auxo-duration-{k}", v) for k, v in MOTION["duration"].items()] + [(f"--auxo-ease-{k}", v) for k, v in MOTION["easing"].items()]
type_vars = []
for g, fam, styles in TYPE:
    for n, px, lh, w, ls, fl, s, u in styles:
        type_vars += [(f"--auxo-text-{n}", fl), (f"--auxo-leading-{n}", str(lh)), (f"--auxo-weight-{n}", str(w)), (f"--auxo-tracking-{n}", ls)]

theme_map = [(f"--color-auxo-{n}", f"var(--auxo-{n})") for n, *_ in SEMANTIC]
theme_map += [(f"--font-auxo-{k}", f"var(--auxo-font-{k})") for k in FAMILIES]
theme_map += [(f"--radius-auxo-{n.split('-',1)[1]}", f"var(--auxo-{n})") for n, v, u in RADIUS]
theme_map += [(f"--shadow-auxo-{n}", f"var(--auxo-{n})") for n, *_ in SHADOW]

type_classes = ""
for g, fam, styles in TYPE:
    for n, px, lh, w, ls, fl, s, u in styles:
        upper = "  text-transform: uppercase;\n" if n in ("nav", "data-label") else ""
        tab = "  font-variant-numeric: tabular-nums;\n" if fam == "mono" else ""
        type_classes += (f".auxo-{n} {{\n  font-family: var(--auxo-font-{fam});\n  font-size: var(--auxo-text-{n});\n"
                         f"  line-height: var(--auxo-leading-{n});\n  font-weight: var(--auxo-weight-{n});\n  letter-spacing: var(--auxo-tracking-{n});\n{upper}{tab}}}\n")

repo_css = f"""/* AUXO — tokens de diseño (generado por design/auxo/generate.py; no editar a mano).
 * Uso: tema oscuro (identidad) con `.auxo-dark` o `[data-auxo-theme="dark"]`; claro con `.auxo-light`.
 * Sin tema explícito rige el claro (Product por defecto). Fuentes PROPUESTAS: cárgalas con next/font
 * (Sora, Manrope, JetBrains Mono) o reemplázalas por las oficiales cuando existan.
 * Proveniencia de cada valor: docs/07-sistema-diseno.md y el JSON de marca.
 */

/* Primitivos (no usar directamente en componentes) */
{css_block(":root", prim)}
/* Escalas */
{css_block(":root", scale)}
/* Tipografía fluida */
{css_block(":root", type_vars)}
/* Semánticos — claro (por defecto) */
{css_block(":root, .auxo-light, [data-auxo-theme=\"light\"]", light)}
/* Semánticos — oscuro (identidad AUXO) */
{css_block(".auxo-dark, [data-auxo-theme=\"dark\"]", dark + [("color-scheme", "dark")])}
/* Tailwind CSS v4: utilidades bg-auxo-*, text-auxo-*, font-auxo-*, rounded-auxo-*, shadow-auxo-* */
{css_block("@theme inline", theme_map)}
/* Estilos de texto */
{type_classes}
/* Foco accesible común */
.auxo-focus:focus-visible,
.auxo-dark :focus-visible,
.auxo-light :focus-visible {{
  outline: 2px solid var(--auxo-focus-ring);
  outline-offset: 2px;
}}

@media (prefers-reduced-motion: reduce) {{
  .auxo-dark *, .auxo-light * {{
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }}
}}
"""

# ---------------------------------------------------------------- bundle.css (componentes, sobre tokens.css del artefacto)
BUNDLE_CSS = r"""/* AUXO — estilos de componentes. Solo var(--token); los valores viven en tokens.json. */
.ax-root { background: var(--bg); color: var(--ink); font-family: var(--font-sans); font-size: 15px; line-height: 1.6; -webkit-font-smoothing: antialiased; }
.ax-root *, .ax-root *::before, .ax-root *::after { box-sizing: border-box; }
.ax-root :focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.ax-eyebrow { font-family: var(--font-sans); font-size: 12px; font-weight: 500; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-subtle); }
.ax-display { font-family: var(--font-display); font-weight: 200; letter-spacing: -.03em; line-height: .95; text-wrap: balance; margin: 0; }
.ax-heading { font-family: var(--font-display); font-weight: 300; letter-spacing: -.015em; line-height: 1.08; text-wrap: balance; margin: 0; }
.ax-muted { color: var(--ink-muted); }
.ax-hairline { border: 0; border-top: 1px solid var(--line); margin: 0; }

/* Botón píldora */
.ax-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 22px; border-radius: 999px;
  font: 500 14px/1.2 var(--font-sans); letter-spacing: .02em; cursor: pointer; text-decoration: none; white-space: nowrap;
  border: 1.5px solid var(--ink); background: transparent; color: var(--ink);
  transition: background-color 160ms cubic-bezier(.2,0,0,1), color 160ms cubic-bezier(.2,0,0,1), border-color 160ms cubic-bezier(.2,0,0,1), box-shadow 240ms cubic-bezier(.2,0,0,1); }
.ax-btn:hover { background: var(--ink); color: var(--bg); }
.ax-btn:active { transform: translateY(1px); }
.ax-btn[disabled], .ax-btn[aria-disabled="true"] { opacity: .4; cursor: not-allowed; background: transparent; color: var(--ink); transform: none; }
.ax-btn--primary { background: var(--accent-fill); border-color: var(--accent-fill); color: var(--on-accent); }
.ax-btn--primary:hover { background: var(--accent-fill); color: var(--on-accent); box-shadow: var(--glow-cyan); }
.ax-btn--ghost { border-color: transparent; }
.ax-btn--ghost:hover { background: var(--surface-1); color: var(--ink); }
.ax-btn--sm { min-height: 36px; padding: 0 16px; font-size: 13px; }
.ax-btn .ax-arrow { transition: transform 240ms cubic-bezier(.2,0,0,1); }
.ax-btn:hover .ax-arrow { transform: translateX(3px); }

/* Enlace */
.ax-link { color: var(--accent); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; text-decoration-color: var(--line-strong); }
.ax-link:hover { text-decoration-color: currentColor; }
.ax-link--nav { color: var(--ink-muted); text-decoration: none; font-size: 12px; font-weight: 500; letter-spacing: .14em; text-transform: uppercase; padding: 8px 0; border-bottom: 1px solid transparent; }
.ax-link--nav:hover, .ax-link--nav[aria-current="page"] { color: var(--ink); border-bottom-color: var(--accent); }

/* Marcador de logotipo (no es el logotipo oficial) */
.ax-wordmark { font-family: var(--font-display); font-weight: 300; font-size: 22px; letter-spacing: .32em; color: var(--ink); text-decoration: none; }

/* Header */
.ax-header { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 20px 32px; border-bottom: 1px solid var(--line); }
.ax-header nav { display: flex; gap: 32px; }
@media (max-width: 899px) { .ax-header nav { display: none; } }

/* Hero */
.ax-hero { position: relative; overflow: hidden; padding: 96px 48px 64px; display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 48px; align-items: end; }
.ax-hero__glow { position: absolute; width: 420px; height: 420px; right: -80px; top: -120px; border-radius: 999px; background: var(--accent-fill); filter: blur(90px); opacity: .55; pointer-events: none; }
.ax-hero__glow--cyan { width: 220px; height: 220px; right: 220px; top: 40px; background: var(--ambient-cyan); opacity: .35; filter: blur(70px); }
.ax-hero h1 { font-size: 88px; position: relative; }
.ax-hero p { position: relative; max-width: 40ch; margin: 0 0 16px; }
@media (max-width: 899px) { .ax-hero { grid-template-columns: 1fr; padding: 64px 16px 48px; } .ax-hero h1 { font-size: 52px; } }
@media (prefers-reduced-motion: no-preference) { .ax-hero__glow { animation: ax-breathe 12s cubic-bezier(.2,0,0,1) infinite alternate; } }
@keyframes ax-breathe { from { transform: translate(0, 0) scale(1); } to { transform: translate(-24px, 16px) scale(1.08); } }

/* Servicios */
.ax-services { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.ax-services li { display: grid; grid-template-columns: 64px minmax(0, 1fr) minmax(0, 1.2fr); gap: 24px; padding: 28px 0; border-bottom: 1px solid var(--line); align-items: baseline; }
.ax-services .ax-services__index { font: 400 12px/1 var(--font-mono); color: var(--ink-subtle); letter-spacing: .08em; }
.ax-services h3 { font: 300 30px/1.15 var(--font-display); letter-spacing: -.01em; margin: 0; }
.ax-services p { margin: 0; color: var(--ink-muted); }
@media (max-width: 639px) { .ax-services li { grid-template-columns: 1fr; gap: 8px; } }

/* Tarjeta de proyecto */
.ax-project { display: grid; gap: 16px; color: inherit; text-decoration: none; }
.ax-project__media { aspect-ratio: 4 / 3; max-width: 100%; border-radius: 24px; overflow: hidden; background: var(--surface-1); position: relative; }
.ax-project__media svg { width: 100%; height: 100%; display: block; transition: transform 420ms cubic-bezier(.2,0,0,1); }
.ax-project:hover .ax-project__media svg { transform: scale(1.03); }
.ax-project__meta { display: flex; justify-content: space-between; gap: 16px; align-items: baseline; border-top: 1px solid var(--line); padding-top: 12px; }
.ax-project h3 { font: 300 24px/1.2 var(--font-display); margin: 0; }

/* CTA */
.ax-cta { background: var(--surface-accent); color: var(--on-accent); border-radius: 24px; padding: 48px; display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 32px; position: relative; overflow: hidden; }
.ax-cta h2 { font: 200 52px/1 var(--font-display); letter-spacing: -.02em; margin: 0; max-width: 14ch; }
.ax-cta .ax-btn { border-color: var(--on-accent); color: var(--on-accent); }
.ax-cta .ax-btn:hover { background: var(--on-accent); color: var(--surface-accent); }

/* Footer */
.ax-footer { display: grid; grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr)); gap: 32px; padding: 48px 32px 32px; border-top: 1px solid var(--line); }
.ax-footer h4 { margin: 0 0 12px; }
.ax-footer ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.ax-footer a { color: var(--ink-muted); text-decoration: none; } .ax-footer a:hover { color: var(--ink); }
.ax-footer__legal { grid-column: 1 / -1; display: flex; justify-content: space-between; gap: 16px; border-top: 1px solid var(--line); padding-top: 16px; font-size: 13px; color: var(--ink-subtle); }
@media (max-width: 899px) { .ax-footer { grid-template-columns: 1fr 1fr; } }

/* Product: campo de texto */
.ax-field { display: grid; gap: 6px; max-width: 360px; }
.ax-field label { font-size: 13px; font-weight: 500; color: var(--ink); }
.ax-field input { min-height: 40px; padding: 0 12px; border-radius: 8px; border: 1.5px solid var(--line-strong); background: var(--surface-2); color: var(--ink); font: 400 15px/1.4 var(--font-sans); }
.ax-field input::placeholder { color: var(--ink-subtle); }
.ax-field input:hover { border-color: var(--ink-muted); }
.ax-field input:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 1px; border-color: var(--focus-ring); }
.ax-field input[aria-invalid="true"] { border-color: var(--status-danger); }
.ax-field input:disabled { opacity: .5; cursor: not-allowed; }
.ax-field__hint { font-size: 13px; color: var(--ink-subtle); }
.ax-field__error { font-size: 13px; color: var(--status-danger); }

/* Product: insignia de estado */
.ax-badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; font: 500 12px/1.4 var(--font-sans); }
.ax-badge svg { width: 12px; height: 12px; flex: none; }
.ax-badge--success { background: var(--status-success-soft); color: var(--status-success); }
.ax-badge--warning { background: var(--status-warning-soft); color: var(--status-warning); }
.ax-badge--danger { background: var(--status-danger-soft); color: var(--status-danger); }
.ax-badge--info { background: var(--status-info-soft); color: var(--status-info); }
.ax-badge--neutral { background: var(--surface-2); color: var(--ink-muted); }

/* Product: tabla de datos */
.ax-table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 14px; background: var(--surface-1); }
.ax-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.ax-table th { text-align: left; font: 500 11px/1.3 var(--font-mono); letter-spacing: .08em; text-transform: uppercase; color: var(--ink-subtle); padding: 12px 16px; background: var(--surface-2); white-space: nowrap; }
.ax-table td { padding: 12px 16px; border-top: 1px solid var(--line); color: var(--ink); }
.ax-table .num { text-align: right; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.ax-table tbody tr:hover { background: var(--surface-2); }
.ax-table a { color: var(--accent); text-decoration: none; } .ax-table a:hover { text-decoration: underline; text-underline-offset: 3px; }
"""

# ---------------------------------------------------------------- componentes: (Nombre, grupo, altura, README, cuerpo HTML)
FONT_LINK = f'<link rel="stylesheet" href="{GOOGLE_FONTS}">'
ICON_CHECK = '<svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 6.2 5 8.5l4.5-5"/></svg>'
ICON_WARN = '<svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 1.8 11 10.2H1z"/><path d="M6 5v2.4"/></svg>'
ICON_X = '<svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m3 3 6 6M9 3l-6 6"/></svg>'
ICON_INFO = '<svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="6" cy="6" r="4.6"/><path d="M6 5.4v3M6 3.6v.1"/></svg>'

def project_art(seed):
    # Arte abstracto de marcador (no son fotos de proyectos reales): disco de luz y trazos finos con tokens.
    fill, op = [("var(--accent-fill)", 0.9), ("var(--ambient-cyan)", 0.7), ("var(--highlight)", 0.8)][seed % 3]
    return (f'<svg viewBox="0 0 400 300" role="img" aria-label="Imagen de proyecto (marcador)"><rect width="400" height="300" style="fill:var(--surface-1)"/>'
            f'<circle cx="{280 - seed*40}" cy="{120 + seed*20}" r="110" style="fill:{fill}" opacity="{op}"/>'
            f'<path d="M0 {220 - seed*15} C120 {170 - seed*10}, 240 {280 - seed*20}, 400 {200 + seed*10}" fill="none" style="stroke:var(--ink)" stroke-opacity=".35" stroke-width="1"/>'
            f'<path d="M0 {240 - seed*15} C140 {190 - seed*10}, 260 {300 - seed*20}, 400 {220 + seed*10}" fill="none" style="stroke:var(--ink)" stroke-opacity=".2" stroke-width="1"/></svg>')


COMPONENTS = [
 ("Button", "Acciones", 150, """# Button

Botón píldora: la acción reconocible de AUXO. [DESCRITO: outline tipo píldora] [PROPUESTO: variantes primary y ghost, tamaños, estados].

**Anatomía:** contenedor píldora (`radius-pill`), borde `border-control` (1,5px), etiqueta en estilo `button`, flecha opcional a la derecha.

**Variantes**
- *Outline* (por defecto, Expressive y acciones secundarias Product): borde y texto `ink`; hover invierte a fondo `ink` y texto `bg`.
- *Primary* (una por vista; acción principal Product): relleno `accent-fill`, texto `on-accent`; hover añade `glow-cyan` solo en Expressive.
- *Ghost*: sin borde; para acciones terciarias en barras y tablas.
- Tamaños: normal 44px de alto (objetivo táctil), `sm` 36px solo en barras densas de escritorio.

**Estados:** hover (inversión 160ms `standard`), focus-visible (`focus-ring` 2px, desplazado 2px), active (baja 1px), disabled (40% de opacidad, sin hover; usar `aria-disabled` si debe seguir siendo enfocable).

**Accesibilidad:** el texto dice lo que pasa ("Enviar cuenta de cobro"), nunca "Clic aquí". Un `<button>` para acciones y un `<a class="ax-btn">` para navegar.

**No:** gradientes en el botón, esquinas rectas, más de un primary por vista, texto en mayúsculas sostenidas.""",
 """<div class="ax-root" style="padding:24px;display:flex;flex-wrap:wrap;gap:16px;align-items:center">
  <button class="ax-btn">Ver proyectos <span class="ax-arrow" aria-hidden="true">→</span></button>
  <button class="ax-btn ax-btn--primary">Hablemos</button>
  <button class="ax-btn ax-btn--ghost">Cancelar</button>
  <button class="ax-btn ax-btn--sm">Filtrar</button>
  <button class="ax-btn" disabled>No disponible</button>
</div>"""),
 ("TextLink", "Acciones", 110, """# TextLink

Enlaces en texto y en la navegación. [INFERIDO de "navegación pequeña con separación entre caracteres"].

- *En texto:* color `accent` (cian en oscuro, eléctrico en claro), subrayado de 1px con `line-strong` que pasa a `currentColor` en hover.
- *Navegación (`--nav`):* estilo `nav` (12px, MAYÚSCULAS, tracking 0,14em) en `ink-muted`; activo o hover a `ink` con raya inferior `accent`. Marca la página actual con `aria-current="page"`.

**No:** enlaces solo por color sin subrayado dentro de un párrafo; magenta para enlaces.""",
 """<div class="ax-root" style="padding:24px;display:grid;gap:16px">
  <p style="margin:0;max-width:52ch">Revisa la <a class="ax-link" href="#">política de reposición de horas</a> antes de enviar tu cuenta de cobro.</p>
  <nav style="display:flex;gap:28px"><a class="ax-link ax-link--nav" href="#" aria-current="page">Servicios</a><a class="ax-link ax-link--nav" href="#">Proyectos</a><a class="ax-link ax-link--nav" href="#">Nosotros</a></nav>
</div>"""),
 ("Header", "Navegación", 96, """# Header

Barra superior con área de marca a la izquierda, navegación pequeña espaciada al centro o derecha y una acción píldora. [DESCRITO: header, navegación pequeña] [PROPUESTO: medidas y responsive].

**Anatomía:** marcador del logotipo (`.ax-wordmark`), enlaces `TextLink --nav`, `Button` outline `sm`. Divisor inferior de 1px en `line`.

**Logotipo:** no hay archivo oficial. Se usa un **marcador tipográfico** ("AUXO" en la familia display, tracking amplio) del mismo tamaño y posición; no es el logotipo y no debe publicarse como tal.

**Responsive:** < `bp-md` la navegación se colapsa en un botón de menú (PROPUESTO); el área de marca y la acción se mantienen. Altura mínima 64px.

**No:** fondos con gradiente en la barra; sombras; más de 6 enlaces.""",
 """<div class="ax-root"><header class="ax-header">
  <a class="ax-wordmark" href="#" aria-label="AUXO, inicio">AUXO</a>
  <nav aria-label="Principal"><a class="ax-link ax-link--nav" href="#" aria-current="page">Servicios</a><a class="ax-link ax-link--nav" href="#">Proyectos</a><a class="ax-link ax-link--nav" href="#">Nosotros</a><a class="ax-link ax-link--nav" href="#">Contacto</a></nav>
  <a class="ax-btn ax-btn--sm" href="#">Hablemos</a>
</header></div>"""),
 ("Hero", "Expressive", 420, """# Hero

Apertura Expressive: titular enorme en peso ligero, descripción discreta y un punto de luz. [DESCRITO: tipografía protagonista, brillo controlado, asimetría] [PROPUESTO: grilla 7/5, tamaños].

**Anatomía:** eyebrow (`nav`), titular `display` (200), párrafo `body-lg` en `ink-muted` (máx. 40ch), `Button`, brillo `accent-fill` desenfocado y uno `glow-cyan` menor.

**Composición:** grilla asimétrica 7/5; el titular se alinea a la izquierda y abajo; el brillo sale por el borde superior derecho, nunca detrás del texto.

**Movimiento:** el brillo "respira" en 12s (`ambient`); desactivado con `prefers-reduced-motion`.

**Responsive:** una columna < `bp-md`; titular por `clamp()` (ver `auxo.css`); gutter 16px.

**No:** altura fija a 100vh, gradiente de fondo completo, más de un titular grande, titular en negrita.""",
 """<div class="ax-root"><section class="ax-hero">
  <div class="ax-hero__glow" aria-hidden="true"></div><div class="ax-hero__glow ax-hero__glow--cyan" aria-hidden="true"></div>
  <div><p class="ax-eyebrow">Ingeniería de software · Consultoría</p><h1 class="ax-display">Ingeniería que se nota</h1></div>
  <div><p class="ax-muted" style="font-size:18px">Diseñamos y construimos productos digitales con precisión de ingeniería y una mirada creativa.</p><a class="ax-btn" href="#">Ver proyectos <span class="ax-arrow" aria-hidden="true">→</span></a></div>
</section></div>"""),
 ("ServiceList", "Expressive", 330, """# ServiceList

Bloques de servicios como lista editorial separada por trazos finos, no como tarjetas. [DESCRITO: bloques de servicios, elementos lineales] [PROPUESTO: anatomía].

**Anatomía:** índice en `mono` 12px (`ink-subtle`), nombre del servicio en `heading-m` ligero, descripción en `body` `ink-muted`; cada fila separada por 1px `line`.

**Responsive:** tres columnas (índice / nombre / descripción) ≥ `bp-sm`; apiladas debajo.

**No:** íconos grandes de relleno, tarjetas con sombra, numeración si el orden no significa nada (aquí el índice es el orden del portafolio).""",
 """<div class="ax-root" style="padding:24px 32px"><ul class="ax-services">
  <li><span class="ax-services__index">01</span><h3>Ingeniería de software</h3><p>Plataformas a la medida, de la arquitectura al despliegue.</p></li>
  <li><span class="ax-services__index">02</span><h3>Consultoría tecnológica</h3><p>Diagnóstico, hoja de ruta y acompañamiento a equipos.</p></li>
  <li><span class="ax-services__index">03</span><h3>Productos digitales</h3><p>Diseño de producto, UX y sistemas de diseño escalables.</p></li>
</ul></div>"""),
 ("ProjectCard", "Expressive", 380, """# ProjectCard

Pieza de portafolio editorial: imagen protagonista y metadatos bajo un trazo fino. [DESCRITO: portfolio y project cards] [PROPUESTO: proporción 4:3, radios].

**El consumidor provee:** imagen del proyecto (las imágenes son del proyecto, no de la marca), nombre, cliente o categoría, año y enlace.

**Anatomía:** media (`radius-lg`, 4:3), fila de metadatos con `line` superior: título `heading-s` ligero 24px y categoría en `caption` `ink-subtle`.

**Interacción:** la imagen escala 3% en 420ms al hover; toda la tarjeta es un enlace.

**Composición:** en grilla asimétrica (p. ej. 7/5 y desfases verticales), no en filas iguales de tres.

**No:** sombras, bordes de color, superponer texto sobre la imagen.""",
 """<div class="ax-root" style="padding:24px;display:grid;grid-template-columns:7fr 5fr;gap:32px;align-items:start">
  <a class="ax-project" href="#"><div class="ax-project__media">""" + project_art(0) + """</div><div class="ax-project__meta"><h3>Plataforma logística</h3><span class="ax-eyebrow">2026 · Software</span></div></a>
  <a class="ax-project" href="#" style="margin-top:64px"><div class="ax-project__media">""" + project_art(1) + """</div><div class="ax-project__meta"><h3>App de reservas</h3><span class="ax-eyebrow">2025 · Producto</span></div></a>
</div>"""),
 ("CallToAction", "Expressive", 230, """# CallToAction

Bloque de cierre sobre `surface-accent` (violeta profundo) con titular ligero y botón outline invertido. [DESCRITO: llamados a la acción] [PROPUESTO: anatomía].

**Reglas:** un CTA por página; texto `on-accent`; sin gradiente dentro del botón; el bloque puede llevar un único brillo `glow-cyan` en una esquina.""",
 """<div class="ax-root" style="padding:24px"><section class="ax-cta">
  <h2>¿Construimos lo siguiente juntos?</h2><a class="ax-btn" href="#">Hablemos <span class="ax-arrow" aria-hidden="true">→</span></a>
</section></div>"""),
 ("Footer", "Navegación", 260, """# Footer

Cierre con marca, columnas de enlaces y franja legal, separado por trazos finos. [DESCRITO: footer] [PROPUESTO: 4 columnas].

**Anatomía:** marcador de logotipo + frase corta; 3 columnas de enlaces con encabezado `nav`; franja legal en `caption` `ink-subtle`.

**Responsive:** 2 columnas < `bp-md`; la franja legal se apila.""",
 """<div class="ax-root"><footer class="ax-footer">
  <div><a class="ax-wordmark" href="#">AUXO</a><p class="ax-muted" style="max-width:32ch">Tecnología, consultoría e ingeniería de software.</p></div>
  <div><h4 class="ax-eyebrow">Servicios</h4><ul><li><a href="#">Software</a></li><li><a href="#">Consultoría</a></li><li><a href="#">Producto</a></li></ul></div>
  <div><h4 class="ax-eyebrow">Compañía</h4><ul><li><a href="#">Proyectos</a></li><li><a href="#">Nosotros</a></li></ul></div>
  <div><h4 class="ax-eyebrow">Contacto</h4><ul><li><a href="#">Escríbenos</a></li></ul></div>
  <div class="ax-footer__legal"><span>© 2026 AUXO</span><span>Bogotá · Miami</span></div>
</footer></div>"""),
 ("TextField", "Product", 200, """# TextField

Campo de formulario de AUXO Product. [PROPUESTO: no aparece en la referencia].

**Anatomía:** etiqueta visible (13px 500, `ink`), input 40px de alto, `radius-sm`, fondo `surface-2`, borde `line-strong` 1,5px; ayuda en `caption` `ink-subtle` o error en `status-danger`.

**Estados:** hover (borde `ink-muted`), focus-visible (`focus-ring`), inválido (`aria-invalid="true"` + mensaje con `aria-describedby`), deshabilitado (50%).

**No:** placeholder como etiqueta, bordes de color de marca, gradientes.""",
 """<div class="ax-root" style="padding:24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px">
  <div class="ax-field"><label for="m">Monto a cobrar</label><input id="m" inputmode="decimal" placeholder="0,00" aria-describedby="m-h"><span id="m-h" class="ax-field__hint">En la moneda de la cuenta de cobro.</span></div>
  <div class="ax-field"><label for="d">Fecha de reposición</label><input id="d" value="2026-11-31" aria-invalid="true" aria-describedby="d-e"><span id="d-e" class="ax-field__error">La fecha no existe. Usa el formato AAAA-MM-DD.</span></div>
</div>"""),
 ("StatusBadge", "Product", 110, """# StatusBadge

Insignia de estado: siempre texto + icono, nunca solo color. [PROPUESTO].

**Variantes:** success, warning, danger, info, neutral; fondo `status-*-soft`, texto e icono `status-*` (≥ 4,5:1 en ambos temas).

**Reglas:** los colores de estado no se usan como acentos de marca; el magenta de marca no significa error.""",
 """<div class="ax-root" style="padding:24px;display:flex;flex-wrap:wrap;gap:12px">
  <span class="ax-badge ax-badge--success">""" + ICON_CHECK + """Aprobada</span>
  <span class="ax-badge ax-badge--warning">""" + ICON_WARN + """Por validar</span>
  <span class="ax-badge ax-badge--danger">""" + ICON_X + """Rechazada</span>
  <span class="ax-badge ax-badge--info">""" + ICON_INFO + """Festivo</span>
  <span class="ax-badge ax-badge--neutral">Anulada</span>
</div>"""),
 ("DataTable", "Product", 300, """# DataTable

Tabla operativa de AUXO Product: densa, legible y sin decoración. [PROPUESTO].

**Anatomía:** contenedor `surface-1` con borde `line` y `radius-md`; encabezados en `data-label` (mono, MAYÚSCULAS, `ink-subtle`) sobre `surface-2`; filas separadas por `line`; cifras en `data-value` alineadas a la derecha con `tabular-nums`; estado con `StatusBadge`.

**Interacción:** hover de fila `surface-2`; la primera columna enlaza al detalle (`accent`).

**Responsive:** desplazamiento horizontal dentro de su contenedor; nunca de la página.

**No:** cebra de colores, bordes verticales, gradientes, sombras.""",
 """<div class="ax-root" style="padding:24px"><div class="ax-table-wrap"><table class="ax-table">
  <thead><tr><th>Persona</th><th>Período</th><th class="num">Horas</th><th class="num">Por reponer</th><th class="num">Cobrado</th><th>Estado</th></tr></thead>
  <tbody>
  <tr><td><a href="#">Laura Gómez</a></td><td>1–13 nov 2026</td><td class="num">72,00 h</td><td class="num">0,00 h</td><td class="num">USD 1.440,00</td><td><span class="ax-badge ax-badge--warning">""" + ICON_WARN + """Por validar</span></td></tr>
  <tr><td><a href="#">Andrés Ruiz</a></td><td>1–13 nov 2026</td><td class="num">69,00 h</td><td class="num">3,00 h</td><td class="num">USD 1.380,00</td><td><span class="ax-badge ax-badge--success">""" + ICON_CHECK + """Aprobada</span></td></tr>
  </tbody></table></div></div>"""),
]

def preview(name, group, height, body):
    return f'<!-- @dsCard group="{group}" height={height} -->\n<!doctype html>\n<html lang="es"><head><meta charset="utf-8">{FONT_LINK}</head>\n<body style="margin:0;background:var(--bg)">\n{body}\n</body></html>\n'

# ---------------------------------------------------------------- portada
COVER = f"""<!-- @dsCard height=300 -->
<!doctype html>
<html lang="es"><head><meta charset="utf-8">{FONT_LINK}
<style>
  body {{ margin:0; background:var(--bg); }}
  .cv {{ position:relative; width:960px; height:300px; background:var(--bg); overflow:hidden; }}
  .cv svg {{ position:absolute; left:480px; top:0; width:480px; height:300px; }}
  .b-deep {{ fill:var(--surface-accent); }} .b-elec {{ fill:var(--accent-fill); }} .b-cyan {{ fill:var(--ambient-cyan); }} .b-mag {{ fill:var(--highlight); }} .b-mist {{ fill:var(--surface-2); }}
  .rule {{ stroke:var(--ink); stroke-opacity:.35; stroke-width:1; fill:none; }}
  .name {{ position:absolute; left:48px; bottom:64px; margin:0; font-family:var(--font-display); font-weight:200; font-size:120px; line-height:.92; letter-spacing:.06em; color:var(--ink); }}
  .tag {{ position:absolute; left:52px; bottom:36px; margin:0; max-width:440px; font:400 14px/1.4 var(--font-sans); color:var(--ink-muted); }}
</style></head><body>
<div class="cv">
  <svg viewBox="0 0 480 300" aria-hidden="true">
    <!-- bloques: surface-accent 288×300 (losa), accent-fill píldora 240×120 (radius-pill = 60), ambient-cyan disco 96, highlight disco 48, surface-2 64×300
         disposición: una losa alta con satélites que sangran por el borde derecho y superior
         patrón: arcos finos (fila «motivo literal»): la marca habla de trazos delicados y luz orgánica; tres curvas en border-hairline
         escalas: space-6 (32), space-8 (64), space-9 (96), radius-pill, border-hairline -->
    <rect class="b-mist" x="416" y="0" width="64" height="300"/>
    <rect class="b-deep" x="96" y="0" width="288" height="300"/>
    <rect class="b-elec" x="256" y="64" width="240" height="120" rx="60"/>
    <circle class="b-cyan" cx="160" cy="228" r="48"/>
    <circle class="b-mag" cx="352" cy="252" r="24"/>
    <path class="rule" d="M0 260 C 120 200, 220 300, 480 196"/>
    <path class="rule" d="M0 228 C 140 168, 240 270, 480 164"/>
    <path class="rule" d="M0 292 C 120 236, 230 330, 480 228"/>
  </svg>
  <p class="name">AUXO</p>
  <p class="tag">Ingeniería, consultoría y producto digital: luz sobre violeta profundo.</p>
</div>
</body></html>
"""

# ---------------------------------------------------------------- README (libro de marca)
def contrast_rows():
    picks = [("dark", "ink", "bg"), ("dark", "ink-muted", "bg"), ("dark", "ink-subtle", "surface-2"), ("dark", "accent", "bg"), ("dark", "on-accent", "accent-fill"),
             ("light", "ink", "bg"), ("light", "ink-muted", "bg"), ("light", "accent", "bg"), ("light", "status-info", "status-info-soft"), ("dark", "line-strong", "bg")]
    rows = {(t, f, g): r for t, f, g, r in report}
    return "\n".join(f"| {t} | `{f}` sobre `{g}` | {rows[(t, f, g)]:.2f}:1 |" for t, f, g in picks)

README = f"""AUXO es una compañía de tecnología, consultoría e ingeniería de software. Su identidad visual es **premium, tecnológica, minimalista y editorial**: superficies violeta casi negras, tipografía blanca grande y ligera, y luz (cian, azul eléctrico, magenta) concentrada en pocos puntos de atención. Este sistema es la fuente de verdad visual para el sitio (modo **Expressive**) y para las plataformas internas como AUXO OS (modo **Product**).

> **Estado:** colores, logotipo, gráfica «The Gem», iconografía y usos incorrectos vienen del manual de marca (Brandsheet) y se marcan **[OBSERVADO]**. Lo que el manual no define se marca **[INFERIDO]** o **[PROPUESTO]**. La tipografía oficial aún no tiene nombre: hasta confirmarlo se usan sustitutas. Nota: las fichas de color del manual repiten el código #6D8B95 como marcador; los valores aquí son los rellenos reales del archivo.

## Principios

1. **El fondo violeta es la marca.** Usa `bg` en tema oscuro (`violet-950`, #1D142A) como superficie de reconocimiento. Nunca negro puro.
2. **La tipografía manda.** Titulares grandes en peso 200–300 (`display`, `heading-*`); descripciones discretas en `ink-muted`. No engruesar los titulares.
3. **Luz con intención.** Un solo brillo (`glow-electric` o `glow-cyan`) y como mucho un toque `highlight` (magenta) por vista, en el punto focal. Nunca gradientes en botones, formularios ni tablas.
4. **Aire y trazos finos en lugar de cajas.** Separa con espacio (`space-7`–`space-10`) y con `line` de 1px; evita convertir todo en tarjetas con sombra.
5. **Asimetría controlada.** Grillas 7/5 u 8/4, desfases verticales, alineaciones a una misma línea base.
6. **Función primero en Product.** En AUXO OS los efectos son secundarios: legibilidad, densidad adecuada y estados claros.

## Dos modos, un sistema

| | Expressive | Product |
|---|---|---|
| Uso | Sitio, portafolio, presentaciones, landings | AUXO OS, admin, dashboards, herramientas |
| Tema | Oscuro, con secciones claras editoriales | Claro por defecto; oscuro disponible |
| Tipografía | `display` y `heading-xl` protagonistas | `heading-l` como máximo; `body` y `data-*` |
| Luz | Brillos y trazos orgánicos, movimiento ambiental | Sin brillos; solo `focus-ring` y estados |
| Acción | `Button` outline píldora | `Button` primary (`accent-fill`) una vez por vista |
| Contenedor | Sangrados, `container-wide` | `container-max`, paneles `surface-1` |

## Color

- Texto principal: `ink` sobre `bg`, `surface-1` o `surface-2`. Secundario: `ink-muted`; metadatos: `ink-subtle`.
- Paleta del manual: morado AUXO #351D5C, grafito #2B2536, gris lavanda #ADABBA, lavanda claro #E1E0E9 y fondo oscuro #1D142A. Iconografía: turquesa #79E1DB, azul #6A9EED, rosa #F79FFF, naranja #F39526 y lavanda #C8C6D8, siempre sobre oscuro.
- **Acento de texto y enlaces: `accent`** (morado AUXO en claro, turquesa en oscuro). El morado no se distingue sobre el fondo oscuro y los colores de iconografía no son texto sobre claro: por eso el token cambia de valor según el tema.
- Rellenos de acción: `accent-fill` con texto `on-accent`. Bloques de énfasis: `surface-accent` (morado AUXO) con `on-accent`.
- `highlight` (rosa) es un acento puntual, no un color de estado. Errores: `status-danger`.
- Estados (`status-*`) siempre con texto o icono; fondos `status-*-soft`.
- Los primitivos (`violet-*`, `graphite-*`, `teal-*`, `blue-*`, `pink-*`, `orange-*`, `mist-*`) no se usan directamente en componentes: pasa por los semánticos.

Contraste verificado (WCAG 2.2; texto ≥ 4,5:1, bordes y foco ≥ 3:1):

| Tema | Par | Contraste |
|---|---|---|
{contrast_rows()}

## Tipografía

No hay fuentes oficiales identificadas. **[PROPUESTO]** sustitutas de Google Fonts elegidas por rasgos, no por parecido: **Sora** (display geométrica que conserva el carácter en pesos 200–300), **Manrope** (texto y UI, proporciones limpias) y **JetBrains Mono** (datos y etiquetas técnicas). Reemplázalas por las oficiales cuando existan; los nombres de estilo no cambian.

- Hero: `display` (96px, 200, interlineado 0,95, tracking −0,03em), uno por vista.
- Secciones: `heading-xl` / `heading-l` (300). Bloques: `heading-m`. Tarjetas y paneles: `heading-s`.
- Texto: `body-lg` para entradillas (máx. 65ch), `body` para UI, `caption` para ayudas.
- Navegación y eyebrows: `nav` (12px, 500, MAYÚSCULAS, tracking 0,14em).
- Botones: `button`. Tablas y métricas: `data-label` / `data-value` con cifras tabulares.
- En código, los tamaños son fluidos con `clamp()` (ver `frontend/src/styles/auxo.css`).

## Espacio, radios y bordes

- Escala de 4px (`space-1`…`space-10`). Gutter: 16px móvil, 32px tablet, 48px escritorio. Entre secciones: `space-9` (Expressive) y `space-8` (Product).
- Radios: `radius-pill` para acciones, chips e insignias; `radius-lg` para imágenes de proyecto; `radius-md` paneles Product; `radius-sm` inputs; `radius-xs` checkboxes.
- Bordes: `border-hairline` (1px) en `line` para separar; `border-control` (1,5px) en `line-strong` para controles.
- Sombras: solo `elevation-1` en capas flotantes (menús, diálogos). Brillos `glow-*` solo en Expressive.

## Composición y layout

- Breakpoints: `bp-sm` 640, `bp-md` 900, `bp-lg` 1200, `bp-xl` 1536. Por encima de `bp-xl` crece el margen, no el texto.
- Expressive alterna secciones oscuras inmersivas con secciones claras de portafolio (tema `light`) para un contraste editorial deliberado.
- Product: navegación superior o lateral (`sidebar-width`), contenido en `container-max`, resumen arriba y detalle debajo.
- El texto largo se ajusta y los contenidos anchos (tablas) se desplazan dentro de su contenedor; la página nunca se desplaza en horizontal.

## Movimiento

Duraciones: `instant` 90ms, `fast` 160ms, `base` 240ms, `slow` 420ms, `ambient` 12s. Curvas: `standard` cubic-bezier(0.2, 0, 0, 1), `enter` cubic-bezier(0.05, 0.7, 0.1, 1), `exit` cubic-bezier(0.3, 0, 0.8, 0.15). **[PROPUESTO]**: la referencia es estática, ningún movimiento es observado.

- Hover y foco: `fast`. Aperturas y aparición de contenido: `base` con `enter`. Imágenes de proyecto: `slow`.
- Brillos ambientales: `ambient`, amplitud baja, solo Expressive, nunca detrás de texto.
- `prefers-reduced-motion: reduce`: sin desplazamientos ni brillos animados.

## Iconografía y logotipo

- **[OBSERVADO]** Iconos lineales de trazo fino con extremos redondeados, construidos con círculos y triángulos, en un color de iconografía sobre fondo oscuro. En Product se usa Lucide (mismo lenguaje lineal) en `currentColor`; los colores de iconografía solo en superficies oscuras.
- **Logotipo [OBSERVADO]:** palabra AUXO de trazo redondeado (vectorial en `frontend/src/components/brand/auxo-logo.tsx`). Versiones: morado sobre blanco, blanco sobre #1D142A o sobre morado, y lavanda #C8C6D8 sobre blanco. No rotarlo, no apilar las letras, no desalinearlas y no darles colores distintos.
- **Gráfica complementaria «The Gem» [OBSERVADO]:** degradado de turquesa a índigo y morado sobre #1D142A. Solo en superficies de marca (inicio de sesión, portadas), nunca detrás de texto que se lee en tamaño pequeño.
- Las imágenes de proyectos pertenecen a cada proyecto; no son elementos universales de la identidad.

## Tono de los textos

- Español, segunda persona (tú), frases cortas y activas: "Envía tu cuenta de cobro", "Ver proyectos".
- Titulares breves y afirmativos, sin signos de exclamación; sin emojis en la interfaz.
- Botones dicen exactamente lo que pasa; los errores explican qué ocurrió y cómo corregirlo.

## No hagas

- Negro puro como fondo de marca; colores ajenos a la paleta; gradientes en controles.
- Titulares en negrita; todo en tarjetas con sombra; decoración que compita con el contenido.
- Más de un brillo o un magenta por vista; magenta para errores.
- Alterar o reconstruir el logotipo.

## Checklist de fidelidad (pantallas nuevas)

1. ¿Se reconoce como AUXO (violeta profundo, tipografía ligera grande, luz puntual)?
2. ¿Todos los colores salen de tokens semánticos, sin hex sueltos?
3. ¿Texto ≥ 4,5:1 y foco visible en ambos temas?
4. ¿Un solo punto de luz y como mucho un magenta?
5. ¿Titulares en 200–300, navegación en `nav`, cifras tabulares?
6. ¿Separación con espacio y trazos finos antes que con cajas?
7. ¿Funciona a 400px de ancho sin desplazamiento horizontal?
8. ¿Respeta `prefers-reduced-motion`?
9. ¿Lo nuevo está marcado como PROPUESTO frente a lo descrito?
"""

# ---------------------------------------------------------------- escribir
def write(path, text):
    # «repo/…» va a su ruta real en el repositorio; el resto, a design/auxo/out/ (artefacto).
    full = os.path.join(REPO, path[len("repo/"):]) if path.startswith("repo/") else os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as fh: fh.write(text)

write("project/tokens.json", json.dumps(tokens, ensure_ascii=False, indent=2))
write("project/README.md", README)
write("project/components/bundle.css", BUNDLE_CSS)
for name, group, height, readme, body in COMPONENTS:
    write(f"project/components/{name}/README.md", readme + "\n")
    write(f"project/components/{name}/preview.html", preview(name, group, height, body))
write("project/components/Cover/preview.html", COVER)
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
write("project/design-system.json", json.dumps({
    "v": 3, "layout": "files", "createdOnFiles": {"v": 1, "at": now}, "title": "AUXO", "namespace": "AUXO", "libraries": [],
    "sections": {}, "groups": [], "assetGroups": {}, "blobs": {}, "docs": {"sections": []},
    "lastChange": {"by": "Claude", "at": now, "via": "Claude Code", "note": "Primera versión desde el prompt de marca (sin captura ni recursos oficiales)."}}, ensure_ascii=False, indent=2))
write("repo/design/auxo/auxo-brand-spec.json", json.dumps(spec, ensure_ascii=False, indent=2))
write("repo/src/styles/auxo.css", repo_css)
print("contraste OK:", len(report), "pares; componentes:", len(COMPONENTS))
for root, _, files in os.walk(OUT):
    for f in files: print(os.path.relpath(os.path.join(root, f), OUT))
