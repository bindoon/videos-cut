"""Run Qwen3-ForcedAligner-0.6B with automatic per-scene rate retake if any word has zero-length/invalid timing."""
from pathlib import Path
import argparse, json, math, subprocess, sys

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from videocut.captions import create_caption_plan, collect_alignment, align_script_cues, validate_caption_plan
from videocut.speech import write_srt, read_srt

RETAKE_RATES = ["-10%", "-15%", "+4%", "-20%", "-8%"]


def save(path, obj):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")
    tmp.replace(path)


def find_bad_scenes(timing, alignment):
    indexed = {r["expected"]: r for r in alignment["utterances"]}
    bad = []
    for u in timing["utterances"]:
        rec = indexed[u["text"]]
        dur = u["speech_duration"]
        prev = -1.0
        for w in rec["words"]:
            s, e = w["start"], w["end"]
            if (not math.isfinite(s + e)) or s < 0 or e <= s or s < prev or e > dur + 0.03:
                bad.append((u["scene_id"], w["text"], s, e))
                break
            prev = s
    return bad


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    args = p.parse_args()
    ep = args.episode.resolve()
    out = args.output.resolve()
    tools = Path(__file__).resolve().parent

    config = json.loads((ep / "project.json").read_text())
    plan = create_caption_plan(config)
    save(out / "caption-plan.json", plan)

    for attempt in range(len(RETAKE_RATES) + 1):
        timing = json.loads((out / "narration-timing.json").read_text())
        tl = json.loads((out / "timeline.json").read_text())
        paths = {u["text"]: Path(u["source"]) for u in timing["utterances"]}
        cues = [{"start": u["audio_start"], "end": u["audio_start"] + u["speech_duration"], "text": u["text"]} for u in timing["utterances"]]

        alignment = collect_alignment(
            paths,
            out,
            python=ROOT / ".venv-align/bin/python",
            model=ROOT / "assets/models/Qwen3-ForcedAligner-0.6B",
        )
        save(out / "qwen-alignment.json", alignment)

        bad = find_bad_scenes(timing, alignment)
        if not bad:
            captions, report = align_script_cues(cues, paths, alignment, plan, narration_end=tl["duration"])
            save(out / "caption-alignment.json", report)
            write_srt(captions, out / "captions.srt")
            captions = read_srt(out / "captions.srt")
            validate_caption_plan(captions, plan)

            tl["cues"] = captions
            tl["caption_alignment"] = "qwen3-forced-aligner-0.6B"
            save(out / "timeline.json", tl)
            save(ep / "timeline-v2.json", tl)
            print(f"ALIGNED {ep.name}: {len(captions)} captions, {tl['duration']}s", flush=True)
            return

        if attempt >= len(RETAKE_RATES):
            raise ValueError(f"Alignment still invalid after retakes: {bad}")

        print(f"RETAKE attempt {attempt + 1} for {ep.name} due to zero-length/invalid tokens: {bad}", flush=True)
        (out / "qwen-alignment.json").replace(out / f"qwen-alignment-retake-{attempt + 1}.json")
        vc_path = ep / "voice-controls.json"
        controls = json.loads(vc_path.read_text()) if vc_path.exists() else {}
        next_rate = RETAKE_RATES[attempt]
        for scene_id, tok, s, e in bad:
            controls.setdefault(scene_id, {"rate": "+0%", "pitch": "+0Hz"})
            if controls[scene_id].get("rate") == next_rate:
                controls[scene_id]["rate"] = RETAKE_RATES[(attempt + 1) % len(RETAKE_RATES)]
            else:
                controls[scene_id]["rate"] = next_rate
        save(vc_path, controls)

        subprocess.run([sys.executable, str(tools / "generate_broadcast.py"), "--episode", str(ep), "--output", str(out)], check=True)
        subprocess.run([sys.executable, str(tools / "assemble_narration.py"), "--episode", str(ep), "--output", str(out)], check=True)


if __name__ == "__main__":
    main()
