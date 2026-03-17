from datetime import date

from dateutil.relativedelta import relativedelta


def month_range(start: date, end: date):
    """Yields (year, month) tuples between start and end inclusive."""
    cur = start.replace(day=1)
    end = end.replace(day=1)
    while cur <= end:
        yield cur.year, cur.month
        cur += relativedelta(months=1)


def compute_monthly_projection(revenue_pitches: list, prob_filter: int = 0) -> dict:
    """
    Returns dict keyed by (year, month) -> weighted revenue.
    prob_filter: minimum probability to include (0 = all).
    """
    totals: dict[tuple[int, int], float] = {}
    for p in revenue_pitches:
        if not p.start_month or not p.end_month:
            continue
        if (p.probability or 0) < prob_filter:
            continue

        months = list(month_range(p.start_month, p.end_month))
        if not months:
            continue

        monthly_raw = float(p.pitch_value or 0) / len(months)
        monthly_weighted = monthly_raw * ((p.probability or 0) / 100)

        for ym in months:
            totals[ym] = totals.get(ym, 0) + monthly_weighted

    return totals


def compute_insights(revenue_pitches: list, outbounds: list) -> dict:
    proj_all = compute_monthly_projection(revenue_pitches, 0)
    cur_year = date.today().year

    annual_weighted = sum(v for (y, _), v in proj_all.items() if y == cur_year)

    # "Best case": treat all included pitches as 100% (simplified).
    annual_bestcase = sum(
        float(p.pitch_value or 0)
        for p in revenue_pitches
        if p.start_month
        and p.start_month.year <= cur_year
        and p.end_month
        and p.end_month.year >= cur_year
    )

    monthly_vals = {m: proj_all.get((cur_year, m), 0.0) for m in range(1, 13)}
    peak_month = max(monthly_vals, key=monthly_vals.get, default=None)
    dry_months = [m for m, v in monthly_vals.items() if v < 20000]

    won = [o for o in outbounds if o.status == "Won"]
    lost = [o for o in outbounds if o.status == "Lost"]
    win_rate = len(won) / (len(won) + len(lost)) * 100 if (won or lost) else 0
    avg_deal = sum(float(o.pitch_value or 0) for o in won) / len(won) if won else 0

    profitability = []
    for p in revenue_pitches:
        if p.pitch_value and p.cost_estimate:
            margin = (float(p.pitch_value) - float(p.cost_estimate)) / float(p.pitch_value) * 100
            profitability.append({"name": p.name, "client": p.client, "margin_pct": round(margin, 1)})

    return {
        "annual_weighted": round(annual_weighted, 2),
        "annual_best_case": round(annual_bestcase, 2),
        "avg_monthly": round(annual_weighted / 12, 2),
        "peak_month": peak_month,
        "dry_months": dry_months,
        "win_rate_pct": round(win_rate, 1),
        "avg_deal_size": round(avg_deal, 2),
        "profitability": profitability,
    }

