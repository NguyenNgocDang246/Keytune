"""Render frontend/icon.svg into the desktop app icons.

    python tools/icon/make_icons.py

Writes build/appicon.png (1024 px, read by Wails), build/windows/icon.ico
(exe, window, taskbar, tray while on) and build/windows/tray-off.ico (tray while off).
Needs Microsoft Edge to render the SVG, and Pillow.
"""

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SVG = ROOT / "frontend" / "icon.svg"
PNG = ROOT / "build" / "appicon.png"
ICO = ROOT / "build" / "windows" / "icon.ico"
ICO_OFF = ROOT / "build" / "windows" / "tray-off.ico"
ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 256]
SIZE = 1024


def find_edge():
    for base in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles")):
        if base and (path := Path(base, "Microsoft", "Edge", "Application", "msedge.exe")).exists():
            return path
    if path := shutil.which("msedge"):
        return Path(path)
    raise SystemExit("Microsoft Edge not found")


def render(svg, out, size):
    # A throwaway profile keeps the user's Edge untouched.
    with tempfile.TemporaryDirectory() as profile:
        subprocess.run([
            find_edge(), "--headless", "--disable-gpu", "--hide-scrollbars",
            f"--user-data-dir={profile}", "--default-background-color=00000000",
            f"--window-size={size},{size}", f"--screenshot={out}", svg.as_uri(),
        ], check=True, capture_output=True)


def main():
    PNG.parent.mkdir(parents=True, exist_ok=True)
    ICO.parent.mkdir(parents=True, exist_ok=True)
    render(SVG, PNG, SIZE)
    image = Image.open(PNG).convert("RGBA")
    if image.size != (SIZE, SIZE) or image.getpixel((0, 0))[3] != 0:
        raise SystemExit(f"unexpected render: {image.size}, corner {image.getpixel((0, 0))}")
    sizes = [(s, s) for s in ICO_SIZES]
    image.save(ICO, sizes=sizes)
    gray = ImageOps.grayscale(image)
    Image.merge("RGBA", (gray, gray, gray, image.getchannel("A"))).save(ICO_OFF, sizes=sizes)
    for path in (PNG, ICO, ICO_OFF):
        print("wrote", path.relative_to(ROOT))


if __name__ == "__main__":
    main()
