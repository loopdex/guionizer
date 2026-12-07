#!/usr/bin/env python3
"""Banners animados del README (oscuro y claro) en assets/readme/.

Uso:  python3 scripts/readme_banners.py
Necesita fonttools y brotli (pip install fonttools brotli) y las fuentes de ui/node_modules.

Reglas de GitHub para que se vean: SVG sin JavaScript ni archivos externos.
Por eso las fuentes van dentro, recortadas a las letras que se usan.
Cada animación parte de su estado final: con «reducir movimiento» todo se ve quieto y completo.
"""
import base64
import io
import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/readme'
GIORNO = ROOT / 'assets/giorno'
FONT_FILES = {
    'S': ROOT / 'ui/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
    'M': ROOT / 'ui/node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2',
    'D': ROOT / 'assets/fonts/DSEG7Classic-Bold.woff2',
}
THEMES = {
    'dark': dict(bg='#0A0A0B', card='#151517', panel='#0E0E10', raised='#1E1E21', line='#26262A', ink='#F5F5F7',
                 muted='#8E8E93', primary='#E5173F', soft='#2A1015', ok='#30D158', warn='#FF9F0A', track='#2A2A2E'),
    'light': dict(bg='#F4F4F6', card='#FFFFFF', panel='#F7F7F9', raised='#ECECEF', line='#E2E2E6', ink='#111113',
                  muted='#6B6B72', primary='#E5173F', soft='#FDE8EC', ok='#1E9E47', warn='#B86200', track='#E4E4E8'),
}
# La terminal se ve oscura en los dos temas, como en la Mac
TERM = dict(bg='#141416', bar='#1E1E21', ink='#F5F5F7', muted='#8E8E93')
GIORNO_VIEW = (-12, -24, 224, 262)


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')


def font_face(name, text):
    font = TTFont(FONT_FILES[name], recalcTimestamp=False)  # sin fecha: mismo resultado cada vez
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    sub = subset.Subsetter(opts)
    sub.populate(text=text + ' ')
    sub.subset(font)
    buf = io.BytesIO()
    font.save(buf)
    weight = 'font-weight:100 900;' if name == 'S' else ''
    data = base64.b64encode(buf.getvalue()).decode()
    return f"@font-face{{font-family:'{name}';{weight}src:url(data:font/woff2;base64,{data}) format('woff2')}}"


def giorno_inner(pose):
    svg = (GIORNO / f'{pose}.svg').read_text()
    return re.sub(r'^<svg[^>]*>|</svg>\s*$', '', svg.strip())


