// ============================================================
// FinTwin AI – app.js
// All data from backend. Zero localStorage. Zero dummy data.
// ============================================================

const API = 'http://localhost:5000';

// ── STATE ───────────────────────────────────────────────────
let budgetIsSet = false;
let totalBudget = 0;
let charts = {};
let lastExpenseResponse = null;   // stores latest /add-expense response
let sessionExpenses = [];         // tracks session expenses locally

// ── NAVIGATION ──────────────────────────────────────────────
function goTo(page) {
  // Guard: require budget before dashboard / add / insights
  if (!budgetIsSet && !['home', 'budget'].includes(page)) {
    showToast('⚠️ Budget Required', 'Please set your budget first.', 'warning');
    goTo('budget');
    return;
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

  const pageEl = document.getElementById('page-' + page);
  const navEl  = document.getElementById('nl-' + page);
  if (pageEl) pageEl.classList.add('active');
  if (navEl)  navEl.classList.add('active');

  window.scrollTo(0, 0);

  // Page-specific hooks
  if (page === 'dashboard') refreshDashboard();
  if (page === 'add')       initAddPage();
  if (page === 'insights')  refreshInsights();
}

// ── BUDGET SETUP ────────────────────────────────────────────
// Live summary update when user types
document.querySelectorAll('#cat-food, #cat-travel, #cat-shopping, #cat-bills, #cat-other, #b-total').forEach(el => {
  el.addEventListener('input', updateBudgetSummary);
});

function updateBudgetSummary() {
  const total = parseFloat(document.getElementById('b-total').value) || 0;
  const cats  = getCategoryValues();
  const sum   = Object.values(cats).reduce((a, b) => a + b, 0);
  const surplus = total - sum;

  document.getElementById('bs-total').textContent     = '₹' + total.toLocaleString();
  document.getElementById('bs-allocated').textContent  = '₹' + sum.toLocaleString();
  document.getElementById('bs-surplus').textContent    = '₹' + Math.abs(surplus).toLocaleString();

  const errEl = document.getElementById('setup-error');
  if (sum > total && total > 0) {
    document.getElementById('bs-surplus-label').textContent = 'Over-allocated';
    document.getElementById('bs-surplus').style.color = 'var(--danger)';
    errEl.classList.remove('hidden');
  } else {
    document.getElementById('bs-surplus-label').textContent = 'Unallocated';
    document.getElementById('bs-surplus').style.color = 'var(--accent3)';
    errEl.classList.add('hidden');
  }
}

function getCategoryValues() {
  return {
    Food:     parseFloat(document.getElementById('cat-food').value) || 0,
    Travel:   parseFloat(document.getElementById('cat-travel').value) || 0,
    Shopping: parseFloat(document.getElementById('cat-shopping').value) || 0,
    Entertainment: parseFloat(document.getElementById('cat-entertainment').value) || 0,
    Bills:    parseFloat(document.getElementById('cat-bills').value) || 0,
    Love:     parseFloat(document.getElementById('cat-love').value) || 0,
    Hospital: parseFloat(document.getElementById('cat-hospital').value) || 0,
    Other:    parseFloat(document.getElementById('cat-other').value) || 0,
  };
}

async function saveBudget() {
  const total = parseFloat(document.getElementById('b-total').value) || 0;
  const categories = getCategoryValues();
  const sum = Object.values(categories).reduce((a, b) => a + b, 0);

  if (total < 100) {
    showToast('❌ Invalid', 'Enter a budget of at least ₹100.', 'danger');
    return;
  }
  if (sum > total) {
    showToast('❌ Over-allocated', 'Your categories exceed total budget!', 'danger');
    return;
  }

  // ── RULE: ALL CATEGORIES MUST BE SET ─────────────────────────────────
  const emptyCats = Object.entries(categories).filter(([c, v]) => v <= 0).map(([c]) => c);
  if (emptyCats.length > 0) {
    showToast('⚠️ Missing Allocations', `Please set a budget for all categories (missing: ${emptyCats.join(', ')}).`, 'warning');
    return;
  }

  try {
    const res = await fetch(`${API}/set-budget`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ total, categories })
    });

    if (!res.ok) throw new Error('Backend error');

    budgetIsSet = true;
    totalBudget = total;
    lastExpenseResponse = null;

    // Unlock nav buttons
    document.getElementById('nl-dashboard').removeAttribute('disabled');
    document.getElementById('nl-add').removeAttribute('disabled');
    document.getElementById('nl-insights').removeAttribute('disabled');

    showToast('✅ Budget Set!', `₹${total.toLocaleString()} budget is live. Dashboard unlocked.`, 'success');
    goTo('dashboard');
  } catch (err) {
    console.error(err);
    showToast('❌ Connection Failed', 'Make sure Flask backend is running on port 5000.', 'danger');
  }
}

