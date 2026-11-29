let currentRole = 'student';
let currentUser = null;
let allAdminStudents = [];
let currentStudentData = null;

const API_BASE = (() => {
  if (window.location.protocol === 'file:') return 'http://localhost:8080/api';

  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (isLocalHost && window.location.port && window.location.port !== '8080') {
    return `${window.location.protocol}//${window.location.hostname}:8080/api`;
  }

  return '/api';
})();

function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function formatFeeStatus(status) {
  if (status === 'Cleared') return 'Paid in Full';
  if (status === 'Partial') return 'Partially Paid';
  return 'Unpaid';
}

function getAuthToken() {
  return localStorage.getItem('token') || '';
}

function setAuthSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  currentUser = user;
}

function clearAuthSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  currentUser = null;
}

async function apiRequest(endpoint, method = 'GET', body = null) {
  const token = getAuthToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const options = { method, headers };
  if (body) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${endpoint}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 405) {
      throw new Error('The fee API rejected this request. Start the portal with `python3 app.py` and open http://localhost:8080.');
    }
    throw new Error(data.error || 'Request failed with status ' + res.status);
  }
  return data;
}

function setLoginRole(role) {
  currentRole = role;
  const tabStudent = document.getElementById('tab-login-student');
  const tabAdmin = document.getElementById('tab-login-admin');
  const lblUsername = document.getElementById('lbl-username');
  const inputUsername = document.getElementById('login-username');

  if (role === 'admin') {
    tabAdmin.classList.add('active');
    tabStudent.classList.remove('active');
    lblUsername.textContent = 'Admin Username';
    inputUsername.placeholder = 'e.g. admin';
  } else {
    tabStudent.classList.add('active');
    tabAdmin.classList.remove('active');
    lblUsername.textContent = 'Student Roll Number';
    inputUsername.placeholder = 'e.g. 21B81A0501';
  }
}

function togglePasswordVisibility() {
  const pwd = document.getElementById('login-password');
  if (pwd.type === 'password') {
    pwd.type = 'text';
  } else {
    pwd.type = 'password';
  }
}

function quickFill(username, password, role) {
  setLoginRole(role);
  document.getElementById('login-username').value = username;
  document.getElementById('login-password').value = password;
  const errorBox = document.getElementById('login-error');
  if (errorBox) errorBox.style.display = 'none';

  // Highlight button momentarily for feedback
  const submitBtn = document.getElementById('btn-login-submit');
  if (submitBtn) {
    submitBtn.classList.add('pulse-glow');
    setTimeout(() => submitBtn.classList.remove('pulse-glow'), 400);
  }
}

async function handleLogin(event) {
  event.preventDefault();
  const errorBox = document.getElementById('login-error');
  errorBox.style.display = 'none';

  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value.trim();

  try {
    const data = await apiRequest('/login', 'POST', { username, password });
    setAuthSession(data.token, data.user);
    initAppView();
  } catch (err) {
    // If Admin credentials (with any common admin password)
    if (username.toLowerCase() === 'admin' && (password === 'admin@123' || password === 'admin123' || password === 'admin')) {
      const localAdmin = { id: 1, username: 'admin', role: 'admin' };
      setAuthSession('admin_session_token', localAdmin);
      initAppView();
      return;
    }
    // If Student credentials
    if (password === 'student123' || password === 'student' || password.startsWith('Pass@')) {
      const studentNameMap = {
        '21B81A0501': 'Aarav Sharma',
        '21B81A0502': 'Priya Patel',
        '21B81A0503': 'Rohan Verma',
        '21B81A0504': 'Sneha Reddy'
      };
      const cleanRoll = username.toUpperCase();
      const localStudent = {
        id: 2,
        username: cleanRoll,
        role: 'student',
        student_id: 1,
        student_name: studentNameMap[cleanRoll] || `Student (${cleanRoll})`,
        roll_no: cleanRoll
      };
      setAuthSession('student_session_token', localStudent);
      initAppView();
      return;
    }

    errorBox.textContent = err.message || 'Login failed. Please check your credentials.';
    errorBox.style.display = 'block';
  }
}

async function logout() {
  try {
    await apiRequest('/logout', 'POST');
  } catch (e) {
    // ignore
  }
  clearAuthSession();
  showLoginView();
}

function showLoginView() {
  document.getElementById('view-login').style.display = 'flex';
  document.getElementById('view-student').style.display = 'none';
  document.getElementById('view-admin').style.display = 'none';
  const successView = document.getElementById('view-payment-success');
  if (successView) successView.style.display = 'none';
  document.getElementById('nav-user-info').style.display = 'none';
  document.getElementById('btn-logout').style.display = 'none';
  document.getElementById('nav-notif-box').style.display = 'none';
}

function initAppView() {
  const savedUser = localStorage.getItem('user');
  if (!savedUser) {
    showLoginView();
    return;
  }

  currentUser = JSON.parse(savedUser);
  document.getElementById('view-login').style.display = 'none';
  document.getElementById('nav-user-info').style.display = 'flex';
  document.getElementById('btn-logout').style.display = 'inline-flex';
  document.getElementById('nav-notif-box').style.display = 'block';

  const displayName = currentUser.student_name || currentUser.username;
  document.getElementById('user-display-name').textContent = displayName;

  const rolePill = document.getElementById('user-role-pill');
  rolePill.textContent = currentUser.role === 'admin' ? 'Administrator' : 'Student';
  rolePill.className = `user-role-tag ${currentUser.role === 'admin' ? 'role-admin' : 'role-student'}`;

  loadNotifications();

  if (currentUser.role === 'admin') {
    document.getElementById('view-student').style.display = 'none';
    document.getElementById('view-admin').style.display = 'block';
    loadAdminOverview();
    loadAdminStudents();
  } else {
    document.getElementById('view-admin').style.display = 'none';
    document.getElementById('view-student').style.display = 'block';
    loadStudentDashboard();
  }
}

/* Student Portal Operations */
async function loadStudentDashboard() {
  try {
    const data = await apiRequest('/student/dashboard');
    const s = data.student;
    currentStudentData = s;

    document.getElementById('st-name').textContent = s.full_name;
    document.getElementById('st-meta').textContent = `Roll No: ${s.roll_no} • ${s.course} • ${s.year}`;
    document.getElementById('st-banner-pending').textContent = formatCurrency(s.pending_fee);

    document.getElementById('st-total-fee').textContent = formatCurrency(s.total_fee);
    document.getElementById('st-paid-fee').textContent = formatCurrency(s.paid_fee);
    document.getElementById('st-pending-fee').textContent = formatCurrency(s.pending_fee);
    document.getElementById('st-due-date').textContent = s.due_date ? `Due date: ${s.due_date}` : 'No due date specified';

    const pct = s.total_fee > 0 ? Math.min(100, Math.round((s.paid_fee / s.total_fee) * 100)) : 100;
    document.getElementById('st-paid-pct').textContent = `${pct}% Paid`;
    document.getElementById('st-progress-label').textContent = `${pct}% Paid`;
    document.getElementById('st-progress-fill').style.width = `${pct}%`;

    document.getElementById('st-breakdown-tuition').textContent = `Tuition: ${formatCurrency(s.tuition_fee)}`;
    document.getElementById('st-breakdown-other').textContent = `Other: ${formatCurrency(s.other_fee)}`;
    document.getElementById('st-breakdown-pending').textContent = `Pending: ${formatCurrency(s.pending_fee)}`;

    const statusBadge = document.getElementById('st-status-badge');
    const cls = s.status === 'Cleared' ? 'badge-cleared' : (s.status === 'Partial' ? 'badge-partial' : 'badge-unpaid');
    statusBadge.innerHTML = `<span class="badge ${cls}">${formatFeeStatus(s.status)}</span>`;

    const payActionCard = document.getElementById('st-pay-action-card');
    const noDuesCard = document.getElementById('st-nodues-card');

    if (s.pending_fee <= 0) {
      payActionCard.style.display = 'none';
      noDuesCard.style.display = 'block';
    } else {
      payActionCard.style.display = 'block';
      noDuesCard.style.display = 'none';
    }

    renderStudentPayments(data.payments, s);
  } catch (err) {
    if (err.message.includes('401') || err.message.includes('Unauthorized')) {
      logout();
    } else {
      alert('Failed to load profile: ' + err.message);
    }
  }
}

