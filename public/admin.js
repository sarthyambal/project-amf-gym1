// Local fallback keeps admin API calls available if /js/api.js fails to load.
window.apiRequest = window.apiRequest || async function (url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const text = await res.text();
  let data = {};
  if (text) {
    try { data = JSON.parse(text); }
    catch { throw new Error('Server sent invalid data'); }
  }
  if (!res.ok) throw new Error(data.message || 'Request failed (' + res.status + ')');
  return data;
};

// This file keeps the admin interface logic separate from its HTML for easier editing.
const $ = selector => document.querySelector(selector);
const loginView = $('#loginView');
const appView = $('#appView');
const loginMessage = $('#loginMessage');
const appMessage = $('#appMessage');

async function api(url, options = {}) {
  let data;
  try {
    data = await window.apiRequest(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
  } catch (error) {
    if (error.status === 401 && url !== '/api/admin/login' && url !== '/api/admin/me') showLogin();
    throw error;
  }
  return data;
}

function showMessage(message, isError = false) {
  appMessage.textContent = message;
  appMessage.className = `message mt-3 text-sm ${isError ? 'text-rose-400' : 'text-lime'}`;
}
function showLogin() {
  loginView.classList.remove('hidden');
  appView.classList.add('hidden');
  $('#logoutButton').classList.add('hidden');
}
function showApp(username) {
  loginView.classList.add('hidden');
  appView.classList.remove('hidden');
  $('#logoutButton').classList.remove('hidden');
  $('#adminUsername').textContent = username;
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? escapeHtml(value) : date.toLocaleDateString('en-IN');
}

$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  loginMessage.textContent = '';
  try {
    const result = await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: $('#loginUsername').value.trim(), password: $('#loginPassword').value }) });
    $('#loginPassword').value = '';
    showApp(result.username);
    await loadDashboard();
  } catch (error) { loginMessage.textContent = error.message; }
});

$('#logoutButton').addEventListener('click', async () => {
  try { await api('/api/admin/logout', { method: 'POST', body: '{}' }); } catch (_) { /* The session may already have expired. */ }
  showLogin();
});

document.querySelectorAll('.admin-tab').forEach(tab => tab.addEventListener('click', async () => {
  document.querySelectorAll('.admin-tab').forEach(item => item.removeAttribute('aria-current'));
  tab.setAttribute('aria-current', 'page');
  document.querySelectorAll('.admin-view').forEach(view => view.classList.add('hidden'));
  $(`#view-${tab.dataset.view}`).classList.remove('hidden');
  appMessage.textContent = '';
  try {
    if (tab.dataset.view === 'dashboard') await loadDashboard();
    if (tab.dataset.view === 'enquiries') await loadEnquiries();
    if (tab.dataset.view === 'members') await loadMembers();
    if (tab.dataset.view === 'settings') await loadSettings();
  } catch (error) { showMessage(error.message, true); }
}));

async function loadDashboard() {
  const counts = await api('/api/admin/dashboard');
  $('#countEnquiries').textContent = counts.newEnquiries;
  $('#countMembers').textContent = counts.activeMembers;
  $('#countExpiring').textContent = counts.expiringMembers;
}
$('#dashboardRefresh').addEventListener('click', () => loadDashboard().then(() => showMessage('Overview refreshed.')).catch(error => showMessage(error.message, true)));

async function loadEnquiries() {
  const params = new URLSearchParams();
  if ($('#enquirySearch').value.trim()) params.set('search', $('#enquirySearch').value.trim());
  if ($('#enquiryStatusFilter').value) params.set('status', $('#enquiryStatusFilter').value);
  const rows = await api(`/api/admin/enquiries?${params}`);
  const target = $('#enquiriesRows');
  if (!rows.length) { target.innerHTML = '<tr><td colspan="6" class="text-white/45">No enquiries found.</td></tr>'; return; }
  target.innerHTML = rows.map(item => {
    const digits = String(item.phone).replace(/\D/g, '');
    const whatsapp = digits.length === 10 ? `91${digits}` : digits;
    const nextStatuses = ['new', 'contacted', 'joined'].filter(status => status !== item.status);
    const actions = nextStatuses.map(status => `<button data-enquiry-id="${Number(item.id)}" data-status="${status}" class="enquiry-status mb-1 mr-1 border border-white/20 px-2 py-1 text-[10px] font-bold uppercase hover:border-lime hover:text-lime">${status}</button>`).join('');
    return `<tr><td>${formatDate(item.created_at)}</td><td><strong>${escapeHtml(item.name)}</strong><br /><span class="text-xs text-white/50">${escapeHtml(item.phone)}</span></td><td>${escapeHtml(item.fitness_goal)}<br /><span class="text-xs text-white/45">${escapeHtml(item.plan_interested || 'No plan selected')}</span></td><td class="status-${escapeHtml(item.status)}">${escapeHtml(item.status)}</td><td><a class="text-lime hover:underline" href="https://wa.me/${encodeURIComponent(whatsapp)}" target="_blank" rel="noopener noreferrer">Message ↗</a></td><td>${actions || '—'}</td></tr>`;
  }).join('');
  target.querySelectorAll('.enquiry-status').forEach(button => button.addEventListener('click', async () => {
    try {
      await api(`/api/admin/enquiries/${button.dataset.enquiryId}/status`, { method: 'PATCH', body: JSON.stringify({ status: button.dataset.status }) });
      await loadEnquiries();
      showMessage(`Enquiry marked ${button.dataset.status}.`);
    } catch (error) { showMessage(error.message, true); }
  }));
}
$('#enquiryRefresh').addEventListener('click', () => loadEnquiries().catch(error => showMessage(error.message, true)));
$('#enquiryStatusFilter').addEventListener('change', () => loadEnquiries().catch(error => showMessage(error.message, true)));
$('#enquirySearch').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); loadEnquiries().catch(error => showMessage(error.message, true)); } });

