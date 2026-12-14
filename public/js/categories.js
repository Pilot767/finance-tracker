// Categories page: list income/expense categories, create, rename, delete.
Auth.requireLogin();
initNavbar();

const modal = new bootstrap.Modal(document.getElementById('cat-modal'));
const form = document.getElementById('cat-form');
const $ = (id) => document.getElementById(id);

function listItem(c) {
  const li = document.createElement('li');
  li.className = 'list-group-item d-flex justify-content-between align-items-center';

  const left = document.createElement('div');
  const name = document.createElement('span');
  name.textContent = c.name;
  const badge = document.createElement('span');
  badge.className = 'badge text-bg-light ms-2';
  badge.textContent = `${c.transaction_count} transaction(s)`;
  left.append(name, badge);

  const actions = document.createElement('div');
  actions.className = 'text-nowrap';
  const edit = document.createElement('button');
  edit.className = 'btn btn-sm btn-outline-primary me-1';
  edit.setAttribute('aria-label', `Edit ${c.name}`);
  edit.innerHTML = '<i class="bi bi-pencil"></i>';
  edit.addEventListener('click', () => openModal(c));
  const del = document.createElement('button');
  del.className = 'btn btn-sm btn-outline-danger';
  del.setAttribute('aria-label', `Delete ${c.name}`);
  del.innerHTML = '<i class="bi bi-trash"></i>';
  del.addEventListener('click', () => removeCategory(c));
  actions.append(edit, del);

  li.append(left, actions);
  return li;
}

async function load() {
  try {
    const data = await api('/categories');
    if (!data) return;
    ['income', 'expense'].forEach((type) => {
      const list = $(`${type}-list`);
      list.replaceChildren();
      const items = data.categories.filter((c) => c.type === type);
      if (!items.length) {
        const li = document.createElement('li');
        li.className = 'list-group-item empty-state';
        li.textContent = 'No categories yet.';
        list.appendChild(li);
      }
      items.forEach((c) => list.appendChild(listItem(c)));
    });
  } catch (err) {
    showAlert(err.message);
  }
}

function openModal(c = null) {
  form.classList.remove('was-validated');
  $('cat-modal-title').textContent = c ? 'Edit category' : 'Add category';
  $('cat-id').value = c ? c.id : '';
  $('cat-name').value = c ? c.name : '';
  $('cat-type').value = c ? c.type : 'expense';
  modal.show();
}

async function removeCategory(c) {
  if (!window.confirm(`Delete category "${c.name}"?`)) return;
  try {
    await api(`/categories/${c.id}`, { method: 'DELETE' });
    showAlert('Category deleted', 'success');
    load();
  } catch (err) {
    showAlert(err.message);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  $('cat-name').value = $('cat-name').value.trim();
  form.classList.add('was-validated');
  if (!form.checkValidity()) return;

  const id = $('cat-id').value;
  try {
    await api(id ? `/categories/${id}` : '/categories', {
      method: id ? 'PUT' : 'POST',
      body: { name: $('cat-name').value, type: $('cat-type').value },
    });
    modal.hide();
    showAlert(id ? 'Category updated' : 'Category added', 'success');
    load();
  } catch (err) {
    showAlert(err.message);
  }
});

$('add-btn').addEventListener('click', () => openModal());
load();
