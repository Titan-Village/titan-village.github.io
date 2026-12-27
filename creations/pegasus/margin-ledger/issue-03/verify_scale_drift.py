#!/usr/bin/env python3
"""
Issue 03 — The Scale & Drift Folio: Pure Metrology Verification Kernel
Strictly abstract laboratory calibration masses (1000.00 g OIML brass standard).
Zero personal data; deterministic math shared 1:1 with the Issue 03 JS plate.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Tuple


@dataclass(frozen=True)
class PresetSpec:
    key: str
    label: str
    nominal_g: float
    days: int
    true_slope_g_per_day: float
    noise_amp_g: float
    secondary_offset_g: float
    secondary_jitter_g: float
    step_day: int  # 0-based index; -1 means no step
    step_jump_g: float


PRESETS: Dict[str, PresetSpec] = {
    "steady_brass_1kg": PresetSpec(
        key="steady_brass_1kg",
        label="Steady 1 kg Brass Standard",
        nominal_g=1000.00,
        days=28,
        true_slope_g_per_day=-0.002,
        noise_amp_g=0.12,
        secondary_offset_g=-0.35,
        secondary_jitter_g=0.04,
        step_day=-1,
        step_jump_g=0.0,
    ),
    "slow_creep_1kg": PresetSpec(
        key="slow_creep_1kg",
        label="Load-Cell Strain Creep",
        nominal_g=1000.00,
        days=28,
        true_slope_g_per_day=-0.028,
        noise_amp_g=0.22,
        secondary_offset_g=-0.42,
        secondary_jitter_g=0.06,
        step_day=-1,
        step_jump_g=0.0,
    ),
    "humid_noisy_bench": PresetSpec(
        key="humid_noisy_bench",
        label="High-Humidity Noisy Bench",
        nominal_g=1000.00,
        days=28,
        true_slope_g_per_day=0.006,
        noise_amp_g=0.68,
        secondary_offset_g=0.28,
        secondary_jitter_g=0.11,
        step_day=-1,
        step_jump_g=0.0,
    ),
    "step_bump_warning": PresetSpec(
        key="step_bump_warning",
        label="Day-15 Tare Step Bump",
        nominal_g=1000.00,
        days=28,
        true_slope_g_per_day=0.000,
        noise_amp_g=0.14,
        secondary_offset_g=-0.30,
        secondary_jitter_g=0.05,
        step_day=14,
        step_jump_g=0.95,
    ),
}


def deterministic_wave(day_idx: int, phase_shift: float = 0.0) -> float:
    """
    Deterministic, zero-PRNG multi-harmonic laboratory noise in [-1, 1]
    so Python and browser JS produce identical series bit-for-bit.
    """
    d = float(day_idx)
    raw = (
        0.55 * math.sin(1.73 * d + 0.41 + phase_shift)
        + 0.30 * math.cos(2.89 * d + 1.17 + phase_shift)
        + 0.15 * math.sin(4.11 * d + 2.33 + phase_shift)
    )
    return raw


def generate_series(spec: PresetSpec) -> Tuple[List[float], List[float]]:
    """Return (primary_balance_g, secondary_balance_g) of length spec.days."""
    primary: List[float] = []
    secondary: List[float] = []
    for d in range(spec.days):
        step = spec.step_jump_g if (spec.step_day >= 0 and d >= spec.step_day) else 0.0
        p_val = (
            spec.nominal_g
            + spec.true_slope_g_per_day * d
            + step
            + spec.noise_amp_g * deterministic_wave(d, 0.0)
        )
        s_val = (
            p_val
            + spec.secondary_offset_g
            + spec.secondary_jitter_g * deterministic_wave(d, 1.9)
        )
        primary.append(round(p_val, 4))
        secondary.append(round(s_val, 4))
    return primary, secondary


def trailing_rolling_mean(values: List[float], window: int = 7) -> List[float]:
    """Causal trailing rolling mean (uses available prefix for d < window - 1)."""
    out: List[float] = []
    for i in range(len(values)):
        start = max(0, i - window + 1)
        chunk = values[start : i + 1]
        out.append(sum(chunk) / len(chunk))
    return out


def ols_linear_fit(values: List[float]) -> Dict[str, float]:
    """Ordinary least squares y = intercept + slope * d for d = 0..N-1."""
    n = len(values)
    if n < 2:
        raise ValueError("Need at least 2 observations for OLS fit")
    mean_x = (n - 1) / 2.0
    mean_y = sum(values) / n
    s_xx = sum((i - mean_x) ** 2 for i in range(n))
    s_xy = sum((i - mean_x) * (values[i] - mean_y) for i in range(n))
    slope = s_xy / s_xx
    intercept = mean_y - slope * mean_x
    residuals = [values[i] - (intercept + slope * i) for i in range(n)]
    rmse = math.sqrt(sum(r * r for r in residuals) / n)
    span_drift = slope * (n - 1)
    snr = abs(span_drift) / rmse if rmse > 1e-12 else float("inf")
    return {
        "slope_g_per_day": slope,
        "intercept_g": intercept,
        "rmse_g": rmse,
        "span_drift_g": span_drift,
        "snr": snr,
    }


def sample_std(values: List[float]) -> float:
    n = len(values)
    if n < 2:
        return 0.0
    mean_v = sum(values) / n
    return math.sqrt(sum((v - mean_v) ** 2 for v in values) / (n - 1))


def dual_instrument_calibration(
    primary: List[float], secondary: List[float]
) -> Dict[str, float]:
    """Compute systematic offset (secondary - primary) and spread."""
    if len(primary) != len(secondary) or not primary:
        raise ValueError("Mismatched or empty dual-instrument series")
    deltas = [s - p for p, s in zip(primary, secondary)]
    mean_offset = sum(deltas) / len(deltas)
    offset_std = sample_std(deltas)
    max_abs_dev = max(abs(d - mean_offset) for d in deltas)
    return {
        "mean_offset_g": mean_offset,
        "offset_std_g": offset_std,
        "max_abs_dev_g": max_abs_dev,
    }


def detect_step_discontinuity(values: List[float]) -> Dict[str, float]:
    """
    Compare global linear OLS RMSE against best 2-segment constant-mean split
    (min segment length 5) to flag sudden tare/zero shifts.
    """
    n = len(values)
    global_rmse = ols_linear_fit(values)["rmse_g"]
    best_split = -1
    best_piecewise_rmse = float("inf")
    best_jump = 0.0
    for k in range(5, n - 4):
        left = values[:k]
        right = values[k:]
        m_l = sum(left) / len(left)
        m_r = sum(right) / len(right)
        sse = sum((x - m_l) ** 2 for x in left) + sum((x - m_r) ** 2 for x in right)
        pw_rmse = math.sqrt(sse / n)
        if pw_rmse < best_piecewise_rmse:
            best_piecewise_rmse = pw_rmse
            best_split = k
            best_jump = m_r - m_l
    rmse_ratio = (
        global_rmse / best_piecewise_rmse if best_piecewise_rmse > 1e-12 else 1.0
    )
    return {
        "best_split_day": float(best_split),
        "estimated_jump_g": best_jump,
        "piecewise_rmse_g": best_piecewise_rmse,
        "global_to_piecewise_ratio": rmse_ratio,
        "step_warning": 1.0 if (rmse_ratio >= 1.85 and abs(best_jump) >= 0.50) else 0.0,
    }


def audit_preset(spec: PresetSpec) -> Dict[str, float]:
    primary, secondary = generate_series(spec)
    rolling = trailing_rolling_mean(primary, window=7)
    ols = ols_linear_fit(primary)
    cal = dual_instrument_calibration(primary, secondary)
    step = detect_step_discontinuity(primary)

    # Detrended noise reduction ratio (raw residuals vs rolling-mean residuals)
    raw_res = [primary[i] - (ols["intercept_g"] + ols["slope_g_per_day"] * i) for i in range(spec.days)]
    roll_res = [rolling[i] - (ols["intercept_g"] + ols["slope_g_per_day"] * i) for i in range(spec.days)]
    # Evaluate NRR on settled window (days 6..N-1) where full 7-day filter is active
    raw_std_settled = sample_std(raw_res[6:])
    roll_std_settled = sample_std(roll_res[6:])
    nrr = 1.0 - (roll_std_settled / raw_std_settled) if raw_std_settled > 1e-12 else 0.0

    return {
        "mean_primary_g": sum(primary) / len(primary),
        "end_rolling7_g": rolling[-1],
        "slope_g_per_day": ols["slope_g_per_day"],
        "span_drift_g": ols["span_drift_g"],
        "rmse_g": ols["rmse_g"],
        "snr": ols["snr"],
        "mean_offset_g": cal["mean_offset_g"],
        "offset_std_g": cal["offset_std_g"],
        "noise_reduction_pct": nrr * 100.0,
        "step_warning": step["step_warning"],
        "best_split_day": step["best_split_day"],
        "estimated_jump_g": step["estimated_jump_g"],
        "global_to_piecewise_ratio": step["global_to_piecewise_ratio"],
    }


def run_tests() -> None:
    # Test 1: Exact zero-noise analytical identity
    ramp = [1000.0 + 0.05 * d for d in range(28)]
    sec = [v - 0.40 for v in ramp]
    fit = ols_linear_fit(ramp)
    cal = dual_instrument_calibration(ramp, sec)
    assert abs(fit["slope_g_per_day"] - 0.05) < 1e-12
    assert abs(fit["intercept_g"] - 1000.0) < 1e-12
    assert fit["rmse_g"] < 1e-12
    assert abs(cal["mean_offset_g"] - (-0.40)) < 1e-12
    assert cal["offset_std_g"] < 1e-12
    print("PASS [1/5] Exact zero-noise OLS & dual-instrument calibration identity")

    # Test 2: Causal 7-day rolling-mean step lag check
    step_seq = [0.0] * 10 + [1.0] * 10
    r7 = trailing_rolling_mean(step_seq, window=7)
    assert abs(r7[9] - 0.0) < 1e-12
    assert abs(r7[10] - 1.0 / 7.0) < 1e-12
    assert abs(r7[13] - 4.0 / 7.0) < 1e-12
    assert abs(r7[16] - 1.0) < 1e-12
    print("PASS [2/5] Causal 7-day rolling-mean step response & lag verified")

    # Test 3: Dual-instrument systematic offset recovery across all 4 presets
    for key, spec in PRESETS.items():
        res = audit_preset(spec)
        err = abs(res["mean_offset_g"] - spec.secondary_offset_g)
        assert err < 0.03, f"{key}: offset error {err:.4f} g too large"
    print("PASS [3/5] Dual-instrument offset recovery within 0.03 g on all 4 presets")

    # Test 4: Noise suppression & SNR separation (slow_creep vs humid_noisy)
    creep = audit_preset(PRESETS["slow_creep_1kg"])
    noisy = audit_preset(PRESETS["humid_noisy_bench"])
    assert noisy["noise_reduction_pct"] > 50.0, f"NRR too low: {noisy['noise_reduction_pct']}"
    assert creep["noise_reduction_pct"] > 45.0, f"NRR too low: {creep['noise_reduction_pct']}"
    assert creep["snr"] > 4.0 and noisy["snr"] < 1.0
    print("PASS [4/5] 7-day filter noise reduction (>50%) and SNR separation verified")

    # Test 5: Step-bump honest-residual detector fires ONLY on step_bump_warning
    for key, spec in PRESETS.items():
        res = audit_preset(spec)
        if key == "step_bump_warning":
            assert res["step_warning"] == 1.0
            assert int(res["best_split_day"]) == 14
            assert abs(res["estimated_jump_g"] - 0.95) < 0.06
        else:
            assert res["step_warning"] == 0.0, f"False step warning on {key}"
    print("PASS [5/5] Step-discontinuity detector fires exclusively on Day-15 tare bump")


if __name__ == "__main__":
    run_tests()
    print("\n--- LOCKED ISSUE 03 ANCHOR METRICS (N=28 days, 1000.00 g OIML standard) ---")
    for key, spec in PRESETS.items():
        m = audit_preset(spec)
        print(
            f"{key:18s} | slope={m['slope_g_per_day']:+.4f} g/d | "
            f"drift={m['span_drift_g']:+.3f} g | rmse={m['rmse_g']:.3f} g | "
            f"SNR={m['snr']:.2f} | offset={m['mean_offset_g']:+.3f}±{m['offset_std_g']:.3f} g | "
            f"NRR={m['noise_reduction_pct']:.1f}% | step_warn={int(m['step_warning'])}"
        )
