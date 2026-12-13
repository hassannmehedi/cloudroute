#!/usr/bin/env python3
"""Render CloudRoute tutorial and advertisement voiceovers on macOS.

Requires the macOS `say` command with the Samantha en_US voice and FFmpeg.
The source clips are demonstration footage. Names and addresses are blurred in
sensitive tutorial scenes before the voice-over versions are written.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VIDEO_DIR = ROOT / "videos"
VOICE = "Samantha"
RATE = "175"
SAMPLE_RATE = 44100

TUTORIAL = [
    (0, "Welcome to CloudRoute, the logistics workspace for keeping parcel operations organized and customers informed. In this guided demonstration, we will look at the dashboard, delivery workflow, public tracking, daily reporting, and how the platform fits together. The records on screen are sample data. Start with the overview to see shipment totals and a quick breakdown of current delivery statuses."),
    (30, "Open the dispatcher board to review parcel records by tracking ID, recipient, destination, assigned driver, and status. Search for a stop when you need to find it quickly. A dispatcher can coordinate the route, check the latest delivery update, and follow up on exceptions. In the live CloudRoute workflow, the board can also show a driver's most recent location when that driver has chosen to share it from the portal. Location is optional and depends on device permission, GPS availability, and a secure browser connection."),
    (70, "In the driver portal, choose an assigned parcel and move it through the delivery steps. Start a route, then record the result. For a successful handoff, mark the parcel delivered and add a proof note. If delivery cannot be completed, record a failed attempt and explain why. These notes help the operations team understand what happened and decide what to do next."),
    (100, "Customers can check progress from a shareable tracking link without creating an account. They see the parcel's current status and progress history, with recipient details and the exact delivery address kept private. After a driver records a new status, the tracking page reflects that update so the recipient can check the latest information themselves."),
    (140, "For daily operations, review the analytics and reports. The report summarizes delivery activity, completed and failed attempts, and proof notes recorded by the team. Export a parcel report as a CSV file when you need to review or share the day's records. The dashboard reflects the data available in this workspace, so sample and production figures should always be understood in context."),
    (170, "CloudRoute connects the customer, driver, and dispatcher experiences through an application API and a parcel database. Requests are validated before they are saved. Delivery status changes use unique event keys so a retry does not create the same update or customer notification twice. Driver location sharing is separate from status updates and is visible only to authorized operations staff while a fresh location is available."),
    (210, "That completes the CloudRoute demonstration. Admins manage roles; dispatchers assign parcels and import partner CSV manifests; drivers record delivery outcomes. Re-imports preserve parcel statuses and skip duplicates for review. Customers follow a shareable link without signing in. Use analytics for daily performance. These are illustrative sample screens, not a live courier account. CloudRoute connects your delivery workflow. Thank you."),
]

ADVERTISEMENT = [
    (0, "Every delivery begins with a promise. But when updates are scattered across calls and messages, customers wait and teams lose time searching for answers."),
    (12, "Dispatchers deserve one clear view of every parcel, every assigned driver, and every delivery exception throughout the day."),
    (24, "Customers should not have to call again and again. A simple tracking link can show the latest parcel status and what happens next."),
    (35, "Drivers need a mobile-friendly workflow to start a route, record a successful handoff, or explain a missed delivery with a proof note."),
    (47, "Meet CloudRoute: parcel management, dispatcher coordination, customer tracking, delivery updates, and operational reporting, connected in one workspace."),
    (58, "Optional driver location sharing and duplicate-safe delivery updates bring clarity from dispatch to doorstep. CloudRoute. Every parcel has a clearer path."),
]


def command(*args: str) -> None:
    subprocess.run([args[0], "-hide_banner", "-loglevel", "error", *args[1:]], check=True)


def ffmpeg_path() -> str:
    configured = os.environ.get("FFMPEG")
    found = configured or shutil.which("ffmpeg")
    if not found:
        raise RuntimeError("FFmpeg was not found. Install it or set FFMPEG to its executable path.")
    return found


def speech_wav(ffmpeg: str, text: str, work: Path, name: str) -> Path:
    aiff = work / f"{name}.aiff"
    wav = work / f"{name}.wav"
    subprocess.run(["say", "-v", VOICE, "-r", RATE, "-o", str(aiff), text], check=True)
    command(ffmpeg, "-y", "-i", str(aiff), "-ar", str(SAMPLE_RATE), "-ac", "2", "-c:a", "pcm_s16le", str(wav))
    return wav


def timeline(ffmpeg: str, scenes: list[tuple[int, str]], duration: int, work: Path, prefix: str) -> Path:
    output = work / f"{prefix}-voice.wav"
    frame_bytes = SAMPLE_RATE * 2 * 2
    buffer = bytearray(duration * frame_bytes)
    for index, (start, text) in enumerate(scenes):
        clip = speech_wav(ffmpeg, text, work, f"{prefix}-{index + 1:02d}")
        with wave.open(str(clip), "rb") as source:
            if source.getframerate() != SAMPLE_RATE or source.getnchannels() != 2 or source.getsampwidth() != 2:
                raise RuntimeError(f"Unexpected audio format for {clip.name}")
            samples = source.readframes(source.getnframes())
        offset = start * frame_bytes
        end = offset + len(samples)
        if end > len(buffer):
            raise RuntimeError(f"Scene {index + 1} voice-over runs beyond the {duration}s video.")
        if any(buffer[offset:end]):
            raise RuntimeError(f"Scene {index + 1} overlaps the previous voice-over. Adjust the script or scene timing.")
        buffer[offset:end] = samples
    with wave.open(str(output), "wb") as target:
        target.setnchannels(2)
        target.setsampwidth(2)
        target.setframerate(SAMPLE_RATE)
        target.writeframes(buffer)
    return output


def render(ffmpeg: str, source: Path, voice: Path, target: Path, duration: int, blur: bool) -> None:
    if blur:
        filters = (
            "[0:v]split=2[v0][c1];"
            "[c1]crop=370:315:440:175,boxblur=12:6[b1];"
            "[v0][b1]overlay=440:175:enable='between(t,30,69)'[v1];"
            "[v1]split=2[v2][c2];"
            "[c2]crop=350:52:350:185,boxblur=12:6[b2];"
            "[v2][b2]overlay=350:185:enable='between(t,70,99)'[v3];"
            "[v3]split=2[v4][c3];"
            "[c3]crop=430:48:350:335,boxblur=12:6[b3];"
            "[v4][b3]overlay=350:335:enable='between(t,100,139)'[vout]"
        )
        filter_args = ["-filter_complex", filters, "-map", "[vout]"]
    else:
        filter_args = ["-map", "0:v:0"]
    command(
        ffmpeg, "-y", "-i", str(source), "-i", str(voice), *filter_args,
        "-map", "1:a:0", "-t", str(duration), "-c:v", "libx264", "-preset", "medium",
        "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
        "-movflags", "+faststart", str(target),
    )


def main() -> None:
    ffmpeg = ffmpeg_path()
    tutorial_src = VIDEO_DIR / "CloudRoute_Full_Website_Tutorial_Professional_Voiceover.mp4"
    ad_src = VIDEO_DIR / "CloudRoute_Animated_Story_Advertisement_Voiceover.mp4"
    tutorial_out = VIDEO_DIR / "CloudRoute_Full_Website_Tutorial_Professional_Voiceover.mp4"
    ad_out = VIDEO_DIR / "CloudRoute_Animated_Story_Advertisement_Voiceover.mp4"
    with tempfile.TemporaryDirectory(prefix="cloudroute-voice-") as temp:
        work = Path(temp)
        tutorial_voice = timeline(ffmpeg, TUTORIAL, 240, work, "tutorial")
        ad_voice = timeline(ffmpeg, ADVERTISEMENT, 68, work, "advertisement")
        # Render to temporary files first, then atomically replace the originals.
        tutorial_tmp = work / tutorial_out.name
        ad_tmp = work / ad_out.name
        render(ffmpeg, tutorial_src, tutorial_voice, tutorial_tmp, 240, blur=True)
        render(ffmpeg, ad_src, ad_voice, ad_tmp, 68, blur=False)
        shutil.copy2(tutorial_tmp, tutorial_out)
        shutil.copy2(ad_tmp, ad_out)
    print(f"Wrote {tutorial_out}")
    print(f"Wrote {ad_out}")


if __name__ == "__main__":
    main()
