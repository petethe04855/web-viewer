"""Vertical brightness profile of the game's character-select background.

Reads a screenshot, samples a vertical strip clear of the UI panels, and prints
the luma at fixed heights so the viewer's sky shader can be matched to it.

    python tools/measure/profile.py <image.png> [x0] [x1]

x0/x1 are fractions of the width (default 0.60-0.66, right of the character and
left of the avatar list).
"""
import sys
import numpy as np
from PIL import Image


def main():
    path = sys.argv[1]
    x0 = float(sys.argv[2]) if len(sys.argv) > 2 else 0.60
    x1 = float(sys.argv[3]) if len(sys.argv) > 3 else 0.66

    a = np.asarray(Image.open(path).convert("RGB")).astype(float)
    H, W, _ = a.shape
    strip = a[:, int(W * x0):int(W * x1)].mean(axis=1)
    lum = strip @ np.array([0.2126, 0.7152, 0.0722])

    print(f"{path}  {W}x{H}  strip x={x0:.2f}-{x1:.2f}")
    print(f"\n{'y%':>6}  {'colour':<9}{'luma':>7}")
    print("-" * 26)
    for f in [0.02, 0.10, 0.20, 0.30, 0.40, 0.50, 0.60, 0.70, 0.80, 0.90, 0.96, 0.99]:
        y = int(H * f)
        c = strip[y].astype(int)
        hexv = "#%02x%02x%02x" % tuple(c)
        print(f"{f * 100:5.1f}%  {hexv:<9}{lum[y]:7.1f}")


if __name__ == "__main__":
    main()
