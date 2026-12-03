// Entry Point & Event Binding - R&D Project Monitoring v8.1
document.addEventListener('DOMContentLoaded', () => {
  const loginScreen = document.getElementById('login-screen');
  const appShell = document.getElementById('app-shell');

  function enterApp(user) {
    window.AppState.user = user;
    document.getElementById('user-greeting').textContent = `Halo, ${user.nama} (${user.role.toUpperCase()})`;

    // Tampilkan tab Master Data khusus admin
    document.querySelectorAll('.admin-only').forEach(el => {
      el.classList.toggle('hidden', user.role !== 'admin');
    });

    loginScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    window.AppModule.loadAllData();
  }

  // Cek sesi aktif
  const existingUser = window.AuthModule.getCurrentUser();
  if (existingUser) {
    enterApp(existingUser);
  }

  // Submit Login
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = document.getElementById('login-username').value;
    const p = document.getElementById('login-password').value;
    const btn = document.getElementById('btn-login');
    btn.disabled = true;

    try {
      const user = await window.AuthModule.login(u, p);
      enterApp(user);
    } catch (err) {
      window.AppModule.showToast(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Logout
  document.getElementById('btn-logout').addEventListener('click', () => {
    window.AuthModule.logout();
    appShell.classList.add('hidden');
    loginScreen.classList.remove('hidden');
  });

  // Tab Navigation
  document.querySelectorAll('.nav-tab').forEach(tabBtn => {
    tabBtn.addEventListener('click', () => {
      document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
      tabBtn.classList.add('active');

      const target = tabBtn.dataset.tab;
      document.querySelectorAll('.tab-content').forEach(sec => {
        sec.classList.toggle('hidden', sec.id !== `tab-${target}`);
      });
    });
  });

  // Dashboard & Project Filters
  document.getElementById('dash-filter-divisi').addEventListener('change', () => window.AppModule.renderDashboard());
  document.getElementById('filter-search').addEventListener('input', () => window.AppModule.renderProjectsTable());
  document.getElementById('filter-divisi').addEventListener('change', () => window.AppModule.renderProjectsTable());
  document.getElementById('filter-status').addEventListener('change', () => window.AppModule.renderProjectsTable());

  // Tambah / Edit Project
  document.getElementById('btn-new-project').addEventListener('click', () => window.AppModule.openNewProject());
  document.getElementById('proj-divisi').addEventListener('change', (e) => {
    const div = e.target.value;
    document.getElementById('proj-kode').value = window.AppModule.generateNextCodeClient(div);
    window.AppModule.toggleDivisiFields(div);
  });
  document.getElementById('project-form').addEventListener('submit', (e) => window.AppModule.saveProject(e));

  // Form LOG & Master Dept
  document.getElementById('log-form').addEventListener('submit', (e) => window.AppModule.saveLog(e));
  document.getElementById('master-dept-form').addEventListener('submit', (e) => window.AppModule.addMasterDept(e));

  // Modal Laporan PDF
  document.getElementById('btn-open-report').addEventListener('click', () => {
    document.getElementById('modal-report').classList.remove('hidden');
  });
  document.getElementById('report-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const type = document.getElementById('report-type').value;
    const dateFrom = document.getElementById('report-date-from').value;
    const dateTo = document.getElementById('report-date-to').value;
    document.getElementById('modal-report').classList.add('hidden');
    window.ReportModule.generateAndPrint(window.AppState.projects, { type, dateFrom, dateTo });
  });

  // Close Modals
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.add('hidden');
    });
  });
});