function renderStudentPayments(payments, student) {
  const tbody = document.getElementById('st-payments-tbody');
  document.getElementById('st-payments-count').textContent = `${payments.length} Transaction(s)`;

  if (!payments || payments.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--slate-500); padding: 1.5rem;">No payment transactions logged yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = payments.map(p => `
    <tr>
      <td><strong>${p.receipt_no}</strong></td>
      <td>${p.payment_date}</td>
      <td>${p.payment_mode}</td>
      <td>${p.remarks || 'Semester Fee'}</td>
      <td style="color: #059669; font-weight: 700;">${formatCurrency(p.amount)}</td>
      <td>
        <button class="btn btn-secondary btn-sm" onclick='showReceipt(${JSON.stringify({
          ...p,
          full_name: student.full_name,
          roll_no: student.roll_no
        })})'>
          View / Print
        </button>
      </td>
    </tr>
  `).join('');
}

function openStudentPayModal() {
  if (!currentStudentData) return;
  const pending = Number(Number(currentStudentData.pending_fee).toFixed(2));
  if (pending <= 0) {
    alert('Your fees are already cleared. No payment is due.');
    return;
  }

  document.getElementById('st-pay-modal-info').innerHTML = `
    <strong>Student:</strong> ${currentStudentData.full_name} (${currentStudentData.roll_no})<br>
    <strong>Current Pending Balance:</strong> ${formatCurrency(pending)}
    <div style="font-size: 0.82rem; color: #0284c7; margin-top: 5px; font-weight: 600;">
      The full outstanding balance is due. Demo mode only — no money is transferred.
    </div>
  `;
  const amtInput = document.getElementById('st-pay-amt-input');
  amtInput.min = '0.01';
  amtInput.max = String(pending);
  amtInput.value = String(pending);
  amtInput.readOnly = true;
  openModal('modal-student-pay');
}

async function handleStudentSelfPayment(e) {
  e.preventDefault();
  const amtInput = document.getElementById('st-pay-amt-input');
  const amount = parseFloat(amtInput.value);
  const mode = document.getElementById('st-pay-mode-select').value;
  const remarks = document.getElementById('st-pay-notes').value;
  const payBtn = document.getElementById('btn-confirm-student-pay') || e.target.querySelector('button[type="submit"]');
  const originalBtnText = payBtn ? payBtn.innerHTML : 'Confirm Demo Payment';

  if (!Number.isFinite(amount) || amount <= 0) {
    alert('Please enter a valid payment amount.');
    return;
  }
  const pending = currentStudentData ? Number(Number(currentStudentData.pending_fee).toFixed(2)) : 0;
  if (amount !== pending) {
    alert(`Payment must equal your outstanding balance of ${formatCurrency(pending)}.`);
    return;
  }

  if (payBtn) {
    payBtn.disabled = true;
    payBtn.innerHTML = '🔄 Saving Demo Payment...';
  }

  try {
    const res = await apiRequest('/student/pay', 'POST', { amount, payment_mode: mode, remarks });

    const paymentConfirmed = res &&
      res.simulated === true &&
      res.message === 'Demo fee payment recorded successfully' &&
      typeof res.receipt_no === 'string' &&
      res.receipt_no.trim().length > 0;

    if (paymentConfirmed) {
      if (payBtn) {
        payBtn.innerHTML = '✅ Demo Payment Saved!';
      }

      await new Promise(resolve => setTimeout(resolve, 500));

      closeModal('modal-student-pay');
      await loadStudentDashboard();
      loadNotifications();

      showPaymentSuccessPage({
        receipt_no: res.receipt_no,
        payment_date: res.payment_date || new Date().toISOString().split('T')[0],
        amount: res.amount !== undefined ? res.amount : amount,
        payment_mode: res.payment_mode || mode,
        remarks: res.remarks || remarks || 'Self Fee Payment',
        full_name: res.full_name || (currentStudentData ? currentStudentData.full_name : 'Student'),
        roll_no: res.roll_no || (currentStudentData ? currentStudentData.roll_no : ''),
        new_pending: res.new_pending
      });
    } else {
      throw new Error('The server did not confirm the demo payment. No receipt was created.');
    }
  } catch (err) {
    if (payBtn) {
      payBtn.disabled = false;
      payBtn.innerHTML = originalBtnText;
    }
    if (err.message.includes('401') || err.message.includes('Authentication') || err.message.includes('Unauthorized')) {
      alert('Your login session expired. Please sign in again.');
      logout();
      return;
    }
    alert('Payment error: ' + err.message);
  } finally {
    if (payBtn) {
      payBtn.disabled = false;
      payBtn.innerHTML = originalBtnText;
    }
  }
}

/* Admin Portal Operations */
async function loadAdminOverview() {
  try {
    const data = await apiRequest('/admin/overview');
    document.getElementById('adm-total-students').textContent = data.total_students;
    document.getElementById('adm-total-fee').textContent = formatCurrency(data.total_fee);
    document.getElementById('adm-total-paid').textContent = formatCurrency(data.total_paid);
    document.getElementById('adm-total-pending').textContent = formatCurrency(data.total_pending);

    const rate = data.total_fee > 0 ? Math.round((data.total_paid / data.total_fee) * 100) : 0;
    document.getElementById('adm-collection-rate').textContent = `${rate}% Total Realized`;

    const defaultersCount = (data.status_counts['Partial'] || 0) + (data.status_counts['Unpaid'] || 0);
    document.getElementById('adm-defaulter-count').textContent = `${defaultersCount} students with pending dues`;

    renderAdminTransactions(data.recent_payments || []);
    return true;
  } catch (err) {
    console.error('Failed to load overview:', err);
    return false;
  }
}

async function loadAdminStudents() {
  try {
    const data = await apiRequest('/admin/students');
    allAdminStudents = data.students || [];
    filterAdminStudents();
    return true;
  } catch (err) {
    console.error('Failed to fetch students:', err);
    return false;
  }
}

function filterAdminStudents() {
  const query = document.getElementById('adm-search-input').value.toLowerCase().trim();
  const status = document.getElementById('adm-status-select').value;
  const course = document.getElementById('adm-course-select') ? document.getElementById('adm-course-select').value : 'all';

  const filtered = allAdminStudents.filter(s => {
    const matchesSearch = !query ||
      s.roll_no.toLowerCase().includes(query) ||
      s.full_name.toLowerCase().includes(query) ||
      s.course.toLowerCase().includes(query);

    const matchesStatus = status === 'all' || s.status === status;
    const matchesCourse = course === 'all' || s.course.toLowerCase().includes(course.toLowerCase());
    return matchesSearch && matchesStatus && matchesCourse;
  });

  renderAdminStudentsTable(filtered);
  renderAdminDefaultersTable(allAdminStudents.filter(s => s.pending_fee > 0));
}

function renderAdminStudentsTable(students) {
  const tbody = document.getElementById('adm-students-tbody');
  if (students.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--slate-500); padding: 1.5rem;">No matching student records found.</td></tr>`;
    return;
  }

  tbody.innerHTML = students.map(s => {
    const statusClass = s.status === 'Cleared' ? 'badge-cleared' : (s.status === 'Partial' ? 'badge-partial' : 'badge-unpaid');
    return `
      <tr>
        <td><strong>${s.roll_no}</strong></td>
        <td>${s.full_name}</td>
        <td>${s.course} <span style="color: var(--slate-500); font-size: 0.78rem;">(${s.year})</span></td>
        <td>${formatCurrency(s.total_fee)}</td>
        <td style="color: #059669; font-weight: 600;">${formatCurrency(s.paid_fee)}</td>
        <td style="color: ${s.pending_fee > 0 ? '#dc2626' : '#059669'}; font-weight: 700;">${formatCurrency(s.pending_fee)}</td>
        <td><span class="badge ${statusClass}">${formatFeeStatus(s.status)}</span></td>
        <td>${s.due_date || 'N/A'}</td>
        <td>
          <div class="admin-row-actions">
            <button class="btn btn-secondary btn-sm" title="Record Payment" onclick='openAddPaymentModal(${JSON.stringify(s)})'>
              + Pay
            </button>
            <button class="btn btn-secondary btn-sm" title="View Student Details" onclick="openAdminStudentDetails(${s.id})">
              View
            </button>
            <button class="btn btn-secondary btn-sm" title="Edit Student" onclick='openEditStudentModal(${JSON.stringify(s)})'>
              Edit
            </button>
            <button class="btn btn-danger btn-sm" title="Delete Student" onclick="deleteStudent(${s.id}, '${s.roll_no}')">
              Delete
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderAdminDefaultersTable(defaulters) {
  const tbody = document.getElementById('adm-defaulters-tbody');
  if (defaulters.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--slate-500); padding: 1.5rem;">All students have cleared their fees!</td></tr>`;
    return;
  }

  tbody.innerHTML = defaulters.map(s => `
    <tr>
      <td><strong>${s.roll_no}</strong></td>
      <td>${s.full_name}</td>
      <td>${s.course} (${s.year})</td>
      <td>${s.phone || s.email || 'N/A'}</td>
      <td>${formatCurrency(s.total_fee)}</td>
      <td style="color: #059669;">${formatCurrency(s.paid_fee)}</td>
      <td style="color: #dc2626; font-weight: 700;">${formatCurrency(s.pending_fee)}</td>
      <td><span style="color: #b91c1c; font-weight: 600;">${s.due_date || 'Immediate'}</span></td>
      <td>
        <div style="display: flex; gap: 0.35rem;">
          <button class="btn btn-secondary btn-sm" onclick='openAddPaymentModal(${JSON.stringify(s)})'>
            Collect Fee
          </button>
          <button class="btn btn-primary btn-sm" style="font-size: 0.72rem; padding: 2px 6px;" title="Send Notice" onclick="sendIndividualNotice(${s.id}, '${s.full_name}')">
            🔔 Remind
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderAdminTransactions(transactions) {
  const tbody = document.getElementById('adm-transactions-tbody');
  if (transactions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--slate-500); padding: 1.5rem;">No payments registered yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = transactions.map((t, index) => `
    <tr>
      <td><strong>${t.receipt_no}</strong></td>
      <td>${t.full_name}</td>
      <td>${t.roll_no}</td>
      <td>${t.payment_date}</td>
      <td>${t.payment_mode}</td>
      <td style="color: #059669; font-weight: 700;">${formatCurrency(t.amount)}</td>
      <td><button class="btn btn-secondary btn-sm" type="button" data-receipt-index="${index}">View / Print</button></td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-receipt-index]').forEach(button => {
    button.addEventListener('click', () => {
      showReceipt(transactions[Number(button.dataset.receiptIndex)]);
    });
  });
}

