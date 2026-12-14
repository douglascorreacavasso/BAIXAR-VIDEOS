"""Janela do laboratório: toda atualização Tk na thread principal."""
import os
import queue
import subprocess
import sys
import threading
import tkinter as tk
from tkinter import filedialog, ttk
from .laboratorio import analyze_html_file, compose_frames
from .tema import C

def abrir_laboratorio(parent):
    w = tk.Toplevel(parent)
    w.title("BAIXAR VIDEOS | Laboratório local")
    w.geometry("720x460")
    panel = ttk.Frame(w, padding=16)
    panel.pack(fill="both", expand=True)
    ttk.Label(panel, text="Diagnóstico HTML e conversão de imagens próprias").pack(anchor="w")
    ttk.Label(panel, text="Sem acesso à rede neste módulo. Sinais HTML não confirmam arquivos disponíveis.",
              wraplength=650).pack(anchor="w", pady=8)
    status = tk.StringVar(value="Aguardando seleção.")
    ttk.Label(panel, textvariable=status, wraplength=650).pack(side="bottom", fill="x", pady=10)
    result = tk.Text(panel, height=10, wrap="word", bg=C["painel"], fg=C["texto"])
    result.pack(side="bottom", fill="both", expand=True, pady=8)
    row = ttk.Frame(panel)
    row.pack(fill="x")
    q, stop = queue.Queue(), threading.Event()
    busy, output = False, None
    fps = tk.StringVar(value="6")
    ttk.Label(row, text="FPS").pack(side="left")
    ttk.Spinbox(row, from_=1, to=12, textvariable=fps, width=4).pack(side="left", padx=4)
    def launch(fn):
        nonlocal busy, output
        if busy:
            return
        busy, output = True, None
        stop.clear()
        for b in (html, frames, preview):
            b.configure(state="disabled")
        cancel.configure(state="normal")
        status.set("Processando…")
        def worker():
            try:
                q.put(("done", fn()))
            except Exception as e:
                q.put(("error", str(e)))
        threading.Thread(target=worker, daemon=True).start()
    def scan():
        p = filedialog.askopenfilename(parent=w, filetypes=[("HTML", "*.html *.htm")])
        if p:
            launch(lambda: analyze_html_file(p))
    def convert():
        files = filedialog.askopenfilenames(parent=w, filetypes=[("Imagens", "*.png *.jpg *.jpeg *.webp")])
        if not files:
            return
        try:
            rate = int(fps.get())
        except ValueError:
            status.set("FPS inválido.")
            return
        path = filedialog.asksaveasfilename(parent=w, defaultextension=".mp4",
                                           filetypes=[("MP4", "*.mp4"), ("WebM", "*.webm")])
        if path:
            launch(lambda: compose_frames(files, rate, path, stop, lambda s: q.put(("progress", s))))
    def play():
        if output:
            try:
                if sys.platform.startswith("win"):
                    os.startfile(output)
                else:
                    subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", output])
            except OSError as e:
                status.set(str(e))
    html = ttk.Button(row, text="Analisar HTML", command=scan)
    frames = ttk.Button(row, text="Imagens → vídeo", command=convert)
    preview = ttk.Button(row, text="Abrir arquivo verificado", command=play, state="disabled")
    cancel = ttk.Button(row, text="Cancelar", command=stop.set, state="disabled")
    for b in (html, frames, preview, cancel):
        b.pack(side="left", padx=3)
    def poll():
        nonlocal busy, output
        try:
            while True:
                kind, val = q.get_nowait()
                if kind == "progress":
                    status.set(val)
                    continue
                busy = False
                for b in (html, frames):
                    b.configure(state="normal")
                cancel.configure(state="disabled")
                if kind == "done":
                    result.delete("1.0", "end")
                    result.insert("end", "\n".join(f"{k}: {v}" for k,v in val.items()) or "Nenhum sinal identificado.")
                    output = val.get("arquivo")
                    preview.configure(state="normal" if output else "disabled")
                    status.set("Concluído.")
                else:
                    status.set(val)
        except queue.Empty:
            pass
        w.after(100, poll)
    def close():
        if busy:
            stop.set()
            status.set("Cancelando; feche após a limpeza.")
        else:
            w.destroy()
    w.protocol("WM_DELETE_WINDOW", close)
    poll()
