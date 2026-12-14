"""Laboratório local de análise estrutural e composição de quadros próprios."""
from __future__ import annotations
import json
import os
import re
import subprocess
import tempfile
import time
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from .base import achar_programa, SEM_JANELA

MIB = 1048576
CAP = 64 * MIB
DOCS = set("pdf doc docx ppt pptx xls xlsx odt ods odp zip rar 7z txt csv vtt srt".split())
MEDIA = set("mp4 webm mov m4v mp3 m4a ogg wav".split())

def frame_plan(count, fps, size):
    if not (type(count) is int and 2 <= count <= 120 and type(fps) is int
            and 1 <= fps <= 12 and type(size) is int and 0 < size <= CAP):
        raise ValueError("Use 2–120 imagens, 1–12 fps e até 64 MiB.")
    return count / fps

def extension(value):
    try:
        p = urlsplit(value)
        if p.scheme not in ("", "http", "https") or p.username or p.password:
            return ""
        return Path(p.path.rstrip("/")).suffix.lower().lstrip(".")
    except (TypeError, ValueError):
        return ""

class PageSignals(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.counts = Counter()
        self.tags = 0
    def handle_starttag(self, tag, attrs):
        self.tags += 1
        if self.tags > 30000:
            raise ValueError("Limite de 30 mil elementos atingido.")
        a = dict(attrs)
        if tag in {"video", "audio", "canvas", "svg", "img", "iframe", "track"}:
            self.counts[tag] += 1
        if tag == "template" and a.get("shadowrootmode") == "open":
            self.counts["shadow_declarativo"] += 1
        if tag in {"video", "audio"} and "nodownload" in (a.get("controlslist") or "").lower().split():
            self.counts["restricao_declarada"] += 1
        if tag in {"a", "source", "video", "audio", "track", "iframe", "embed", "object"}:
            e = extension(a.get("href") or a.get("src") or a.get("data") or "")
            if e in DOCS:
                self.counts["referencias_documentos"] += 1
            elif e in MEDIA:
                self.counts["referencias_midia"] += 1
            elif e in {"m3u8", "mpd"}:
                self.counts["sinais_stream"] += 1
        if tag in {"a", "button"} and ("download" in a or re.search(
                r"\b(material|materiais|apostila|anexo|slides?|recursos|pdf)\b",
                (a.get("title") or "") + " " + (a.get("aria-label") or ""), re.I)):
            self.counts["controles_material"] += 1

def analyze_html_file(path):
    with Path(path).open("rb") as f:
        raw = f.read(5 * MIB + 1)
    if len(raw) > 5 * MIB:
        raise ValueError("HTML acima de 5 MiB.")
    p = PageSignals()
    p.feed(raw.decode("utf-8-sig", errors="replace"))
    p.close()
    return dict(sorted(p.counts.items()))

def run_checked(args, cancel, timeout=180):
    if cancel.is_set():
        raise RuntimeError("Cancelado.")
    deadline = time.monotonic() + timeout
    with subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          creationflags=SEM_JANELA) as proc:
        try:
            while True:
                if cancel.is_set() or time.monotonic() >= deadline:
                    raise RuntimeError("Cancelado ou tempo limite atingido.")
                try:
                    out, err = proc.communicate(timeout=.25)
                    break
                except subprocess.TimeoutExpired:
                    continue
            if proc.returncode:
                raise RuntimeError("Falha na ferramenta de mídia: " + err.decode("utf-8", "replace")[-500:])
            return out
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.communicate()

def natural_key(p):
    return tuple((1, int(s)) if s.isdigit() else (0, s.casefold())
                 for s in re.split(r"(\d+)", p.name))

def compose_frames(files, fps, destination, cancel, progress=lambda text: None):
    from PIL import Image, ImageOps, ImageChops
    paths = sorted(map(Path, files), key=natural_key)
    if len(paths) > 120:
        raise ValueError("Limite de 120 imagens.")
    duration = frame_plan(len(paths), fps, sum(p.stat().st_size for p in paths))
    dest = Path(destination).resolve()
    if dest.suffix.lower() not in {".mp4", ".webm"} or dest.exists():
        raise ValueError("Escolha um novo arquivo MP4 ou WebM, sem sobrescrever.")
    ff, probe = achar_programa("ffmpeg"), achar_programa("ffprobe")
    if not ff or not probe:
        raise RuntimeError("FFmpeg e FFprobe são necessários. Use o instalador existente.")
    changes, previous, staged = 0, None, 0
    with tempfile.TemporaryDirectory(prefix=".bv-frames-", dir=dest.parent) as tmp:
        tmp = Path(tmp)
        for i, p in enumerate(paths):
            if cancel.is_set():
                raise RuntimeError("Cancelado.")
            with Image.open(p, formats=["PNG", "JPEG", "WEBP"]) as im:
                if im.width * im.height > 20_000_000 or getattr(im, "n_frames", 1) != 1:
                    raise ValueError("Use imagens estáticas de até 20 megapixels.")
                with ImageOps.exif_transpose(im).convert("RGB") as rgb:
                    with ImageOps.pad(rgb, (1280, 720), color="black") as frame:
                        with frame.resize((16, 16)).convert("L") as sample:
                            pixels = sample.tobytes()
                            if previous is not None and max(abs(a-b) for a,b in zip(previous,pixels)) > 12:
                                changes += 1
                            previous = pixels
                        target = tmp / f"{i:04}.png"
                        frame.save(target)
                        staged += target.stat().st_size
                        if staged > 350 * MIB:
                            raise RuntimeError("Limite de arquivos temporários atingido.")
            progress(f"Preparando {i+1}/{len(paths)} · {staged/MIB:.1f} MiB temporários")
        output = tmp / ("resultado" + dest.suffix.lower())
        codec = (["-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
                 if dest.suffix.lower() == ".mp4" else
                 ["-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p", "-b:v", "2M"])
        progress("Codificando sequência…")
        run_checked([ff, "-nostdin", "-v", "error", "-xerror", "-framerate", str(fps),
                     "-i", str(tmp / "%04d.png"), "-an", *codec, "-fs", str(CAP), str(output)], cancel)
        if not 0 < output.stat().st_size <= CAP:
            raise RuntimeError("Resultado vazio ou acima de 64 MiB.")
        progress("Conferindo todos os quadros…")
        meta = json.loads(run_checked([probe, "-v", "error", "-count_frames", "-show_streams",
                                       "-show_format", "-of", "json", str(output)], cancel))
        v = [s for s in meta["streams"] if s.get("codec_type") == "video"]
        if len(v) != 1 or int(v[0].get("nb_read_frames", 0)) != len(paths):
            raise RuntimeError("Quantidade de quadros divergente; resultado descartado.")
        if abs(float(meta["format"]["duration"]) - duration) > max(.15, 1 / fps):
            raise RuntimeError("Duração divergente; resultado descartado.")
        run_checked([ff, "-nostdin", "-v", "error", "-xerror", "-i", str(output),
                     "-map", "0:v:0", "-f", "null", "-"], cancel)
        if cancel.is_set():
            raise RuntimeError("Cancelado.")
        os.link(output, dest)
    return {"arquivo": str(dest), "quadros": len(paths), "duracao": duration,
            "mudancas": changes, "bytes": dest.stat().st_size, "codec": v[0]["codec_name"]}
