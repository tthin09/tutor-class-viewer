import './style.css';

const app = document.querySelector('#app');
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

function renderLogin(message = '') {
  document.title = 'Đăng nhập quản trị';
  app.innerHTML = `<div class="no-student"><section class="app-shell admin-shell"><form class="admin-card" id="login-form"><div class="brand"><span class="brand-mark"></span>Lịch học Notebook</div><h1>Quản trị</h1><p>Đăng nhập để xem các lịch học.</p>${message ? `<p class="admin-error" role="alert">${escapeHtml(message)}</p>` : ''}<label>Tên đăng nhập<input name="username" autocomplete="username" required></label><label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required></label><button class="button" type="submit">Đăng nhập</button></form></section></div>`;
  app.querySelector('form').addEventListener('submit', login);
}

async function login(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const response = await fetch('/api/admin?action=login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: form.get('username'), password: form.get('password') }),
  });
  const result = await response.json();
  if (!response.ok) return renderLogin(result.error || 'Không đăng nhập được.');
  await loadSchedules();
}

async function loadSchedules() {
  const response = await fetch('/api/admin');
  if (response.status === 401) return renderLogin();
  const result = await response.json();
  if (!response.ok) return renderLogin(result.error || 'Không tải được danh sách lịch.');
  document.title = 'Quản trị lịch học';
  app.innerHTML = `<div class="app-shell"><header class="topline"><div class="brand"><span class="brand-mark"></span>Lịch học Notebook</div><button class="button" id="logout">Đăng xuất</button></header><section class="admin-heading"><h1>Danh sách lịch học</h1><p>${result.students.length} lịch của học sinh</p></section><div class="admin-list">${result.students.map((student) => `<a class="admin-row" href="/?studentID=${encodeURIComponent(student.studentID)}"><span><strong>${escapeHtml(student.name)}</strong><small>${escapeHtml(student.calendarName || 'Lịch học')}</small></span><span class="admin-open">Mở lịch&nbsp; →</span></a>`).join('')}</div></div>`;
  app.querySelector('#logout').addEventListener('click', async () => {
    await fetch('/api/admin?action=logout', { method: 'POST' });
    renderLogin();
  });
}

loadSchedules().catch(() => renderLogin('Không kết nối được máy chủ.'));
