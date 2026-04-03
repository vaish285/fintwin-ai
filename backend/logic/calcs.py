def calculate_summary(budget, expenses):
    total_spent = sum(e['amount'] for e in expenses)
    remaining = budget - total_spent

    return {
        "spent": total_spent,
        "remaining": remaining,
        "percent_used": round((total_spent / budget) * 100, 2)
    }