class Banner:
    def __init__(self, name, w, h, theme, label):
        self.name, self.w, self.h, self.label = name, w, h, label
        self.c = THEMES[theme]
        self.theme = theme
        self.body = []
        self.css = []
        self.glyphs = {'S': set(), 'M': set(), 'D': set()}

    def add(self, s):
        self.body.append(s)

    def style(self, s):
        self.css.append(s)

    def text(self, x, y, s, font='S', size=16, weight=400, fill=None, anchor='start', cls='', extra=''):
        self.glyphs[font].update(s)
        fill = fill or self.c['ink']
        fam = {'S': 'S', 'M': 'M', 'D': 'D'}[font]
        c = f' class="{cls}"' if cls else ''
        return (f'<text x="{x}" y="{y}"{c} font-family="{fam}" font-size="{size}" font-weight="{weight}" '
                f'fill="{fill}" text-anchor="{anchor}"{extra}>{esc(s)}</text>')

    def rich(self, x, y, parts, font='S', size=16, weight=400, anchor='start', cls=''):
        """Texto con trozos de otro color: parts = [(texto, color o None)]"""
        spans = ''
        for s, color in parts:
            self.glyphs[font].update(s)
            spans += f'<tspan fill="{color or self.c["ink"]}">{esc(s)}</tspan>'
        c = f' class="{cls}"' if cls else ''
        return f'<text x="{x}" y="{y}"{c} font-family="{font}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}">{spans}</text>'

    def giorno(self, pose, x, y, w, cls=''):
        vx, vy, vw, vh = GIORNO_VIEW
        h = round(w * vh / vw, 1)
        c = f' class="{cls}"' if cls else ''
        return f'<g{c}><svg x="{x}" y="{y}" width="{w}" height="{h}" viewBox="{vx} {vy} {vw} {vh}" aria-hidden="true">{giorno_inner(pose)}</svg></g>'

    def check(self, x, y, color=None):
        return f'<path d="M{x} {y} l4.5 4.5 l9 -10" fill="none" stroke="{color or self.c["ok"]}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'

    def card(self, x, y, w, h, fill=None, r=20, stroke=True):
        s = f' stroke="{self.c["line"]}"' if stroke else ''
        return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill or self.c["card"]}"{s}/>'

    def reveal(self, cid, x, y, w, h, cls):
        """Recorte que se abre de izquierda a derecha (efecto de escribir)"""
        return f'<clipPath id="{cid}"><rect class="{cls}" x="{x}" y="{y}" width="{w}" height="{h}"/></clipPath>'

    def render(self):
        faces = ''.join(font_face(n, ''.join(sorted(g))) for n, g in self.glyphs.items() if g)
        base = ('.rv{transform-box:fill-box;transform-origin:0 50%}'
                '@media (prefers-reduced-motion:reduce){*{animation:none!important}}')
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}" '
                f'role="img" aria-label="{esc(self.label)}"><style>{faces}{base}{"".join(self.css)}</style>'
                f'<rect width="{self.w}" height="{self.h}" rx="28" fill="{self.c["bg"]}"/>'
                + ''.join(self.body) + '</svg>')


