"""Build the pinned upstream reader locally and expose its timed notes as TSV."""
from pathlib import Path
import hashlib
import subprocess
import tarfile
import sys

REV = "8589219cc3b584bce970f95aec2ec4a04e53b280"
SRC = "b8733c701ac672ac373c9c8d7c275ad39f0c338c14df56ae5508cd80d09b9301"
MODEL = "3850cc9e5b436b17a09bd25b8f2615cb3366ab96a71e7b50f73a793a917fdf03"
WEIGHT = "muscriptor-medium-f16.gguf"
HOME = Path(__file__).resolve().parents[2] / ".yardbird"
ROOT = HOME / ("muscriptor.cpp-" + REV)
TOOL = ROOT / "build/bench/muscriptor_bench"


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def fetch(url, destination, expected):
    destination.parent.mkdir(exist_ok=True, parents=True)
    if destination.exists() and digest(destination) == expected:
        return
    tmp = destination.with_suffix(".partial")
    subprocess.run(["curl", "--fail", "--location", "--retry", "2", "--proto", "=https",
                    "--silent", "--show-error", "-o", tmp, url], check=True)
    if digest(tmp) != expected:
        raise ValueError(f"Unexpected download for {destination.name}")
    tmp.replace(destination)


def build():
    if sys.platform != "darwin":
        raise RuntimeError("The optional native preset targets macOS. Use Basic Pitch on other systems.")
    src = HOME / "model-source.tar.gz"
    fetch("https://codeload.github.com/DamRsn/muscriptor.cpp/tar.gz/" + REV, src, SRC)
    with tarfile.open(src) as archive:
        archive.extractall(HOME, filter="data")
    bench = ROOT / "cpp/bench/bench.cpp"
    text = bench.read_text()
    # Export observations directly from the native transcriber before quantization.
    opts = "transcribe_options.n_threads = args.threads;"
    report = 'std::printf("notes     %8zu'
    if text.count(opts) != 1 or text.count(report) != 1:
        raise RuntimeError("Unexpected reader interface")
    condition = """
            if (const char* preset = std::getenv("YARDBIRD_GROUP")) {
                using Group = msl::InstrumentGroup;
                if (std::string(preset) == "sax") transcribe_options.instruments = {
                    Group::SopranoAndAltoSax, Group::TenorSax, Group::BaritoneSax};
                if (std::string(preset) == "jazz") transcribe_options.instruments = {
                    Group::SopranoAndAltoSax, Group::TenorSax, Group::BaritoneSax,
                    Group::Flutes, Group::Trumpet, Group::Trombone, Group::AcousticPiano,
                    Group::AcousticBass, Group::ElectricBass, Group::Drums};
            }"""
    export = r'''for (const auto& note : *notes)
                std::printf("YB\t%.6f\t%.6f\t%d\t%d\t%s\n", note.onset, note.offset,
                            note.pitch, note.program, msl::instrumentLabel(note.program).c_str());
            '''
    bench.write_text("#include <cstdlib>\n" + text.replace(opts, opts + condition).replace(report, export + report))
    subprocess.run(["cmake", "-S", ROOT/"cpp", "-B", ROOT/"build", "-G", "Ninja",
                    "-DMUSCRIPTOR_BUILD_TESTS=OFF", "-DMUSCRIPTOR_METAL_PRECOMPILED=OFF", "-DCMAKE_BUILD_TYPE=Release"], check=True)
    subprocess.run(["cmake", "--build", ROOT/"build", "--target", "muscriptor_bench",
                    "--parallel", "2"], check=True)
    fetch("https://huggingface.co/DamRsn/muscriptor-gguf/resolve/main/v1/" + WEIGHT,
          HOME/"models"/WEIGHT, MODEL)


if __name__ == "__main__":
    build()
