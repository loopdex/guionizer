<!--
  Guionizer by Loopdex: pega el link de un Reel, TikTok o YouTube Short y recibe el guion limpio
  (gancho, desarrollo, cierre y CTA). Whisper corre en tu Mac. Gratis, sin cuentas. Licencia MIT.
  Los banners se generan con: python3 scripts/readme_banners.py
-->

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/readme/hero-light.svg" />
  <img src="assets/readme/hero.svg" width="1200" alt="Guionizer: del Reel al guion en segundos. Giorno, el gato de Guionizer, descarga el video, lo transcribe con Whisper en tu Mac, lo limpia y entrega el guion con gancho, desarrollo y CTA." />
</picture>

<h1 align="center">Guionizer</h1>

<p align="center">
  <b>Del Reel al guion en segundos.</b><br />
  Pega el link de un Reel, TikTok o YouTube Short y recibe el guion limpio:<br />
  gancho, desarrollo, cierre y CTA. Todo en tu Mac, gratis.
</p>

<p align="center">
  <a href="#instalar">Instalar</a> ·
  <a href="#mira-cómo-funciona">Demo</a> ·
  <a href="#cómo-se-usa">Cómo se usa</a> ·
  <a href="#funciones">Funciones</a> ·
  <a href="#tus-datos">Tus datos</a> ·
  <a href="#preguntas">Preguntas</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/guionizer"><img src="https://img.shields.io/npm/v/guionizer?color=E5173F&label=npm" alt="Versión en npm" /></a>
  <img src="https://img.shields.io/badge/macOS-chip%20M-111113?logo=apple&logoColor=white" alt="macOS con chip M" />
  <img src="https://img.shields.io/badge/100%25-en%20tu%20Mac-E5173F" alt="100% en tu Mac" />
  <img src="https://img.shields.io/badge/precio-gratis-30D158" alt="Gratis" />
  <img src="https://img.shields.io/badge/Whisper-small-111113" alt="Whisper small" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A5%2022-5FA04E?logo=nodedotjs&logoColor=white" alt="Node.js 22 o más" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-8E8E93" alt="Licencia MIT" /></a>
</p>

**Guionizer convierte videos cortos en guiones listos para usar.** Pegas un link (o arrastras un video), Whisper lo transcribe en tu computadora y recibes el texto limpio y ordenado como un guion de verdad: sin muletillas, sin repeticiones y separado en partes.

Gratis, sin cuentas y sin API keys. El audio nunca sale de tu Mac.

## Mira cómo funciona

<p align="center">
  <img src="assets/readme/demo.webp" width="1000" alt="Demo de Guionizer: se suelta un audio en la barra, Whisper lo transcribe y aparece el guion separado en gancho, desarrollo, cierre y CTA, con duración, palabras, palabras por minuto y cuánto tarda el gancho." />
</p>

<p align="center"><sub>Un audio de prueba de 26 segundos, transcrito en una Mac con chip M.</sub></p>

## Instalar

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/readme/install-light.svg" />
  <img src="assets/readme/install.svg" width="1200" alt="Instalar Guionizer: escribes npx guionizer en la Terminal, revisa las herramientas, descarga Whisper, crea la app en Aplicaciones y abre Guionizer." />
</picture>

**Necesitas:**