# ---------------------------------------------------------------- Banner principal
def hero(theme):
    b = Banner('hero', 1200, 420, theme,
               'Guionizer: del Reel al guion en segundos. Giorno descarga el video, lo transcribe con Whisper en tu Mac, '
               'lo limpia y entrega el guion con gancho, desarrollo y CTA.')
    c = b.c
    T = '12s'
    b.add(f'<defs><radialGradient id="glow"><stop offset="0" stop-color="{c["primary"]}" stop-opacity=".22"/>'
          f'<stop offset="1" stop-color="{c["primary"]}" stop-opacity="0"/></radialGradient></defs>')

    # Texto de la izquierda
    b.add(b.text(56, 80, 'OPEN SOURCE · 100% EN TU MAC', 'M', 13, 500, c['primary'], extra=' letter-spacing="2.5"'))
    b.add(b.text(52, 156, 'Guionizer', 'S', 78, 800, extra=' letter-spacing="-2.5"'))
    b.add(b.rich(56, 200, [('Del Reel al ', None), ('guion', c['primary']), (' en segundos.', None)], 'S', 27, 650))
    b.add(b.text(56, 236, 'Pega un link de Instagram, TikTok o Shorts.', 'S', 17, 400, c['muted']))
    b.add(b.text(56, 260, 'Whisper lo transcribe en tu Mac. Gratis.', 'S', 17, 400, c['muted']))

    # La barra donde se pega el link
    b.add(b.card(56, 294, 430, 60, c['panel'], 30))
    b.add(f'<rect x="56.5" y="294.5" width="429" height="59" rx="29.5" fill="none" stroke="{c["line"]}" stroke-dasharray="5 4"/>')
    b.add(b.reveal('cLink', 80, 306, 330, 36, 'rv typeLink'))
    b.add(f'<g clip-path="url(#cLink)">{b.text(80, 330, "instagram.com/reel/C9xQ…", "M", 16, 500)}</g>')
    b.add(f'<g class="send"><circle cx="456" cy="324" r="22" fill="{c["primary"]}"/>'
          f'<path d="M456 333v-17M448 323l8-8 8 8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>')
    b.add(b.text(56, 386, 'macOS · chip M · sin cuentas · sin API keys', 'M', 12, 500, c['muted']))

    # Giorno cambia de pose en cada paso
    b.add(f'<circle cx="640" cy="180" r="150" fill="url(#glow)"/>')
    poses = [('descargando', 'descargando…'), ('transcribiendo', 'transcribiendo…'), ('limpiando', 'limpiando…'), ('listo', 'listo')]
    for i, (pose, label) in enumerate(poses, 1):
        b.add(f'<g class="p p{i}">{b.giorno(pose, 545, 44, 190)}'
              f'{b.text(640, 316, f"[ {label} ]", "M", 14, 500, c["ok"] if pose == "listo" else c["primary"], "middle")}</g>')
    b.add(f'<rect x="545" y="334" width="190" height="6" rx="3" fill="{c["track"]}"/>')
    b.add(f'<rect class="rv bar" x="545" y="334" width="190" height="6" rx="3" fill="{c["primary"]}"/>')

    # El guion se va escribiendo a la derecha
    b.add(b.card(790, 40, 362, 340))
    b.add(b.text(814, 72, 'guion.txt', 'M', 12, 500, c['muted']))
    b.add(f'<rect x="1080" y="58" width="50" height="22" rx="11" fill="{c["raised"]}"/>' + b.text(1105, 73, 'Copiar', 'S', 11, 600, c['ink'], 'middle'))
    lines = [
        (110, '[ GANCHO ]', [('¿No sabes qué cenar esta noche?', 17, 650)]),
        (188, '[ DESARROLLO ]', [('Atún, arroz y limón: listo en', 15, 400), ('10 minutos. Primero, dora la', 15, 400), ('cebolla con un poco de aceite…', 15, 400)]),
        (316, '[ CTA ]', [('Guárdalo y comenta «RECETA».', 15, 600)]),
    ]
    k = 0
    for y, label, rows in lines:
        k += 1
        b.add(f'<g class="ln l{k}">{b.text(814, y, label, "M", 12, 500, c["primary"], extra=" letter-spacing=\"1.5\"")}')
        if label == '[ GANCHO ]':
            b.add(f'<g class="pop"><rect x="920" y="{y - 15}" width="50" height="21" rx="10.5" fill="{c["ok"]}" fill-opacity=".16"/>'
                  + b.text(945, y, '2.4 s', 'M', 12, 500, c['ok'], 'middle') + '</g>')
        b.add('</g>')
        for j, (s, size, weight) in enumerate(rows):
            k += 1
            ry = y + 28 + j * 24
            b.add(b.reveal(f'cl{k}', 814, ry - 18, 320, 26, f'rv tl{k}'))
            b.add(f'<g clip-path="url(#cl{k})">{b.text(814, ry, s, "S", size, weight)}</g>')

    # Línea de tiempo: 0-20% descargar, 20-45% transcribir, 45-62% limpiar, 62-100% listo
    b.style(f'.p{{opacity:0}}.p4{{opacity:1}}'
            f'.p1{{animation:p1 {T} infinite}}.p2{{animation:p2 {T} infinite}}.p3{{animation:p3 {T} infinite}}.p4{{animation:p4 {T} infinite}}'
            '@keyframes p1{0%,19%{opacity:1}21%,100%{opacity:0}}'
            '@keyframes p2{0%,19%{opacity:0}21%,44%{opacity:1}46%,100%{opacity:0}}'
            '@keyframes p3{0%,44%{opacity:0}46%,61%{opacity:1}63%,100%{opacity:0}}'
            '@keyframes p4{0%,61%{opacity:0}63%,97%{opacity:1}100%{opacity:0}}'
            f'.typeLink{{animation:typeLink {T} steps(22) infinite}}'
            '@keyframes typeLink{0%{transform:scaleX(0)}12%,97%{transform:scaleX(1)}100%{transform:scaleX(0)}}'
            f'.send{{transform-box:fill-box;transform-origin:center;animation:send {T} infinite}}'
            '@keyframes send{0%,13%,18%,100%{transform:scale(1)}15%{transform:scale(.86)}}'
            f'.bar{{animation:bar {T} infinite}}'
            '@keyframes bar{0%{transform:scaleX(0)}20%{transform:scaleX(.25)}45%{transform:scaleX(.7)}62%,97%{transform:scaleX(1)}100%{transform:scaleX(0)}}')
    # Cada renglón aparece en su turno mientras Giorno limpia
    starts = {1: 47, 2: 49, 3: 55, 4: 60, 5: 64, 6: 67, 7: 72, 8: 74}
    for i, s in starts.items():
        b.style(f'.l{i}{{animation:l{i} {T} infinite}}'
                f'@keyframes l{i}{{0%,{s - 1}%{{opacity:0}}{s}%,97%{{opacity:1}}100%{{opacity:0}}}}'
                f'.tl{i}{{animation:tl{i} {T} steps(18) infinite}}'
                f'@keyframes tl{i}{{0%,{s}%{{transform:scaleX(0)}}{s + 5}%,97%{{transform:scaleX(1)}}100%{{transform:scaleX(0)}}}}')
    b.style(f'.pop{{transform-box:fill-box;transform-origin:center;animation:pop {T} infinite}}'
            '@keyframes pop{0%,63%{opacity:0;transform:scale(.6)}67%{opacity:1;transform:scale(1.12)}70%,97%{opacity:1;transform:scale(1)}100%{opacity:0}}')
    return b


