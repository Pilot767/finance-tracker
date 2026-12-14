// Dashboard: totals, two Chart.js charts and recent transactions.
Auth.requireLogin();
initNavbar();

let monthChart;
let categoryChart;

function periodRange(period) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  if (period === 'month') return { from: `${y}-${m}-01`, to: today() };
  if (period === 'year') return { from: `${y}-01-01`, to: today() };
  return {};
}

function renderStats(summary) {
  document.getElementById('stat-income').textContent = money(summary.income);
  document.getElementById('stat-expense').textContent = money(summary.expense);
  const balanceEl = document.getElementById('stat-balance');
  balanceEl.textContent = money(summary.balance);
  balanceEl.className = `stat-value ${summary.balance >= 0 ? 'amount-income' : 'amount-expense'}`;
}

function renderMonthChart(byMonth) {
  if (monthChart) monthChart.destroy();
  monthChart = new Chart(document.getElementById('month-chart'), {
    type: 'bar',
    data: {
      labels: byMonth.map((r) => r.month),
      datasets: [
        { label: 'Income', data: byMonth.map((r) => r.income), backgroundColor: '#198754' },
        { label: 'Expenses', data: byMonth.map((r) => r.expense), backgroundColor: '#dc3545' },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } },
  });
}

function renderCategoryChart(byCategory) {
  const expenses = byCategory.filter((r) => r.type === 'expense');
  const canvas = document.getElementById('category-chart');
  document.getElementById('no-expenses').classList.toggle('d-none', expenses.length > 0);
  canvas.parentElement.classList.toggle('d-none', expenses.length === 0);
  if (categoryChart) categoryChart.destroy();
  if (!expenses.length) return;
  categoryChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: expenses.map((r) => r.name),
      datasets: [{
        data: expenses.map((r) => r.total),
        backgroundColor: ['#dc3545', '#fd7e14', '#ffc107', '#6f42c1', '#0dcaf0', '#20c997', '#d63384', '#6c757d'],
      }],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
  });
}

function renderRecent(transactions) {
  const body = document.getElementById('recent-body');
  body.replaceChildren();
  document.getElementById('recent-empty').classList.toggle('d-none', transactions.length > 0);
  transactions.slice(0, 5).forEach((t) => {
    const tr = document.createElement('tr');
    const sign = t.type === 'income' ? '+' : '-';
    tr.append(
      cell(t.date),
      cell(t.category_name),
      cell(t.description || '—', 'hide-sm'),
      cell(`${sign}${money(t.amount)}`, `text-end amount-${t.type}`)
    );
    body.appendChild(tr);
  });
}

async function load() {
  try {
    const range = periodRange(document.getElementById('period').value);
    const qs = new URLSearchParams(range).toString();
    const [summary, list] = await Promise.all([
      api(`/transactions/summary?${qs}`),
      api(`/transactions?${qs}`),
    ]);
    if (!summary || !list) return;
    renderStats(summary);
    renderRecent(list.transactions);
    // Charts are drawn last, so the page still works if Chart.js fails to load
    if (typeof Chart === 'undefined') throw new Error('Charts could not be loaded');
    renderMonthChart(summary.byMonth);
    renderCategoryChart(summary.byCategory);
  } catch (err) {
    showAlert(err.message);
  }
}

document.getElementById('period').addEventListener('change', load);
load();
