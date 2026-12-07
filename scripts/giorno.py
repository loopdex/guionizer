# Genera las poses de Giorno en assets/giorno: python3 scripts/giorno.py assets/giorno
# (bienvenida.svg se dibujó aparte y no sale de aquí). P = marcador del color primario
import sys
P = "%P%"
C, K, S = "#F2EEDC", "#111113", "#2E2E33"
pf = lambda: f'fill="{P}" stroke="{P}"'

def sitting(eyes, extra_back="", extra_front="", tail=True, cls=""):
    t = (f'<g class="gz-tail"><path d="M130 200 Q186 202 184 160 Q183 140 168 136" fill="none" stroke="{C}" stroke-width="30" stroke-linecap="round"/>'
         f'<path d="M130 200 Q186 202 184 160 Q183 140 168 136" fill="none" stroke="{K}" stroke-width="16" stroke-linecap="round"/></g>') if tail else ""
    shapes = '<path d="M38 70 L44 6 L90 40 Z M162 70 L156 6 L110 40 Z"/><ellipse cx="100" cy="164" rx="50" ry="50"/><ellipse cx="100" cy="94" rx="70" ry="58"/><ellipse cx="78" cy="209" rx="15" ry="8"/><ellipse cx="122" cy="209" rx="15" ry="8"/>'
    shapes_k = shapes.replace('<path d', '<path stroke-width="6" d', 1)
    return (f'<g class="{cls}">{t}{extra_back}'
            f'<g fill="{C}" stroke="{C}" stroke-width="12" stroke-linejoin="round">{shapes}</g>'
            f'<g fill="{K}" stroke="{K}" stroke-width="0" stroke-linejoin="round">{shapes_k}</g>'
            f'<path d="M50 50 L53 22 L74 38 Z M150 50 L147 22 L126 38 Z" {pf()} stroke-width="4" stroke-linejoin="round"/>'
            f'<path d="M70 46 Q100 33 130 46" fill="none" stroke="{S}" stroke-width="5" stroke-linecap="round"/>'
            f'<path d="M86 172 L84 203 M114 172 L116 203" stroke="{S}" stroke-width="3" stroke-linecap="round"/>'
            f'{eyes}<path d="M95 125 L105 125 L100 131 Z" {pf()} stroke-width="3" stroke-linejoin="round"/>{extra_front}</g>')

def open_eyes(r=25, pr=18, dx=0, dy=0, shine=True):
    sh = f'<circle cx="{80+dx}" cy="{93+dy}" r="4.5" fill="#fff"/><circle cx="{132+dx}" cy="{93+dy}" r="4.5" fill="#fff"/>' if shine else ""
    return (f'<g class="gz-eyes"><circle cx="72" cy="100" r="{r}" fill="{C}"/><circle cx="128" cy="100" r="{r}" fill="{C}"/>'
            f'<circle cx="{74+dx}" cy="{101+dy}" r="{pr}" fill="{K}"/><circle cx="{126+dx}" cy="{101+dy}" r="{pr}" fill="{K}"/>{sh}</g>')

happy = f'<path d="M52 106 Q72 80 92 106 M108 106 Q128 80 148 106" fill="none" stroke="{C}" stroke-width="9" stroke-linecap="round"/>'
note = lambda x, y, s=1: f'<g transform="translate({x} {y}) scale({s})" fill="{C}"><ellipse cx="0" cy="14" rx="6" ry="4.5" transform="rotate(-20 0 14)"/><path d="M5 13 V-6 L16 -2" fill="none" stroke="{C}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>'

poses = {}

poses["procesando"] = ("Procesando", "Con audífonos, mueve la cabeza al ritmo mientras trabaja.",
  sitting(open_eyes(dx=4, dy=-4),
    extra_front=(f'<path d="M30 96 C26 -8 174 -8 170 96" fill="none" stroke="{C}" stroke-width="16" stroke-linecap="round"/>'
                 f'<path d="M30 96 C26 -8 174 -8 170 96" fill="none" stroke="#3A3A40" stroke-width="8" stroke-linecap="round"/>'
                 f'<rect x="14" y="76" width="30" height="46" rx="13" {pf()} stroke-width="0"/><rect x="14" y="76" width="30" height="46" rx="13" fill="none" stroke="{C}" stroke-width="4"/>'
                 f'<rect x="156" y="76" width="30" height="46" rx="13" {pf()} stroke-width="0"/><rect x="156" y="76" width="30" height="46" rx="13" fill="none" stroke="{C}" stroke-width="4"/>'
                 f'<g class="gz-notes">{note(184, 30)}{note(4, 44, .8)}</g>'), cls="gz-bob"))

