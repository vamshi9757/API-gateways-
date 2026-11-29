const enrollmentApiBase = (() => {
  if (window.location.protocol === 'file:') return 'http://localhost:8080/api';

  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (isLocalHost && window.location.port && window.location.port !== '8080') {
    return `${window.location.protocol}//${window.location.hostname}:8080/api`;
  }

  return '/api';
})();

async function enrollmentApiRequest(endpoint, method = 'GET', body = null) {
  const token = localStorage.getItem('token') || '';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${enrollmentApiBase}${endpoint}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

function showEnrollmentError(message) {
  const errorBox = document.getElementById('enrollment-error');
  errorBox.textContent = message;
  errorBox.style.display = 'block';
}

async function verifyEnrollmentAdmin() {
  if (!localStorage.getItem('token')) {
    window.location.replace('index.html');
    return false;
  }

  try {
    const data = await enrollmentApiRequest('/me');
    if (data.user?.role !== 'admin') {
      window.location.replace('index.html');
      return false;
    }
    return true;
  } catch (error) {
    showEnrollmentError(`Could not verify the administrator session: ${error.message}. Sign in again from the portal.`);
    return false;
  }
}

async function submitStudentEnrollment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = document.getElementById('submit-enrollment');
  const errorBox = document.getElementById('enrollment-error');
  errorBox.style.display = 'none';

  const tuitionFee = Number(document.getElementById('enroll-tuition').value);
  const otherFee = Number(document.getElementById('enroll-other').value || 0);
  const paidFee = Number(document.getElementById('enroll-paid').value || 0);
  if (![tuitionFee, otherFee, paidFee].every(value => Number.isFinite(value) && value >= 0)) {
    showEnrollmentError('Enter valid non-negative fee amounts.');
    return;
  }
  if (paidFee > tuitionFee + otherFee) {
    showEnrollmentError('Initial payment cannot exceed the total fee.');
    return;
  }

  const payload = {
    roll_no: document.getElementById('enroll-roll').value.trim().toUpperCase(),
    full_name: document.getElementById('enroll-name').value.trim(),
    email: document.getElementById('enroll-email').value.trim(),
    phone: document.getElementById('enroll-phone').value.trim(),
    course: document.getElementById('enroll-course').value.trim(),
    year: document.getElementById('enroll-year').value.trim(),
    tuition_fee: tuitionFee,
    other_fee: otherFee,
    paid_fee: paidFee,
    due_date: document.getElementById('enroll-due-date').value,
    password: document.getElementById('enroll-password').value.trim()
  };

  button.disabled = true;
  button.textContent = 'Saving Student...';
  try {
    const result = await enrollmentApiRequest('/admin/students', 'POST', payload);
    document.getElementById('enrollment-success-message').textContent =
      `${payload.full_name} (${payload.roll_no}) was added to the student directory.`;
    document.getElementById('created-login-id').textContent = result.login_id;
    document.getElementById('created-password').textContent = result.password;
    form.style.display = 'none';
    document.getElementById('enrollment-success').style.display = 'block';
  } catch (error) {
    showEnrollmentError(error.message);
  } finally {
    button.disabled = false;
    button.textContent = 'Create Student';
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  document.getElementById('enrollment-form').addEventListener('submit', submitStudentEnrollment);
  document.getElementById('generate-password').addEventListener('click', () => {
    const digits = new Uint32Array(1);
    window.crypto.getRandomValues(digits);
    document.getElementById('enroll-password').value =
      `Pass@${String(digits[0] % 10000).padStart(4, '0')}`;
  });
  document.getElementById('enroll-another').addEventListener('click', () => {
    const form = document.getElementById('enrollment-form');
    form.reset();
    form.style.display = 'block';
    document.getElementById('enroll-password').value = 'student123';
    document.getElementById('enrollment-success').style.display = 'none';
    document.getElementById('enrollment-error').style.display = 'none';
  });

  await verifyEnrollmentAdmin();
});
