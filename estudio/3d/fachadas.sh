#!/bin/bash
# Renderiza todas as fachadas nas seis versões que o site e as peças usam. Pula o que já existe.
# BLENDER=<blender.exe> SAIDA=<pasta> bash estudio/3d/fachadas.sh
set -u
aqui="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"
ramos="clinicas restaurantes spas barbearias mercadinhos veterinarias oficinas personal imobiliarias advocacia contabilidade mazzi"
roda() { # sufixo do arquivo, depois as opções
  suf="$1"; shift
  falta=""
  for r in $ramos; do [ -f "$SAIDA/$r$suf.png" ] || falta="$falta,$r"; done
  [ -z "$falta" ] && return
  "$BLENDER" -b --factory-startup -noaudio -P "$aqui/fachadas.py" -- "${falta#,}" --saida "$SAIDA" "$@" 2>&1 | grep -E "RETANGULOS|Error|Traceback|Saved|Time:.*Saving" 
}
roda "" --exposicao 0.3 --amostras 96
roda "-cel" --retrato --exposicao 0.3 --amostras 96
roda "-porta" --fechada --exposicao 0.3 --amostras 96
roda "-porta-cel" --fechada --retrato --exposicao 0.3 --amostras 96
roda "-porta-noite" --fechada --noite --amostras 128
roda "-porta-noite-cel" --fechada --noite --retrato --amostras 128
echo "fachadas prontas"
