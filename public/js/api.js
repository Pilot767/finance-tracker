// Shared helpers used by every page: API calls, auth token, formatting, alerts.
const TOKEN_KEY = 'ft_token';
const USER_KEY = 'ft_user';

const Auth = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  getUser: () => JSON.parse(localStorage.getItem(USER_KEY) || 'null'),
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.location.href = '/index.html';
  },
  // Redirects to the login page if there is no token
  requireLogin() {
    if (!this.getToken()) window.location.href = '/index.html';
  },
};

// fetch() wrapper: adds JSON headers and the Bearer token, handles errors
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = Auth.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 401 && token) {
    Auth.logout(); // token expired or invalid
    return null;
  }
  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = data.details ? data.details.map((d) => d.message).join(', ') : '';
    throw new Error(details || data.error || `Request failed (${response.status})`);
  }
  return data;
}

const money = (n) =>
  Number(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Shows a dismissible Bootstrap alert. textContent is used (never innerHTML)
// so user data cannot inject HTML/JavaScript (XSS protection).
function showAlert(message, type = 'danger') {
  const box = document.getElementById('alert-box');
  if (!box) return;
  const div = document.createElement('div');
  div.className = `alert alert-${type} alert-dismissible fade show`;
  div.setAttribute('role', 'alert');
  div.textContent = message;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn-close';
  close.setAttribute('data-bs-dismiss', 'alert');
  close.setAttribute('aria-label', 'Close');
  div.appendChild(close);
  box.replaceChildren(div);
  if (type === 'success') setTimeout(() => div.remove(), 3000);
}

// Navbar: show user name, highlight current page, wire up logout
function initNavbar() {
  const user = Auth.getUser();
  const nameEl = document.getElementById('nav-user');
  if (nameEl && user) nameEl.textContent = user.name;
  document.querySelectorAll('.navbar .nav-link').forEach((a) => {
    if (a.getAttribute('href') === window.location.pathname) a.classList.add('active');
  });
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', () => Auth.logout());
}

// Creates a <td> with safe text content
function cell(text, className = '') {
  const td = document.createElement('td');
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

const today = () => new Date().toISOString().slice(0, 10);
