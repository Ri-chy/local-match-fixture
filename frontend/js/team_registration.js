     // Form elements and state
     const registrationForm = document.getElementById('registrationForm');
     const steps = ['step1', 'step2', 'step3'];
     const indicators = ['step1Indicator', 'step2Indicator', 'step3Indicator'];
     let currentStep = 0;

    // Backend API base
    const API_BASE = 'http://localhost:3000/api';

    // Registered team cache (fetched optionally later); start empty
    const registeredTeams = [];

     // Mobile menu functionality
     const mobileMenuButton = document.getElementById('mobileMenuButton');
     const mobileMenu = document.getElementById('mobileMenu');

     mobileMenuButton.addEventListener('click', function() {
         mobileMenu.classList.toggle('hidden');
     });

     // Step navigation
     document.getElementById('continueStep1').addEventListener('click', function() {
         if (validateStep1()) {
             showStep(1);
         }
     });

     document.getElementById('continueStep2').addEventListener('click', function() {
         if (validateStep2()) {
             showStep(2);
         }
     });

     document.getElementById('backStep2').addEventListener('click', function() {
         showStep(0);
     });

     document.getElementById('backStep3').addEventListener('click', function() {
         showStep(1);
     });

     // Show specific step
     function showStep(stepIndex) {
         // Hide all steps
         steps.forEach((step, index) => {
             document.getElementById(step).classList.add('hidden');
             const indicator = document.getElementById(indicators[index]);
             indicator.classList.remove('bg-primary', 'text-white');
             indicator.classList.add('bg-border', 'text-text-secondary');
             indicator.nextElementSibling.classList.remove('text-text-primary');
             indicator.nextElementSibling.classList.add('text-text-secondary');
         });

         // Show current step
         document.getElementById(steps[stepIndex]).classList.remove('hidden');
         const currentIndicator = document.getElementById(indicators[stepIndex]);
         currentIndicator.classList.remove('bg-border', 'text-text-secondary');
         currentIndicator.classList.add('bg-primary', 'text-white');
         currentIndicator.nextElementSibling.classList.remove('text-text-secondary');
         currentIndicator.nextElementSibling.classList.add('text-text-primary');

         currentStep = stepIndex;
     }

    // Real-time validation
     const teamNameInput = document.getElementById('teamName');
    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirmPassword');
     teamNameInput.addEventListener('input', function() {
         const teamName = this.value.trim();
         const errorDiv = document.getElementById('teamNameError');
         const successDiv = document.getElementById('teamNameSuccess');

         if (teamName.length < 2) {
             showFieldError(errorDiv, 'Team name must be at least 2 characters long');
             hideFieldSuccess(successDiv);
             this.classList.add('border-error');
             return;
         }

        if (registeredTeams.includes(teamName)) {
             showFieldError(errorDiv, 'This team name is already registered');
             hideFieldSuccess(successDiv);
             this.classList.add('border-error');
             return;
         }
    // Password validation
    passwordInput.addEventListener('input', function() {
        const pwd = this.value;
        const errorDiv = document.getElementById('passwordError');
        if (pwd && pwd.length < 8) {
            showFieldError(errorDiv, 'Password must be at least 8 characters long');
            this.classList.add('border-error');
        } else {
            hideFieldError(errorDiv);
            this.classList.remove('border-error');
        }
    });

    // Confirm password match
    confirmPasswordInput.addEventListener('input', function() {
        const pwd = passwordInput.value;
        const confirm = this.value;
        const errorDiv = document.getElementById('confirmPasswordError');
        if (confirm && confirm !== pwd) {
            showFieldError(errorDiv, 'Passwords do not match');
            this.classList.add('border-error');
        } else {
            hideFieldError(errorDiv);
            this.classList.remove('border-error');
        }
    });


         hideFieldError(errorDiv);
         showFieldSuccess(successDiv);
         this.classList.remove('border-error');
         this.classList.add('border-success');
     });

     // Email validation
     const emailInput = document.getElementById('email');
     emailInput.addEventListener('input', function() {
         const email = this.value.trim();
         const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
         const errorDiv = document.getElementById('emailError');

         if (email && !emailRegex.test(email)) {
             showFieldError(errorDiv, 'Please enter a valid email address');
             this.classList.add('border-error');
         } else {
             hideFieldError(errorDiv);
             this.classList.remove('border-error');
         }
     });

     // Phone validation
     const phoneInput = document.getElementById('phone');
     phoneInput.addEventListener('input', function() {
         let value = this.value.replace(/\D/g, '');
         if (value.length >= 6) {
             value = value.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3');
         } else if (value.length >= 3) {
             value = value.replace(/(\d{3})(\d{0,3})/, '($1) $2');
         }
         this.value = value;

         const errorDiv = document.getElementById('phoneError');
         if (value.length > 0 && value.replace(/\D/g, '').length < 10) {
             showFieldError(errorDiv, 'Please enter a valid 10-digit phone number');
             this.classList.add('border-error');
         } else {
             hideFieldError(errorDiv);
             this.classList.remove('border-error');
         }
     });

     // Character limit for additional notes
     const additionalNotesInput = document.getElementById('additionalNotes');
     additionalNotesInput.addEventListener('input', function() {
         if (this.value.length > 500) {
             this.value = this.value.substring(0, 500);
         }
     });

     // Step validation functions
     function validateStep1() {
         let isValid = true;
         const fields = [
             { id: 'teamName', errorId: 'teamNameError', message: 'Team name is required' },
             { id: 'managerName', errorId: 'managerNameError', message: 'Manager name is required' },
             { id: 'email', errorId: 'emailError', message: 'Email is required' },
             { id: 'phone', errorId: 'phoneError', message: 'Phone number is required' },
             { id: 'teamSize', errorId: 'teamSizeError', message: 'Please select squad size' }
         ];

         fields.forEach(field => {
             const input = document.getElementById(field.id);
             const errorDiv = document.getElementById(field.errorId);
             
             if (!input.value.trim()) {
                 showFieldError(errorDiv, field.message);
                 input.classList.add('border-error');
                 isValid = false;
             } else {
                 hideFieldError(errorDiv);
                 input.classList.remove('border-error');
             }
         });

         // Additional validations
         const teamName = teamNameInput.value.trim();
        if (teamName && registeredTeams.includes(teamName)) {
             showFieldError(document.getElementById('teamNameError'), 'This team name is already registered');
             teamNameInput.classList.add('border-error');
             isValid = false;
         }
        const pwd = passwordInput.value;
        if (!pwd || pwd.length < 8) {
            showFieldError(document.getElementById('passwordError'), 'Password must be at least 8 characters long');
            passwordInput.classList.add('border-error');
            isValid = false;
        }

        const confirmPwd = confirmPasswordInput.value;
        if (!confirmPwd || confirmPwd !== pwd) {
            showFieldError(document.getElementById('confirmPasswordError'), 'Passwords do not match');
            confirmPasswordInput.classList.add('border-error');
            isValid = false;
        }

         const email = emailInput.value.trim();
         const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
         if (email && !emailRegex.test(email)) {
             showFieldError(document.getElementById('emailError'), 'Please enter a valid email address');
             emailInput.classList.add('border-error');
             isValid = false;
         }

         const phone = phoneInput.value.replace(/\D/g, '');
         if (phone && phone.length < 10) {
             showFieldError(document.getElementById('phoneError'), 'Please enter a valid 10-digit phone number');
             phoneInput.classList.add('border-error');
             isValid = false;
         }

         return isValid;
     }

     function validateStep2() {
         let isValid = true;

         // Check playing times
         const playingTimes = document.querySelectorAll('input[name="playingTimes"]:checked');
         if (playingTimes.length === 0) {
             showFieldError(document.getElementById('playingTimesError'), 'Please select at least one preferred playing time');
             isValid = false;
         } else {
             hideFieldError(document.getElementById('playingTimesError'));
         }

         // Check available days
         const availableDays = document.querySelectorAll('input[name="availableDays"]:checked');
         if (availableDays.length === 0) {
             showFieldError(document.getElementById('availableDaysError'), 'Please select at least one available day');
             isValid = false;
         } else {
             hideFieldError(document.getElementById('availableDaysError'));
         }

         return isValid;
     }

     function validateStep3() {
         const termsAccepted = document.getElementById('termsAccepted');
         const termsError = document.getElementById('termsError');

         if (!termsAccepted.checked) {
             showFieldError(termsError, 'You must accept the terms and conditions to proceed');
             return false;
         } else {
             hideFieldError(termsError);
             return true;
         }
     }

     // Form submission
     registrationForm.addEventListener('submit', function(e) {
         e.preventDefault();

         if (!validateStep3()) {
             return;
         }

         const submitButton = document.getElementById('submitRegistration');
         const submitText = document.getElementById('submitText');
         const submitLoader = document.getElementById('submitLoader');

         // Show loading state
         submitButton.disabled = true;
         submitText.classList.add('hidden');
         submitLoader.classList.remove('hidden');

        const formData = new FormData(registrationForm);
        const payload = {
            fullName: formData.get('managerName'),
            email: formData.get('email'),
            password: formData.get('password'),
            role: 'team_manager',
            teamName: formData.get('teamName')
        };

        fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
        .then(async (res) => {
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.error || 'Registration failed');
            }
            return data;
        })
        .then((data) => {
            sessionStorage.setItem('authToken', data.token);
            sessionStorage.setItem('userEmail', payload.email);
            sessionStorage.setItem('userRole', data.role);
            sessionStorage.setItem('fullName', data.fullName || payload.fullName);

            // Hide loading state
            submitButton.disabled = false;
            submitText.classList.remove('hidden');
            submitLoader.classList.add('hidden');

            // Show success modal
            document.getElementById('successModal').classList.remove('hidden');
        })
        .catch((err) => {
            // Hide loading state
            submitButton.disabled = false;
            submitText.classList.remove('hidden');
            submitLoader.classList.add('hidden');
            alert(err.message || 'Registration failed');
        });
     });

     // Success modal actions
     document.getElementById('goToDashboard').addEventListener('click', function() {
         window.location.href = 'team_manager_dashboard.html';
     });

     document.getElementById('backToLogin').addEventListener('click', function() {
         window.location.href = 'login.html';
     });

     // Helper functions
     function showFieldError(errorElement, message) {
         errorElement.textContent = message;
         errorElement.classList.remove('hidden');
     }

     function hideFieldError(errorElement) {
         errorElement.classList.add('hidden');
     }

     function showFieldSuccess(successElement) {
         successElement.classList.remove('hidden');
     }

     function hideFieldSuccess(successElement) {
         successElement.classList.add('hidden');
     }

     // Close modal when clicking outside
     document.getElementById('successModal').addEventListener('click', function(e) {
         if (e.target === this) {
             this.classList.add('hidden');
         }
     });

     // Initialize form
     showStep(0);