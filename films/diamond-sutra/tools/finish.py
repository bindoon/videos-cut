"""Join rendered codefilm chunks, burn compact single-line captions, add mix-master audio, and run full verification."""
from pathlib import Path
import argparse, json, sys
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from videocut.codefilm import verify_manifest
from videocut.ffmpeg_tools import invoke_json
from videocut.render import make_subtitle, inspect_output, caption_geometry
from videocut.speech import read_srt
from videocut.sync import verify_subtitle_sync


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--episode", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--filename", type=str, required=True)
    args = p.parse_args()
    ep = args.episode.resolve()
    out = args.output.resolve()
    voice_path = out / "mix-master.wav"
    config = json.loads((ep / "project.json").read_text())
    timeline = json.loads((out / "timeline.json").read_text())

    manifest = out / "render-final/render-manifest.json"
    verify_manifest(manifest)
    render = json.loads(manifest.read_text())
    if render["frames"] != timeline["frames"]:
        raise ValueError(f"Frame timeline mismatch: render={render['frames']} vs timeline={timeline['frames']}")

    background = out / "background.mp4"
    if background.exists():
        background.unlink()
    project = {
        "output": str(background),
        "clips": [{"src": c["file"]} for c in render["chunks"]],
        "transition": {"type": "none"},
        "export": {"preset": "copy"},
    }
    pf = out / "join-project.json"
    pf.write_text(json.dumps(project, ensure_ascii=False, indent=2) + "\n")
    invoke_json(["render", str(pf), "--dry-run", "--json"], report=out / "join-plan.json")
    invoke_json(["render", str(pf), "--json", "--timeout", "1800"], report=out / "join-result.json")

    from moviepy import AudioFileClip, VideoFileClip, ImageClip, CompositeVideoClip

    cues = read_srt(out / "captions.srt")
    w, h, fps = config["width"], config["height"], config["fps"]
    caption_width, caption_top, caption_size = caption_geometry(config)
    base = VideoFileClip(str(background)).without_audio()
    voice = AudioFileClip(str(voice_path), fps=48000)
    layers = [base]
    for c in cues:
        im = make_subtitle(c["text"], config)
        if im.height != caption_size + 54:
            raise ValueError("Landscape caption must fit on one line: " + c["text"])
        layers.append(
            ImageClip(np.array(im))
            .with_start(c["start"])
            .with_duration(c["end"] - c["start"])
            .with_position(("center", caption_top))
        )

    candidate = out / "candidate.mp4"
    final_mp4 = out / args.filename
    if candidate.exists():
        candidate.unlink()
    if final_mp4.exists():
        final_mp4.unlink()

    clip = CompositeVideoClip(layers, size=(w, h)).with_duration(timeline["duration"]).with_audio(voice)
    try:
        clip.write_videofile(
            str(candidate),
            fps=fps,
            codec="libx264",
            audio_codec="aac",
            audio_fps=48000,
            audio_bitrate="192k",
            preset="fast",
            ffmpeg_params=[
                "-crf", "19",
                "-pix_fmt", "yuv420p",
                "-color_range", "tv",
                "-colorspace", "bt709",
                "-color_primaries", "bt709",
                "-color_trc", "bt709",
                "-movflags", "+faststart",
            ],
            threads=4,
            logger="bar",
        )
    finally:
        clip.close()
        voice.close()
        base.close()

    report = inspect_output(candidate, out, timeline["duration"])
    alignment = json.loads((out / "caption-alignment.json").read_text())
    sync = verify_subtitle_sync(candidate, config, cues, alignment, out / "narration.wav", out)
    frame_check = verify_manifest(manifest, video=candidate)
    report.update(
        subtitle_sync=sync,
        voice={"name": timeline["voice"], "provider": timeline["provider"], "narration": str(voice_path)},
        stage="landscape_delivery",
    )
    candidate.rename(final_mp4)
    frame_check["video"]["file"] = str(final_mp4)
    (out / "frame-verification.json").write_text(json.dumps(frame_check, ensure_ascii=False, indent=2) + "\n")
    report["file"] = str(final_mp4)
    (out / "verification.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print("DELIVERED:", final_mp4, flush=True)


if __name__ == "__main__":
    main()
