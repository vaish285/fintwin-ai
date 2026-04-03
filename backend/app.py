from flask import Flask, request, jsonify
from flask_cors import CORS, cross_origin

app = Flask(__name__)
CORS(app)

# ===== DATA =====
budget = 3000
expenses = []

# 🔥 NEW: CATEGORY BUDGET SYSTEM
budget_data = {
    "total": 3000,
    "categories": {}
}

# ===== LOGIC =====
def calculate_summary():
    spent = sum(e['amount'] for e in expenses)
    remaining = budget - spent
    percent = round((spent / budget) * 100, 2) if budget else 0
    return spent, remaining, percent


def safe_spending(remaining, days_left=25):
    return round(remaining / days_left, 2) if days_left else 0


def predict_run_out(spent):
    if spent == 0:
        return "You’re saving well 😎"
    daily = spent / 5
    days_left = budget / daily if daily else 0
    return f"Money ends in {int(days_left)} days 💀"


import random

def check_category_match(name, category):
    name_low = name.lower()
    mapping = {
        "Food": ["pizza", "burger", "starbucks", "mcdonalds", "zomato", "swiggy", "dinner", "lunch", "apple", "cafe", "restaurant"],
        "Travel": ["uber", "ola", "petrol", "fuel", "bus", "train", "flight", "taxi", "rapido", "auto", "metro"],
        "Shopping": ["amazon", "flipkart", "clothes", "shoes", "zara", "h&m", "myntra", "mall"],
        "Bills": ["rent", "electricity", "water", "internet", "wifi", "bill", "invoice", "recharge"],
        "Entertainment": ["netflix", "prime", "movie", "cinema", "club", "game", "ps5", "pubg"],
        "Love": ["date", "gift", "gf", "bf", "flowers", "valentine"],
        "Hospital": ["doctor", "medicine", "pharmacy", "medical", "clinic", "surgery", "blood"]
    }
    
    # Check if the name appears in a DIFFERENT category's high-confidence list
    for cat, keywords in mapping.items():
        if cat != category and any(kw in name_low for kw in keywords):
            return False # Mismatch detected
    return True

