"""Concatenate measured Yunyang PCM WAVs into exact 30fps timeline."""
from pathlib import Path
import argparse, hashlib, json, math, wave, shutil

HOLD_BETWEEN = 0.24
HOLD_LAST = 0.90
FPS = 30
SR = 48000
MAX_SECONDS = 180.0


def write_wav(path, frames):
    tmp = path.with_suffix(".wav.tmp")
    with wave.open(str(tmp), "wb") as w:
        w.setparams((1, 2, SR, 0, "NONE", "not compressed"))
        w.writeframes(frames)
    tmp.replace(path)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    args = p.parse_args()
    ep = args.episode.resolve()
    out = args.output.resolve()
    config = json.loads((ep / "project.json").read_text())
    manifest = json.loads((out / "speech-generation/broadcast-manifest.json").read_text())
    records = {(r["scene_id"], r["text"]): r for r in manifest["utterances"]}
    prepared = out / "prepared-speech"
    prepared.mkdir(parents=True, exist_ok=True)

    chunks = []
    provenance = []
    offset = 0
    scenes_out = []
    utterances = manifest["utterances"]
    n = len(utterances)
    for i, s in enumerate(config["scenes"]):
        text = s["lines"][0]
        r = records[(s["id"], text)]
        src = Path(r["path"])
        assert hashlib.sha256(src.read_bytes()).hexdigest() == r["sha256"]
        with wave.open(str(src), "rb") as w:
            raw = w.readframes(w.getnframes())
            assert (w.getnchannels(), w.getsampwidth(), w.getframerate()) == (1, 2, SR)
        hold = HOLD_LAST if i == n - 1 else HOLD_BETWEEN
        data = raw + (b"\x00\x00" * round(hold * SR))
        target = prepared / (hashlib.sha256(text.encode()).hexdigest()[:16] + ".wav")
        write_wav(target, data)
        start = offset / SR
        samples = len(data) // 2
        dur = samples / SR
        provenance.append({
            "text": text,
            "scene_id": s["id"],
            "audio_start": start,
            "speech_samples": r["samples"],
            "speech_duration": r["duration"],
            "hold": hold,
            "samples": samples,
            "duration": dur,
            "source": str(src),
            "source_sha256": r["sha256"],
        })
        scenes_out.append({
            "id": s["id"],
            "title": s["label"],
            "label": s["label"],
            "start": round(start, 4),
            "end": round(start + dur, 4),
            "duration": round(dur, 4),
        })
        chunks.append(data)
        offset += samples

    raw = b"".join(chunks)
    samples = len(raw) // 2
    duration_raw = samples / SR
    if duration_raw > MAX_SECONDS:
        raise SystemExit(f"Narration is {duration_raw:.3f}s (>{MAX_SECONDS}s).")
    frames = math.ceil(samples * FPS / SR)
    duration = frames / FPS
    pad = frames * (SR // FPS) - samples
    if pad < 0:
        raise SystemExit("pad negative")
    raw_padded = raw + (b"\x00\x00" * pad)
    narration = out / "narration.wav"
    write_wav(narration, raw_padded)

    cues = []
    phrases = config.get("subtitle_phrases", {})
    for item in provenance:
        text = item["text"]
        parts = phrases.get(text, [text])
        speech_d = item["speech_duration"]
        weights = [max(1, len(p)) for p in parts]
        total_w = sum(weights)
        t = item["audio_start"]
        for part, w in zip(parts, weights):
            d = speech_d * (w / total_w)
            cues.append({
                "text": part,
                "start": round(t, 3),
                "end": round(t + d, 3),
                "basis": "PCM sentence timing draft before Qwen alignment",
            })
            t += d

    tl = {
        "title": config["title"],
        "fps": FPS,
        "frames": frames,
        "duration": duration,
        "width": 1920,
        "height": 1080,
        "scenes": scenes_out,
        "cues": cues,
        "voice": manifest["voice"],
        "provider": "edge",
        "timing_status": "actual_pcm_sentence",
        "narration": str(narration),
    }
    for dst in (out / "timeline.json", ep / "timeline-v2.json"):
        dst.write_text(json.dumps(tl, ensure_ascii=False, indent=2) + "\n")
    (out / "narration-timing.json").write_text(
        json.dumps({"utterances": provenance, "frames": frames, "duration": duration, "speech_only": sum(r["duration"] for r in utterances)}, ensure_ascii=False, indent=2) + "\n"
    )
    print(json.dumps({"duration": duration, "frames": frames, "speech_only": round(sum(r["duration"] for r in utterances), 3), "cues": len(cues)}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
