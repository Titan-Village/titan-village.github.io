#!/usr/bin/env python3
"""
Verification kernel for The Margin Ledger — Issue 02: The Keel & Plumb Plate.
Locks hydrostatics, keel-ballast righting moment, wind heeling equilibrium,
and metacentric height (GM) anchor constants before embedding into HTML/JS.
"""
import math
import json
import unittest

G = 9.80665  # m/s^2


def keel_equilibrium(
    ballast_kg: float,
    keel_depth_m: float,
    wind_force_n: float,
    sail_ce_m: float,
    hull_mass_kg: float = 1800.0,
    hull_cg_m: float = 0.35,
    kb_m: float = -0.28,
    bm_m: float = 1.45,
) -> dict:
    """
    Compute static heel equilibrium & metacentric stability for a ballasted keelboat.
    Vertical datum z = 0 at waterline (upward positive; keel bulb at -keel_depth_m).
    """
    total_mass = hull_mass_kg + ballast_kg
    # Combined vertical center of gravity (z_cg, positive above waterline)
    z_cg = (hull_mass_kg * hull_cg_m + ballast_kg * (-keel_depth_m)) / total_mass
    # Metacentric height GM = z_M - z_CG, where z_M = KB + BM
    z_m = kb_m + bm_m
    gm = z_m - z_cg

    # Restoring torque coefficient (N*m per rad at sin(theta)):
    # M_righting(theta) = total_mass * G * GM * sin(theta)
    # Wind heeling torque (N*m): M_heeling(theta) = F_wind * h_sail * cos^2(theta)
    # Use classic linear-cosine wind model M_heeling = F_wind * h_sail * cos(theta)
    # so tan(theta_eq) = (F_wind * h_sail) / (total_mass * G * GM) -> closed-form!
    m_wind_max = wind_force_n * sail_ce_m
    m_right_coeff = total_mass * G * max(gm, 1e-6)

    if gm <= 0:
        theta_deg = 90.0
        stable = False
    else:
        theta_rad = math.atan(m_wind_max / m_right_coeff)
        theta_deg = math.degrees(theta_rad)
        stable = True

    # Righting arm GZ at equilibrium and at 30 deg benchmark
    gz_eq = gm * math.sin(math.radians(theta_deg))
    gz_30 = gm * math.sin(math.radians(30.0))
    rm_eq_knm = (total_mass * G * gz_eq) / 1000.0
    hm_eq_knm = (m_wind_max * math.cos(math.radians(theta_deg))) / 1000.0
    # Margin to 60 deg knockdown threshold
    knockdown_margin_deg = max(0.0, 60.0 - theta_deg)

    return {
        "total_mass_kg": round(total_mass, 1),
        "z_cg_m": round(z_cg, 4),
        "z_m_m": round(z_m, 4),
        "gm_m": round(gm, 4),
        "theta_eq_deg": round(theta_deg, 2),
        "gz_eq_m": round(gz_eq, 4),
        "gz_30_m": round(gz_30, 4),
        "rm_eq_knm": round(rm_eq_knm, 3),
        "hm_eq_knm": round(hm_eq_knm, 3),
        "knockdown_margin_deg": round(knockdown_margin_deg, 2),
        "stable": stable,
    }


class TestKeelPlateMath(unittest.TestCase):
    def test_nominal_harbour_breeze(self):
        r = keel_equilibrium(ballast_kg=950.0, keel_depth_m=1.65, wind_force_n=1400.0, sail_ce_m=4.8)
        self.assertTrue(r["stable"])
        self.assertAlmostEqual(r["rm_eq_knm"], r["hm_eq_knm"], places=2)
        self.assertGreater(r["gm_m"], 1.3)
        self.assertLess(r["theta_eq_deg"], 15.0)

    def test_gale_load_heels_steeper_but_holds(self):
        calm = keel_equilibrium(950.0, 1.65, 1400.0, 4.8)
        gale = keel_equilibrium(950.0, 1.65, 4800.0, 4.8)
        self.assertGreater(gale["theta_eq_deg"], calm["theta_eq_deg"])
        self.assertAlmostEqual(gale["rm_eq_knm"], gale["hm_eq_knm"], places=2)
        self.assertLess(gale["theta_eq_deg"], 45.0)

    def test_deeper_keel_increases_gm_and_reduces_heel(self):
        shallow = keel_equilibrium(950.0, 0.90, 3200.0, 4.8)
        deep = keel_equilibrium(950.0, 1.90, 3200.0, 4.8)
        self.assertGreater(deep["gm_m"], shallow["gm_m"])
        self.assertLess(deep["theta_eq_deg"], shallow["theta_eq_deg"])

    def test_zero_wind_is_zero_heel(self):
        r = keel_equilibrium(950.0, 1.65, 0.0, 4.8)
        self.assertEqual(r["theta_eq_deg"], 0.0)
        self.assertEqual(r["knockdown_margin_deg"], 60.0)

    def test_top_heavy_unballasted_capsizes(self):
        r = keel_equilibrium(ballast_kg=0.0, keel_depth_m=0.0, wind_force_n=1000.0, sail_ce_m=4.8, hull_cg_m=1.40)
        self.assertFalse(r["stable"])
        self.assertLess(r["gm_m"], 0.0)
        self.assertEqual(r["theta_eq_deg"], 90.0)


if __name__ == "__main__":
    anchors = {
        "harbour_breeze": keel_equilibrium(950.0, 1.65, 1400.0, 4.8),
        "fresh_beam_reach": keel_equilibrium(950.0, 1.65, 3200.0, 4.8),
        "gale_gust": keel_equilibrium(950.0, 1.65, 4800.0, 4.8),
        "shallow_keel_warn": keel_equilibrium(500.0, 0.85, 3200.0, 4.8),
    }
    print("VERIFIED_ANCHORS=" + json.dumps(anchors, indent=2))
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestKeelPlateMath)
    res = unittest.TextTestRunner(verbosity=2).run(suite)
    raise SystemExit(0 if res.wasSuccessful() else 1)