# ====================================================================
# ROAST ENGINE — brutal, funny, category-specific, context-aware
# ====================================================================
def ai_response(remaining, amount, category, exp_name=""):
    # ── RULE: BELOW 100 ─────────────────────────────────────────────
    if amount < 100:
        return f"🔥 [Minor Expense] ₹{amount} logged. Petty cash is a slow leak, but I won't waste my CPU roasting you for this. Keep it below 100 if you must."

    target = f"'{exp_name}'" if exp_name else "this thing"
    lower_name = exp_name.lower()
    
    # ── CATEGORY MATCH CHECK ALERT ──────────────────────────────────
    matching = check_category_match(exp_name, category)
    match_warning = "" if matching else " ⚠️ Check once the name! This category seems unusual for this expense. "

    emergency_words = ["emergency", "urgent", "doctor", "hospital", "medical", "clinic", "surgery", "accident"]
    is_emergency = any(w in lower_name for w in emergency_words) or category == "Hospital"

    soft_words = ["mom", "dad", "mother", "father", "parents", "brother", "sister", "friend", "friends",
                  "gf", "bf", "gift", "family", "fam", "wife", "husband"]
    is_soft = any(w in lower_name for w in soft_words)

    if is_emergency:
        msg = f"Emergencies happen — health > budget. ₹{amount} spent on {target}. We'll recover. Take care of yourself first."
        prefix = "💙" if remaining >= 0 else "⚠️ Over budget, but"
        return f"{prefix} {msg}"

    if is_soft:
        base = random.choice([
            f"Spending ₹{amount} on {target}? Sweet. But love doesn't fix a broken budget.",
            f"Nice gesture dropping ₹{amount} on {target}. You're generous — maybe TOO generous.",
            f"₹{amount} on {target}. I respect the heart, but your savings account is crying."
        ])
    else:
        cat_roasts = {
            "Food": [
                f"₹{amount} on {target}? Bro, you could literally cook for a week with that.",
                f"Another food expense. At this rate, your kitchen is just a storage room.",
                f"You didn't buy food. You bought the experience of being broke faster.",
                f"₹{amount} at {target}. Your fridge is jealous — and so is your wallet.",
                f"This is your {target} era. A very expensive, very avoidable era.",
            ],
            "Entertainment": [
                f"₹{amount} on {target}? You're literally paying to ignore your budget.",
                f"So we burning cash on {target} now? Must be nice. Your savings don't think so.",
                f"Entertainment is great until future you is eating instant noodles at 40. Enjoy {target}.",
                f"₹{amount} on {target}. I hope it was 10/10 because you'll remember this when you're broke.",
                f"Your dopamine is thriving. Your bank account is not. {target} — worth it?",
            ],
            "Travel": [
                f"₹{amount} on {target}? Walking exists. Just saying.",
                f"You Ubered/traveled ₹{amount} away. Your feet work fine, future you is furious.",
                f"That ₹{amount} travel expense for {target} better have been absolutely necessary.",
                f"We're not saying don't travel. We're saying ₹{amount} is a lot for {target}.",
                f"Every time you book {target}, future you ages 10 years from financial stress.",
            ],
            "Shopping": [
                f"Oh wow, ₹{amount} on {target}. Classic. Absolutely classic.",
                f"Shopping again? {target} didn't fill the void. It never does. But your cart did.",
                f"₹{amount} on {target}. That's not retail therapy, that's financial self-harm.",
                f"You traded ₹{amount} of your future for {target} sitting in your house forever.",
                f"Impulse bought {target} for ₹{amount}? Cool. Your emergency fund thinks otherwise.",
            ],
            "Bills": [
                f"₹{amount} for {target}. Necessary evil. At least you're adulting.",
                f"Bills hit different when you actually track them. ₹{amount} for {target} — ouch.",
                f"Paying ₹{amount} on {target}. This is why we budget. You're doing the right thing.",
            ],
            "Love": [
                f"₹{amount} on {target}? Love is beautiful. Going broke for it is not.",
                f"Romantic expenses (₹{amount} on {target}) are cute, until the savings account ghosts you.",
                f"You dropped ₹{amount} on {target}. I hope they're worth every rupee. They better be.",
                f"Future you hopes that ₹{amount} on {target} was a very good investment. Make it count.",
            ],
            "Hospital": [
                f"Health first. ₹{amount} on {target} is non-negotiable. Take care, get well soon.",
                f"Medical expenses hurt twice — physically and financially. ₹{amount} noted. Heal fast.",
            ],
            "Other": [
                f"₹{amount} on {target}? Mysterious. Suspicious. Noted.",
                f"'Other' category spending is where budgets go to die. ₹{amount} on {target} — explain yourself.",
                f"Miscellaneous ₹{amount} on {target}. The most honest budget category: organized chaos.",
            ]
        }
        pool = cat_roasts.get(category, [f"₹{amount} on {target}. You know what you did."])
        base = random.choice(pool)

    if remaining < 0:
        return f"💀 OVER BUDGET by ₹{abs(remaining)}! {base}"
    if remaining < 100:
        return f"🚨 CRITICAL — ₹{remaining} left. {base}"
    if remaining < 500:
        return f"⚠️ Danger zone (₹{remaining} left). {base}"
    return f"🔥 {base}"


# ====================================================================
# SMART STRATEGIES — actionable, category-aware, Future-You-voiced
# ====================================================================
def get_suggestions(spent, remaining, percent, category_breakdown):
    suggestions = []
    
    if category_breakdown:
        top_cat = max(category_breakdown, key=lambda k: category_breakdown[k])
        top_amt = category_breakdown[top_cat]
        cat_tips = {
            "Food": f"We're eating our future away (₹{top_amt}). Meal prep isn't just a trend; it's our survival strategy.",
            "Entertainment": f"₹{top_amt} for a temporary high. Try a dopamine detox. Your future self is begging you.",
            "Travel": f"Mapping our way to debt? Take the bus. Walk. Just stop the hemorrhage on travel.",
            "Shopping": f"Shopping didn't heal us. It just left our pockets empty. Enforce the 48-hour rule.",
            "Love": f"Protecting our heart (and ₹{top_amt}). Love is free; dates don't have to be expensive.",
            "Bills": f"Adulting is expensive. Double-check your subscriptions. There's money leaking there.",
            "Hospital": f"Health is true wealth. ₹{top_amt} spent to keep us alive is never a waste.",
            "Other": f"Vague spending is the most dangerous. Where did ₹{top_amt} actually go? Track it."
        }
        suggestions.append({"icon": "🎯", "title": f"The {top_cat} Leak", "desc": cat_tips.get(top_cat, "Monitor this drain.")})

    if percent > 85:
        suggestions.append({"icon": "🛑", "title": "Total Shutdown", "desc": "We've hit the limit. Only air and water are free now. Stop all spending."})
    elif percent > 60:
        suggestions.append({"icon": "⚡", "title": "Emergency Braking", "desc": "We are accelerating toward a wall. Cut every non-essential luxury today."})
    elif percent > 25:
        suggestions.append({"icon": "🛡️", "title": "Maintenance Mode", "desc": "Steady hands. Don't let the remaining balance tempt you into a 'treat yourself' disaster."})
    else:
        suggestions.append({"icon": "💎", "title": "Legacy Building", "desc": "Incredible discipline. Let's move this surplus into a long-term asset immediately."})

    return suggestions[:4]


