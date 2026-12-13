"""Install only in this checkout. Load one model at a time to keep memory bounded."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
from muscriptor import HOME, MODEL, TOOL, WEIGHT, build, digest, fetch

HERE = Path(__file__).parent
SAX = "filosax_demucs_v3_14.22_SDR.th"
SAX_HASH = "4a801bc00f0e21d476edef1d9fa25dbcb088e3bae0a4092e590167ae26dbe360"


def env():
    os.environ.update(TORCH_HOME=str(HOME/"torch"), OMP_NUM_THREADS="2", MKL_NUM_THREADS="2",
                      OPENBLAS_NUM_THREADS="2", NUMBA_NUM_THREADS="2", NUMBA_CACHE_DIR=str(HOME/"cache"),
                      MPLCONFIGDIR=str(HOME/"matplotlib"), PYTHONNOUSERSITE="1")
    os.environ["PATH"] = os.pathsep.join([str(HOME/"bin"), str(HOME/"audio/bin"), os.environ["PATH"]])


def run(*cmd):
    subprocess.run(cmd, check=True)


def check(name, snippet):
    run(HOME/name/"bin/python", "-c", snippet)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("uv")
    parser.add_argument("--muscriptor", action="store_true", help="macOS noncommercial model")
    args = parser.parse_args()
    env()
    (HOME/"bin").mkdir(exist_ok=True)
    for name in ("audio", "stems", "sax", "scan"):
        folder = HOME/name
        py = folder/"bin/python"
        if not py.exists():
            run(args.uv, "venv", "--python", "3.11", folder)
        pip = [args.uv, "pip", "install", "--python", py]
        # Avoid pulling the CUDA stack on Linux authoring machines.
        if name in ("stems", "sax") and os.uname().sysname == "Linux":
            run(*pip, "torch==2.5.1", "torchaudio==2.5.1", "--index-url", "https://download.pytorch.org/whl/cpu")
        run(*pip, "-r", HERE/(name+".txt"))
        if name == "audio":
            # Use the ONNX weights in the wheel instead of the default TensorFlow/CoreML runtime.
            run(*pip, "--no-deps", "basic-pitch==0.4.0", "-e", HERE.parent/"suno-backing-audit")
            if not shutil.which("ffmpeg"):
                check(name, "import imageio_ffmpeg as f,os;os.symlink(f.get_ffmpeg_exe(),'.yardbird/bin/ffmpeg')")
            if not shutil.which("ffprobe"):
                run("npm", "install", "--prefix", HOME/"probe", "--ignore-scripts", "@ffprobe-installer/ffprobe@2.1.2")
                binary = subprocess.check_output(["node", "-p",
                    "require('./.yardbird/probe/node_modules/@ffprobe-installer/ffprobe').path"], text=True).strip()
                # Skip package lifecycle scripts. Mark only our private copy executable.
                probe = HOME/"bin/ffprobe"
                shutil.copyfile(binary, probe)
                probe.chmod(0o755)
            for tool in ("ffmpeg", "ffprobe"):
                subprocess.run([tool, "-version"], check=True, stdout=subprocess.DEVNULL)
            run("yt-dlp", "--ignore-config", "--js-runtimes", "node", "--version")
            check(name, "import logging;logging.disable(logging.WARNING);import music21,yt_dlp_ejs,yardbird_audio.audit;from basic_pitch.inference import Model,ICASSP_2022_MODEL_PATH;Model(ICASSP_2022_MODEL_PATH)")
        elif name == "stems":
            check(name, "from demucs.pretrained import get_model;print(get_model('htdemucs').sources)")
        elif name == "sax":
            fetch("https://huggingface.co/xavriley/demucs_v3_saxophone_separation/resolve/main/"+SAX,
                  HOME/"sax-model"/SAX, SAX_HASH)
            check(name, "from pathlib import Path;from demucs.pretrained import get_model;"
                  f"print(get_model('{SAX[:-3]}',Path('.yardbird/sax-model')).sources)")
        else:
            run(folder/"bin/homr", "--gpu", "no", "--no-title", "--init")
        print(name, "ready", flush=True)
    if args.muscriptor:
        run(args.uv, "pip", "install", "--python", HOME/"audio/bin/python", "cmake==3.31.10", "ninja==1.13.2")
        build()
    if TOOL.exists() and (HOME/"models"/WEIGHT).exists():
        if digest(HOME/"models"/WEIGHT) != MODEL:
            raise ValueError("Check MuScriptor weights")
        print("MuScriptor medium installed. Use only for noncommercial work.")
    print("Local tools ready. The agent checks the musician's Suno connection separately.")


if __name__ == "__main__":
    main()