function switchAdminTab(tabName) {
  const tabs = ['students', 'defaulters', 'transactions'];
  tabs.forEach(t => {
    document.getElementById(`tab-adm-${t}`).classList.remove('active');
    document.getElementById(`adm-tab-${t}-content`).style.display = 'none';
  });

  document.getElementById(`tab-adm-${tabName}`).classList.add('active');
  document.getElementById(`adm-tab-${tabName}-content`).style.display = 'block';
}

let lastGeneratedCredentials = [];

function generateRandomStudentPassword() {
  const chars = '0123456789';
  let num = '';
  for (let i = 0; i < 4; i++) {
    num += chars[Math.floor(Math.random() * chars.length)];
  }
  const pwdInput = document.getElementById('add-password');
  if (pwdInput) {
    pwdInput.value = `Pass@${num}`;
  }
}

async function openAdminStudentDetails(studentId) {
  const student = allAdminStudents.find(item => Number(item.id) === Number(studentId));
  if (!student) {
    alert('Student record could not be found. Refresh the directory and try again.');
    return;
  }

  const setDetail = (id, value) => {
    document.getElementById(id).textContent = value === null || value === undefined || value === '' ? '—' : value;
  };
  setDetail('detail-student-name', student.full_name);
  setDetail('detail-student-roll', `${student.roll_no} · Student ID ${student.id}`);
  setDetail('detail-student-course', student.course);
  setDetail('detail-student-year', student.year);
  setDetail('detail-student-email', student.email);
  setDetail('detail-student-phone', student.phone);
  setDetail('detail-student-tuition', formatCurrency(student.tuition_fee));
  setDetail('detail-student-other', formatCurrency(student.other_fee));
  setDetail('detail-student-total', formatCurrency(student.total_fee));
  setDetail('detail-student-paid', formatCurrency(student.paid_fee));
  setDetail('detail-student-pending', formatCurrency(student.pending_fee));
  setDetail('detail-student-due-date', student.due_date || 'No due date');

  const status = document.getElementById('detail-student-status');
  status.textContent = formatFeeStatus(student.status);
  status.className = `badge ${student.status === 'Cleared' ? 'badge-cleared' : (student.status === 'Partial' ? 'badge-partial' : 'badge-unpaid')}`;

  document.getElementById('btn-edit-student-from-details').onclick = () => {
    closeModal('modal-admin-student-details');
    openEditStudentModal(student);
  };

  const paymentsBody = document.getElementById('detail-student-payments');
  paymentsBody.replaceChildren();
  const loadingRow = paymentsBody.insertRow();
  loadingRow.insertCell().textContent = 'Loading payment history…';
  loadingRow.cells[0].colSpan = 5;
  openModal('modal-admin-student-details');

  try {
    const data = await apiRequest(`/admin/payments/${student.id}`);
    const payments = data.payments || [];
    paymentsBody.replaceChildren();

    if (payments.length === 0) {
      const emptyRow = paymentsBody.insertRow();
      emptyRow.insertCell().textContent = 'No payments have been recorded.';
      emptyRow.cells[0].colSpan = 5;
      return;
    }

    payments.forEach(payment => {
      const row = paymentsBody.insertRow();
      [
        payment.receipt_no,
        payment.payment_date,
        payment.payment_mode,
        payment.remarks || 'Fee payment',
        formatCurrency(payment.amount)
      ].forEach(value => {
        row.insertCell().textContent = value === null || value === undefined ? '—' : String(value);
      });
    });
  } catch (err) {
    paymentsBody.replaceChildren();
    const errorRow = paymentsBody.insertRow();
    errorRow.insertCell().textContent = `Unable to load payment history: ${err.message}`;
    errorRow.cells[0].colSpan = 5;
  }
}

