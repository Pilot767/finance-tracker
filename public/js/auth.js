// Login and registration page logic with client-side validation.
if (Auth.getToken()) window.location.href = '/dashboard.html';

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginForm.classList.add('was-validated');
  if (!loginForm.checkValidity()) return;

  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: {
        email: document.getElementById('login-email').value.trim(),
        password: document.getElementById('login-password').value,
      },
    });
    Auth.save(data.token, data.user);
    window.location.href = '/dashboard.html';
  } catch (err) {
    showAlert(err.message);
  }
});

const password = document.getElementById('reg-password');
const confirmPw = document.getElementById('reg-confirm');
// Custom rule: confirmation must match the password
const checkMatch = () =>
  confirmPw.setCustomValidity(confirmPw.value === password.value ? '' : 'Passwords do not match');
password.addEventListener('input', checkMatch);
confirmPw.addEventListener('input', checkMatch);

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  checkMatch();
  registerForm.classList.add('was-validated');
  if (!registerForm.checkValidity()) return;

  try {
    const data = await api('/auth/register', {
      method: 'POST',
      body: {
        name: document.getElementById('reg-name').value.trim(),
        email: document.getElementById('reg-email').value.trim(),
        password: password.value,
      },
    });
    Auth.save(data.token, data.user);
    window.location.href = '/dashboard.html';
  } catch (err) {
    showAlert(err.message);
  }
});
