// Dashboard JavaScript for BancoApp
const API_URL = '';

// DOM Elements
const usernameDisplay = document.getElementById('usernameDisplay');
const balanceAmount = document.getElementById('balanceAmount');
const accountNumber = document.getElementById('accountNumber');
const transactionsContainer = document.getElementById('transactionsContainer');
const paginationContainer = document.getElementById('paginationContainer');
const prevPageBtn = document.getElementById('prevPage');
const nextPageBtn = document.getElementById('nextPage');
const pageInfo = document.getElementById('pageInfo');
const toastContainer = document.getElementById('toastContainer');
const logoutBtn = document.getElementById('logoutBtn');
const logoutBtn2 = document.getElementById('logoutBtn2');
const profileUsername = document.getElementById('profileUsername');
const profileAccountId = document.getElementById('profileAccountId');
const profileBalance = document.getElementById('profileBalance');

// State
let currentPage = 1;
let totalPages = 1;
let currentBalance = 0;

// Get auth token
function getToken() {
  return localStorage.getItem('token');
}

// Get account ID
function getAccountId() {
  return localStorage.getItem('accountId');
}

// Check authentication
document.addEventListener('DOMContentLoaded', () => {
  const token = getToken();
  if (!token) {
    window.location.href = '/';
    return;
  }
  
  // Load user data
  loadUserData();
  loadBalance();
  loadTransactions();
});

// Format currency
function formatCurrency(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
}

// Format date
function formatDate(dateString) {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('es-CO', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

// Toast notification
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

// Load user data
function loadUserData() {
  const username = localStorage.getItem('username');
  const accountId = getAccountId();
  
  usernameDisplay.textContent = username || 'Usuario';
  accountNumber.textContent = `Cuenta #${accountId || '--'}`;
  
  // Profile section
  profileUsername.textContent = username || '--';
  profileAccountId.textContent = accountId || '--';
}

// Load balance
async function loadBalance() {
  const token = getToken();
  if (!token) return;
  
  try {
    const response = await fetch(`${API_URL}/api/accounts/balance`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    const data = await response.json();
    
    if (response.ok && data.success) {
      currentBalance = data.data.balance;
      balanceAmount.textContent = formatCurrency(currentBalance);
      profileBalance.textContent = formatCurrency(currentBalance);
      localStorage.setItem('balance', currentBalance);
    } else {
      // Use cached balance
      const cached = parseFloat(localStorage.getItem('balance') || 0);
      balanceAmount.textContent = formatCurrency(cached);
      profileBalance.textContent = formatCurrency(cached);
    }
  } catch (error) {
    console.error('Balance error:', error);
    const cached = parseFloat(localStorage.getItem('balance') || 0);
    balanceAmount.textContent = formatCurrency(cached);
    profileBalance.textContent = formatCurrency(cached);
  }
}

// Load transactions
async function loadTransactions(page = 1) {
  const token = getToken();
  if (!token) return;
  
  try {
    const response = await fetch(`${API_URL}/api/transactions?page=${page}&limit=10`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    const data = await response.json();
    
    if (response.ok && data.success) {
      renderTransactions(data.data.transactions);
      
      // Update pagination
      currentPage = data.data.pagination.page;
      totalPages = data.data.pagination.totalPages;
      
      if (totalPages > 1) {
        paginationContainer.style.display = 'flex';
        pageInfo.textContent = `Página ${currentPage} de ${totalPages}`;
        prevPageBtn.disabled = currentPage === 1;
        nextPageBtn.disabled = currentPage === totalPages;
      } else {
        paginationContainer.style.display = 'none';
      }
    } else {
      renderEmptyState();
    }
  } catch (error) {
    console.error('Transactions error:', error);
    renderEmptyState();
  }
}

// Render transactions
function renderTransactions(transactions) {
  if (!transactions || transactions.length === 0) {
    renderEmptyState();
    return;
  }
  
  let html = `
    <table class="transactions-table">
      <thead>
        <tr>
          <th>Tipo</th>
          <th>Descripción</th>
          <th>Monto</th>
          <th>Fecha</th>
        </tr>
      </thead>
      <tbody>
  `;
  
  for (const t of transactions) {
    const isIncome = t.direction === 'income';
    const icon = isIncome 
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12l7 7 7-7"/></svg>';
    
    let description = t.description || t.type;
    if (t.type === 'transfer') {
      if (isIncome && t.fromUsername) {
        description = `Recibido de ${t.fromUsername}`;
      } else if (!isIncome && t.toUsername) {
        description = `Transferencia a ${t.toUsername}`;
      }
    }
    
    html += `
      <tr>
        <td>
          <div class="transaction-type ${isIncome ? 'income' : 'expense'}">
            ${icon}
            <span style="text-transform: capitalize;">${t.type === 'payment' ? 'Pago' : t.type === 'transfer' ? 'Transferencia' : 'Depósito'}</span>
          </div>
        </td>
        <td>${description}</td>
        <td class="amount ${isIncome ? 'income' : 'expense'}">
          ${isIncome ? '+' : '-'}${formatCurrency(t.amount)}
        </td>
        <td class="date">${formatDate(t.createdAt)}</td>
      </tr>
    `;
  }
  
  html += '</tbody></table>';
  transactionsContainer.innerHTML = html;
}

// Render empty state
function renderEmptyState() {
  transactionsContainer.innerHTML = `
    <div class="empty-state">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="2" y="5" width="20" height="14" rx="2"/>
        <path d="M2 10h20"/>
      </svg>
      <p>No hay transacciones aún</p>
    </div>
  `;
  paginationContainer.style.display = 'none';
}

// Show section
function showSection(sectionName) {
  // Hide all sections
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  
  // Show selected section
  const section = document.getElementById(`${sectionName}Section`);
  if (section) {
    section.classList.add('active');
  }
}

// Make showSection globally accessible
window.showSection = showSection;

// Pagination handlers
prevPageBtn.addEventListener('click', () => {
  if (currentPage > 1) {
    loadTransactions(currentPage - 1);
  }
});

nextPageBtn.addEventListener('click', () => {
  if (currentPage < totalPages) {
    loadTransactions(currentPage + 1);
  }
});

// Transfer form
const transferForm = document.getElementById('transferForm');
const transferBtn = document.getElementById('transferBtn');
transferBtn.dataset.text = 'Realizar Transferencia';

transferForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const toAccountId = document.getElementById('toAccountId').value;
  const amount = parseFloat(document.getElementById('transferAmount').value);
  
  if (!toAccountId || !amount || amount <= 0) {
    showToast('Por favor ingresa una cuenta válida y un monto positivo', 'error');
    return;
  }
  
  if (amount > currentBalance) {
    showToast('Saldo insuficiente para realizar esta transferencia', 'error');
    return;
  }
  
  setButtonLoading(transferBtn, true);
  
  try {
    const response = await fetch(`${API_URL}/api/transactions/transfer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}`
      },
      body: JSON.stringify({ toAccountId: parseInt(toAccountId), amount: amount })
    });
    
    const data = await response.json();
    
    if (response.ok && data.success) {
      showToast('Transferencia realizada exitosamente', 'success');
      transferForm.reset();
      
      // Update balance
      currentBalance = data.data.newBalance;
      balanceAmount.textContent = formatCurrency(currentBalance);
      profileBalance.textContent = formatCurrency(currentBalance);
      localStorage.setItem('balance', currentBalance);
      
      // Refresh transactions
      loadTransactions(currentPage);
    } else {
      showToast(data.error || 'Error al realizar la transferencia', 'error');
    }
  } catch (error) {
    console.error('Transfer error:', error);
    showToast('Error de conexión. Intenta de nuevo.', 'error');
  } finally {
    setButtonLoading(transferBtn, false);
  }
});

