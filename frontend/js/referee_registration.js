// Elements
const form = document.getElementById('refereeRegistrationForm');
const fullNameInput = document.getElementById('fullName');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const confirmPasswordInput = document.getElementById('confirmPassword');
const licenseInput = document.getElementById('licenseNumber');
const submitBtn = document.getElementById('submitReferee');
const submitText = document.getElementById('submitText');
const submitLoader = document.getElementById('submitLoader');

const API_BASE = 'http://localhost:3000/api';

function showError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.remove('hidden');
}
function hideError(id) {
  document.getElementById(id).classList.add('hidden');
}

emailInput.addEventListener('input', () => {
  const val = emailInput.value.trim();
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (val && !re.test(val)) showError('emailError', 'Enter a valid email'); else hideError('emailError');
});

passwordInput.addEventListener('input', () => {
  const val = passwordInput.value;
  if (val && val.length < 8) showError('passwordError', 'At least 8 characters'); else hideError('passwordError');
});

confirmPasswordInput.addEventListener('input', () => {
  if (confirmPasswordInput.value && confirmPasswordInput.value !== passwordInput.value) {
    showError('confirmPasswordError', 'Passwords do not match');
  } else {
    hideError('confirmPasswordError');
  }
});

form.addEventListener('submit', (e) => {
  e.preventDefault();

  hideError('fullNameError');
  hideError('emailError');
  hideError('passwordError');
  hideError('confirmPasswordError');

  const fullName = fullNameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirm = confirmPasswordInput.value;
  const licenseNumber = licenseInput.value.trim();

  let ok = true;
  if (!fullName) { showError('fullNameError', 'Full name is required'); ok = false; }
  if (!email) { showError('emailError', 'Email is required'); ok = false; }
  if (!password || password.length < 8) { showError('passwordError', 'At least 8 characters'); ok = false; }
  if (confirm !== password) { showError('confirmPasswordError', 'Passwords do not match'); ok = false; }
  if (!ok) return;

  submitBtn.disabled = true;
  submitText.classList.add('hidden');
  submitLoader.classList.remove('hidden');

  fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, email, password, role: 'referee', licenseNumber })
  })
  .then(async (res) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Registration failed');
    return data;
  })
  .then((data) => {
    sessionStorage.setItem('authToken', data.token);
    sessionStorage.setItem('userEmail', email);
    sessionStorage.setItem('userRole', data.role);
    sessionStorage.setItem('fullName', data.fullName || fullName);
    window.location.href = 'referee_dashboard.html';
  })
  .catch((err) => {
    alert(err.message || 'Registration failed');
  })
  .finally(() => {
    submitBtn.disabled = false;
    submitText.classList.remove('hidden');
    submitLoader.classList.add('hidden');
  });
});


