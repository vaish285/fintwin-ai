def suggest(amount, category):
    if category == "food":
        return f"Cook at home → save ₹{amount-50}"
    elif category == "coffee":
        return f"Make coffee at home → save ₹{amount-100}"
    return "Try reducing unnecessary spending"