// ── DASHBOARD ───────────────────────────────────────────────
async function refreshDashboard() {
  try {
    const res = await fetch(`${API}/summary`);
    if (!res.ok) throw new Error('Backend error');
    const data = await res.json();

    // KPI cards
    document.getElementById('d-income').textContent       = '₹' + totalBudget.toLocaleString();
    document.getElementById('d-spent').textContent        = '₹' + data.spent.toLocaleString();
    document.getElementById('d-spent-pct').textContent    = data.percent + '% of budget';
    document.getElementById('d-remaining').textContent    = '₹' + data.remaining.toLocaleString();
    document.getElementById('d-daily-limit').textContent  = '₹' + data.safe.toLocaleString();
    document.getElementById('dash-prediction').textContent = data.prediction;

    // Color coding for remaining
    const remEl = document.getElementById('d-remaining');
    if (data.remaining < 0) {
      remEl.style.color = 'var(--danger)';
      document.getElementById('d-remaining-sub').textContent = '⚠️ Over budget!';
      document.getElementById('d-remaining-sub').style.color = 'var(--danger)';
    } else if (data.remaining < 500) {
      remEl.style.color = 'var(--warning)';
      document.getElementById('d-remaining-sub').textContent = '⚠️ Running low!';
      document.getElementById('d-remaining-sub').style.color = 'var(--warning)';
    } else {
      remEl.style.color = 'var(--accent)';
      document.getElementById('d-remaining-sub').textContent = 'Balance left';
      document.getElementById('d-remaining-sub').style.color = 'var(--text2)';
    }

    // Draw doughnut chart
    drawDonut(data.spent, data.remaining > 0 ? data.remaining : 0);

    // Trigger alert banner for danger states
    if (data.remaining < 0) {
      showAlertBanner('💀 You are over budget! Stop spending NOW!');
    } else if (data.remaining < 500) {
      showAlertBanner('🚨 Budget almost finished! Remaining: ₹' + data.remaining);
    }

  } catch (err) {
    console.error(err);
    showToast('❌ Fetch Failed', 'Could not load summary from backend.', 'danger');
  }
}

function drawDonut(spent, remaining) {
  if (charts['donut']) { charts['donut'].destroy(); delete charts['donut']; }

  const ctx = document.getElementById('chart-donut');
  if (!ctx) return;

  charts['donut'] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Total Spent', 'Remaining Budget'],
      datasets: [{
        data: [spent, remaining],
        backgroundColor: ['#ff5f7e', '#00e5a0'],
        borderColor: '#0c1124',
        borderWidth: 3,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#7a9acc',
            font: { family: 'Outfit', size: 12 },
            padding: 20
          }
        }
      }
    }
  });
}

// ── ADD EXPENSE ─────────────────────────────────────────────
function initAddPage() {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('exp-date').value = today;
}

