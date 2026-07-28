"""Derive every icon the app needs from the real Sujood logo.

Source of truth is assets/logo-source.png (1024x1024, rounded tile with
transparent corners). Nothing here redraws the mark — it only resizes it, and
fills the transparent corners with the logo's own gradient for the square
variants iOS masks itself.

Run:  python3 tools/make_icons.py
"""

import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
SOURCE = os.path.join(ASSETS, "logo-source.png")

# Sampled from the logo's own four quadrants, used to extend the artwork into
# the rounded-off corners.
CORNERS = [(0xD6, 0x8D, 0x8E), (0xC7, 0x85, 0x95),
           (0xBD, 0x7B, 0xA7), (0xD7, 0x94, 0x99)]


def gradient(size):
    """Bilinear blend of the four corner colours."""
    seed = Image.new("RGB", (2, 2))
    seed.putdata(CORNERS)  # TL, TR, BL, BR
    return seed.resize((size, size), Image.BICUBIC)


def squared(logo, size):
    """The logo on its own gradient, corners filled — for iOS, which masks."""
    bg = gradient(size).convert("RGBA")
    bg.alpha_composite(logo.resize((size, size), Image.LANCZOS))
    return bg


def main():
    logo = Image.open(SOURCE).convert("RGBA")

    # In-app lockup art. 256 covers a ~64px display at 3x.
    logo.resize((256, 256), Image.LANCZOS).save(os.path.join(ASSETS, "logo.png"))
    print("wrote logo.png")

    # apple-touch-icon must be square: iOS applies its own rounding.
    squared(logo, 180).convert("RGB").save(os.path.join(ASSETS, "icon-180.png"))
    print("wrote icon-180.png")

    # Manifest icons keep the artwork's own rounding.
    for size in (192, 512, 1024):
        logo.resize((size, size), Image.LANCZOS).save(os.path.join(ASSETS, "icon-%d.png" % size))
        print("wrote icon-%d.png" % size)

    # Maskable: inset to 80% so Android's safe zone can't clip the arch.
    bg = gradient(512).convert("RGBA")
    bg.alpha_composite(logo.resize((410, 410), Image.LANCZOS), (51, 51))
    bg.save(os.path.join(ASSETS, "icon-maskable-512.png"))
    print("wrote icon-maskable-512.png")


if __name__ == "__main__":
    main()
