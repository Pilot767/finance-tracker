// Transactions page: list with filters, create, edit, delete.
Auth.requireLogin();
initNavbar();

let categories = [];
const modal = new bootstrap.Modal(document.getElementById('tx-modal'));
const form = document.getElementById('tx-form');
const $ = (id) => document.getElementById(id);

function selectedType() {
  return document.querySelector('input[name="tx-type"]:checked').value;
}

// Fills the category <select> in the modal with categories of the chosen type
function fillCategorySelect(type, selectedId) {
  const select = $('tx-category');
  select.replaceChildren();
  categories.filter((c) => c.type === type).forEach((c) => {
    const opt = new Option(c.name, c.id, false, c.id === selectedId);
    select.add(opt);
  });
}

function fillFilterCategories() {
  const select = $('f-category');
  const type = $('f-type').value;
  const current = select.value;
  select.replaceChildren(new Option('All', ''));
  categories.filter((c) => !type || c.type === type)
    .forEach((c) => select.add(new Option(`${c.name} (${c.type})`, c.id)));
  select.value = categories.some((c) => String(c.id) === current) ? current : '';
}

function filterParams() {
  const params = {
    type: $('f-type').value,
    category_id: $('f-category').value,
    from: $('f-from').value,
    to: $('f-to').value,
    search: $('f-search').value.trim(),
  };
  Object.keys(params).forEach((k) => !params[k] && delete params[k]);
  return new URLSearchParams(params).toString();
}

function renderTable(transactions) {
  const body = $('tx-body');
  body.replaceChildren();
  $('tx-empty').classList.toggle('d-none', transactions.length > 0);
  $('tx-count').textContent = transactions.length ? `${transactions.length} transaction(s)` : '';

  transactions.forEach((t) => {
    const tr = document.createElement('tr');
    const sign = t.type === 'income' ? '+' : '-';
    const actions = document.createElement('td');
    actions.className = 'text-end text-nowrap';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn btn-sm btn-outline-primary me-1';
    editBtn.setAttribute('aria-label', 'Edit');
    editBtn.innerHTML = '<i class="bi bi-pencil"></i>';
    editBtn.addEventListener('click', () => openModal(t));

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn-sm btn-outline-danger';
    delBtn.setAttribute('aria-label', 'Delete');
    delBtn.innerHTML = '<i class="bi bi-trash"></i>';
    delBtn.addEventListener('click', () => removeTransaction(t));

    actions.append(editBtn, delBtn);
    tr.append(
      cell(t.date),
      cell(t.category_name),
      cell(t.description || '—', 'hide-sm'),
      cell(`${sign}${money(t.amount)}`, `text-end amount-${t.type}`),
      actions
    );
    body.appendChild(tr);
  });
}

async function loadTransactions() {
  try {
    const data = await api(`/transactions?${filterParams()}`);
    if (data) renderTable(data.transactions);
  } catch (err) {
    showAlert(err.message);
  }
}

async function loadCategories() {
  const data = await api('/categories');
  if (data) categories = data.categories;
  fillFilterCategories();
}

function openModal(tx = null) {
  form.classList.remove('was-validated');
  $('tx-modal-title').textContent = tx ? 'Edit transaction' : 'Add transaction';
  $('tx-id').value = tx ? tx.id : '';
  const type = tx ? tx.type : 'expense';
  $(`tx-type-${type}`).checked = true;
  fillCategorySelect(type, tx ? tx.category_id : null);
  $('tx-amount').value = tx ? tx.amount : '';
  $('tx-date').value = tx ? tx.date : today();
  $('tx-description').value = tx ? tx.description || '' : '';
  modal.show();
}

async function removeTransaction(t) {
  // Bootstrap-free confirm keeps the code simple
  if (!window.confirm(`Delete this transaction of ${money(t.amount)}?`)) return;
  try {
    await api(`/transactions/${t.id}`, { method: 'DELETE' });
    showAlert('Transaction deleted', 'success');
    loadTransactions();
  } catch (err) {
    showAlert(err.message);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  form.classList.add('was-validated');
  if (!form.checkValidity()) return;

  const id = $('tx-id').value;
  const payload = {
    category_id: Number($('tx-category').value),
    amount: Number($('tx-amount').value),
    date: $('tx-date').value,
    description: $('tx-description').value.trim(),
  };
  try {
    await api(id ? `/transactions/${id}` : '/transactions', {
      method: id ? 'PUT' : 'POST',
      body: payload,
    });
    modal.hide();
    showAlert(id ? 'Transaction updated' : 'Transaction added', 'success');
    loadTransactions();
  } catch (err) {
    showAlert(err.message);
  }
});

document.querySelectorAll('input[name="tx-type"]').forEach((r) =>
  r.addEventListener('change', () => fillCategorySelect(selectedType()))
);

$('add-btn').addEventListener('click', () => openModal());
$('f-type').addEventListener('change', () => { fillFilterCategories(); loadTransactions(); });
['f-category', 'f-from', 'f-to'].forEach((id) => $(id).addEventListener('change', loadTransactions));

let searchTimer;
$('f-search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadTransactions, 300); // debounce
});
$('reset-filters').addEventListener('click', () => {
  $('filter-form').reset();
  fillFilterCategories();
  loadTransactions();
});

(async () => {
  try {
    await loadCategories();
    await loadTransactions();
  } catch (err) {
    showAlert(err.message);
  }
})();
