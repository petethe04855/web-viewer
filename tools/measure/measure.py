"""Compare the viewer render against the reference frame, material by material.

The beauty render and the material-ID mask are captured from the same page load
at the same camera, so the mask says which pixels belong to which material and
the beauty image supplies the colour. That removes the fixed-box guessing that
made the dress / red / black numbers in AI_HANDOFF.md unreliable.

The same colour filter is then applied to the render *and* to the reference
frame, so the two numbers are measured the same way. Comparing a filtered
render reading against an unfiltered reference reading (which is what the
handoff's table does) is what made the dress look 18L off when it was not.

    python tools/measure/measure.py <beauty.png> <mask.png> [ref.png]

Filters, per target:
    face   Face material, everything
    hair   Bangs+Hair, saturated warm pixels only (skips the pale strands)
    dress  Up material, pale low-saturation pixels only (skips arms/skin)
    red    body materials, strongly saturated red only (the sash)
"""
import sys
import numpy as np
from PIL import Image

IDS = {
    "Bangs": (255, 0, 0),
    "Hair": (0, 255, 0),
    "Face": (0, 0, 255),
    "Up": (255, 255, 0),
    "Down": (0, 255, 255),
    "Cloth": (255, 0, 255),
    "Eye": (255, 128, 0),
    "MI_5XingStar": (128, 0, 255),
}


def hsl_array(px):
    a = px.astype(np.float64) / 255.0
    r, g, b = a[:, 0], a[:, 1], a[:, 2]
    mx, mn = a.max(axis=1), a.min(axis=1)
    l = (mx + mn) / 2
    d = mx - mn
    s = np.where(d == 0, 0.0,
                 np.where(l > 0.5, d / np.maximum(2 - mx - mn, 1e-9),
                          d / np.maximum(mx + mn, 1e-9)))
    h = np.zeros_like(l)
    nz = d > 1e-9
    rm = nz & (mx == r)
    gm = nz & (mx == g) & ~rm
    bm = nz & (mx == b) & ~rm & ~gm
    h[rm] = ((g[rm] - b[rm]) / d[rm]) % 6
    h[gm] = (b[gm] - r[gm]) / d[gm] + 2
    h[bm] = (r[bm] - g[bm]) / d[bm] + 4
    return h * 60, s * 100, l * 100


def mask_sel(mask, names, tol=6):
    sel = np.zeros(mask.shape[:2], dtype=bool)
    for n in names:
        diff = np.abs(mask - np.array(IDS[n], dtype=np.int16)).max(axis=2)
        sel |= diff <= tol
    return sel


def summarise(px, filter_fn):
    if len(px) < 150:
        return None
    h, s, l = hsl_array(px)
    keep = filter_fn(h, s, l)
    if keep.sum() < 150:
        return None
    sub = px[keep]
    med = np.median(sub, axis=0).astype(int)
    hh, ss, ll = hsl_array(med.reshape(1, 3))
    return {
        "hex": "#%02x%02x%02x" % tuple(med),
        "h": float(hh[0]), "s": float(ss[0]), "l": float(ll[0]),
        "n": int(keep.sum()),
    }


def summarise_brightest(px, fraction=0.40):
    """Median of the brightest `fraction` of a material, by luma.

    The dress is measured this way on purpose. Selecting dress pixels by
    "low saturation and high luma" and then reporting their saturation is
    circular: the filter decides the answer. Taking a fixed slice of the
    material by brightness and reporting whatever colour it has is not.
    """
    if len(px) < 150:
        return None
    luma = px @ np.array([0.2126, 0.7152, 0.0722])
    cut = np.quantile(luma, 1.0 - fraction)
    sub = px[luma >= cut]
    med = np.median(sub, axis=0).astype(int)
    hh, ss, ll = hsl_array(med.reshape(1, 3))
    return {
        "hex": "#%02x%02x%02x" % tuple(med),
        "h": float(hh[0]), "s": float(ss[0]), "l": float(ll[0]),
        "n": int(len(sub)),
    }


FILTERS = {
    "face": lambda h, s, l: np.ones_like(h, dtype=bool),
    "hair": lambda h, s, l: ((h >= 320) | (h <= 25)) & (s > 30),
    "dress": lambda h, s, l: (s < 16) & (l > 55),
    "red": lambda h, s, l: ((h >= 335) | (h <= 20)) & (s > 55) & (l > 12) & (l < 70),
}

MATERIALS = {
    "face": ["Face"],
    "hair": ["Bangs", "Hair"],
    "dress": ["Up"],
    "red": ["Up", "Down", "Cloth", "Face"],
}


def main():
    beauty_path, mask_path = sys.argv[1], sys.argv[2]
    ref_path = sys.argv[3] if len(sys.argv) > 3 else None

    beauty = np.asarray(Image.open(beauty_path).convert("RGB")).astype(np.int16)
    mask = np.asarray(Image.open(mask_path).convert("RGB")).astype(np.int16)
    if beauty.shape != mask.shape:
        raise SystemExit(f"size mismatch: {beauty.shape} vs {mask.shape}")

    ref = None
    if ref_path:
        ref = np.asarray(
            Image.open(ref_path).convert("RGB").resize(
                (beauty.shape[1], beauty.shape[0]), Image.LANCZOS)
        ).astype(np.int16)

    print(f"render {beauty.shape[1]}x{beauty.shape[0]}   mask {mask_path}"
          + (f"   ref {ref_path}" if ref_path else ""))
    print(f"\n{'target':<8}{'render':>10}{'HSL':>14}{'n':>8}"
          + (f"{'reference':>12}{'HSL':>14}{'n':>8}   deltas" if ref is not None else ""))
    print("-" * (60 + (52 if ref is not None else 0)))

    for key, mats in MATERIALS.items():
        sel = mask_sel(mask, mats)
        if key == "dress":
            got = summarise_brightest(beauty[sel])
        else:
            got = summarise(beauty[sel], FILTERS[key])
        if got is None:
            print(f"{key:<8}{'(too few pixels)':>22}")
            continue
        line = (f"{key:<8}{got['hex']:>10}"
                f"H{got['h']:>4.0f} S{got['s']:>3.0f} L{got['l']:>3.0f}{got['n']:>8}")
        if ref is not None:
            if key == "dress":
                want = summarise_brightest(ref[sel])
            else:
                want = summarise(ref[sel], FILTERS[key])
            if want is None:
                line += f"{'(n/a)':>12}"
            else:
                line += (f"{want['hex']:>12}"
                         f"H{want['h']:>4.0f} S{want['s']:>3.0f} L{want['l']:>3.0f}{want['n']:>8}"
                         f"   dH{got['h'] - want['h']:+5.0f}"
                         f" dS{got['s'] - want['s']:+4.0f}"
                         f" dL{got['l'] - want['l']:+4.0f}")
        print(line)

    print("\nnote: the reference column uses the same filter as the render column, so the")
    print("deltas compare like with like. The handoff's fixed-box targets are not used.")


if __name__ == "__main__":
    main()