poses["listo"] = ("Listo", "Ojos felices y la hoja del guion con su palomita.",
  sitting(happy, extra_front=(
    f'<g class="gz-sheet"><g transform="rotate(-5 100 182)"><rect x="60" y="146" width="80" height="70" rx="6" fill="#F5F5F7" stroke="{C}" stroke-width="3"/>'
    f'<path d="M72 164 H118 M72 176 H128 M72 188 H110 M72 200 H98" stroke="#B9B9BF" stroke-width="4" stroke-linecap="round"/>'
    f'<circle cx="122" cy="196" r="13" fill="#30D158"/><path d="M116 196 L121 201 L129 191" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>'
    f'<ellipse cx="62" cy="158" rx="13" ry="10" fill="{K}" stroke="{C}" stroke-width="4"/><ellipse cx="138" cy="154" rx="13" ry="10" fill="{K}" stroke="{C}" stroke-width="4"/></g>')))

cable = "M6 150 C40 120 70 200 120 178 S 190 150 168 196 S 70 222 40 186 S 120 132 150 148"
poses["error"] = ("Error", "Enredado en un cable, con ojos de sorpresa.",
  sitting(open_eyes(r=22, pr=9, dx=-2, shine=False), extra_front=(
    f'<path d="{cable}" fill="none" stroke="{C}" stroke-width="11" stroke-linecap="round"/>'
    f'<path d="{cable}" fill="none" stroke="#6B6B72" stroke-width="5" stroke-linecap="round"/>'
    f'<rect x="146" y="140" width="22" height="16" rx="4" transform="rotate(20 157 148)" {pf()} stroke-width="0"/>'
    f'<path d="M170 150 l8 3 M168 156 l8 3" stroke="{C}" stroke-width="3" stroke-linecap="round" transform="rotate(20 157 148)"/>'
    f'<g stroke="{C}" stroke-width="4" stroke-linecap="round"><path d="M10 40 L22 50 M4 64 L18 66 M190 40 L178 50 M196 64 L182 66 M100 -14 V-2"/></g>'), cls="gz-shake"))

curl_shapes = ('<path d="M34 120 L36 80 L70 100 Z M88 98 L104 76 L112 112 Z"/><ellipse cx="112" cy="160" rx="82" ry="52"/>'
               '<ellipse cx="72" cy="146" rx="52" ry="42"/>')
curl_k = curl_shapes.replace('<path d', '<path stroke-width="6" d', 1)
poses["vacio"] = ("Vacío", "Dormido hecho bolita: el historial está vacío.",
  f'<g class="gz-breath">'
  f'<g fill="{C}" stroke="{C}" stroke-width="12" stroke-linejoin="round">{curl_shapes}</g>'
  f'<g fill="{K}" stroke="{K}" stroke-width="0" stroke-linejoin="round">{curl_k}</g>'
  f'<path d="M190 172 Q170 214 100 206 Q60 204 40 186" fill="none" stroke="#3A3A40" stroke-width="24" stroke-linecap="round"/>'
  f'<path d="M190 172 Q170 214 100 206 Q60 204 40 186" fill="none" stroke="{K}" stroke-width="18" stroke-linecap="round"/>'
  f'<path d="M46 112 L46 92 L62 104 Z M96 100 L102 88 L106 106 Z" {pf()} stroke-width="3" stroke-linejoin="round"/>'
  f'<path d="M120 116 Q150 108 176 122" fill="none" stroke="{S}" stroke-width="5" stroke-linecap="round"/>'
  f'<path d="M38 148 Q50 158 62 148 M82 148 Q94 158 106 148" fill="none" stroke="{C}" stroke-width="5" stroke-linecap="round"/>'
  f'<path d="M68 164 L76 164 L72 169 Z" {pf()} stroke-width="3" stroke-linejoin="round"/></g>'
  f'<g class="gz-z" fill="{C}" font-family="Inter, sans-serif" font-weight="700"><text x="128" y="70" font-size="22">z</text><text x="150" y="46" font-size="28">z</text><text x="176" y="18" font-size="34">z</text></g>')

poses["despedida"] = ("Despedida", "Levanta la pata y dice adiós al desinstalar.",
  sitting(happy, extra_front=(
    f'<g class="gz-wave"><path d="M140 168 Q166 150 172 112" fill="none" stroke="{C}" stroke-width="34" stroke-linecap="round"/>'
    f'<path d="M140 168 Q166 150 172 112" fill="none" stroke="{K}" stroke-width="22" stroke-linecap="round"/>'
    f'<path d="M188 84 L196 76 M194 104 L204 102 M170 74 L172 62" stroke="{C}" stroke-width="4" stroke-linecap="round"/></g>')))

