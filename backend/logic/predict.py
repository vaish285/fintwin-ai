def predict_run_out(budget, spent, days_passed):
    if days_passed == 0:
        return "Not enough data"

    daily_spend = spent / days_passed
    if daily_spend == 0:
        return "You’re saving well 😎"

    days_left = budget / daily_spend
    return f"At this rate, budget ends in {int(days_left)} days 💀"


def safe_spending(budget, spent, total_days=30, days_passed=1):
    remaining = budget - spent
    days_left = total_days - days_passed

    if days_left <= 0:
        return 0

    return round(remaining / days_left, 2)


def yearly_projection(monthly_saving):
    return monthly_saving * 12