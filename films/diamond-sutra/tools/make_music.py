"""Original restrained contemplative pentatonic & singing-bowl soundscape."""
from pathlib import Path
import argparse, json, wave
import numpy as np

SR = 48000


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--output", type=Path, required=True)
    out = p.parse_args().output.resolve()
    tl = json.loads((out / "timeline.json").read_text())
    n = round(tl["duration"] * SR)
    music = np.zeros((n, 2), np.float32)

    def pluck(note, duration):
        t = np.arange(round(duration * SR)) / SR
        f = 440.0 * 2.0 ** ((note - 69) / 12.0)
        y = (
            np.sin(2 * np.pi * f * t)
            + 0.16 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 2.4)
            + 0.05 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t * 3.5)
        ) * np.exp(-t * 1.45) * np.minimum(1.0, t / 0.015)
        return y.astype(np.float32)

    def bowl(note, duration):
        t = np.arange(round(duration * SR)) / SR
        f = 440.0 * 2.0 ** ((note - 69) / 12.0)
        y = (
            np.sin(2 * np.pi * f * t)
            + 0.22 * np.sin(2 * np.pi * f * 2.756 * t) * np.exp(-t * 0.9)
        ) * np.exp(-t * 0.55) * np.minimum(1.0, t / 0.08)
        return y.astype(np.float32)

    def add(y, time_s, gain, pan):
        a = round(time_s * SR)
        b = min(n, a + len(y))
        if a < 0 or b <= a:
            return
        music[a:b, 0] += y[: b - a] * gain * np.sqrt((1 - pan) / 2)
        music[a:b, 1] += y[: b - a] * gain * np.sqrt((1 + pan) / 2)

    # Warm low drone (D2 + A2) very quiet
    t_all = np.arange(n) / SR
    drone = (0.65 * np.sin(2 * np.pi * 73.42 * t_all) + 0.35 * np.sin(2 * np.pi * 110.0 * t_all)) * (0.008 + 0.002 * np.sin(2 * np.pi * 0.08 * t_all))
    music[:, 0] += drone.astype(np.float32)
    music[:, 1] += drone.astype(np.float32)

    # Pentatonic D-minor / Chinese Yu-mode contemplative notes: D4, F4, G4, A4, C5, D5
    notes = [62, 65, 67, 69, 72, 69, 67, 65]
    score = []
    for i, s in enumerate(tl["scenes"]):
        # Soft singing bowl at major scene boundaries
        if i in (0, 2, 4, 6):
            add(bowl(50 if i % 2 == 0 else 57, 5.2), float(s["start"]) + 0.05, 0.020, 0.0)
        step = 2.4 if i % 2 == 0 else 2.8
        for j, at in enumerate(np.arange(s["start"] + 0.7, s["end"] - 0.6, step)):
            add(pluck(notes[(j + i * 2) % len(notes)], 3.8), float(at), 0.017, 0.28 * np.sin(j + i))
        score.append({"scene": s["id"], "start": s["start"], "end": s["end"], "instrument": "original synthesized guqin-like pluck & bowl"})

    fade = np.minimum(1.0, t_all / 1.5) * np.minimum(1.0, (tl["duration"] - t_all) / 2.2)
    music *= np.clip(fade, 0.0, 1.0).astype(np.float32)[:, None]

    with wave.open(str(out / "narration.wav"), "rb") as f:
        voice = np.frombuffer(f.readframes(f.getnframes()), dtype="<i2").astype(np.float32) / 32768.0
    voice = np.pad(voice[:n], (0, max(0, n - len(voice))))
    active = np.abs(voice) > 0.006
    rms = np.sqrt(np.mean(voice[active] ** 2))
    voice *= 0.16 / max(rms, 0.001)

    mix = voice[:, None] * np.ones((1, 2), np.float32) / np.sqrt(2.0) + music
    peak = np.max(np.abs(mix))
    mix *= min(1.0, 0.94 / max(peak, 0.001))

    for name, data in [("music-original.wav", music), ("mix-master.wav", mix)]:
        with wave.open(str(out / name), "wb") as w:
            w.setparams((2, 2, SR, 0, "NONE", "not compressed"))
            w.writeframes((np.clip(data, -1.0, 1.0) * 32767.0).astype("<i2").tobytes())

    (out / "audio-score.json").write_text(
        json.dumps({"origin": "Original numpy synthesis; no external music recording", "events": score}, ensure_ascii=False, indent=2) + "\n"
    )
    print("Original music and mix written:", out / "mix-master.wav", flush=True)


if __name__ == "__main__":
    main()