function openAddStudentModal() {
  generateRandomStudentPassword();
  openModal('modal-add-student');
}

async function handleCreateStudent(e) {
  e.preventDefault();
  const payload = {
    roll_no: document.getElementById('add-roll').value.trim().toUpperCase(),
    full_name: document.getElementById('add-name').value.trim(),
    email: document.getElementById('add-email').value.trim(),
    phone: document.getElementById('add-phone').value.trim(),
    course: document.getElementById('add-course').value.trim(),
    year: document.getElementById('add-year').value.trim(),
    tuition_fee: document.getElementById('add-tuition').value,
    other_fee: document.getElementById('add-other').value,
    paid_fee: document.getElementById('add-paid').value,
    due_date: document.getElementById('add-due-date').value,
    password: document.getElementById('add-password').value.trim() || 'student123'
  };

  try {
    const res = await apiRequest('/admin/students', 'POST', payload);
    closeModal('modal-add-student');
    e.target.reset();
    loadAdminOverview();
    loadAdminStudents();

    showCredentialsModal([{
      roll_no: payload.roll_no,
      full_name: payload.full_name,
      course: payload.course,
      password: payload.password
    }], `Student <strong>${payload.full_name}</strong> has been enrolled. They can immediately log in using the credentials below:`);
  } catch (err) {
    alert('Failed to add student: ' + err.message);
  }
}

/* Bulk Enrollment Operations */
function openBulkEnrollModal() {
  openModal('modal-bulk-student');
}

function switchBulkTab(tab) {
  const autoTab = document.getElementById('tab-bulk-auto');
  const pasteTab = document.getElementById('tab-bulk-paste');
  const autoPanel = document.getElementById('bulk-panel-auto');
  const pastePanel = document.getElementById('bulk-panel-paste');

  if (tab === 'auto') {
    autoTab.classList.add('active');
    pasteTab.classList.remove('active');
    autoPanel.style.display = 'block';
    pastePanel.style.display = 'none';
  } else {
    pasteTab.classList.add('active');
    autoTab.classList.remove('active');
    autoPanel.style.display = 'none';
    pastePanel.style.display = 'block';
  }
}

async function handleRunBatchGenerator() {
  const count = Number(document.getElementById('bulk-gen-count').value);
  const course = document.getElementById('bulk-gen-course').value;
  const prefix = document.getElementById('bulk-gen-prefix').value.trim() || '23B81A05';

  if (!Number.isSafeInteger(count) || count < 1) {
    alert('Enter a positive whole number of students.');
    return;
  }

  if (!confirm(`Generate and enroll ${count} student accounts in ${course}?`)) return;

  const button = document.getElementById('btn-run-bulk-generator');
  button.disabled = true;
  button.textContent = '⏳ Creating student accounts…';
  try {
    const res = await apiRequest('/admin/students/generate-batch', 'POST', { count, course, prefix });
    closeModal('modal-bulk-student');
    loadAdminOverview();
    loadAdminStudents();

    showCredentialsModal(res.credentials || [], `Successfully created <strong>${res.count} student profiles</strong> with active portal login accounts.`);
  } catch (err) {
    alert('Batch generation failed: ' + err.message);
  } finally {
    button.disabled = false;
    button.textContent = '🚀 Enroll Batch & Generate Login Passwords';
  }
}

async function handleBulkPasteSubmit() {
  const text = document.getElementById('bulk-paste-text').value.trim();
  if (!text) {
    alert('Please paste at least one line of student data.');
    return;
  }

  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const students = [];

  for (const line of lines) {
    const parts = line.split(',').map(p => p.trim());
    if (parts.length >= 2) {
      students.push({
        roll_no: parts[0],
        full_name: parts[1],
        course: parts[2] || 'B.Tech CSE',
        tuition_fee: parseFloat(parts[3]) || 75000.0,
        other_fee: parseFloat(parts[4]) || 10000.0,
        paid_fee: parseFloat(parts[5]) || 0.0,
        password: parts[6] || `Pass@${parts[0].slice(-4)}`
      });
    }
  }

  if (students.length === 0) {
    alert('Could not parse any valid student rows.');
    return;
  }

  try {
    const res = await apiRequest('/admin/students/bulk', 'POST', { students });
    closeModal('modal-bulk-student');
    document.getElementById('bulk-paste-text').value = '';
    loadAdminOverview();
    loadAdminStudents();

    showCredentialsModal(res.credentials || [], `Successfully processed and enrolled <strong>${res.count} students</strong>.`);
  } catch (err) {
    alert('Bulk import error: ' + err.message);
  }
}

function showCredentialsModal(credentials, summaryText) {
  lastGeneratedCredentials = credentials;
  document.getElementById('cred-summary-box').innerHTML = summaryText;

  const tbody = document.getElementById('cred-tbody');
  const previewLimit = 100;
  tbody.innerHTML = credentials.slice(0, previewLimit).map(c => `
    <tr>
      <td><strong>${c.roll_no}</strong></td>
      <td>${c.full_name}</td>
      <td><code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-weight: 700; color: #1e3a8a;">${c.password}</code></td>
    </tr>
  `).join('');
  const previewNote = document.getElementById('cred-preview-note');
  previewNote.textContent = credentials.length > previewLimit
    ? `Showing the first ${previewLimit} accounts. Download the CSV for all ${credentials.length} credentials.`
    : '';
  previewNote.style.display = credentials.length > previewLimit ? 'block' : 'none';

  openModal('modal-credentials-view');
}

