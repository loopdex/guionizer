#!/bin/sh
# Compila whisper-cli para macOS (Apple Silicon) en un solo binario autocontenido:
# estático, con Metal y su shader embebido, sin optimizar para un chip en particular.
# Uso: scripts/build-whisper-macos.sh <carpeta-fuente-whisper.cpp> <salida>
set -eu
SRC="$1"; OUT="$2"
CMAKE="${CMAKE:-cmake}"
BUILD="$SRC/build-guionizer"
"$CMAKE" -S "$SRC" -B "$BUILD" \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_OSX_ARCHITECTURES=arm64 \
  -DCMAKE_OSX_DEPLOYMENT_TARGET=13.0 \
  -DBUILD_SHARED_LIBS=OFF \
  -DGGML_NATIVE=OFF \
  -DGGML_METAL=ON \
  -DGGML_METAL_EMBED_LIBRARY=ON \
  -DWHISPER_BUILD_TESTS=OFF \
  -DWHISPER_BUILD_SERVER=OFF \
  -DWHISPER_SDL2=OFF
"$CMAKE" --build "$BUILD" --config Release --target whisper-cli -j
cp "$BUILD/bin/whisper-cli" "$OUT"
strip -x "$OUT" 2>/dev/null || true
# Debe depender solo de librerías del sistema
otool -L "$OUT" | tail -n +2 | grep -v -e /usr/lib/ -e /System/Library/ && { echo "Dependencia no del sistema" >&2; exit 1; }
"$OUT" --help >/dev/null 2>&1 || true
echo "OK $OUT"
