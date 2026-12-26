#!/usr/bin/env bash
# Dos quadros PNG para o acervo que o agente usa (agente/estudio/acervo/clipes), direto, sem comprimir duas vezes.
# Uso: FFMPEG=... bash estudio/3d/acervo-clipes.sh <pasta dos quadros>/<tomada> ...     (a última pasta é o nome do clipe, ou nome=pasta)
set -eu
SAIDA="$(cd "$(dirname "$0")" && pwd)/../../agente/estudio/acervo/clipes"; mkdir -p "$SAIDA"
: "${FFMPEG:?caminho do ffmpeg}"
for item in "$@"; do
  nome="${item%%=*}"; pasta="${item#*=}"; [ "$nome" = "$item" ] && nome="$(basename "$pasta")"
  primeiro="$(ls "$pasta" | grep '\.png$' | head -1)"
  "$FFMPEG" -v error -y -framerate 30 -start_number "$((10#$(echo "$primeiro" | grep -oE '[0-9]+\.png$' | tr -d 'png.')))" -i "$pasta/${primeiro%-*}-%04d.png" \
    -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart "$SAIDA/.$nome.tmp.mp4" && mv -f "$SAIDA/.$nome.tmp.mp4" "$SAIDA/$nome.mp4"
  echo "$nome $(($(stat -c %s "$SAIDA/$nome.mp4") / 1024)) KB"
done
