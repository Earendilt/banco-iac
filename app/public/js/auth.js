// Auth JavaScript for BancoApp
const API_URL = '';

// DOM Elements
const loginForm = document.getElementById('loginForm');
const loginBtn = document.getElementById('loginBtn');
const showRegisterLink = document.getElementById('showRegister');
const cancelRegisterBtn = document.getElementById('cancelRegister');
const registerForm = document.getElementById('registerForm');
const registerBtn = document.getElementById('registerBtn');
const registerSection = document.getElementById('registerSection');
const registerFormSection = document.getElementById('registerFormSection');
const toastContainer = document.getElementById('toastContainer');

// Check if already logged in
document.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  if (token) {
    window.location.href = '/dashboard.html';
  }
});

// Toast notification function
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const icon = type === 'success' 
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>'
    : type === 'error'
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>';
  
  toast.innerHTML = `${icon}<span>${message}</span>`;
  toastContainer.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Set button loading state
function setButtonLoading(btn, loading) {
  if (loading) {
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div>';
  } else {
    btn.disabled = false;
    btn.innerHTML = `<span>${btn.dataset.text || btn.textContent}</span>`;
  }
}

// Save button text for restore
loginBtn.dataset.text = 'Iniciar Sesión';
registerBtn.dataset.text = 'Crear Cuenta';

// Show/hide register form
showRegisterLink.addEventListener('click', (e) => {
  e.preventDefault();
  registerSection.style.display = 'none';
  registerFormSection.style.display = 'block';
  registerFormSection.classList.add('fade-in');
});

cancelRegisterBtn.addEventListener('click', () => {
  registerFormSection.style.display = 'none';
  registerSection.style.display = 'block';
  registerForm.reset();
});

// Login form submission
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  
  if (!username || !password) {
    showToast('Por favor completa todos los campos', 'error');
    return;
  }
  
  setButtonLoading(loginBtn, true);
  
  try {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (response.ok && data.success) {
      // Store auth data
      localStorage.setItem('token', data.data.token);
      localStorage.setItem('accountId', data.data.accountId);
      localStorage.setItem('username', data.data.username);
      localStorage.setItem('balance', data.data.balance);
      
      showToast('Inicio de sesión exitoso', 'success');
      
      // Redirect to dashboard
      setTimeout(() => {
        window.location.href = '/dashboard.html';
      }, 500);
    } else {
      showToast(data.error || 'Error al iniciar sesión', 'error');
    }
  } catch (error) {
    console.error('Login error:', error);
    showToast('Error de conexión. Intenta de nuevo.', 'error');
  } finally {
    setButtonLoading(loginBtn, false);
  }
});

// Register form submission
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = document.getElementById('regUsername').value.trim();
  const password = document.getElementById('regPassword').value;
  const initialBalance = parseFloat(document.getElementById('initialBalance').value) || 0;
  
  if (!username || !password) {
    showToast('Por favor completa todos los campos obligatorios', 'error');
    return;
  }
  
  if (password.length < 6) {
    showToast('La contraseña debe tener al menos 6 caracteres', 'error');
    return;
  }
  
  setButtonLoading(registerBtn, true);
  
  try {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password, initialBalance })
    });
    
    const data = await response.json();
    
    if (response.ok && data.success) {
      showToast('Cuenta creada exitosamente. Ahora puedes iniciar sesión.', 'success');
      registerForm.reset();
      registerFormSection.style.display = 'none';
      registerSection.style.display = 'block';
      
      // Pre-fill login form
      document.getElementById('username').value = username;
      document.getElementById('password').focus();
    } else {
      showToast(data.error || 'Error al crear la cuenta', 'error');
    }
  } catch (error) {
    console.error('Register error:', error);
    showToast('Error de conexión. Intenta de nuevo.', 'error');
  } finally {
    setButtonLoading(registerBtn, false);
  }
});