document.getElementById('add-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const name     = document.getElementById('exp-name').value.trim();
  const amount   = parseFloat(document.getElementById('exp-amount').value);
  const category = document.getElementById('exp-category').value;
  const date     = document.getElementById('exp-date').value;

  if (!name || !amount || !category || !date) {
    showToast('❌ Missing Fields', 'Fill in all expense details.', 'warning');
    return;
  }

  try {
    const res = await fetch(`${API}/add-expense`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, amount, category, date })
    });

    if (!res.ok) throw new Error('Backend error');
    const data = await res.json();
    lastExpenseResponse = data;

    // ── SMART ALERTS ──────────────────────────────────────────
    if (data.name_mismatch) {
      showAlertBanner("⚠️ Category/Name mismatch detected. Check once the name.");
      showToast('⚠️ Sync Alert', 'Category mismatch detected.', 'warning');
    }

    if (data.low_expense) {
      showToast('🔔 Petty Cash Alarm', 'Small expense (<₹100) logged. Alert level: SLIGHT.', 'warning');
    }

    if (data.alerts && data.alerts.length > 0) {
      data.alerts.forEach(alert => showAlertBanner(alert));
    }

    // Show success toast
    showToast('✅ Expense Added', `${name} · ₹${amount.toLocaleString()} logged.`, 'success');

    // Add to local UI array and render
    sessionExpenses.unshift({ name, amount, category, date });
    renderRecentExpenses();

    // Show roast in the side card
    const roastEl = document.getElementById('impact-roast');
    if (data.roast_string) {
      roastEl.textContent = data.roast_string;
      roastEl.style.display = 'block';

      // Color the box based on type by checking emojis
      if (data.roast_string.includes('💀') || data.roast_string.includes('🚨')) {
        roastEl.style.borderColor = 'rgba(255,61,90,0.4)';
        roastEl.style.background  = 'rgba(255,61,90,0.08)';
        roastEl.style.color       = '#ff3d5a';
      } else if (data.roast_string.includes('⚠️')) {
        roastEl.style.borderColor = 'rgba(255,160,0,0.4)';
        roastEl.style.background  = 'rgba(255,160,0,0.08)';
        roastEl.style.color       = '#ffa000';
      } else {
        roastEl.style.borderColor = 'var(--border)';
        roastEl.style.background  = 'transparent';
        roastEl.style.color       = 'var(--text2)';
      }
    }

    // Show alerts as toasts
    if (data.alerts && data.alerts.length > 0) {
      data.alerts.forEach(alertText => {
        const type = alertText.includes('💀') ? 'danger' : 'warning';
        showToast('⚠️ Alert', alertText, type);
      });
      // Also show in the banner
      showAlertBanner(data.alerts[0]);
    }

    // Reset form
    document.getElementById('exp-name').value = '';
    document.getElementById('exp-amount').value = '';

  } catch (err) {
    console.error(err);
    showToast('❌ Failed', 'Could not add expense. Is the backend running?', 'danger');
  }
});

// ── INSIGHTS ────────────────────────────────────────────────
const typeWriter = (id, text, speed = 20) => {
  const el = document.getElementById(id);
  if (!el || !text) return;
  el.innerHTML = '';
  el.classList.add('typing');
  let i = 0;
  const timer = setInterval(() => {
    if (i < text.length) {
      el.innerHTML += text.charAt(i);
      i++;
    } else {
      clearInterval(timer);
      el.classList.remove('typing');
    }
  }, speed);
};

