"""Generate the synthetic teaching datasets used by the course.

The data are synthetic (simulated) but built to behave like real business data,
so results are reproducible and safe to share. Re-run after changing a recipe:

    python tools/generate_datasets.py
"""
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def marketing_spend(seed: int = 7) -> pd.DataFrame:
    """Weekly sales and media spend for a 4-region retail chain (3 years)."""
    rng = np.random.default_rng(seed)
    weeks = pd.date_range("2023-01-02", periods=156, freq="W-MON")
    regions = {"North": 40, "South": 0, "East": 25, "West": 60}
    rows = []
    for region, base in regions.items():
        for i, wk in enumerate(weeks):
            season = 12 * np.sin(2 * np.pi * (wk.dayofyear / 365.25 - 0.2))
            holiday = int(wk.month == 12 or (wk.month == 11 and wk.day >= 20))
            promo = int(rng.random() < 0.18)
            tv = round(float(np.clip(rng.normal(50, 15), 5, 100)), 1)
            social = round(float(np.clip(rng.normal(20, 8), 0, 50)), 1)
            search = round(float(np.clip(rng.normal(18, 5), 2, 35)), 1)
            price = round(float(np.clip(rng.normal(1.0, 0.05), 0.85, 1.15)), 3)
            sales = (
                250 + base + season
                + 1.1 * tv + 2.4 * social + 3.5 * search
                - 180 * (price - 1)
                + 45 * holiday + 28 * promo
                + 0.15 * i  # slow growth trend
                + rng.normal(0, 18)
            )
            rows.append({
                "week_start": wk.date().isoformat(),
                "region": region,
                "tv_spend_k": tv,
                "social_spend_k": social,
                "search_spend_k": search,
                "price_index": price,
                "promo_week": promo,
                "holiday_week": holiday,
                "sales_k": round(float(sales), 1),
            })
    return pd.DataFrame(rows)


def telecom_churn(n: int = 3000, seed: int = 11) -> pd.DataFrame:
    """Customer records for a subscription telecom provider with a churn flag."""
    rng = np.random.default_rng(seed)
    contract = rng.choice(["Month-to-month", "One year", "Two year"], n, p=[0.55, 0.25, 0.20])
    internet = rng.choice(["Fiber", "DSL", "None"], n, p=[0.45, 0.35, 0.20])
    payment = rng.choice(["Card (auto)", "Bank transfer (auto)", "Electronic check", "Mailed check"],
                         n, p=[0.25, 0.22, 0.33, 0.20])
    senior = (rng.random(n) < 0.16).astype(int)
    paperless = (rng.random(n) < 0.6).astype(int)
    tenure_scale = np.select([contract == "Month-to-month", contract == "One year"], [14, 32], 48)
    tenure = np.clip(np.round(rng.exponential(tenure_scale)), 1, 72).astype(int)
    base_charge = np.select([internet == "Fiber", internet == "DSL"], [80, 55], 25)
    monthly = np.round(np.clip(base_charge + rng.normal(0, 12, n), 18, 120), 2)
    support_calls = rng.poisson(np.where(internet == "Fiber", 1.8, 1.0))

    logit = (
        -1.9
        + np.select([contract == "Month-to-month", contract == "One year"], [1.6, 0.3], -0.9)
        - 0.035 * tenure
        + 0.018 * (monthly - 60)
        + 0.32 * support_calls
        + 0.45 * (payment == "Electronic check")
        + 0.35 * senior
        + 0.20 * paperless
        + 0.30 * (internet == "Fiber")
    )
    churned = (rng.random(n) < 1 / (1 + np.exp(-logit))).astype(int)
    return pd.DataFrame({
        "customer_id": [f"C{100000 + i}" for i in range(n)],
        "tenure_months": tenure,
        "contract": contract,
        "internet_service": internet,
        "monthly_charges": monthly,
        "support_calls_90d": support_calls,
        "payment_method": payment,
        "paperless_billing": paperless,
        "senior_citizen": senior,
        "churned": churned,
    })