def get_hints(amount, category, exp_name=""):
    target = f"'{exp_name}'" if exp_name else category
    hints = [
        f"If you locked your card for 24 hours after this, you'd save ₹{int(amount * 0.4):,} more.",
        f"That ₹{amount} on {target} could've been your emergency fund contribution.",
        f"Next time for {target}, research 3 cheaper alternatives first. You'll almost always find one.",
        f"Immediately move ₹{int(amount * 0.2):,} to savings to offset this expense. Do it now.",
        f"₹{amount} invested instead of spent compounds to ₹{int(amount * 2.5):,} in 10 years at 9.5% returns."
    ]
    return random.choice(hints)


def calculate_guilt_score(spent, remaining, percent, cat_breakdown):
    if not spent: return 0
    luxury_spend = cat_breakdown.get("Food", 0) + cat_breakdown.get("Entertainment", 0) + cat_breakdown.get("Shopping", 0)
    luxury_ratio = luxury_spend / spent if spent else 0
    base_guilt = percent * 0.7
    luxury_penalty = luxury_ratio * 30
    low_funds_penalty = 20 if remaining < 500 else 0
    return int(min(100, base_guilt + luxury_penalty + low_funds_penalty))


# 🔥 CATEGORY ANALYSIS
def category_alert(category):
    if category in budget_data["categories"]:
        limit = float(budget_data["categories"][category])
        spent_cat = sum(e['amount'] for e in expenses if e.get("category") == category)

        if spent_cat > limit:
            return f"💀 {category} budget exceeded!"
        elif spent_cat > 0.8 * limit:
            return f"⚠️ {category} nearing limit!"
        elif spent_cat > 0.5 * limit:
            return f"🔔 {category} buffer thinning (50% reached)."

    return None


# ===== ROUTES =====

@app.route("/")
def home():
    return "FinTwin AI Backend Running 🚀"


# 🔥 SET BUDGET (MAIN START)
@app.route('/set-budget', methods=['POST'])
def set_budget():
    global budget, expenses, budget_data

    data = request.json

    budget = data["total"]
    budget_data["total"] = data["total"]
    budget_data["categories"] = data["categories"]

    # 🔥 RESET HISTORY
    expenses = []

    return jsonify({"message": "Budget set successfully"})