headphones = (f'<path d="M30 96 C26 -8 174 -8 170 96" fill="none" stroke="{C}" stroke-width="16" stroke-linecap="round"/>'
              f'<path d="M30 96 C26 -8 174 -8 170 96" fill="none" stroke="#3A3A40" stroke-width="8" stroke-linecap="round"/>'
              f'<rect x="14" y="76" width="30" height="46" rx="13" {pf()} stroke-width="0"/><rect x="14" y="76" width="30" height="46" rx="13" fill="none" stroke="{C}" stroke-width="4"/>'
              f'<rect x="156" y="76" width="30" height="46" rx="13" {pf()} stroke-width="0"/><rect x="156" y="76" width="30" height="46" rx="13" fill="none" stroke="{C}" stroke-width="4"/>')
paw = lambda x, y: f'<ellipse cx="{x}" cy="{y}" rx="13" ry="10" fill="{K}" stroke="{C}" stroke-width="4"/>'

poses["descargando"] = ("Descargando", "Sostiene una flecha de descarga mientras caen los datos.",
  sitting(open_eyes(dx=0, dy=5), extra_front=(
    f'<g class="gz-drop" stroke="{C}" stroke-width="5" stroke-linecap="round"><path d="M100 -20 V-8 M82 -14 V-4 M118 -14 V-4"/></g>'
    f'<g class="gz-sheet"><circle cx="100" cy="180" r="28" {pf()} stroke-width="0"/><circle cx="100" cy="180" r="28" fill="none" stroke="{C}" stroke-width="4"/>'
    f'<path d="M100 164 V194 M88 183 L100 195 L112 183" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
    f'{paw(70, 170)}{paw(130, 170)}</g>')))

poses["transcribiendo"] = ("Transcribiendo", "Con audífonos, escribe en la hoja lo que escucha.",
  sitting(open_eyes(dx=-2, dy=6), extra_front=(headphones +
    f'<g transform="rotate(-4 100 182)"><rect x="56" y="150" width="88" height="64" rx="6" fill="#F5F5F7" stroke="{C}" stroke-width="3"/>'
    f'<path d="M68 166 H122 M68 178 H130 M68 190 H104" stroke="#B9B9BF" stroke-width="4" stroke-linecap="round"/></g>'
    f'{paw(64, 160)}'
    f'<g class="gz-write"><path d="M150 132 L116 194" stroke="{C}" stroke-width="13" stroke-linecap="round"/>'
    f'<path d="M150 132 L120 187" {pf()} stroke-width="7" stroke-linecap="round"/><path d="M120 187 L116 196" stroke="{K}" stroke-width="4" stroke-linecap="round"/>'
    f'{paw(140, 152)}</g>'
    f'<g class="gz-notes">{note(190, 30, .8)}</g>'), cls=""))

poses["limpiando"] = ("Limpiando", "Barre las muletillas con su escoba.",
  sitting(open_eyes(dx=-5, dy=5), extra_front=(
    f'<g class="gz-sweep"><path d="M176 128 L66 196" stroke="{C}" stroke-width="13" stroke-linecap="round"/>'
    f'<path d="M176 128 L66 196" stroke="#8A6A4A" stroke-width="7" stroke-linecap="round"/>'
    f'<path d="M66 186 L30 214 Q40 230 60 228 L82 202 Z" {pf()} stroke-width="0"/><path d="M66 186 L30 214 Q40 230 60 228 L82 202 Z" fill="none" stroke="{C}" stroke-width="4" stroke-linejoin="round"/>'
    f'<path d="M44 212 L60 222 M54 204 L68 214" stroke="{K}" stroke-width="3" stroke-linecap="round"/>'
    f'{paw(148, 145)}{paw(116, 165)}</g>'
    f'<g class="gz-z" fill="{C}" font-family="Inter, sans-serif" font-weight="700" font-size="16"><text x="-6" y="196">eh</text><text x="-10" y="168" font-size="13">mmm</text></g>'
    f'<path d="M10 140 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 Z" fill="{C}"/>')))