- Una Mac con chip M (M1 o más nuevo).
- [Node.js](https://nodejs.org) 22 o más. Se instala como cualquier app.
- Unos 600 MB libres: la primera vez se descarga el modelo de Whisper (466 MB).

Instálalo una sola vez desde la Terminal (o pídele a tu asistente de IA que lo haga):

```sh
npx guionizer
```

Revisa e instala lo que haga falta, crea la app **Guionizer** en Aplicaciones y la abre en tu navegador.

**Desde ahí ya no necesitas la Terminal.** Abre Guionizer como cualquier app: desde Launchpad, Spotlight (⌘ + espacio y escribe «Guionizer») o déjalo fijo en el Dock. Si ya estaba abierto, solo te trae la pestaña.

## Cómo se usa

1. **Pega el link** de un Reel, TikTok o YouTube Short. Con el botón **Pegar** o con ⌘V en cualquier parte de la pantalla. También puedes arrastrar un video o audio (MP4, MOV, MP3 o WAV).
2. **Elige** el idioma, el formato (Guion, Párrafos o Texto corrido) y, si quieres, la categoría donde se guarda.
3. **Transcribe.** En unos segundos tienes el guion separado en gancho, desarrollo, cierre y CTA.
4. **Edítalo y cópialo** completo o por partes, o descárgalo como .txt.

Puedes pegar **hasta 20 links a la vez**: se transcriben uno tras otro y, si uno falla, la fila sigue. Cuando termina y estás en otra app, tu Mac te avisa.

<details>
<summary><b>Atajos de teclado</b></summary>

| Atajo | Dónde | Qué hace |
| --- | --- | --- |
| ⌘V | Inicio | Pega el link en la barra |
| ↩ | Inicio | Transcribe |
| ⌘⇧C | Guion | Copia todo el guion |
| Esc | Guion | Sale de lo que editas o vuelve atrás |

</details>

<details>
<summary><b>Cerrar y actualizar</b></summary>

Para cerrarlo, usa **Ajustes › Cerrar Guionizer**. Si cierras todas sus pestañas, se apaga solo a los 5 minutos.

Cuando sale una versión nueva, Guionizer te avisa arriba de la pantalla. Toca **Actualizar** y se instala solo; la pestaña se recarga cuando termina.

</details>

## Funciones

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/readme/features-light.svg" />
  <img src="assets/readme/features.svg" width="1200" alt="Lo que hace Guionizer: guion con gancho, desarrollo, cierre y CTA; archivo de ganchos con su duración; hasta 20 links en fila; Reels, TikToks y Shorts; palabras por minuto; modo claro u oscuro." />
</picture>

- **Guion de verdad.** Separa el gancho, el desarrollo, el cierre y el CTA, arma párrafos cuando cambia la idea y marca la música y las pausas.
- **Limpieza.** Quita muletillas («o sea», «este», «bueno»…) y repeticiones. La lista de muletillas la editas tú.
- **Ganchos.** Una sección junta el gancho de cada video, con cuántos segundos tarda en decirse. La meta: atrapar en los primeros 3.
- **Ritmo.** Duración, palabras, tiempo de lectura y palabras por minuto de cada video.
- **Historial.** Busca en todo el texto, ordena por categoría, fecha, cuenta u origen, y guarda de qué cuenta es cada video.
- **A tu gusto.** Modo claro, oscuro o automático, tu color favorito y el tamaño de letra del guion.

## Tus datos

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/readme/privacy-light.svg" />
  <img src="assets/readme/privacy.svg" width="1200" alt="Tus datos: nada sale de tu Mac. El audio se transcribe con Whisper en tu chip M, sin cuentas, sin nube y sin pagar." />
</picture>

Todo vive en `~/.guionizer`: las herramientas, el modelo, tus ajustes, tus categorías y tu historial (un archivo por transcripción). Desde **Ajustes › Datos** puedes abrir la carpeta, vaciar el historial o desinstalar todo de golpe. Lo que borras se elimina del disco y no pasa por la Papelera.

El servidor escucha solo en tu computadora (`127.0.0.1`), y solo su propia interfaz puede darle órdenes.

<details>
<summary><b>Videos que piden iniciar sesión</b></summary>

Si un video pide iniciar sesión, Guionizer usa la sesión que ya tienes abierta en tu navegador: primero tu navegador principal y, si ahí no hay sesión, los demás que tengas instalados (Chrome, Safari, Firefox, Brave, Edge, Opera, Opera GX o Vivaldi). En Ajustes puedes elegir uno a mano. Nunca pide ni guarda contraseñas.

La primera vez, macOS puede pedirte permiso: los navegadores como Chrome u Opera piden acceso al Llavero (elige «Permitir siempre») y Safari pide «Acceso total al disco».

Si la descarga falla, descarga el video y arrástralo a Guionizer.

</details>

## Comandos

<details>
<summary><b>Para la Terminal</b> (casi nunca los vas a necesitar)</summary>

| Comando | Qué hace |
| --- | --- |
| `guionizer` | Revisa las herramientas y abre la interfaz |
| `guionizer doctor` | Revisa todo a fondo y repara lo que esté roto |
| `guionizer reset` | Borra `~/.guionizer` y empieza de cero |
| `guionizer uninstall` | Borra `~/.guionizer`, la app y el programa (Node.js no se toca) |

</details>

## Preguntas

<details>
<summary><b>¿De verdad es gratis?</b></summary>

Sí. Whisper corre en tu Mac, así que no hay servidores que pagar ni cuentas que crear. El código es libre, con licencia MIT.

</details>

<details>
<summary><b>¿Funciona en Windows o Linux?</b></summary>

Por ahora solo en Mac con chip M. Windows y Linux llegarán más adelante.

</details>

<details>
<summary><b>¿Necesito internet?</b></summary>

Solo para descargar el video y, la primera vez, las herramientas y el modelo de Whisper. La transcripción se hace sin conexión, en tu Mac. Si arrastras un archivo, no necesitas internet para nada.

</details>

<details>
<summary><b>¿Qué tan rápido es?</b></summary>

Un Reel de un minuto suele tardar unos segundos en una Mac con chip M: Whisper usa la GPU del chip.

</details>

<details>
<summary><b>¿En qué idiomas funciona?</b></summary>

En español y en inglés. Español es el de siempre; si un video está en inglés, lo eliges al transcribir.

</details>

<details>
<summary><b>¿Cómo lo desinstalo?</b></summary>

Desde **Ajustes › Datos › Desinstalar**. Borra la app, el modelo, tus datos y el programa. Node.js no se toca.

</details>

<details>
<summary><b>¿Puedo publicar los guiones que saco?</b></summary>

Guionizer es para analizar contenido como referencia y aprender de él. No republiques el trabajo de otras personas como si fuera tuyo.

</details>

## Créditos y licencias

Guionizer usa, sin modificarlos:

- [whisper.cpp](https://github.com/ggml-org/whisper.cpp) y los modelos de Whisper de OpenAI (MIT)
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Unlicense)
- [FFmpeg](https://ffmpeg.org) mediante [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static) (GPL)
- Tipografías Inter y JetBrains Mono (OFL) y DSEG de keshikan (OFL)

El código de Guionizer tiene licencia [MIT](LICENSE).

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/readme/credits-light.svg" />
  <img src="assets/readme/credits.svg" width="1200" alt="Gracias por usar Guionizer. Hecho por Loopdex. Licencia MIT, gratis para siempre." />
</picture>
