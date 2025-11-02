 // Form elements
 const loginForm = document.getElementById('loginForm');
 const emailInput = document.getElementById('email');
 const passwordInput = document.getElementById('password');
 const roleSelect = document.getElementById('role');
 const loginButton = document.getElementById('loginButton');
 const togglePassword = document.getElementById('togglePassword');
 const eyeIcon = document.getElementById('eyeIcon');

 // Error elements
 const emailError = document.getElementById('emailError');
 const passwordError = document.getElementById('passwordError');
 const roleError = document.getElementById('roleError');
 const loginError = document.getElementById('loginError');
 const loginErrorText = document.getElementById('loginErrorText');

 // Loading elements
 const loginText = document.getElementById('loginText');
 const loginLoader = document.getElementById('loginLoader');

// Backend API base
const API_BASE = 'http://localhost:3000/api';

 // Password toggle functionality
 togglePassword.addEventListener('click', function() {
     const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
     passwordInput.setAttribute('type', type);
     
     if (type === 'text') {
         eyeIcon.innerHTML = `
             <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21"/>
         `;
     } else {
         eyeIcon.innerHTML = `
             <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
             <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
         `;
     }
 });

 // Real-time validation
 emailInput.addEventListener('input', function() {
     const email = this.value.trim();
     const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
     
     if (email && !emailRegex.test(email)) {
         showFieldError(emailError, 'Please enter a valid email address');
         this.classList.add('border-error');
     } else {
         hideFieldError(emailError);
         this.classList.remove('border-error');
     }
 });

 passwordInput.addEventListener('input', function() {
     const password = this.value;
     
     if (password && password.length < 6) {
         showFieldError(passwordError, 'Password must be at least 6 characters long');
         this.classList.add('border-error');
     } else {
         hideFieldError(passwordError);
         this.classList.remove('border-error');
     }
 });

 roleSelect.addEventListener('change', function() {
     if (this.value) {
         hideFieldError(roleError);
         this.classList.remove('border-error');
     }
 });

 // Form submission
loginForm.addEventListener('submit', function(e) {
     e.preventDefault();
     
     const email = emailInput.value.trim();
     const password = passwordInput.value;
     const role = roleSelect.value;
     
     // Reset errors
     hideAllErrors();
     
     // Validate form
     let isValid = true;
     
     if (!email) {
         showFieldError(emailError, 'Email is required');
         emailInput.classList.add('border-error');
         isValid = false;
     } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
         showFieldError(emailError, 'Please enter a valid email address');
         emailInput.classList.add('border-error');
         isValid = false;
     }
     
     if (!password) {
         showFieldError(passwordError, 'Password is required');
         passwordInput.classList.add('border-error');
         isValid = false;
     } else if (password.length < 6) {
         showFieldError(passwordError, 'Password must be at least 6 characters long');
         passwordInput.classList.add('border-error');
         isValid = false;
     }
     
     if (!role) {
         showFieldError(roleError, 'Please select your role');
         roleSelect.classList.add('border-error');
         isValid = false;
     }
     
     if (!isValid) return;
     
    // Show loading state
    showLoading();

    fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role })
    })
    .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || 'Login failed');
        }
        return data;
    })
    .then((data) => {
        sessionStorage.setItem('authToken', data.token);
        sessionStorage.setItem('userEmail', email);
        sessionStorage.setItem('userRole', data.role);
        sessionStorage.setItem('fullName', data.fullName || '');
        sessionStorage.setItem('loginTime', new Date().toISOString());

        const redirectMap = {
            'admin': 'admin_dashboard.html',
            'team_manager': 'team_manager_dashboard.html',
            'referee': 'referee_dashboard.html'
        };
        const target = redirectMap[data.role] || 'login.html';
        window.location.href = target;
    })
    .catch((err) => {
        showLoginError(err.message || 'Login failed');
    })
    .finally(() => {
        hideLoading();
    });
 });

 // Helper functions
 function showFieldError(errorElement, message) {
     errorElement.textContent = message;
     errorElement.classList.remove('hidden');
 }

 function hideFieldError(errorElement) {
     errorElement.classList.add('hidden');
 }

 function hideAllErrors() {
     hideFieldError(emailError);
     hideFieldError(passwordError);
     hideFieldError(roleError);
     loginError.classList.add('hidden');
     
     // Remove error styling
     emailInput.classList.remove('border-error');
     passwordInput.classList.remove('border-error');
     roleSelect.classList.remove('border-error');
 }

 function showLoginError(message) {
     loginErrorText.textContent = message;
     loginError.classList.remove('hidden');
 }

 function showLoading() {
     loginButton.disabled = true;
     loginText.classList.add('hidden');
     loginLoader.classList.remove('hidden');
 }

 function hideLoading() {
     loginButton.disabled = false;
     loginText.classList.remove('hidden');
     loginLoader.classList.add('hidden');
 }

 // Check if user is already logged in
 if (sessionStorage.getItem('userEmail')) {
     const role = sessionStorage.getItem('userRole');
     const redirectMap = {
         'admin': 'admin_dashboard.html',
         'team_manager': 'team_manager_dashboard.html',
         'referee': 'referee_dashboard.html'
     };
     
     if (redirectMap[role]) {
         window.location.href = redirectMap[role];
     }
 }