from datetime import date


def compute_priority(outbound) -> tuple[int, str]:
    value = float(outbound.pitch_value or 0)
    value_score = 30 if value >= 100000 else 20 if value >= 50000 else 10 if value >= 20000 else 5

    if outbound.submission_date:
        days_left = (outbound.submission_date - date.today()).days
        deadline_score = 30 if days_left <= 7 else 20 if days_left <= 14 else 10 if days_left <= 30 else 5
    else:
        deadline_score = 5

    effort_score = (6 - (outbound.effort_score or 3)) * 4
    strategic_score = (outbound.strategic_score or 3) * 5
    reputation_score = (outbound.reputation_score or 3) * 3
    gut_score = (outbound.gut_score or 3) * 4

    total = value_score + deadline_score + effort_score + strategic_score + reputation_score + gut_score
    level = "High" if total >= 70 else "Medium" if total >= 45 else "Low"
    return int(total), level