# ---------------------------------------------------------------- Instalar
def install(theme):
    b = Banner('install', 1200, 300, theme,
               'Instalar Guionizer: escribes npx guionizer en la Terminal, revisa las herramientas, descarga Whisper, '
               'crea la app en Aplicaciones y abre Guionizer.')
    c = b.c
    T = '10s'
    # La terminal
    b.add(f'<rect x="40" y="36" width="620" height="228" rx="16" fill="{TERM["bg"]}" stroke="{c["line"]}"/>')
    b.add(f'<path d="M40 52a16 16 0 0 1 16-16h588a16 16 0 0 1 16 16v20H40z" fill="{TERM["bar"]}"/>')
    for i, col in enumerate(['#FF5F57', '#FEBC2E', '#28C840']):
        b.add(f'<circle cx="{64 + i * 20}" cy="54" r="6" fill="{col}"/>')
    b.add(b.text(350, 59, 'Terminal', 'S', 13, 500, TERM['muted'], 'middle'))

    ys = [108, 140, 172, 204, 236]
    b.add(b.text(64, ys[0], '$', 'M', 15, 500, TERM['muted']))
    b.add(b.reveal('cCmd', 84, ys[0] - 18, 160, 26, 'rv cmd'))
    b.add(f'<g clip-path="url(#cCmd)">{b.text(84, ys[0], "npx guionizer", "M", 15, 500, TERM["ink"])}</g>')
    b.add(f'<g class="t t2">{b.check(66, ys[1] - 6, "#30D158")}{b.text(92, ys[1], "Node.js · ffmpeg · yt-dlp", "M", 15, 500, TERM["ink"])}</g>')
    b.add(f'<g class="t t3">{b.text(64, ys[2], "Whisper small", "M", 15, 500, TERM["ink"])}'
          f'<rect x="216" y="{ys[2] - 11}" width="240" height="8" rx="4" fill="#2A2A2E"/>'
          f'<rect class="rv dl" x="216" y="{ys[2] - 11}" width="240" height="8" rx="4" fill="{c["primary"]}"/>'
          f'{b.text(470, ys[2], "466 MB", "M", 15, 500, TERM["muted"])}</g>')
    b.add(f'<g class="t t4">{b.check(66, ys[3] - 6, "#30D158")}{b.text(92, ys[3], "Creé la app Guionizer en Aplicaciones", "M", 15, 500, TERM["ink"])}</g>')
    b.add(f'<g class="t t5">{b.text(64, ys[4], "> Abriendo localhost:4747", "M", 15, 500, "#FF6B81")}'
          f'<rect class="caret" x="298" y="{ys[4] - 14}" width="9" height="18" fill="#F5F5F7"/></g>')

    # Texto y Giorno a la derecha
    b.add(b.text(700, 96, '[ INSTALAR ]', 'M', 13, 500, c['primary'], extra=' letter-spacing="2"'))
    b.add(b.text(698, 142, 'Un comando.', 'S', 34, 800, extra=' letter-spacing="-1"'))
    b.add(b.text(698, 182, 'Lo demás, solo.', 'S', 34, 800, c['muted'], extra=' letter-spacing="-1"'))
    b.add(b.text(700, 222, 'Después ábrelo desde Aplicaciones,', 'S', 15, 400, c['muted']))
    b.add(b.text(700, 244, 'Launchpad o Spotlight.', 'S', 15, 400, c['muted']))
    b.add(b.giorno('descargando', 1000, 52, 160))

    b.style(f'.cmd{{animation:cmd {T} steps(13) infinite}}'
            '@keyframes cmd{0%{transform:scaleX(0)}14%,97%{transform:scaleX(1)}100%{transform:scaleX(0)}}'
            f'.dl{{animation:dl {T} infinite}}'
            '@keyframes dl{0%,28%{transform:scaleX(0)}58%,97%{transform:scaleX(1)}100%{transform:scaleX(0)}}'
            f'.caret{{animation:caret 1s steps(1) infinite}}@keyframes caret{{50%{{opacity:0}}}}')
    for i, s in {2: 20, 3: 28, 4: 62, 5: 72}.items():
        b.style(f'.t{i}{{animation:t{i} {T} infinite}}@keyframes t{i}{{0%,{s - 1}%{{opacity:0}}{s}%,97%{{opacity:1}}100%{{opacity:0}}}}')
    return b


