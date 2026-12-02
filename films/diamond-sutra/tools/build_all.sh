#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$ROOT"

export PATH="/opt/homebrew/bin:$PATH"
export PLAYWRIGHT_CHROME="${PLAYWRIGHT_CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PY="$ROOT/.venv/bin/python"

run_episode() {
  local ep_dir="$1"
  local out_dir="$2"
  local final_name="$3"

  echo "============================================================"
  echo "Building $ep_dir -> $out_dir/$final_name"
  echo "============================================================"

  mkdir -p "$out_dir"

  if [[ -f "$out_dir/mix-master.wav" && -f "$out_dir/captions.srt" && -f "$out_dir/caption-alignment.json" ]]; then
    echo "Audio, Qwen alignment, and mix already present; skipping steps 1-4."
  else
    # 1. Edge TTS (zh-CN-YunyangNeural)
    "$PY" films/diamond-sutra/tools/generate_broadcast.py --episode "$ep_dir" --output "$out_dir"

    # 2. Assemble measured PCM narration + draft timeline
    "$PY" films/diamond-sutra/tools/assemble_narration.py --episode "$ep_dir" --output "$out_dir"

    # 3. Local Qwen3-ForcedAligner-0.6B exact word/phrase alignment (with auto retake)
    "$PY" films/diamond-sutra/tools/align_captions.py --episode "$ep_dir" --output "$out_dir"

    # 4. Original restrained contemplative music & master mix
    "$PY" films/diamond-sutra/tools/make_music.py --output "$out_dir"
  fi

  # 5. Codefilm plan, stills preview, full 1920x1080 30fps render, and manifest check
  "$PY" -m videocut codefilm plan --config "$ep_dir/codefilm.json"
  "$PY" -m videocut codefilm stills --config "$ep_dir/codefilm.json" --browser "$PLAYWRIGHT_CHROME" --output "$out_dir/stills" --width 640
  "$PY" -m videocut codefilm render --config "$ep_dir/codefilm.json" --browser "$PLAYWRIGHT_CHROME" --output "$out_dir/render-final"
  "$PY" -m videocut codefilm verify "$out_dir/render-final/render-manifest.json"

  # 6. Join chunks, burn compact-light single-line captions, mux audio, and run full sync & frame verification
  "$PY" films/diamond-sutra/tools/finish.py --episode "$ep_dir" --output "$out_dir" --filename "$final_name"
}

run_episode "films/diamond-sutra/episode-01-v1" "outputs/diamond-sutra-ep01-v4" "01-为什么说三教合一反而是最大的误读-V3.mp4"
run_episode "films/diamond-sutra/episode-02-v1" "outputs/diamond-sutra-ep02-v1" "02-一世二世三世观-中国人脑子里为什么常打架-V2.mp4"

echo "ALL DONE."
