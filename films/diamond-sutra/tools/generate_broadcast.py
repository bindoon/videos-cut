"""Edge TTS (zh-CN-YunyangNeural) broadcast synthesis with per-scene prosody."""
from pathlib import Path
import argparse, asyncio, hashlib, json, os, subprocess, wave
import edge_tts


async def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    args = p.parse_args()
    ep = args.episode.resolve()
    out = args.output.resolve()
    config = json.loads((ep / "project.json").read_text())
    vc_path = ep / "voice-controls.json"
    overrides = json.loads(vc_path.read_text()) if vc_path.exists() else {}
    folder = out / "speech-generation"
    folder.mkdir(parents=True, exist_ok=True)
    records = []
    scenes = config["scenes"]
    for i, s in enumerate(scenes):
        for text in s["lines"]:
            control = overrides.get(s["id"], {})
            rate = control.get("rate", "+0%")
            pitch = control.get("pitch", "+0Hz")
            tts_text = control.get("tts_text", text)
            settings = {"voice": "zh-CN-YunyangNeural", "rate": rate, "pitch": pitch, "text": text}
            if tts_text != text:
                settings["tts_text"] = tts_text
            key = hashlib.sha256(json.dumps(settings, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]
            mp3 = folder / (key + ".mp3")
            wav = folder / (key + ".wav")
            if not wav.exists():
                for attempt in range(4):
                    try:
                        await edge_tts.Communicate(
                            tts_text,
                            settings["voice"],
                            rate=rate,
                            pitch=pitch,
                            proxy=os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy"),
                            connect_timeout=15,
                            receive_timeout=45,
                        ).save(str(mp3))
                        break
                    except Exception:
                        if attempt == 3:
                            raise
                        await asyncio.sleep(2)
                subprocess.run(
                    ["ffmpeg", "-v", "error", "-y", "-i", str(mp3), "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", str(wav)],
                    check=True,
                )
            with wave.open(str(wav), "rb") as r:
                samples = r.getnframes()
                assert (r.getnchannels(), r.getsampwidth(), r.getframerate()) == (1, 2, 48000)
            records.append(
                {
                    "text": text,
                    "scene_id": s["id"],
                    "path": str(wav),
                    "sha256": hashlib.sha256(wav.read_bytes()).hexdigest(),
                    "samples": samples,
                    "duration": samples / 48000,
                    "voice": settings["voice"],
                    "rate": rate,
                    "pitch": pitch,
                    "tts_text": tts_text,
                }
            )
            print(f"VOICE {i+1}/{len(scenes)} {s['id']} {samples/48000:.3f}s {rate} {pitch}", flush=True)
    manifest = {
        "schema": "diamond-sutra-prosody-v1",
        "provider": "edge",
        "voice": "云扬 · 沉稳播音男声（分段语速与音高）",
        "voice_id": "zh-CN-YunyangNeural",
        "personal_voice_used": False,
        "reference_audio": None,
        "utterances": records,
    }
    (folder / "broadcast-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    print("TOTAL", round(sum(r["duration"] for r in records), 3), flush=True)


if __name__ == "__main__":
    asyncio.run(main())