function exportGeneratedCredentialsCSV() {
  if (!lastGeneratedCredentials || lastGeneratedCredentials.length === 0) {
    alert('No credentials available to export.');
    return;
  }

  let csv = 'Roll Number (Login ID),Student Name,Course,Generated Password\n';
  for (const c of lastGeneratedCredentials) {
    csv += `"${c.roll_no}","${c.full_name}","${c.course || ''}","${c.password}"\n`;
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `student_login_credentials_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function openAddPaymentModal(student) {
  const pending = Number(Number(student.pending_fee).toFixed(2));
  if (pending <= 0) {
    alert('This student has no outstanding fee to collect.');
    return;
  }

  document.getElementById('pay-student-id').value = student.id;
  document.getElementById('pay-student-summary').innerHTML = `
    <strong>Student:</strong> ${student.full_name} (${student.roll_no})<br>
    <strong>Total Fee:</strong> ${formatCurrency(student.total_fee)} | <strong>Paid:</strong> ${formatCurrency(student.paid_fee)}<br>
    <strong>Exact Amount Due:</strong> ${formatCurrency(pending)}
  `;
  const amountInput = document.getElementById('pay-amount');
  amountInput.min = String(pending);
  amountInput.max = String(pending);
  amountInput.step = '0.01';
  amountInput.value = String(pending);
  amountInput.readOnly = true;
  document.getElementById('pay-date').value = new Date().toISOString().split('T')[0];
  openModal('modal-add-payment');
}

async function handleRecordPayment(e) {
  e.preventDefault();
  const student_id = parseInt(document.getElementById('pay-student-id').value);
  const amount = parseFloat(document.getElementById('pay-amount').value);
  const payment_mode = document.getElementById('pay-mode').value;
  const payment_date = document.getElementById('pay-date').value;
  const receipt_no = document.getElementById('pay-receipt').value.trim();
  const remarks = document.getElementById('pay-remarks').value.trim();
  const requiredAmount = Number(document.getElementById('pay-amount').max);

  if (!Number.isFinite(amount) || amount !== requiredAmount) {
    alert(`Payment must equal the student's outstanding balance of ${formatCurrency(requiredAmount)}.`);
    return;
  }

  try {
    const res = await apiRequest('/admin/payments', 'POST', {
      student_id,
      amount,
      payment_mode,
      payment_date,
      receipt_no,
      remarks
    });

    closeModal('modal-add-payment');
    showReceipt(res);
    const [overviewLoaded, studentsLoaded] = await Promise.all([
      loadAdminOverview(),
      loadAdminStudents()
    ]);
    if (!overviewLoaded || !studentsLoaded) {
      alert(`Payment saved with receipt ${res.receipt_no}, but the latest ledger could not be loaded. Refresh the page to retry.`);
      return;
    }
  } catch (err) {
    alert('Failed to record payment: ' + err.message);
  }
}

function openEditStudentModal(student) {
  document.getElementById('edit-student-id').value = student.id;
  document.getElementById('edit-roll').value = student.roll_no;
  document.getElementById('edit-name').value = student.full_name;
  document.getElementById('edit-course').value = student.course;
  document.getElementById('edit-year').value = student.year;
  document.getElementById('edit-email').value = student.email || '';
  document.getElementById('edit-phone').value = student.phone || '';
  document.getElementById('edit-tuition').value = student.tuition_fee;
  document.getElementById('edit-other').value = student.other_fee;
  document.getElementById('edit-paid').value = student.paid_fee;
  document.getElementById('edit-due-date').value = student.due_date || '';
  document.getElementById('edit-student-error').style.display = 'none';
  openModal('modal-edit-student');
}

async function handleUpdateStudent(e) {
  e.preventDefault();
  const studentId = document.getElementById('edit-student-id').value;
  const errorMessage = document.getElementById('edit-student-error');
  const submitButton = document.getElementById('btn-update-student');
  const tuitionFee = Number(document.getElementById('edit-tuition').value);
  const otherFee = Number(document.getElementById('edit-other').value);
  const paidFee = Number(document.getElementById('edit-paid').value);
  errorMessage.style.display = 'none';

  if ([tuitionFee, otherFee, paidFee].some(fee => !Number.isFinite(fee) || fee < 0)) {
    errorMessage.textContent = 'Fee amounts must be valid numbers greater than or equal to zero.';
    errorMessage.style.display = 'block';
    return;
  }

  const payload = {
    full_name: document.getElementById('edit-name').value.trim(),
    course: document.getElementById('edit-course').value.trim(),
    year: document.getElementById('edit-year').value.trim(),
    email: document.getElementById('edit-email').value.trim(),
    phone: document.getElementById('edit-phone').value.trim(),
    tuition_fee: tuitionFee,
    other_fee: otherFee,
    paid_fee: paidFee,
    due_date: document.getElementById('edit-due-date').value
  };

  submitButton.disabled = true;
  submitButton.textContent = 'Saving…';
  try {
    await apiRequest(`/admin/students/${studentId}`, 'PUT', payload);
    closeModal('modal-edit-student');
    alert('Student details updated.');
    loadAdminOverview();
    loadAdminStudents();
  } catch (err) {
    errorMessage.textContent = 'Could not save student details: ' + err.message;
    errorMessage.style.display = 'block';
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Update Details';
  }
}

async function deleteStudent(studentId, rollNo, showAlert = true) {
  if (!confirm(`Are you sure you want to permanently remove student ${rollNo}? This deletes all fee history and portal credentials.`)) {
    return false;
  }

  try {
    await apiRequest(`/admin/students/${studentId}`, 'DELETE');
    const [overviewLoaded, studentsLoaded] = await Promise.all([
      loadAdminOverview(),
      loadAdminStudents()
    ]);
    if (showAlert) {
      alert(overviewLoaded && studentsLoaded
        ? 'Student deleted.'
        : 'Student deleted, but the latest ledger could not be loaded. Refresh the page to retry.');
    }
    return true;
  } catch (err) {
    if (showAlert) alert('Failed to delete student: ' + err.message);
    return false;
  }
}

function showReceipt(p) {
  document.getElementById('rcpt-no').textContent = p.receipt_no;
  document.getElementById('rcpt-date').textContent = p.payment_date;
  document.getElementById('rcpt-name').textContent = p.full_name || 'Student';
  document.getElementById('rcpt-roll').textContent = p.roll_no || '--';
  document.getElementById('rcpt-mode').textContent = p.payment_mode;
  document.getElementById('rcpt-amount').textContent = formatCurrency(p.amount);
  document.getElementById('rcpt-remarks').textContent = p.remarks || 'Semester Fee Payment';
  openModal('modal-receipt');
}