# ===== SUMMARY =====
@app.route("/summary")
def summary():
    spent, remaining, percent = calculate_summary()
    
    # Calculate category breakdown
    cat_breakdown = {}
    for e in expenses:
        cat = e.get("category", "Other")
        cat_breakdown[cat] = cat_breakdown.get(cat, 0) + e.get("amount", 0)
    
    # 12 Month Wealth Trajectory Prediction
    monthly_savings = remaining if budget else 0
    future_projection = []
    current_wealth = 0
    
    # 4 Weeks of immediate projected future
    weekly_savings = monthly_savings / 4
    for i in range(1, 5):
        noise = random.uniform(0.6, 1.4)
        current_wealth += weekly_savings * noise
        future_projection.append(round(current_wealth))
        
    # 8 Months of long term future
    for i in range(2, 10):
        noise = random.uniform(0.8, 1.2)
        current_wealth += monthly_savings * noise
        if current_wealth > 0:
            current_wealth *= 1.0041
        future_projection.append(round(current_wealth))
        
    last_cat = expenses[-1]["category"] if expenses else "Other"
    last_amount = expenses[-1]["amount"] if expenses else 0
    last_name = expenses[-1].get("name", "").strip() if expenses else ""
    
    # ── MOOD & EMOTIONAL ASSESSMENT ──────────────────────────
    avg_daily = spent / max(1, len(expenses)) if expenses else 0
    days_left = 25
    future_balance = int(remaining - (avg_daily * days_left))
    
    # USER REQUESTED 'FUTURE' OBJECT
    future_data = {
        "mood": "STRESSED 😰" if remaining < 500 else "STABLE 😎",
        "warning": "You will run out of money in 10 days" if remaining < 500 else "No danger",
        "verdict": "Reduce spending immediately!" if remaining < 500 else "You're safe for now",
        "roast": "Your future self hates your spending 💀" if remaining < 500 else "You're doing okay"
    }

    # DEFINE ALL BEFORE BRANCHING TO PREVENT UNBOUNDLOCALERROR
    mood_str = "🌟 SYNC_NOMINAL"
    mood_color = "accent3"
    future_opening = "Temporal link established. Awaiting data stream."
    future_warning = "No immediate threats."
    future_verdict = "Status: NOMINAL"
    roast_line = ""
    hint_line = "Keep your guard up."

    if last_amount == 0:
        mood_str = "🌟 SYNC_OPTIMAL"
        mood_color = "accent3"
        future_opening = "A clean slate. I'm looking at you from 2034 and I'm smiling. Everything is still ahead of us."
        future_warning = "The silence in our bank account is beautiful. Don't break it for something you'll forget in a week."
        future_verdict = "Verdict: ELITE. Our future looks bright. I'm watching."
        roast_line = "No expenses. I'm actually shocked. Keep this discipline."
        hint_line = "Maintain zero-leakage state."
    else:
        hint_line = get_hints(last_amount, last_cat, last_name)
        
        if percent > 95:
            mood_str = "🥀 Heartbroken Sync"
            mood_color = "danger"
            future_opening = "I'm sitting here in 2034, and I'm struggling. We've used up almost everything."
            future_warning = "We are essentially living on a prayer. One wrong move and we hit zero."
            future_verdict = "Verdict: Disappointed. Was it worth the stress I'm feeling right now?"
            roast_line = f"Taunt: You dropped money on '{last_name}' while we're drowning. Stop it."
        elif percent > 80:
            mood_str = "🔥 Critical Sync"
            mood_color = "danger"
            future_opening = "Oh, so we're just throwing money away now? Great preview of being broke."
            future_warning = "Burning our future for temporary garbage. Stop before there's nothing left."
            future_verdict = "Verdict: High Risk. Pull yourself together, now."
            roast_line = f"Taunt: '{last_name}'? That's what you chose over our peace of mind? Genius."
        elif percent > 50:
            mood_str = "😒 Unbalanced Sync"
            mood_color = "warning"
            future_opening = "I'm starting to get that familiar feeling of regret. We're halfway through."
            future_warning = "Every rupee spent now is a direct hit to our stability. Be careful."
            future_verdict = "Verdict: Warning. Find some discipline, quickly."
            roast_line = f"Taunt: Keep spending on '{last_name}' and see how quickly we break."
        elif percent > 20:
            mood_str = "🤔 Skeptically Sync"
            mood_color = "accent5"
            future_opening = "We're doing okay, but I know you. Don't let the discipline slip."
            future_warning = "Don't let the 'extra' money fool you. It's our future freedom."
            future_verdict = "Verdict: Steady. I'm cautiously optimistic. Prove me right."
            roast_line = f"Taunt: '{last_name}' wasn't bad, but keep the guard up."
        else:
            mood_str = "💙 Elite Sync"
            mood_color = "accent"
            future_opening = "Synchronization confirmed. You're actually protecting our future. Thank you."
            future_warning = "Keep this energy. My life is so much easier because of you."
            future_verdict = "Verdict: Excellence. We're building our empire."
            roast_line = f"Taunt: You actually saved. Who even are you? Keep it up."

        # Handle medical/emergency contingency
        full_roast = ai_response(remaining, last_amount, last_cat, last_name)
        if "💙" in full_roast or "Emergencies" in full_roast:
            mood_str = "🥺 ASSET_MAINTENANCE"
            mood_color = "accent"
            future_opening = "Health Contingency Validated. Human asset maintenance is the highest priority ROI."
            future_warning = "Capital loss is temporary; asset integrity is permanent. Adjustment accepted."
            future_verdict = "Verdict: NECESSARY. Recovery protocols initiated."
            roast_line = full_roast

    suggestions = get_suggestions(spent, remaining, percent, cat_breakdown)
    guilt_score = calculate_guilt_score(spent, remaining, percent, cat_breakdown)

    return jsonify({
        "spent": spent,
        "remaining": remaining,
        "percent": percent,
        "safe": safe_spending(remaining),
        "prediction": predict_run_out(spent),
        "mood_str": mood_str,
        "mood_color": mood_color,
        "future_opening": future_opening,
        "future_warning": future_warning,
        "future_verdict": future_verdict,
        "roast_line": roast_line,
        "hint_line": hint_line,
        "suggestions": suggestions,
        "guilt_score": guilt_score,
        "future_balance": future_balance,
        "future": future_data,
        "future_projection": future_projection
    })


