def future_regret(amount):
    future = amount * (1 + 0.08/12) ** 6
    return f"₹{amount} could become ₹{round(future)} in 6 months 💀"