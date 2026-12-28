#!/usr/bin/env python3
"""Pure print-metrology verification kernel for Margin Ledger Issue 04:
The Colophon & Type Specimen (risograph screen-angle moire, 3-ink multiplicative
overprint contrast, and ink-trap registration clearance).

Zero external dependencies; zero personal data.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, Tuple

PAPER_HEX = "#F6F1E6"
INKS: Dict[str, str] = {
    "navy": "#1A2B3C",
    "teal": "#175C5C",
    "vermilion": "#A63324",
}


@dataclass(frozen=True)
class PressPreset:
    key: str
    label: str
    lpi: float                 # Halftone screen frequency (lines per inch)
    angle_a_deg: float         # Primary drum screen angle (degrees)
    angle_b_deg: float         # Secondary drum screen angle (degrees)
    ink_trap_mm: float         # Choke/spread trap allowance (mm)
    press_slip_mm: float       # Mechanical drum registration slip (mm)
    ink_a_coverage: float      # Ink A tint coverage [0.0, 1.0]
    ink_b_coverage: float      # Ink B tint coverage [0.0, 1.0]


PRESETS: Dict[str, PressPreset] = {
    "classic_30_rosette": PressPreset(
        key="classic_30_rosette",
        label="Classic 30° Rosette (45 LPI)",
        lpi=45.0,
        angle_a_deg=15.0,
        angle_b_deg=45.0,
        ink_trap_mm=0.35,
        press_slip_mm=0.22,
        ink_a_coverage=0.80,
        ink_b_coverage=0.60,
    ),
    "fine_65lpi_specimen": PressPreset(
        key="fine_65lpi_specimen",
        label="Fine 65 LPI Type Proof",
        lpi=65.0,
        angle_a_deg=15.0,
        angle_b_deg=75.0,
        ink_trap_mm=0.28,
        press_slip_mm=0.14,
        ink_a_coverage=0.90,
        ink_b_coverage=0.45,
    ),
    "narrow_10deg_moire": PressPreset(
        key="narrow_10deg_moire",
        label="Narrow 10° Moire Clash",
        lpi=55.0,
        angle_a_deg=15.0,
        angle_b_deg=25.0,
        ink_trap_mm=0.30,
        press_slip_mm=0.20,
        ink_a_coverage=0.75,
        ink_b_coverage=0.75,
    ),
    "heavy_press_slip": PressPreset(
        key="heavy_press_slip",
        label="Heavy Drum Slip (0.65 mm)",
        lpi=45.0,
        angle_a_deg=15.0,
        angle_b_deg=45.0,
        ink_trap_mm=0.30,
        press_slip_mm=0.65,
        ink_a_coverage=0.85,
        ink_b_coverage=0.70,
    ),
}


def hex_to_rgb(h: str) -> Tuple[int, int, int]:
    s = h.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def rgb_to_hex(rgb: Tuple[int, int, int]) -> str:
    return "#{:02X}{:02X}{:02X}".format(*rgb)


def relative_luminance(rgb: Tuple[int, int, int]) -> float:
    def chan(v: int) -> float:
        c = v / 255.0
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = rgb
    return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b)


def wcag_contrast(hex_a: str, hex_b: str) -> float:
    la = relative_luminance(hex_to_rgb(hex_a))
    lb = relative_luminance(hex_to_rgb(hex_b))
    hi, lo = (la, lb) if la >= lb else (lb, la)
    return (hi + 0.05) / (lo + 0.05)


def blend_overprint_hex(
    paper_hex: str,
    ink_a_hex: str,
    cov_a: float,
    ink_b_hex: str,
    cov_b: float,
) -> str:
    """Multiplicative risograph soy-ink overprint on cream paper stock."""
    pr, pg, pb = [c / 255.0 for c in hex_to_rgb(paper_hex)]
    ar, ag, ab = [c / 255.0 for c in hex_to_rgb(ink_a_hex)]
    br, bg, bb = [c / 255.0 for c in hex_to_rgb(ink_b_hex)]

    # Tint transmittance on paper: t = (1 - cov) + cov * ink_channel
    ta = (1.0 - cov_a + cov_a * ar, 1.0 - cov_a + cov_a * ag, 1.0 - cov_a + cov_a * ab)
    tb = (1.0 - cov_b + cov_b * br, 1.0 - cov_b + cov_b * bg, 1.0 - cov_b + cov_b * bb)

    out = (
        int(round(max(0.0, min(1.0, pr * ta[0] * tb[0])) * 255.0)),
        int(round(max(0.0, min(1.0, pg * ta[1] * tb[1])) * 255.0)),
        int(round(max(0.0, min(1.0, pb * ta[2] * tb[2])) * 255.0)),
    )
    return rgb_to_hex(out)


def screen_moire_metrics(lpi: float, angle_a_deg: float, angle_b_deg: float) -> Dict[str, float]:
    """Square halftone grid moire beat period folded to [0°, 45°]."""
    raw_delta = abs(angle_b_deg - angle_a_deg) % 90.0
    eff_delta = min(raw_delta, 90.0 - raw_delta)
    pitch_mm = 25.4 / lpi
    if eff_delta < 1e-6:
        beat_mm = float("inf")
        moire_warn = 1
    else:
        beat_mm = pitch_mm / (2.0 * math.sin(math.radians(eff_delta / 2.0)))
        # Visible coarse moire when beat period exceeds 4x dot pitch (angle < ~14.4°)
        moire_warn = 1 if (beat_mm / pitch_mm) >= 4.0 else 0
    return {
        "eff_delta_deg": eff_delta,
        "dot_pitch_mm": pitch_mm,
        "beat_period_mm": beat_mm,
        "beat_to_pitch_ratio": beat_mm / pitch_mm if math.isfinite(beat_mm) else float("inf"),
        "moire_warn": float(moire_warn),
    }


def trap_clearance_metrics(ink_trap_mm: float, press_slip_mm: float) -> Dict[str, float]:
    """Positive margin means the ink trap absorbs mechanical slip cleanly;
    negative margin exposes a white paper gap ("halo") on the trailing edge."""
    margin_mm = ink_trap_mm - press_slip_mm
    return {
        "trap_margin_mm": margin_mm,
        "halo_warn": 1.0 if margin_mm < 0.0 else 0.0,
    }


def audit_preset(spec: PressPreset) -> Dict[str, object]:
    moire = screen_moire_metrics(spec.lpi, spec.angle_a_deg, spec.angle_b_deg)
    trap = trap_clearance_metrics(spec.ink_trap_mm, spec.press_slip_mm)
    overprint_hex = blend_overprint_hex(
        PAPER_HEX,
        INKS["teal"],
        spec.ink_a_coverage,
        INKS["vermilion"],
        spec.ink_b_coverage,
    )
    contrast_vs_paper = wcag_contrast(overprint_hex, PAPER_HEX)
    return {
        "key": spec.key,
        "label": spec.label,
        "eff_delta_deg": moire["eff_delta_deg"],
        "dot_pitch_mm": moire["dot_pitch_mm"],
        "beat_period_mm": moire["beat_period_mm"],
        "beat_to_pitch_ratio": moire["beat_to_pitch_ratio"],
        "moire_warn": int(moire["moire_warn"]),
        "trap_margin_mm": trap["trap_margin_mm"],
        "halo_warn": int(trap["halo_warn"]),
        "overprint_hex": overprint_hex,
        "overprint_contrast": contrast_vs_paper,
    }


def run_tests() -> None:
    # Test 1: Classic 30° rosette has zero moire warning and positive trap margin
    r1 = audit_preset(PRESETS["classic_30_rosette"])
    assert abs(r1["eff_delta_deg"] - 30.0) < 1e-9
    assert r1["moire_warn"] == 0 and r1["halo_warn"] == 0
    assert r1["overprint_contrast"] >= 4.5, f"Low overprint contrast: {r1['overprint_contrast']}"

    # Test 2: 60° folds symmetrically to 30° on a 90°-periodic square halftone grid
    r2 = audit_preset(PRESETS["fine_65lpi_specimen"])
    assert abs(r2["eff_delta_deg"] - 30.0) < 1e-9
    assert r2["dot_pitch_mm"] < r1["dot_pitch_mm"]
    assert r2["moire_warn"] == 0 and r2["halo_warn"] == 0

    # Test 3: Narrow 10° angle triggers coarse moire warning (beat/pitch > 5.7x)
    r3 = audit_preset(PRESETS["narrow_10deg_moire"])
    assert r3["moire_warn"] == 1
    assert r3["beat_to_pitch_ratio"] > 5.5

    # Test 4: Heavy drum slip (0.65 mm > 0.30 mm trap) triggers white-halo warning
    r4 = audit_preset(PRESETS["heavy_press_slip"])
    assert r4["halo_warn"] == 1
    assert r4["trap_margin_mm"] < -0.30

    # Test 5: Base 3-ink risograph palette WCAG AA/AAA invariants on #F6F1E6
    assert wcag_contrast(INKS["navy"], PAPER_HEX) >= 12.0
    assert wcag_contrast(INKS["teal"], PAPER_HEX) >= 6.5
    assert wcag_contrast(INKS["vermilion"], PAPER_HEX) >= 5.5

    print("ALL 5 COLOPHON & TYPE SPECIMEN METROLOGY TESTS PASS")
    for k, spec in PRESETS.items():
        m = audit_preset(spec)
        print(
            f"  {k:20s} | dTheta={m['eff_delta_deg']:4.1f}deg | "
            f"pitch={m['dot_pitch_mm']:.3f}mm | beat={m['beat_period_mm']:.3f}mm "
            f"({m['beat_to_pitch_ratio']:.2f}x) | trap={m['trap_margin_mm']:+.2f}mm | "
            f"overprint={m['overprint_hex']} ({m['overprint_contrast']:.2f}:1) | "
            f"moire={m['moire_warn']} halo={m['halo_warn']}"
        )


if __name__ == "__main__":
    run_tests()
