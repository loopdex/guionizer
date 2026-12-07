# Guionizer

**Del Reel al guion en segundos.** Pegas el link de un Reel de Instagram, un TikTok o un YouTube Short, o arrastras un video, Whisper lo transcribe en tu computadora y recibes el guion limpio, listo para copiar.

Gratis, sin cuentas y sin API keys. El audio nunca sale de tu computadora.

Guionizer by Loopdex.

## Requisitos

- Mac con chip M (M1 o más nuevo). Windows y Linux llegan en v2.
- Node.js 22 o más. Si no lo tienes, descárgalo de [nodejs.org](https://nodejs.org) e instálalo como cualquier app.
- Unos 600 MB libres: la primera vez se descarga el modelo de Whisper (466 MB).

## Cómo usarlo

Instálalo una sola vez desde la Terminal (o pídele a tu asistente de IA que lo haga):

```sh
npx guionizer
```

Revisa e instala lo que haga falta, crea la app **Guionizer** en Aplicaciones y abre `http://localhost:4747` en tu navegador.

**Desde ahí, ya no necesitas la Terminal.** Abre Guionizer como cualquier app: desde Launchpad, Spotlight (⌘ + espacio y escribe «Guionizer») o déjalo fijo en el Dock. Si ya estaba abierto, solo te trae la pestaña.

Para cerrarlo, usa **Ajustes › Cerrar Guionizer**. Si cierras todas sus pestañas, se apaga solo a los 5 minutos.

Puedes pegar **varios links a la vez** (hasta 20): se transcriben uno tras otro y al terminar te lleva al historial. Si uno falla, la fila sigue con el siguiente.

Cuando sale una versión nueva, Guionizer te avisa arriba de la pantalla. Toca **Actualizar** y se instala solo; la pestaña se recarga cuando termina.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `guionizer` | Revisa las herramientas y abre la interfaz |
| `guionizer doctor` | Revisa todo a fondo y repara lo que esté roto |
| `guionizer reset` | Borra `~/.guionizer` y empieza de cero |
| `guionizer uninstall` | Borra `~/.guionizer` y el programa (Node.js no se toca) |

## Tus datos

Todo vive en `~/.guionizer`: las herramientas, el modelo, tus ajustes, tus categorías y tu historial (un archivo por transcripción). Desde **Ajustes › Datos** puedes abrir la carpeta, vaciar el historial o desinstalar todo de golpe. Lo que borras se elimina del disco y no pasa por la Papelera.

El servidor escucha solo en tu computadora (`127.0.0.1`), y solo su propia interfaz puede darle órdenes.

## Instagram

Si un Reel pide iniciar sesión, Guionizer usa la sesión que ya tienes abierta en tu navegador (lo eliges en Ajustes). Nunca pide ni guarda contraseñas. La primera vez, macOS puede pedirte permiso: Chrome pide acceso al Llavero y Safari pide «Acceso total al disco» para la Terminal.

Si la descarga falla, descarga el video y arrástralo a Guionizer.

**Uso responsable:** Guionizer es para analizar contenido como referencia. No republiques el trabajo de otras personas.

## Créditos y licencias

Guionizer usa, sin modificarlos:

- [whisper.cpp](https://github.com/ggml-org/whisper.cpp) y los modelos de Whisper de OpenAI (MIT)
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) (Unlicense)
- [FFmpeg](https://ffmpeg.org) mediante [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static) (GPL)
- Tipografías Inter y JetBrains Mono (OFL) y DSEG de keshikan (OFL)

El código de Guionizer tiene licencia [MIT](LICENSE).
