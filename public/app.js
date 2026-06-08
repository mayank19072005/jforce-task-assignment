document.addEventListener('DOMContentLoaded', () => {
  // DOM ELEMENT SELECTORS
  const authPanel = document.getElementById('auth-panel');
  const dashboardPanel = document.getElementById('dashboard-panel');
  const notificationContainer = document.getElementById('notification-container');
  const globalLoader = document.getElementById('global-loader');
  
  // Forms
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const addExpenseForm = document.getElementById('add-expense-form');
  
  // Navigation Links
  const goToRegisterBtn = document.getElementById('go-to-register');
  const goToLoginBtn = document.getElementById('go-to-login');
  
  // Dashboard Elements
  const dashFullNameTitle = document.getElementById('dash-fullname-title');
  const logoutBtn = document.getElementById('logout-btn');
  
  // Views
  const welcomeView = document.getElementById('dashboard-welcome-view');
  const formView = document.getElementById('dashboard-form-view');
  const listView = document.getElementById('dashboard-list-view');
  
  // View Nav Buttons
  const navToAdd = document.getElementById('nav-to-add');
  const navToList = document.getElementById('nav-to-list');
  const formBackBtn = document.getElementById('form-back-btn');
  const formToListBtn = document.getElementById('form-to-list-btn');
  const listBackBtn = document.getElementById('list-back-btn');
  const listToAddBtn = document.getElementById('list-to-add-btn');

  const formCardPanel = document.getElementById('form-card-panel');
  const formPanelTitle = document.getElementById('form-panel-title');
  const formPanelDesc = document.getElementById('form-panel-desc');
  const btnCancelEdit = document.getElementById('btn-cancel-edit');
  
  const expenseListContainer = document.getElementById('expense-list-container');
  const totalSpentDisplay = document.getElementById('total-spent-display');

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let loadedExpenses = [];

  // SESSION CHECK
  checkSession();

  // EVENT LISTENERS
  goToRegisterBtn.addEventListener('click', () => switchFormView('register'));
  goToLoginBtn.addEventListener('click', () => switchFormView('login'));
  loginForm.addEventListener('submit', handleLoginSubmit);
  registerForm.addEventListener('submit', handleRegisterSubmit);
  logoutBtn.addEventListener('click', handleLogout);
  addExpenseForm.addEventListener('submit', handleExpenseSubmit);
  btnCancelEdit.addEventListener('click', () => {
    exitEditMode();
    switchTrackerView('welcome');
  });

  // View navigation listeners
  navToAdd.addEventListener('click', () => {
    exitEditMode();
    switchTrackerView('form');
  });
  navToList.addEventListener('click', () => {
    loadExpenses();
    switchTrackerView('list');
  });
  formBackBtn.addEventListener('click', () => {
    exitEditMode();
    switchTrackerView('welcome');
  });
  formToListBtn.addEventListener('click', () => {
    loadExpenses();
    switchTrackerView('list');
  });
  listBackBtn.addEventListener('click', () => {
    switchTrackerView('welcome');
  });
  listToAddBtn.addEventListener('click', () => {
    exitEditMode();
    switchTrackerView('form');
  });

  // VIEW NAVIGATION & SWAPPING
  function switchFormView(view) {
    loginForm.style.opacity = '0';
    registerForm.style.opacity = '0';
    
    setTimeout(() => {
      clearFormErrors();
      if (view === 'register') {
        loginForm.classList.add('hidden');
        registerForm.classList.remove('hidden');
        registerForm.reset();
        setTimeout(() => { registerForm.style.opacity = '1'; }, 50);
      } else {
        registerForm.classList.add('hidden');
        loginForm.classList.remove('hidden');
        loginForm.reset();
        setTimeout(() => { loginForm.style.opacity = '1'; }, 50);
      }
    }, 250);
  }

  function switchTrackerView(viewName) {
    const views = [
      { name: 'welcome', el: welcomeView },
      { name: 'form', el: formView },
      { name: 'list', el: listView }
    ];
    
    views.forEach(v => { v.el.style.opacity = '0'; });
    
    setTimeout(() => {
      views.forEach(v => {
        if (v.name === viewName) {
          v.el.classList.remove('hidden');
          setTimeout(() => { v.el.style.opacity = '1'; }, 50);
        } else {
          v.el.classList.add('hidden');
        }
      });
    }, 200);
  }

  // FORM ERROR HANDLING
  function clearFormErrors() {
    document.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
  }

  // Highlight elements on validation error
  function showInputError(inputId, errorText) {
    const errorElement = document.getElementById(`${inputId}-error`);
    if (errorElement) {
      errorElement.textContent = errorText;
    }
  }

  // TOAST NOTIFICATIONS SYSTEM
  function showToast(type, title, message) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    `;
    notificationContainer.appendChild(toast);
    
    setTimeout(() => { toast.classList.add('show'); }, 10);
    
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => { toast.remove(); }, 300);
    }, 4000);
  }

  // API SESSION
  async function checkSession() {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        showDashboard(data.user);
      } else {
        authPanel.classList.remove('hidden');
        dashboardPanel.classList.add('hidden');
      }
    } catch (error) {
      console.error('Session check failed:', error);
      authPanel.classList.remove('hidden');
    }
  }

  function showDashboard(user) {
    authPanel.classList.add('hidden');
    dashboardPanel.classList.remove('hidden');
    
    dashFullNameTitle.textContent = user.fullName;

    exitEditMode();
    addExpenseForm.reset();
    setTodayDate();
    loadExpenses();
    switchTrackerView('welcome');
  }

  function toggleBtnLoading(button, isLoading) {
    const btnText = button.querySelector('.btn-text');
    const btnSpinner = button.querySelector('.btn-spinner');
    
    if (isLoading) {
      button.disabled = true;
      btnSpinner.classList.remove('hidden');
      btnText.style.opacity = '0.5';
    } else {
      button.disabled = false;
      btnSpinner.classList.add('hidden');
      btnText.style.opacity = '1';
    }
  }

  // LOGIN & REGISTER
  async function handleLoginSubmit(e) {
    e.preventDefault();
    clearFormErrors();

    const username = loginForm.username.value.trim();
    const password = loginForm.password.value;
    const submitBtn = document.getElementById('login-submit-btn');

    let isValid = true;
    if (!username) { showInputError('login-username', 'Username is required'); isValid = false; }
    if (!password) { showInputError('login-password', 'Password is required'); isValid = false; }
    if (!isValid) return;

    toggleBtnLoading(submitBtn, true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await response.json();

      if (response.ok) {
        showToast('success', 'Welcome Back!', 'Login successful');
        setTimeout(() => {
          showDashboard(data.user);
          loginForm.reset();
        }, 600);
      } else {
        showToast('error', 'Authentication Failed', data.error || 'Invalid credentials');
      }
    } catch (err) {
      console.error(err);
      showToast('error', 'Network Error', 'Server offline. Try again.');
    } finally {
      toggleBtnLoading(submitBtn, false);
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    clearFormErrors();

    const fullName = registerForm.fullName.value.trim();
    const username = registerForm.username.value.trim();
    const email = registerForm.email.value.trim();
    const password = registerForm.password.value;
    const submitBtn = document.getElementById('register-submit-btn');

    let isValid = true;
    if (!fullName) { showInputError('register-fullname', 'Full Name is required'); isValid = false; }
    if (!username) { showInputError('register-username', 'Username is required'); isValid = false; }
    if (!email) { showInputError('register-email', 'Email is required'); isValid = false; }
    else if (!EMAIL_REGEX.test(email)) { showInputError('register-email', 'Enter valid email'); isValid = false; }
    if (!password) { showInputError('register-password', 'Password is required'); isValid = false; }
    else if (password.length < 6) { showInputError('register-password', 'Min 6 characters required'); isValid = false; }

    if (!isValid) return;

    toggleBtnLoading(submitBtn, true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, username, email, password })
      });
      const data = await response.json();

      if (response.ok) {
        showToast('success', 'Account Created!', 'Please login now.');
        setTimeout(() => {
          switchFormView('login');
          document.getElementById('login-username').value = username;
        }, 1200);
      } else {
        showToast('error', 'Registration Failed', data.error || 'Please correct errors.');
      }
    } catch (err) {
      console.error(err);
      showToast('error', 'Network Error', 'Server offline.');
    } finally {
      toggleBtnLoading(submitBtn, false);
    }
  }

  async function handleLogout() {
    globalLoader.classList.remove('hidden');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (response.ok) {
        showToast('success', 'Logged Out', 'Successfully signed out.');
        setTimeout(() => {
          loginForm.reset();
          registerForm.reset();
          authPanel.classList.remove('hidden');
          dashboardPanel.classList.add('hidden');
          switchFormView('login');
          globalLoader.classList.add('hidden');
        }, 800);
      } else {
        showToast('error', 'Logout Failed', 'Failed to logout.');
        globalLoader.classList.add('hidden');
      }
    } catch (err) {
      console.error(err);
      globalLoader.classList.add('hidden');
    }
  }

  // EXPENSE TRACKER MANAGEMENT
  function setTodayDate() {
    const dateInput = document.getElementById('expense-date');
    if (dateInput) {
      dateInput.value = new Date().toISOString().split('T')[0];
    }
  }

  async function loadExpenses() {
    try {
      const response = await fetch('/api/expenses');
      if (response.ok) {
        const data = await response.json();
        loadedExpenses = data.expenses || [];
        renderExpenses(loadedExpenses);
      }
    } catch (error) {
      console.error(error);
    }
  }

  function renderExpenses(expenses) {
    expenseListContainer.innerHTML = '';
    let total = 0;

    if (expenses.length === 0) {
      expenseListContainer.innerHTML = `<div class="empty-list-placeholder text-center" style="color:#6b7280; font-style:italic; padding: 20px 0;">No expense items logged yet.</div>`;
    } else {
      expenses.forEach(exp => {
        total += exp.amount;
        const itemDiv = document.createElement('div');
        itemDiv.className = 'expense-item';
        itemDiv.id = `exp-item-${exp.id}`;

        itemDiv.innerHTML = `
          <div class="expense-item-header">
            <span class="expense-item-title">${escapeHtml(exp.title)}</span>
            <div class="actions-cell">
              <button type="button" class="btn-edit-row" data-id="${exp.id}">Edit</button>
              <button type="button" class="btn-delete-row" data-id="${exp.id}">Delete</button>
            </div>
          </div>
          <div class="expense-item-detail"><strong>Amount:</strong> $${exp.amount.toFixed(2)}</div>
          <div class="expense-item-detail"><strong>Date:</strong> ${exp.date}</div>
          ${exp.description ? `<div class="expense-item-detail"><strong>Description:</strong> ${escapeHtml(exp.description)}</div>` : ''}
        `;

        itemDiv.querySelector('.btn-edit-row').addEventListener('click', () => enterEditMode(exp.id));
        itemDiv.querySelector('.btn-delete-row').addEventListener('click', () => deleteExpense(exp.id));

        expenseListContainer.appendChild(itemDiv);
      });
    }
    totalSpentDisplay.textContent = `$${total.toFixed(2)}`;
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function enterEditMode(expenseId) {
    const expense = loadedExpenses.find(e => e.id === expenseId);
    if (!expense) return;

    document.getElementById('editing-expense-id').value = expense.id;
    addExpenseForm.title.value = expense.title;
    addExpenseForm.amount.value = expense.amount.toFixed(2);
    addExpenseForm.date.value = expense.date;
    addExpenseForm.description.value = expense.description || '';

    formCardPanel.classList.add('edit-mode');
    formPanelTitle.textContent = 'Update Expense';
    
    const submitBtnText = document.querySelector('#expense-submit-btn .btn-text');
    if (submitBtnText) submitBtnText.textContent = 'Update Expense';

    btnCancelEdit.classList.remove('hidden');
    switchTrackerView('form');
  }

  function exitEditMode() {
    document.getElementById('editing-expense-id').value = '';
    addExpenseForm.reset();
    clearFormErrors();
    setTodayDate();

    formCardPanel.classList.remove('edit-mode');
    formPanelTitle.textContent = 'Add New Expense';

    const submitBtnText = document.querySelector('#expense-submit-btn .btn-text');
    if (submitBtnText) submitBtnText.textContent = 'Add Expense';

    btnCancelEdit.classList.add('hidden');
  }

  async function handleExpenseSubmit(e) {
    e.preventDefault();
    clearFormErrors();

    const title = addExpenseForm.title.value.trim();
    const amount = addExpenseForm.amount.value.trim();
    const date = addExpenseForm.date.value;
    const description = addExpenseForm.description.value.trim();
    const category = 'Others';
    
    const editingId = document.getElementById('editing-expense-id').value;
    const submitBtn = document.getElementById('expense-submit-btn');

    let isValid = true;
    if (!title) { showInputError('expense-title', 'Title is required'); isValid = false; }
    if (!amount) { showInputError('expense-amount', 'Amount is required'); isValid = false; }
    else {
      const num = parseFloat(amount);
      if (isNaN(num) || num <= 0) {
        showInputError('expense-amount', 'Enter a valid positive number');
        isValid = false;
      }
    }
    if (!date) { showInputError('expense-date', 'Date is required'); isValid = false; }

    if (!isValid) return;

    toggleBtnLoading(submitBtn, true);

    const isEditing = !!editingId;
    const url = isEditing ? `/api/expenses/${editingId}` : '/api/expenses';
    const method = isEditing ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, amount, category, date, description })
      });
      const data = await response.json();

      if (response.ok) {
        showToast('success', isEditing ? 'Expense Updated' : 'Expense Logged', 'Operation successful');
        exitEditMode();
        loadExpenses();
        switchTrackerView('list');
      } else {
        showToast('error', 'Operation Failed', data.error || 'Server error occurred');
      }
    } catch (error) {
      console.error(error);
      showToast('error', 'Network Error', 'Could not save expense.');
    } finally {
      toggleBtnLoading(submitBtn, false);
    }
  }

  async function deleteExpense(expenseId) {
    if (!confirm('Are you sure you want to delete this expense record?')) return;
    globalLoader.classList.remove('hidden');

    try {
      const response = await fetch(`/api/expenses/${expenseId}`, { method: 'DELETE' });
      if (response.ok) {
        showToast('success', 'Expense Deleted', 'Expense record was removed successfully.');
        const editingId = document.getElementById('editing-expense-id').value;
        if (editingId === expenseId) {
          exitEditMode();
        }
        loadExpenses();
      } else {
        showToast('error', 'Delete Failed', 'Could not delete item.');
      }
    } catch (error) {
      console.error(error);
      showToast('error', 'Network Error', 'Could not delete expense.');
    } finally {
      globalLoader.classList.add('hidden');
    }
  }
});
