#!/usr/bin/env bash
# Renderiza as tomadas, uma de cada vez, e guarda cada uma como um MP4 em estudio/tomadas/.
# Uso: BLENDER=... FFMPEG=... QUADROS=pasta/para/png bash estudio/3d/fila.sh tomada:quadros[:amostras] ...
#   ex.: bash estudio/3d/fila.sh fechamento:1-150 abertura-spa:1-90
# Parou no meio? Rode de novo: os quadros prontos não são refeitos.
set -u
AQUI="$(cd "$(dirname "$0")" && pwd)"
SAIDA="${SAIDA:-$AQUI/../tomadas}"; mkdir -p "$SAIDA"
: "${BLENDER:?caminho do blender}" "${FFMPEG:?caminho do ffmpeg}" "${QUADROS:?pasta dos quadros}"
for item in "$@"; do
  IFS=: read -r nome faixa amostras <<<"$item"
  pasta="$QUADROS/$nome"; mkdir -p "$pasta"
  "$BLENDER" -b --factory-startup -noaudio -P "$AQUI/tomadas.py" -- "$nome" --quadros "$faixa" --amostras "${amostras:-64}" --saida "$pasta" 2>&1 | grep -E "Error|Traceback|MARCOS|line [0-9]+, in"
  ini="${faixa%-*}"; fim="${faixa#*-}"; tem=$(ls "$pasta" | grep -c '\.png$')
  if [ "$tem" -lt $((fim - ini + 1)) ]; then echo "$nome: só $tem quadros, não montei"; continue; fi
  "$FFMPEG" -v error -y -framerate 30 -start_number "$ini" -i "$pasta/$nome-%04d.png" -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart "$SAIDA/.$nome.tmp.mp4" \
    && mv -f "$SAIDA/.$nome.tmp.mp4" "$SAIDA/$nome.mp4" && echo "pronto $nome ($tem quadros)"
done