const renderSparkline = (data) => {
  const canvas = document.getElementById('future-sparkline');
  if (!canvas || !data || data.length === 0) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const padding = 5;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  ctx.beginPath();
  ctx.strokeStyle = '#00e5a0';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';

  data.forEach((val, i) => {
    const x = (i / (data.length - 1)) * (w - padding * 2) + padding;
    const y = h - ((val - min) / range) * (h - padding * 2) - padding;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Glow
  ctx.shadowBlur = 10;
  ctx.shadowColor = '#00e5a0';
  ctx.stroke();
  ctx.shadowBlur = 0;
};

async function refreshInsights() {
  const updateText = (id, html, delay = 0) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.opacity = '0';
    setTimeout(() => {
      el.innerHTML = html;
      el.style.transition = 'opacity 0.5s ease';
      el.style.opacity = '1';
    }, delay);
  };

  try {
    const res = await fetch(`${API}/summary`);
    if (!res.ok) throw new Error('Backend error');
    const data = await res.json();

    // 1. Terminal Status & Link
    const statusEl = document.getElementById('future-status');
    const linkDot = document.getElementById('link-dot');
    
    let moodVal = 'STABLE';
    if (data.future && data.future.mood) {
      moodVal = data.future.mood.split(' ')[0];
    }
    
    if (statusEl) statusEl.textContent = moodVal;
    if (linkDot) {
      linkDot.style.background = (data.remaining || 0) < 500 ? 'var(--danger)' : 'var(--accent3)';
    }

    // 2. Metrics & Projection
    const balanceVal = data.future_balance || 0;
    updateText('future-mood-badge', data.mood_str || 'NEUTRAL_SYNC', 0);
    updateText('future-balance-text', `<span style="color:var(--accent3)">₹${balanceVal.toLocaleString()}</span>`, 100);
    
    // 3. Main Message (Typewriter)
    if (data.future_opening) {
      setTimeout(() => {
        typeWriter('future-opening-msg', data.future_opening);
      }, 200);
    }

    // 4. Sparkline
    if (data.future_projection) {
      renderSparkline(data.future_projection);
    }
    
    // 5. Brutal Roast
    const roastBox = document.getElementById('future-roast-box');
    const roastContent = document.getElementById('future-roast-content');
    if (data.roast_line && (data.roast_line.includes('Taunt') || data.roast_line.includes('Capital') || data.roast_line.includes('leak'))) {
      roastBox.classList.remove('hidden');
      updateText('future-roast-content', data.roast_line, 600);
    } else {
      roastBox.classList.add('hidden');
    }

    // 6. Warning & Verdict
    const warningText = (data.future && data.future.warning) || 'No major threats';
    const verdictText = (data.future && data.future.verdict) || 'System nominal';
    updateText('future-warning-text', warningText, 1000);
    updateText('future-verdict-text', verdictText, 1200);

    // 7. Guilt Meter
    const guiltGauge = document.getElementById('guilt-gauge');
    const guiltText = document.getElementById('guilt-score-text');
    if (guiltGauge && guiltText) {
      const score = data.guilt_score || 0;
      guiltText.textContent = `${score}%`;
      const offset = 283 - (283 * score / 100);
      guiltGauge.style.strokeDashoffset = offset;
      guiltGauge.style.stroke = score > 70 ? 'var(--danger)' : (score > 40 ? 'var(--warning)' : 'var(--accent3)');
    }

    // 8. Final KPI
    const kpiBalance = document.getElementById('kpi-future-balance');
    if (kpiBalance) kpiBalance.textContent = `₹${balanceVal.toLocaleString()}`;

    // 9. Strategies
    renderSuggestions(data.suggestions || []);

  } catch (err) {
    console.error("Refresh Insights Error:", err);
    const statusEl = document.getElementById('future-status');
    if (statusEl) statusEl.textContent = 'LINK_OFFLINE';
    const msgEl = document.getElementById('future-opening-msg');
    if (msgEl) msgEl.innerHTML = '<span style="color:var(--danger)">ERROR: TEMPORAL_STREAM_CORRUPTED. Check backend sync.</span>';
  }
}

function renderSuggestions(suggestions) {
  const container = document.getElementById('suggestions-container');
  if (!container) return;

  if (suggestions.length === 0) {
    container.innerHTML = '<div style="grid-column: span 4; text-align: center; color: var(--text3); padding: 40px;">No strategies generated. Log more data.</div>';
    return;
  }

  container.innerHTML = suggestions.map((s, i) => `
    <div class="suggestion-card fade-up" style="animation-delay: ${0.1 * i}s">
      <div class="sug-icon" style="background: rgba(79,142,247,0.1)">${s.icon || '🎯'}</div>
      <div style="flex:1">
        <div style="font-weight:700; font-family:var(--font-display); font-size:0.9rem; margin-bottom:4px; color:var(--text)">${s.title}</div>
        <div class="sug-desc">${s.desc}</div>
      </div>
    </div>
  `).join('');
}

// ── RECENT EXPENSES ─────────────────────────────────────────
function renderRecentExpenses() {
  const list = document.getElementById('recent-expenses-list');
  const countEl = document.getElementById('exp-count');
  if (!list || !countEl) return;

  countEl.textContent = sessionExpenses.length + ' entries';

  if (sessionExpenses.length === 0) {
     list.innerHTML = '<div style="font-size:0.82rem;color:var(--text2)">No expenses logged yet.</div>';
     return;
  }

  const icons = { 'Food':'🍔', 'Travel':'🚗', 'Shopping':'🛍️', 'Entertainment':'🎉', 'Bills':'⚡', 'Love':'❤️', 'Hospital':'🏥', 'Other':'📦' };
  const colors = { 'Food':'#9b6dff', 'Travel':'#4f8ef7', 'Shopping':'#ffc843', 'Entertainment':'#ffbe3d', 'Bills':'#00e5a0', 'Love':'#ff5f7e', 'Hospital':'#00c8ff', 'Other':'#7a9acc' };

  list.innerHTML = sessionExpenses.map(e => `
    <div class="exp-item">
      <div class="exp-icon-wrap" style="background:${colors[e.category]||'#4f8ef7'}22; color:${colors[e.category]||'#4f8ef7'}">
        ${icons[e.category]||'📦'}
      </div>
      <div>
        <div class="exp-name">${e.name}</div>
        <div class="exp-cat">${e.category}</div>
      </div>
      <div class="exp-amount">-₹${e.amount.toLocaleString()}</div>
      <div class="exp-date">${e.date}</div>
    </div>
  `).join('');
}

// ── ALERT BANNER ────────────────────────────────────────────
function showAlertBanner(msg) {
  document.getElementById('alert-text-content').textContent = msg;
  document.getElementById('alert-banner').classList.add('show');
}

function dismissAlert() {
  document.getElementById('alert-banner').classList.remove('show');
}

// ── TOAST SYSTEM ────────────────────────────────────────────
function showToast(title, body, type = 'success') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast ' + type;

  const colors = { danger: '#ff3d5a', warning: '#ff9500', success: '#00e5a0' };
  el.innerHTML = `
    <div class="toast-title" style="color:${colors[type] || colors.success}">${title}</div>
    <div class="toast-body">${body}</div>
  `;
  container.appendChild(el);
  setTimeout(() => el.style.opacity = '1', 10);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 500);
  }, 4000);
}