poses["buscando"] = ("Buscando", "Mira con su lupa: no encontró nada.",
  sitting(
    f'<g class="gz-eyes"><circle cx="72" cy="100" r="22" fill="{C}"/><circle cx="74" cy="101" r="15" fill="{K}"/><circle cx="79" cy="95" r="4" fill="#fff"/></g>',
    extra_front=(
    f'<g class="gz-scan"><path d="M150 128 L182 172" stroke="{C}" stroke-width="22" stroke-linecap="round"/>'
    f'<path d="M150 128 L182 172" {pf()} stroke-width="12" stroke-linecap="round"/>'
    f'<circle cx="128" cy="100" r="36" fill="{C}"/><circle cx="128" cy="100" r="30" fill="{K}" stroke="#3A3A40" stroke-width="3"/>'
    f'<circle cx="128" cy="100" r="22" fill="{C}"/><circle cx="130" cy="102" r="15" fill="{K}"/><circle cx="136" cy="95" r="5" fill="#fff"/>'
    f'<path d="M106 84 Q112 74 124 72" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>'
    f'{paw(176, 168)}</g>')))

CSS = ('.gz-eyes{transform-box:fill-box;transform-origin:center;animation:gz-blink 5s infinite}'
 '.gz-tail{transform-box:fill-box;transform-origin:0% 100%;animation:gz-tail 1.6s ease-in-out infinite alternate}'
 '.gz-bob{transform-box:fill-box;transform-origin:50% 100%;animation:gz-bob .6s ease-in-out infinite alternate}'
 '.gz-notes{animation:gz-float 1.6s ease-in-out infinite alternate}'
 '.gz-sheet{animation:gz-float 1.2s ease-in-out infinite alternate}'
 '.gz-shake{transform-box:fill-box;transform-origin:50% 100%;animation:gz-shake 2s ease-in-out infinite}'
 '.gz-breath{transform-box:fill-box;transform-origin:50% 100%;animation:gz-breath 2s ease-in-out infinite alternate}'
 '.gz-z{animation:gz-float 1.8s ease-in-out infinite alternate}'
 '.gz-drop{animation:gz-drop 1s linear infinite}'
 '.gz-write{transform-box:fill-box;transform-origin:100% 0%;animation:gz-write .35s ease-in-out infinite alternate}'
 '.gz-sweep{transform-box:fill-box;transform-origin:100% 0%;animation:gz-sweep .7s ease-in-out infinite alternate}'
 '.gz-scan{animation:gz-scan 2.4s ease-in-out infinite alternate}'
 '.gz-wave{transform-box:fill-box;transform-origin:0% 100%;animation:gz-wave .5s ease-in-out infinite alternate}'
 '@keyframes gz-blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}'
 '@keyframes gz-tail{from{transform:rotate(-5deg)}to{transform:rotate(7deg)}}'
 '@keyframes gz-bob{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}'
 '@keyframes gz-float{from{transform:translateY(0)}to{transform:translateY(-5px)}}'
 '@keyframes gz-shake{0%,80%,100%{transform:rotate(0)}84%{transform:rotate(-3deg)}88%{transform:rotate(3deg)}92%{transform:rotate(-2deg)}}'
 '@keyframes gz-breath{from{transform:scale(1,1)}to{transform:scale(1.02,.97)}}'
 '@keyframes gz-drop{from{transform:translateY(-6px);opacity:0}50%{opacity:1}to{transform:translateY(8px);opacity:0}}'
 '@keyframes gz-write{from{transform:translate(0,0)}to{transform:translate(-6px,2px)}}'
 '@keyframes gz-sweep{from{transform:rotate(-6deg)}to{transform:rotate(8deg)}}'
 '@keyframes gz-scan{from{transform:translate(-4px,0)}to{transform:translate(4px,-3px)}}'
 '@keyframes gz-wave{from{transform:rotate(-8deg)}to{transform:rotate(10deg)}}'
 '@media (prefers-reduced-motion:reduce){[class^=gz-]{animation:none!important}}')

VB = '-12 -24 224 262'
if __name__ == "__main__":
    import os, json
    out = sys.argv[1]
    for k, (name, desc, body) in poses.items():
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" role="img" aria-label="Giorno: {desc}"><style>{CSS}</style>'
               + body.replace(f'fill="{P}" stroke="{P}"', 'style="fill:var(--primary,#E5173F);stroke:var(--primary,#E5173F)"') + '</svg>\n')
        open(os.path.join(out, k + ".svg"), "w").write(svg)
    # para el tablero: color primario como hueco {{primary}}, etiquetas cerradas explícitas
    import re
    board = []
    for k, (name, desc, body) in poses.items():
        b = re.sub(r'<(\w+)([^<>]*?)/>', r'<\1\2></\1>', body.replace(P, "{{primary}}"))
        board.append((k, name, desc, b))
    json.dump({"css": CSS, "vb": VB, "poses": board}, open(os.path.join(out, "_board.json"), "w"), ensure_ascii=False)