# ---------------------------------------------------------------- Funciones
def features(theme):
    b = Banner('features', 1200, 420, theme,
               'Lo que hace Guionizer: guion con gancho, desarrollo, cierre y CTA; archivo de ganchos con su duración; '
               'hasta 20 links en fila; Reels, TikToks y Shorts; palabras por minuto; modo claro u oscuro.')
    c = b.c
    b.add(b.text(44, 70, '[ FUNCIONES ]', 'M', 13, 500, c['primary'], extra=' letter-spacing="2"'))
    b.add(b.text(42, 116, 'Todo lo que hace', 'S', 40, 800, extra=' letter-spacing="-1.2"'))

    cards = [
        ('[ GUION ]', 'Listo para grabar', 'Gancho, desarrollo, cierre y CTA.'),
        ('[ GANCHOS ]', 'Tu archivo de ganchos', 'Con lo que tarda cada uno.'),
        ('[ EN FILA ]', 'Hasta 20 links', 'Se transcriben uno tras otro.'),
        ('[ SITIOS ]', 'Reels, TikToks y Shorts', 'O arrastra tu propio video.'),
        ('[ RITMO ]', 'Palabras por minuto', 'Para hablar a buen paso.'),
        ('[ TEMA ]', 'Claro u oscuro', 'Con tu color favorito.'),
    ]
    W, H, G = 300, 118, 14
    for i, (label, title, detail) in enumerate(cards):
        x = 40 + (i % 3) * (W + G)
        y = 148 + (i // 3) * (H + G)
        g = [b.card(x, y, W, H), b.text(x + 22, y + 34, label, 'M', 12, 500, c['primary'], extra=' letter-spacing="1.5"'),
             b.text(x + 22, y + 68, title, 'S', 19, 700), b.text(x + 22, y + 94, detail, 'S', 14, 400, c['muted'])]
        if label == '[ GANCHOS ]':
            g.append(f'<rect x="{x + W - 72}" y="{y + 18}" width="50" height="22" rx="11" fill="{c["ok"]}" fill-opacity=".16"/>'
                     + b.text(x + W - 47, y + 34, '2.4 s', 'M', 12, 500, c['ok'], 'middle'))
        if label == '[ EN FILA ]':
            for j in range(4):
                g.append(f'<circle class="q q{j}" cx="{x + W - 82 + j * 18}" cy="{y + 29}" r="5"/>')
        if label == '[ RITMO ]':
            g.append(b.text(x + W - 22, y + 42, '215', 'D', 24, 700, c['ink'], 'end'))
        if label == '[ TEMA ]':
            for j, col in enumerate(['#E5173F', '#F2802E', '#3B82F6', '#8B5CF6']):
                g.append(f'<circle cx="{x + W - 88 + j * 20}" cy="{y + 29}" r="7" fill="{col}"/>')
            g.append(f'<circle class="ring" cx="{x + W - 88}" cy="{y + 29}" r="10.5" fill="none" stroke="{c["ink"]}" stroke-width="1.6"/>')
        b.add(f'<g class="in in{i}">{"".join(g)}</g>')

    b.add(b.giorno('buscando', 990, 148, 170))
    # Entrada escalonada (una vez) y detalles que se mueven siempre
    for i in range(6):
        b.style(f'.in{i}{{animation:rise .7s {0.15 + i * 0.12:.2f}s both cubic-bezier(.2,.8,.2,1)}}')
    b.style('@keyframes rise{from{opacity:0;transform:translateY(16px)}}'
            f'.q{{fill:{c["track"]}}}' + ''.join(f'.q{j}{{animation:q{j} 4s infinite}}' for j in range(4))
            + ''.join(f'@keyframes q{j}{{0%,{j * 20 + 4}%{{fill:{c["track"]}}}{j * 20 + 6}%,{j * 20 + 18}%{{fill:{c["primary"]}}}'
                      f'{j * 20 + 20}%,92%{{fill:{c["ok"]}}}100%{{fill:{c["track"]}}}}}' for j in range(4))
            + '.ring{animation:ring 6s steps(1) infinite}'
              '@keyframes ring{0%{transform:translateX(0)}25%{transform:translateX(20px)}50%{transform:translateX(40px)}75%{transform:translateX(60px)}}')
    return b


# ---------------------------------------------------------------- Tus datos
def privacy(theme):
    b = Banner('privacy', 1200, 260, theme,
               'Tus datos: nada sale de tu Mac. El audio se transcribe con Whisper en tu chip M, sin cuentas, sin nube y sin pagar.')
    c = b.c
    # La Mac, con el audio sonando adentro
    b.add(f'<rect x="64" y="46" width="270" height="168" rx="14" fill="{c["card"]}" stroke="{c["line"]}" stroke-width="2"/>')
    b.add(f'<rect x="78" y="60" width="242" height="140" rx="6" fill="{c["panel"]}"/>')
    b.add(f'<path d="M40 214h318l-12 14H52z" fill="{c["raised"]}"/>')
    for i in range(13):
        h = [18, 34, 52, 28, 60, 40, 22, 48, 64, 30, 44, 26, 16][i]
        b.add(f'<rect class="wv w{i % 5}" x="{104 + i * 15}" y="{130 - h / 2}" width="7" height="{h}" rx="3.5" fill="{c["primary"]}"/>')
    # La nube tachada y el dato que rebota sin salir
    b.add(f'<path d="M330 92 Q 380 70 412 74" fill="none" stroke="{c["muted"]}" stroke-width="2" stroke-dasharray="3 6" stroke-linecap="round"/>')
    b.add(f'<circle class="bounce" cx="336" cy="90" r="5" fill="{c["primary"]}"/>')
    b.add(f'<g transform="translate(408 44)"><path d="M14 44a14 14 0 0 1 2-28 20 20 0 0 1 38-4 14 14 0 0 1 4 32z" fill="none" stroke="{c["muted"]}" stroke-width="2.2" stroke-linejoin="round"/>'
          f'<path d="M6 54 66 2" stroke="{c["primary"]}" stroke-width="3" stroke-linecap="round"/></g>')
    b.add(b.giorno('listo', 404, 104, 118))

    b.add(b.text(580, 86, '[ TUS DATOS ]', 'M', 13, 500, c['primary'], extra=' letter-spacing="2"'))
    b.add(b.text(578, 134, 'Nada sale de tu Mac.', 'S', 40, 800, extra=' letter-spacing="-1.2"'))
    b.add(b.text(580, 172, 'El audio se transcribe con Whisper en tu chip M.', 'S', 17, 400, c['muted']))
    b.add(b.text(580, 198, 'Sin cuentas, sin nube y sin pagar.', 'S', 17, 400, c['muted']))

    b.style(''.join(f'.w{i}{{transform-box:fill-box;transform-origin:center;animation:wv .9s {i * 0.15:.2f}s ease-in-out infinite alternate}}' for i in range(5))
            + '@keyframes wv{from{transform:scaleY(.35)}to{transform:scaleY(1)}}'
              '.bounce{animation:bounce 2.4s ease-in-out infinite}'
              '@keyframes bounce{0%,100%{transform:translate(0,0);opacity:1}45%{transform:translate(52px,-14px);opacity:1}55%{transform:translate(52px,-14px);opacity:.2}}')
    return b


# ---------------------------------------------------------------- Despedida
def credits(theme):
    b = Banner('credits', 1200, 300, theme, 'Gracias por usar Guionizer. Hecho por Loopdex. Licencia MIT, gratis para siempre.')
    c = b.c
    # Hojas de guion que flotan hacia arriba
    # Solo por los costados: nunca cruzan el texto
    papers = [(40, '[ GANCHO ]', 0), (1030, '[ DESARROLLO ]', 1.6), (24, '[ CIERRE ]', 3.2), (1070, '[ CTA ]', 4.8)]
    for i, (x, label, delay) in enumerate(papers):
        w = len(label) * 8.6 + 24
        b.add(f'<g class="fl" style="animation-delay:{delay}s"><rect x="{x}" y="250" width="{w}" height="30" rx="8" fill="{c["card"]}" stroke="{c["line"]}"/>'
              + b.text(x + w / 2, 270, label, 'M', 12, 500, c['primary'], 'middle') + '</g>')
    for i, (x, y) in enumerate([(380, 60), (1120, 90), (980, 40), (300, 230), (1150, 220)]):
        b.add(f'<path class="sp" style="animation-delay:{i * 0.5}s" d="M{x} {y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="{c["primary"]}"/>')

    b.add(b.giorno('despedida', 150, 36, 190))
    b.add(b.text(420, 112, '[ FIN ]', 'M', 13, 500, c['primary'], extra=' letter-spacing="2"'))
    b.add(b.text(418, 166, 'Gracias por usar Guionizer', 'S', 46, 800, extra=' letter-spacing="-1.5"'))
    b.add(b.rich(420, 206, [('Hecho por ', c['muted']), ('Loopdex', None), (' · Licencia MIT · Gratis para siempre', c['muted'])], 'S', 18, 500))
    b.style('.fl{opacity:0;transform-box:fill-box;animation:fl 6.4s linear infinite}'
            '@keyframes fl{0%{opacity:0;transform:translateY(0) rotate(-4deg)}15%{opacity:1}70%{opacity:1}100%{opacity:0;transform:translateY(-250px) rotate(5deg)}}'
            '.sp{transform-box:fill-box;transform-origin:center;animation:sp 2.5s ease-in-out infinite}'
            '@keyframes sp{0%,100%{opacity:.25;transform:scale(.6)}50%{opacity:1;transform:scale(1.1)}}'
            '@media (prefers-reduced-motion:reduce){.fl{opacity:1}}')
    return b


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for make in (hero, install, features, privacy, credits):
        for theme in THEMES:
            b = make(theme)
            name = b.name if theme == 'dark' else f'{b.name}-light'
            svg = b.render()
            (OUT / f'{name}.svg').write_text(svg)
            print(f'{name}.svg  {len(svg) // 1024} KB')


if __name__ == '__main__':
    main()