// ── FUTURE YOU CHAT ──────────────────────────────────────────
async function sendChatMessage() {
  const inputEl = document.getElementById('chat-input');
  const chatHistory = document.getElementById('chat-history');
  if (!inputEl || !chatHistory) return;
  const msg = inputEl.value.trim();
  if (!msg) return;

  // 1. Clear input & Append User Msg
  inputEl.value = '';
  const userDiv = document.createElement('div');
  userDiv.className = 'chat-msg user';
  userDiv.innerHTML = `<span class="chat-sender">SYSTEM_USER: $</span> ${msg}`;
  chatHistory.appendChild(userDiv);
  chatHistory.scrollTop = chatHistory.scrollHeight;

  // 2. Neural Sync Animation
  const botDiv = document.createElement('div');
  botDiv.className = 'chat-msg bot processing';
  botDiv.innerHTML = `<span class="chat-sender">FUTURE_YOU: ></span> Searching temporal stream...`;
  chatHistory.appendChild(botDiv);
  chatHistory.scrollTop = chatHistory.scrollHeight;

  try {
    const res = await fetch(`${API}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: msg })
    });
    if (!res.ok) throw new Error('Sync loss');
    const data = await res.json();

    // 3. Bot Response with Typewriter logic (using the refined function)
    botDiv.classList.remove('processing');
    const responseId = `chat-resp-${Date.now()}`;
    botDiv.innerHTML = `<span class="chat-sender">FUTURE_YOU: ></span> <span class="term-mood" style="color:var(--accent)" id="${responseId}"></span>`;
    
    typeWriter(responseId, data.response, 15);
    
    // Auto-scroll loop
    const scrollInterval = setInterval(() => {
      chatHistory.scrollTop = chatHistory.scrollHeight;
    }, 100);
    setTimeout(() => clearInterval(scrollInterval), 2500);

  } catch (err) {
    console.error(err);
    botDiv.innerHTML = `<span class="chat-sender">FUTURE_YOU: ></span> <span style="color:var(--danger)">CONNECTION_INTERRUPTED: TEMPORAL_SYNC_LOSS. Check backend.</span>`;
  }
}

// ── INIT ────────────────────────────────────────────────────
(function init() {
  // Set default date on the expense form
  const dateEl = document.getElementById('exp-date');
  if (dateEl) dateEl.value = new Date().toISOString().split('T')[0];

  // Restore saved theme
  const savedTheme = localStorage.getItem('fintwin-theme');
  if (savedTheme) {
    document.documentElement.setAttribute('data-theme', savedTheme);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = savedTheme === 'light' ? '🌙' : '☀️';
  }
})();

// ── DARK / LIGHT MODE TOGGLE ─────────────────────────────────
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('fintwin-theme', next);
  const icon = document.getElementById('theme-icon');
  if (icon) icon.textContent = next === 'light' ? '🌙' : '☀️';
}