# ===== ADD EXPENSE =====
@app.route("/add-expense", methods=["POST"])
def add_expense():
    data = request.json

    if not data or "amount" not in data:
        return jsonify({"error": "Invalid data"}), 400

    expenses.append(data)

    spent, remaining, percent = calculate_summary()

    category = data.get("category", "Other")

    # 🔥 CATEGORY ALERT
    cat_alert = category_alert(category)
    name_mismatch = not check_category_match(data.get("name", ""), category)

    alerts = []
    if remaining < 100:
        alerts.append("🚨 ALARM: Critical Balance (<₹100)!")
    elif remaining < 500:
        alerts.append("🚨 Budget almost finished!")
    elif remaining < 0:
        alerts.append("💀 You are over budget!")

    if cat_alert:
        alerts.append(cat_alert)

    return jsonify({
        "spent": spent,
        "remaining": remaining,
        "percent": percent,
        "safe": safe_spending(remaining),
        "prediction": predict_run_out(spent),
        "alerts": alerts,
        "name_mismatch": name_mismatch,
        "low_expense": data['amount'] < 100,
        "roast_string": ai_response(remaining, data['amount'], category, data.get('name', ''))
    })


# ===== RUN =====
# ── CHAT BOT REALITY CHECK ──────────────────────────
@app.route('/chat', methods=['POST'])
@cross_origin()
def chat():
    data = request.json
    user_msg = data.get("message", "").lower()
    
    spent, remaining, percent = calculate_summary()
    
    # 1. Identify Purchase Intent
    purchase_keywords = ["buy", "purchase", "shopping", "get", "need", "should i", "want"]
    is_asking_to_buy = any(kw in user_msg for kw in purchase_keywords)
    
    # 2. Extract potential price (very basic check)
    import re
    prices = re.findall(r'\d+', user_msg)
    estimated_price = int(prices[0]) if prices else 0
    
    # 3. Generate "Future You" Response
    if is_asking_to_buy:
        if estimated_price > remaining:
            response = f"Absolute Refusal. Your current balance is ₹{remaining}. Spending ₹{estimated_price} now would lead to a total temporal collapse. Do NOT proceed."
        elif estimated_price > (remaining * 0.3):
            response = f"Warning: High Capital Risk. While we have ₹{remaining}, spending ₹{estimated_price} on non-essentials is exactly how we ended up broke in the 2031 simulation. Rethink this."
        elif percent > 80:
            response = f"Disappointment Level: CRITICAL. We've already used {percent}% of our buffer. Even a small purchase now is an insult to our future stability."
        else:
            response = f"Analysis: ₹{estimated_price} is technically within tolerance. But is it a REQUIRMENT? Every saved unit of currency is a force multiplier for 2034. I'd wait 48 hours."
    elif "how am i" in user_msg or "status" in user_msg:
        if percent < 30:
            response = "Current Status: ELITE. You are outperforming the baseline. Maintain this discipline."
        elif percent < 60:
            response = "Current Status: NOMINAL. You're holding the line, but I see minor leakage patterns. Stay focused."
        else:
            response = "Current Status: DANGER. Capital erosion is accelerating. We need an immediate spending freeze."
    else:
        roasts = [
            "Your 2034 self is watching. Every decision matters.",
            "Wealth isn't what you buy; it's what you keep. Remember that.",
            "I'm not here to be your friend. I'm here to ensure we survive.",
            "Analyzing current trajectory... Logic indicates you're spending too much on dopamine and not enough on future freedom."
        ]
        response = random.choice(roasts)

    return jsonify({"response": response})


if __name__ == '__main__':
    app.run(debug=True)