GENRES = ["Unknown", "Action", "Adventure", "Animation", "Childrens", "Comedy", "Crime", "Documentary",
          "Drama", "Fantasy", "FilmNoir", "Horror", "Musical", "Mystery", "Romance", "SciFi",
          "Thriller", "War", "Western"]


def movie_catalogue(n: int = 1660, seed: int = 23) -> pd.DataFrame:
    """A streaming catalogue with genre flags, shaped like the MovieLens 100K item file
    (which may not be redistributed) but with invented titles."""
    rng = np.random.default_rng(seed)
    # (share of catalogue, {genre: probability})
    archetypes = [
        (0.24, {"Drama": 0.98, "Romance": 0.15, "War": 0.06}),
        (0.17, {"Comedy": 0.98, "Romance": 0.12, "Drama": 0.08}),
        (0.09, {"Comedy": 0.9, "Romance": 0.95, "Drama": 0.3}),
        (0.10, {"Action": 0.95, "Thriller": 0.6, "Adventure": 0.3, "Crime": 0.2}),
        (0.06, {"Action": 0.8, "SciFi": 0.9, "Adventure": 0.6, "Thriller": 0.2}),
        (0.09, {"Thriller": 0.85, "Crime": 0.6, "Drama": 0.5, "Mystery": 0.3, "FilmNoir": 0.08}),
        (0.06, {"Horror": 0.97, "Thriller": 0.4, "SciFi": 0.15}),
        (0.06, {"Childrens": 0.95, "Animation": 0.45, "Comedy": 0.4, "Musical": 0.25, "Fantasy": 0.2, "Adventure": 0.2}),
        (0.04, {"Documentary": 0.97}),
        (0.03, {"War": 0.9, "Drama": 0.8, "Action": 0.3}),
        (0.02, {"Western": 0.97, "Action": 0.2}),
        (0.04, {"Drama": 0.5, "Musical": 0.4, "Romance": 0.3, "Fantasy": 0.2, "Mystery": 0.2}),
    ]
    shares = np.array([a[0] for a in archetypes]); shares /= shares.sum()
    adj = ["Silent", "Last", "Golden", "Broken", "Hidden", "Midnight", "Lost", "Crimson", "Wild", "Electric",
           "Quiet", "Distant", "Burning", "Frozen", "Little", "Secret", "Lucky", "Dark", "Final", "Brave"]
    noun = ["Harbor", "Road", "Summer", "Witness", "Garden", "Frontier", "Signal", "Promise", "Kingdom", "River",
            "Detective", "Orchard", "Station", "Planet", "Wedding", "Heist", "Island", "Letter", "Storm", "Dancer"]
    rows, seen = [], set()
    while len(rows) < n:
        a = archetypes[rng.choice(len(archetypes), p=shares)][1]
        flags = {g: int(rng.random() < a.get(g, 0.01)) for g in GENRES[1:]}
        if not any(flags.values()):
            flags["Drama"] = 1
        title = f"The {rng.choice(adj)} {rng.choice(noun)}" if rng.random() < 0.5 else f"{rng.choice(adj)} {rng.choice(noun)}"
        year = int(np.clip(rng.normal(1990, 9), 1930, 1998))
        if (title, year) in seen:
            continue
        seen.add((title, year))
        rows.append({"Title": f"{title} ({year})", "Unknown": 0, **flags})
    df = pd.DataFrame(rows)[["Title"] + GENRES]
    # Like the real file, a few titles appear twice (students learn to remove duplicates).
    dupes = df.sample(18, random_state=seed)
    return pd.concat([df, dupes]).sample(frac=1, random_state=seed).reset_index(drop=True)


DATASETS = {
    "marketing_spend.csv": marketing_spend,
    "telecom_churn.csv": telecom_churn,
    "movie_catalogue.csv": movie_catalogue,
}


def main() -> None:
    DATA.mkdir(exist_ok=True)
    for name, fn in DATASETS.items():
        df = fn()
        df.to_csv(DATA / name, index=False)
        print(f"{name}: {len(df)} rows x {df.shape[1]} cols")


if __name__ == "__main__":
    main()