async function loadMembers() {
  const rows = await api('/api/admin/members');
  const target = $('#membersRows');
  if (!rows.length) { target.innerHTML = '<tr><td colspan="6" class="text-white/45">No members yet. Add one using the form.</td></tr>'; return; }
  const today = new Date(); today.setHours(0, 0, 0, 0);
  target.innerHTML = rows.map(member => {
    const end = new Date(`${String(member.end_date).slice(0, 10)}T00:00:00`);
    const days = Math.ceil((end - today) / 86400000);
    const rowClass = days < 0 ? 'expired' : days <= 7 ? 'expiring' : '';
    return `<tr class="${rowClass}"><td><strong>${escapeHtml(member.name)}</strong><br /><span class="text-xs text-white/50">${escapeHtml(member.phone)}</span></td><td>${escapeHtml(member.plan)}</td><td>${formatDate(member.start_date)}</td><td>${formatDate(member.end_date)}${days < 0 ? '<br /><span class="text-xs text-rose-400">Expired</span>' : days <= 7 ? '<br /><span class="text-xs text-amber-300">Expiring soon</span>' : ''}</td><td>₹${Number(member.amount_paid).toLocaleString('en-IN')}</td><td><button class="edit-member mr-2 text-xs font-bold text-lime hover:underline" data-id="${Number(member.id)}">Edit</button><button class="delete-member text-xs font-bold text-rose-400 hover:underline" data-id="${Number(member.id)}">Delete</button></td></tr>`;
  }).join('');
  target.querySelectorAll('.edit-member').forEach(button => button.addEventListener('click', () => {
    const member = rows.find(row => Number(row.id) === Number(button.dataset.id));
    if (!member) return;
    $('#memberId').value = member.id;
    $('#memberName').value = member.name;
    $('#memberPhone').value = member.phone;
    $('#memberPlan').value = member.plan;
    $('#memberStart').value = String(member.start_date).slice(0, 10);
    $('#memberAmount').value = member.amount_paid;
    $('#memberFormTitle').textContent = 'Edit member';
    $('#memberCancel').classList.remove('hidden');
    $('#memberName').focus();
  }));
  target.querySelectorAll('.delete-member').forEach(button => button.addEventListener('click', async () => {
    if (!window.confirm('Delete this member record?')) return;
    try { await api(`/api/admin/members/${button.dataset.id}`, { method: 'DELETE' }); await loadMembers(); await loadDashboard(); showMessage('Member deleted.'); }
    catch (error) { showMessage(error.message, true); }
  }));
}

function resetMemberForm() {
  $('#memberForm').reset(); $('#memberId').value = ''; $('#memberFormTitle').textContent = 'Add member'; $('#memberCancel').classList.add('hidden');
}
$('#memberCancel').addEventListener('click', resetMemberForm);
$('#memberForm').addEventListener('submit', async event => {
  event.preventDefault();
  const id = $('#memberId').value;
  const payload = { name: $('#memberName').value.trim(), phone: $('#memberPhone').value.trim(), plan: $('#memberPlan').value, start_date: $('#memberStart').value, amount_paid: $('#memberAmount').value };
  try {
    await api(id ? `/api/admin/members/${id}` : '/api/admin/members', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    resetMemberForm(); await loadMembers(); await loadDashboard(); showMessage(id ? 'Member updated.' : 'Member added.');
  } catch (error) { showMessage(error.message, true); }
});

async function loadSettings() {
  const [settings, plans] = await Promise.all([api('/api/settings'), api('/api/plans')]);
  const byName = Object.fromEntries(plans.map(plan => [plan.name, plan]));
  $('#priceMonthly').value = byName.monthly?.price ?? 600;
  $('#priceQuarterly').value = byName.quarterly?.price ?? 1500;
  $('#priceYearly').value = byName.yearly?.price ?? 4000;
  $('#settingMorning').value = settings.morning_timing || '';
  $('#settingEvening').value = settings.evening_timing || '';
  $('#settingPhone').value = settings.phone || '';
  $('#settingWhatsapp').value = settings.whatsapp || '';
  $('#settingInstagram').value = settings.instagram || '';
}
$('#settingsForm').addEventListener('submit', async event => {
  event.preventDefault();
  const payload = {
    morning_timing: $('#settingMorning').value.trim(),
    evening_timing: $('#settingEvening').value.trim(),
    phone: $('#settingPhone').value.trim(),
    whatsapp: $('#settingWhatsapp').value.trim(),
    instagram: $('#settingInstagram').value.trim(),
    plans: [
      { name: 'monthly', price: $('#priceMonthly').value },
      { name: 'quarterly', price: $('#priceQuarterly').value },
      { name: 'yearly', price: $('#priceYearly').value }
    ]
  };
  try { await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }); showMessage('Settings saved. The public site will show the new values when refreshed.'); }
  catch (error) { showMessage(error.message, true); }
});

// Restore the existing session after a page reload.
api('/api/admin/me').then(result => {
  if (result.authenticated) { showApp(result.username); loadDashboard().catch(error => showMessage(error.message, true)); }
  else showLogin();
}).catch(() => showLogin());