// Payment form
const paymentForm = document.getElementById('paymentForm');
const paymentBtn = document.getElementById('paymentBtn');
paymentBtn.dataset.text = 'Realizar Pago';

paymentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const serviceType = document.getElementById('serviceType').value;
  const amount = parseFloat(document.getElementById('paymentAmount').value);
  
  if (!serviceType || !amount || amount <= 0) {
    showToast('Por selecciona un servicio e ingresa un monto positivo', 'error');
    return;
  }
  
  if (amount > currentBalance) {
    showToast('Saldo insuficiente para realizar este pago', 'error');
    return;
  }
  
  setButtonLoading(paymentBtn, true);
  
  try {
    const response = await fetch(`${API_URL}/api/transactions/pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}`
      },
      body: JSON.stringify({ serviceType, amount })
    });
    
    const data = await response.json();
    
    if (response.ok && data.success) {
      showToast(`Pago de ${serviceType} realizado exitosamente`, 'success');
      paymentForm.reset();
      
      // Update balance
      currentBalance = data.data.newBalance;
      balanceAmount.textContent = formatCurrency(currentBalance);
      profileBalance.textContent = formatCurrency(currentBalance);
      localStorage.setItem('balance', currentBalance);
      
      // Refresh transactions
      loadTransactions(currentPage);
    } else {
      showToast(data.error || 'Error al realizar el pago', 'error');
    }
  } catch (error) {
    console.error('Payment error:', error);
    showToast('Error de conexión. Intenta de nuevo.', 'error');
  } finally {
    setButtonLoading(paymentBtn, false);
  }
});

// Logout
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('accountId');
  localStorage.removeItem('username');
  localStorage.removeItem('balance');
  window.location.href = '/';
}

logoutBtn.addEventListener('click', logout);
if (logoutBtn2) logoutBtn2.addEventListener('click', logout);

// Set button loading state
function setButtonLoading(btn, loading) {
  if (loading) {
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div>';
  } else {
    btn.disabled = false;
    btn.innerHTML = `<span>${btn.dataset.text}</span>`;
  }
}

// Refresh balance periodically
setInterval(loadBalance, 30000);