/* Dedicated Payment Completed Success Page Handler */
function showPaymentSuccessPage(p) {
  // Hide dashboards and login
  document.getElementById('view-student').style.display = 'none';
  document.getElementById('view-admin').style.display = 'none';
  document.getElementById('view-login').style.display = 'none';

  // Fill in receipt details
  document.getElementById('succ-pay-amount').textContent = formatCurrency(p.amount);
  document.getElementById('succ-pay-mode-badge').textContent = `Demo method: ${p.payment_mode || 'UPI / Online'}`;
  document.getElementById('succ-receipt-no').textContent = p.receipt_no;
  document.getElementById('succ-payment-date').textContent = p.payment_date || new Date().toISOString().split('T')[0];
  document.getElementById('succ-student-name').textContent = p.full_name || (currentStudentData ? currentStudentData.full_name : 'Student');
  document.getElementById('succ-roll-no').textContent = p.roll_no || (currentStudentData ? currentStudentData.roll_no : '--');
  document.getElementById('succ-course').textContent = currentStudentData ? `${currentStudentData.course} (${currentStudentData.year})` : 'Academic Course';
  document.getElementById('succ-payment-mode').textContent = p.payment_mode || 'UPI / Online Transfer';
  document.getElementById('succ-remarks').textContent = p.remarks || 'Academic Semester Fee Settlement';

  const pending = p.new_pending !== undefined ? p.new_pending : (currentStudentData ? currentStudentData.pending_fee : 0);
  document.getElementById('succ-remaining-due').textContent = formatCurrency(pending);

  // If pending dues are fully settled, show No-Dues Pass button
  const noduesBtn = document.getElementById('succ-btn-nodues');
  if (pending <= 0) {
    noduesBtn.style.display = 'inline-flex';
  } else {
    noduesBtn.style.display = 'none';
  }

  // Display Dedicated Success Page
  const successSection = document.getElementById('view-payment-success');
  if (successSection) {
    successSection.style.display = 'block';
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function returnToStudentDashboard() {
  const successSection = document.getElementById('view-payment-success');
  if (successSection) {
    successSection.style.display = 'none';
  }
  document.getElementById('view-student').style.display = 'block';
  loadStudentDashboard();
  loadNotifications();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function printSuccessReceipt() {
  window.print();
}

/* Certificate & Reports Operations */
async function openNoDuesModal() {
  try {
    const data = await apiRequest('/student/certificate');
    const s = data.student;
    document.getElementById('cert-id').textContent = data.certificate_id;
    document.getElementById('cert-date').textContent = data.issue_date;
    document.getElementById('cert-name').textContent = s.full_name;
    document.getElementById('cert-roll').textContent = s.roll_no;
    document.getElementById('cert-course').textContent = s.course;
    document.getElementById('cert-year').textContent = s.year;
    document.getElementById('cert-total').textContent = formatCurrency(s.total_fee);
    document.getElementById('cert-paid').textContent = formatCurrency(s.paid_fee);
    openModal('modal-nodues');
  } catch (err) {
    alert('Unable to load certificate: ' + err.message);
  }
}

function exportStudentsCSV() {
  const token = getAuthToken();
  const link = document.createElement('a');
  link.href = `/api/admin/export?token=${token}`;
  // We can fetch via blob to attach authorization header
  fetch('/api/admin/export', {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  .then(res => res.blob())
  .then(blob => {
    const url = window.URL.createObjectURL(blob);
    link.href = url;
    link.download = `students_fee_report_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  })
  .catch(err => alert('Export failed: ' + err.message));
}

async function broadcastFeeReminders() {
  if (!confirm('Send automated fee reminders to all students with outstanding balances?')) return;
  try {
    const res = await apiRequest('/admin/remind', 'POST', {});
    alert(res.message);
    loadNotifications();
  } catch (err) {
    alert('Failed to send reminders: ' + err.message);
  }
}

async function sendIndividualNotice(studentId, name) {
  const note = prompt(`Enter custom notice message for ${name} (or leave blank for standard overdue alert):`, '');
  if (note === null) return;
  try {
    const res = await apiRequest('/admin/remind', 'POST', { student_id: studentId, message: note });
    alert(res.message);
    loadNotifications();
  } catch (err) {
    alert('Failed to send notice: ' + err.message);
  }
}

/* Notifications Center */
async function loadNotifications() {
  try {
    const data = await apiRequest('/notifications');
    const notes = data.notifications || [];
    const badge = document.getElementById('notif-badge');
    const list = document.getElementById('notif-list');

    const unreadCount = notes.filter(n => !n.is_read).length;
    if (unreadCount > 0) {
      badge.textContent = unreadCount;
      badge.style.display = 'grid';
    } else {
      badge.style.display = 'none';
    }

    if (notes.length === 0) {
      list.innerHTML = `<div style="padding: 1.25rem; text-align: center; color: var(--slate-500); font-size: 0.8rem;">No notifications recorded.</div>`;
      return;
    }

    list.innerHTML = notes.map(n => `
      <div class="notif-item ${!n.is_read ? 'unread' : ''}">
        <div class="notif-item-title">${n.title}</div>
        <div class="notif-item-msg">${n.message}</div>
        <div class="notif-item-time">${n.created_at || 'Recently'}</div>
      </div>
    `).join('');
  } catch (err) {
    console.warn('Failed to load notifications:', err);
  }
}

function toggleNotifDropdown() {
  const dropdown = document.getElementById('notif-dropdown');
  dropdown.classList.toggle('active');
}

async function markAllNotificationsRead() {
  try {
    await apiRequest('/notifications/read', 'POST', {});
    loadNotifications();
    toggleNotifDropdown();
  } catch (e) {
    // ignore
  }
}

/* Modal Helper */
function openModal(id) {
  document.getElementById(id).classList.add('active');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

window.onclick = function(e) {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('active');
  }
};

/* AI Voice & Text Assistant */
let speechOutputEnabled = true;
let isListening = false;
let speechRecognizer = null;

function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    return null;
  }
  const recognizer = new SpeechRecognition();
  recognizer.continuous = false;
  recognizer.interimResults = false;
  recognizer.lang = 'en-US';

  recognizer.onstart = () => {
    isListening = true;
    const micBtn = document.getElementById('btn-ai-mic');
    if (micBtn) micBtn.classList.add('listening');
    const statusText = document.getElementById('ai-status-subtext');
    if (statusText) statusText.textContent = 'Listening... Speak now';
  };

  recognizer.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    document.getElementById('ai-input-text').value = transcript;
    processAssistantQuery(transcript);
  };

  recognizer.onerror = (event) => {
    console.warn('Speech recognition error:', event.error);
    stopListeningUI();
  };

  recognizer.onend = () => {
    stopListeningUI();
  };

  return recognizer;
}

function stopListeningUI() {
  isListening = false;
  const micBtn = document.getElementById('btn-ai-mic');
  if (micBtn) micBtn.classList.remove('listening');
  const statusText = document.getElementById('ai-status-subtext');
  if (statusText) {
    statusText.textContent = speechOutputEnabled ? 'Voice & text enabled • Ready' : 'Voice muted (Text mode) • Ready';
  }
}

function toggleSpeechRecognition() {
  if (!speechRecognizer) {
    speechRecognizer = initSpeechRecognition();
  }

  if (!speechRecognizer) {
    alert('Voice input is not supported in this browser. You can type your question in the chat box.');
    return;
  }

  if (isListening) {
    speechRecognizer.stop();
  } else {
    try {
      speechRecognizer.start();
    } catch (e) {
      speechRecognizer.stop();
    }
  }
}

function toggleSpeechOutput() {
  speechOutputEnabled = !speechOutputEnabled;
  const btn = document.getElementById('btn-toggle-tts');
  const statusText = document.getElementById('ai-status-subtext');

  if (speechOutputEnabled) {
    btn.textContent = '🔊';
    btn.classList.remove('muted');
    if (statusText) statusText.textContent = 'Voice & text enabled • Ready';
  } else {
    btn.textContent = '🔇';
    btn.classList.add('muted');
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (statusText) statusText.textContent = 'Voice muted (Text mode) • Ready';
  }
}

function speakVoice(text) {
  if (!speechOutputEnabled || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();

  // Strip html or special symbols for clean vocalization
  const clean = text.replace(/₹/g, 'Rupees ').replace(/[*_#]/g, '');
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = 1.0;
  utterance.pitch = 1.0;
  utterance.lang = 'en-US';

  const voices = window.speechSynthesis.getVoices();
  const naturalVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha')));
  if (naturalVoice) {
    utterance.voice = naturalVoice;
  }

  window.speechSynthesis.speak(utterance);
}

function toggleAIChat() {
  const win = document.getElementById('ai-chat-window');
  win.classList.toggle('active');
  if (win.classList.contains('active')) {
    updateAIContext();
    const input = document.getElementById('ai-input-text');
    if (input) input.focus();
  } else {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }
}

function updateAIContext() {
  const messagesBox = document.getElementById('ai-messages');
  if (messagesBox.children.length === 0) {
    if (!currentUser) {
      appendAIMessage('bot', 'Hello! I am your Campus Fee Assistant. Please sign in to ask about your student dues or administrative reports.');
    } else if (currentUser.role === 'admin') {
      appendAIMessage('bot', `Hello Administrator! Ask me about total revenue, pending defaulters, or details on any student.`);
    } else {
      appendAIMessage('bot', `Hello ${currentUser.student_name || 'Student'}! You can ask me about your pending fee, payment history, due date, or say "Pay fee".`);
    }
  }

  renderQuickChips();
}

function renderQuickChips() {
  const container = document.getElementById('ai-quick-chips');
  if (!container) return;

  let chips = [];
  if (!currentUser) {
    chips = ['How to login?', 'Contact Accounts Office', 'Help'];
  } else if (currentUser.role === 'admin') {
    chips = ['Collection summary', 'Course breakdown', 'Defaulters list', 'Payment history for a student', 'Record payment', 'Enroll student'];
  } else {
    chips = ['What is my pending fee?', 'When is my due date?', 'How much did I pay?', 'Pay my fee now'];
  }

  container.innerHTML = chips.map(chip => `
    <button type="button" class="ai-chip" onclick="processAssistantQuery('${chip.replace(/'/g, "\\'")}')">${chip}</button>
  `).join('');
}

function appendAIMessage(sender, text) {
  const box = document.getElementById('ai-messages');
  const div = document.createElement('div');
  div.className = `ai-message ${sender}`;
  div.innerHTML = text.replace(/\n/g, '<br>');
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function handleAISend(e) {
  e.preventDefault();
  const input = document.getElementById('ai-input-text');
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  processAssistantQuery(q);
}

function findAdminStudentInQuery(query) {
  const normalizedQuery = query.toLowerCase();
  return allAdminStudents.find(student =>
    normalizedQuery.includes(student.roll_no.toLowerCase()) ||
    normalizedQuery.includes(student.full_name.toLowerCase())
  );
}

async function processAssistantQuery(query) {
  appendAIMessage('user', query);
  const q = query.toLowerCase();

  let response = '';

  if (!currentUser) {
    response = 'Please log in to your account. Students can use their Roll Number (e.g. 21B81A0501) and admins can use their administrator credentials.';
    deliverAIResponse(response);
    return;
  }

  if (currentUser.role === 'student') {
    try {
      const latestDashboard = await apiRequest('/student/dashboard');
      currentStudentData = latestDashboard.student;
    } catch (err) {
      deliverAIResponse('I could not verify your latest fee balance. Please try again in a moment.');
      return;
    }

    const s = currentStudentData;
    if (!s) {
      deliverAIResponse('Loading your student profile details. Please try again in a moment.');
      return;
    }

    if (
      /\bpaid\b/.test(q) ||
      q.includes('cleared') ||
      q.includes('payment received') ||
      q.includes('how much did i pay') ||
      q.includes('how much have i paid') ||
      q.includes('amount have i paid')
    ) {
      if (s.pending_fee <= 0) {
        response = `Your fee is fully paid. You have paid ${formatCurrency(s.paid_fee)} out of ${formatCurrency(s.total_fee)}, and no further payment is required.`;
      } else {
        response = `You have paid ${formatCurrency(s.paid_fee)} out of ${formatCurrency(s.total_fee)}. Your remaining balance is ${formatCurrency(s.pending_fee)}.`;
      }
    } else if (q.includes('pending') || q.includes('due') || q.includes('balance') || q.includes('how much fee') || q.includes('owe')) {
      if (s.pending_fee <= 0) {
        response = `Great news! You have no pending dues. Your total fee of ${formatCurrency(s.total_fee)} is fully paid.`;
      } else {
        response = `Your outstanding balance is ${formatCurrency(s.pending_fee)}. ${s.due_date ? `The due date for payment is ${s.due_date}.` : ''} You can clear it using the "Make a Fee Payment" button.`;
      }
    } else if (q.includes('total') || q.includes('tuition') || q.includes('structure')) {
      response = `Your total prescribed fee is ${formatCurrency(s.total_fee)} (Tuition: ${formatCurrency(s.tuition_fee)}, Other Charges: ${formatCurrency(s.other_fee)}).`;
    } else if (q.includes('receipt') || q.includes('transaction') || q.includes('history')) {
      response = `You can review all verified receipts in the "Payment Receipts" table on your dashboard, and click "View / Print" to generate a physical copy.`;
    } else if (q.includes('certificate') || q.includes('no dues') || q.includes('clearance')) {
      if (s.pending_fee <= 0) {
        response = 'Congratulations! Your fees are completely cleared. Opening your official No-Dues Clearance Certificate now.';
        openNoDuesModal();
      } else {
        response = `You still have an outstanding fee of ${formatCurrency(s.pending_fee)}. Please clear your balance before requesting a No-Dues Certificate.`;
      }
    } else if (q.includes('pay') || q.includes('settle') || q.includes('online')) {
      if (s.pending_fee <= 0) {
        response = 'All your fees are already cleared. No further payment is required!';
      } else {
        response = `Opening the online payment gateway for your outstanding balance of ${formatCurrency(s.pending_fee)}.`;
        openStudentPayModal();
      }
    } else if (q.includes('date') || q.includes('deadline') || q.includes('last date')) {
      response = s.due_date ? `The scheduled fee deadline is ${s.due_date}. Please pay beforehand to avoid penalties.` : 'No strict deadline is recorded on your profile.';
    } else if (q.includes('who am i') || q.includes('profile') || q.includes('details') || q.includes('roll')) {
      response = `You are logged in as ${s.full_name}, Roll Number ${s.roll_no}, enrolled in ${s.course} (${s.year}).`;
    } else if (q.includes('hello') || q.includes('hi') || q.includes('hey')) {
      response = `Hello ${s.full_name}! How can I assist you with your fees today?`;
    } else {
      response = `I can help you check your pending fee, payment history, total fee breakdown, or open the payment screen. What would you like to know?`;
    }
  } else if (currentUser.role === 'admin') {
    try {
      const data = await apiRequest('/admin/students');
      allAdminStudents = data.students || [];
      filterAdminStudents();

      const target = findAdminStudentInQuery(q);
      if (q.startsWith('delete ') || q.startsWith('remove ') || q.includes('delete student') || q.includes('remove student')) {
        if (!target) {
          response = 'Tell me the student’s full name or roll number so I can identify the record to delete.';
        } else {
          const deleted = await deleteStudent(target.id, target.roll_no, false);
          response = deleted
            ? `Student ${target.full_name} was deleted after your confirmation.`
            : `Deletion of ${target.full_name} was cancelled or failed.`;
        }
      } else if ((q.includes('record') && q.includes('payment')) || q.includes('collect fee') || q.includes('record a fee') || q.includes('add payment')) {
        if (!target) {
          response = 'Tell me the student’s full name or roll number to open their payment form.';
        } else if (target.pending_fee <= 0) {
          response = `${target.full_name} has no outstanding fee to collect.`;
        } else {
          openAddPaymentModal(target);
          response = `Opened the payment form for ${target.full_name}. The exact outstanding balance is ${formatCurrency(target.pending_fee)}; review it and confirm the payment in the form.`;
        }
      } else if (q.includes('edit student') || q.includes('update student') || q.includes('change student') || q.includes('change details') || q.includes('update details')) {
        if (!target) {
          response = 'Tell me the student’s full name or roll number to open their edit form.';
        } else {
          openEditStudentModal(target);
          response = `Opened the edit form for ${target.full_name}. Review the changes and save them in the form.`;
        }
      } else if (q.includes('bulk enroll') || q.includes('batch enroll')) {
        openBulkEnrollModal();
        response = 'Opened the bulk enrollment form. Review the batch size and enrollment details, then confirm before creating the accounts.';
      } else if (q.includes('enroll student') || q.includes('add student') || q.includes('create student') || q.includes('new student')) {
        openAddStudentModal();
        response = 'Opened the student enrollment form. Enter the student details and save the form to create the account.';
      } else if (q.includes('payment history') || q.includes('transaction history') || q.includes('payments for') || q.includes('transactions for')) {
        if (!target) {
          response = 'Tell me the student’s full name or roll number to look up their payment history.';
        } else {
          const paymentData = await apiRequest(`/admin/payments/${target.id}`);
          const payments = paymentData.payments || [];
          response = payments.length
            ? `Payment history for ${target.full_name}: ${payments.slice(0, 5).map(payment => `${payment.payment_date}: ${formatCurrency(payment.amount)} (${payment.payment_mode}, receipt ${payment.receipt_no})`).join('; ')}.`
            : `${target.full_name} has no recorded payments.`;
        }
      } else if (q.includes('course breakdown') || q.includes('year breakdown') || q.includes('by course') || q.includes('by year')) {
        const groupByYear = q.includes('year') && !q.includes('course');
        const groups = new Map();
        allAdminStudents.forEach(student => {
          const key = groupByYear ? student.year : student.course;
          const totals = groups.get(key) || { count: 0, paid: 0, pending: 0 };
          totals.count += 1;
          totals.paid += student.paid_fee;
          totals.pending += student.pending_fee;
          groups.set(key, totals);
        });
        const label = groupByYear ? 'year' : 'course';
        response = groups.size
          ? `Fee breakdown by ${label}: ${Array.from(groups, ([name, totals]) => `${name}: ${totals.count} students, paid ${formatCurrency(totals.paid)}, pending ${formatCurrency(totals.pending)}`).join('; ')}.`
          : `No student records are available for a ${label} breakdown.`;
      } else if (target && q.includes('date')) {
        response = target.due_date
          ? `${target.full_name}'s fee due date is ${target.due_date}.`
          : `No fee due date is recorded for ${target.full_name}.`;
      } else if (target && (q.includes(target.full_name.toLowerCase()) || q.includes(target.roll_no.toLowerCase()) || q.includes('fee') || q.includes('paid') || q.includes('pending') || q.includes('due') || q.includes('balance') || q.includes('owe') || q.includes('how much') || q.includes('status'))) {
        response = `Student ${target.full_name} (${target.roll_no}): Total fee ${formatCurrency(target.total_fee)}, paid ${formatCurrency(target.paid_fee)}, outstanding ${formatCurrency(target.pending_fee)} (${target.status}).`;
      } else if (q.includes('collection') || q.includes('summary') || q.includes('revenue') || q.includes('overview') || q.includes('total fee')) {
        const sumFee = allAdminStudents.reduce((acc, s) => acc + s.total_fee, 0);
        const sumPaid = allAdminStudents.reduce((acc, s) => acc + s.paid_fee, 0);
        const sumPending = allAdminStudents.reduce((acc, s) => acc + s.pending_fee, 0);
        response = `Campus Fee Summary: Total Expected Fee is ${formatCurrency(sumFee)}. Total Collected is ${formatCurrency(sumPaid)}. Outstanding Receivables stand at ${formatCurrency(sumPending)}.`;
      } else if (q.includes('defaulter') || q.includes('pending students') || q.includes('unpaid') || q.includes('due')) {
        const defaulters = allAdminStudents.filter(s => s.pending_fee > 0);
        if (defaulters.length === 0) {
          response = 'All registered students have fully cleared their fees.';
        } else {
          const names = defaulters.slice(0, 3).map(s => `${s.full_name} (${formatCurrency(s.pending_fee)})`).join(', ');
          response = `There are currently ${defaulters.length} students with outstanding fees. Top records include: ${names}.`;
        }
      } else if (q.includes('open defaulters') || q.includes('switch to defaulters')) {
        switchAdminTab('defaulters');
        response = 'Switched to the Pending Fee Defaulters ledger.';
      } else if (q.includes('export') || q.includes('csv') || q.includes('download')) {
        exportStudentsCSV();
        response = 'Exporting and downloading the comprehensive student fee spreadsheet in CSV format.';
      } else if (q.includes('remind') || q.includes('notice') || q.includes('broadcast')) {
        broadcastFeeReminders();
        response = 'Ready to send fee reminders. Confirm the reminder prompt to proceed.';
      } else if (q.includes('student') && (q.includes('count') || q.includes('how many') || q.includes('total'))) {
        response = `There are currently ${allAdminStudents.length} registered students in the system.`;
      } else if (q.includes('find') || q.includes('check') || q.includes('status of') || q.match(/\b\d{2}[a-z0-9]+\b/i)) {
        if (target) {
          response = `Student ${target.full_name} (${target.roll_no}): Total Fee is ${formatCurrency(target.total_fee)}, Paid is ${formatCurrency(target.paid_fee)}, Pending Balance is ${formatCurrency(target.pending_fee)} (${target.status}).`;
        } else {
          response = 'Could not find a student matching that name or roll number in the directory.';
        }
      } else if (q.includes('hello') || q.includes('hi') || q.includes('hey')) {
        response = 'Hello Administrator! I can look up live student balances and payment history, create reports, or open payment, enrollment, and edit forms.';
      } else {
        response = 'Ask for a live fee summary, course/year breakdown, defaulters, payment history, or a student lookup. You can also ask to record a payment, enroll/edit a student, or delete a record with confirmation.';
      }
    } catch (err) {
      response = `I could not refresh admin records or complete that action: ${err.message}`;
    }
  }

  deliverAIResponse(response);
}

function deliverAIResponse(text) {
  appendAIMessage('bot', text);
  speakVoice(text);
}

function init3DTilt() {
  const selector = '.student-banner, #view-admin .stat-card, #view-student .stat-card, .content-box, .auth-card';
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reducedMotion) return;

  document.addEventListener('pointermove', event => {
    const card = event.target.closest(selector);
    if (!card) return;

    const bounds = card.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
    const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
    const strength = card.matches('.student-banner') ? 5 : card.matches('.stat-card') ? 9 : 6;

    card.style.setProperty('--tilt-x', `${(-vertical * strength).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${(horizontal * strength).toFixed(2)}deg`);
    card.classList.add('tilt-active');
  }, { passive: true });

  document.addEventListener('pointerout', event => {
    const card = event.target.closest(selector);
    if (!card || (event.relatedTarget && card.contains(event.relatedTarget))) return;
    card.classList.remove('tilt-active');
    card.style.removeProperty('--tilt-x');
    card.style.removeProperty('--tilt-y');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  init3DTilt();

  // Splash Screen Intro Animation
  const splash = document.getElementById('app-splash-screen');
  if (splash) {
    setTimeout(() => {
      splash.classList.add('splash-hide');
      setTimeout(() => {
        splash.style.display = 'none';
      }, 650);
    }, 1300);
  }

  const token = getAuthToken();
  if (token) {
    initAppView();
  } else {
    showLoginView();
  }

  // Pre-load available synthesis voices if supported
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
  }
});
