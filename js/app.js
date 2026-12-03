// State & Logika Utama Aplikasi R&D Project Monitoring v8.1
window.AppState = {
  user: null,
  projects: [],
  logs: [],
  masterDepts: []
};

window.AppModule = (function () {

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // Penomoran kode otomatis berbasis divisi_kategori (NPD-001 / TS-001)
  function generateNextCodeClient(divisi) {
    const prefix = (divisi === 'TS' ? 'TS' : 'NPD') + '-';
    let maxNum = 0;
    window.AppState.projects.forEach(p => {
      if (p.kode && p.kode.toUpperCase().startsWith(prefix)) {
        const num = parseInt(p.kode.slice(prefix.length), 10);
        if (!isNaN(num) && num > maxNum) maxNum = num;
      }
    });
    return prefix + String(maxNum + 1).padStart(3, '0');
  }

  // ==================== DATA FETCHING ====================
  async function loadAllData() {
    if (!window.db) return;

    const [projRes, deptRes, logRes] = await Promise.all([
      window.db.from('projects').select('*').order('created_at', { ascending: false }),
      window.db.from('master_dept').select('*').order('urutan', { ascending: true }).order('nama_dept', { ascending: true }),
      window.db.from('project_logs').select('*').order('created_at', { ascending: false }).limit(30)
    ]);

    if (!projRes.error && projRes.data) window.AppState.projects = projRes.data;
    if (!deptRes.error && deptRes.data) window.AppState.masterDepts = deptRes.data;
    if (!logRes.error && logRes.data) window.AppState.logs = logRes.data;

    renderAll();
  }

  function renderAll() {
    renderDashboard();
    renderProjectsTable();
    renderDeptDropdown();
    renderMasterDeptTable();
    renderLogSelectAndHistory();
  }

  // ==================== DASHBOARD ====================
  function renderDashboard() {
    const filterDiv = document.getElementById('dash-filter-divisi').value;
    const all = window.AppState.projects;
    const filtered = filterDiv === 'ALL'
      ? all
      : all.filter(p => (p.divisi_kategori || 'NPD') === filterDiv);

    const total = filtered.length;
    const todo = filtered.filter(p => p.status === 'To-Do').length;
    const prog = filtered.filter(p => p.status === 'On Progress').length;
    const done = filtered.filter(p => p.status === 'DONE').length;
    const rate = total ? Math.round((done / total) * 100) : 0;

    document.getElementById('kpi-total').textContent = total;
    document.getElementById('kpi-todo').textContent = todo;
    document.getElementById('kpi-progress').textContent = prog;
    document.getElementById('kpi-done').textContent = done;
    document.getElementById('kpi-rate').textContent = `${rate}% tingkat penyelesaian`;

    renderMiniDivision('dash-npd-stats', all.filter(p => (p.divisi_kategori || 'NPD') === 'NPD'));
    renderMiniDivision('dash-ts-stats', all.filter(p => p.divisi_kategori === 'TS'));
  }

  function renderMiniDivision(containerId, list) {
    const el = document.getElementById(containerId);
    const total = list.length;
    const done = list.filter(p => p.status === 'DONE').length;
    const prog = list.filter(p => p.status === 'On Progress').length;
    const todo = list.filter(p => p.status === 'To-Do').length;
    el.innerHTML = `
      <div class="mini-stat-box"><span>Total</span><strong>${total}</strong></div>
      <div class="mini-stat-box"><span>DONE</span><strong style="color:#16a34a">${done}</strong></div>
      <div class="mini-stat-box"><span>Progress</span><strong style="color:#2563eb">${prog}</strong></div>
      <div class="mini-stat-box"><span>To-Do</span><strong style="color:#64748b">${todo}</strong></div>
    `;
  }

  // ==================== PROJECTS TABLE ====================
  function renderProjectsTable() {
    const q = document.getElementById('filter-search').value.trim().toLowerCase();
    const divF = document.getElementById('filter-divisi').value;
    const stF = document.getElementById('filter-status').value;

    const rows = window.AppState.projects.filter(p => {
      const div = p.divisi_kategori || 'NPD';
      if (divF !== 'ALL' && div !== divF) return false;
      if (stF !== 'ALL' && p.status !== stF) return false;
      if (q) {
        const hay = [
          p.kode, p.judul, p.detail, p.pic_utama,
          p.ts_dept, p.ts_jenis_mesin, p.ts_no_mesin, p.ts_jenis_defect
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('project-tbody');
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#64748b;padding:24px;">Belum ada data project yang sesuai filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map(p => {
      const div = p.divisi_kategori || 'NPD';
      const divBadge = div === 'TS'
        ? `<span class="badge badge-ts">TS</span>`
        : `<span class="badge badge-npd">NPD</span>`;

      const subInfo = div === 'TS'
        ? `<div style="font-size:0.78rem;color:#475569;margin-top:3px;">
             <strong>${esc(p.ts_dept || '-')}</strong> • ${esc(p.ts_jenis_mesin || '-')} (${esc(p.ts_no_mesin || '-')})<br>
             Ketidaksesuaian: <em>${esc(p.ts_jenis_defect || '-')}</em>
           </div>`
        : `<div style="font-size:0.78rem;color:#64748b;margin-top:2px;">${esc(p.detail || '')}</div>`;

      const linkUrl = div === 'TS' ? p.ts_link_pemantauan : p.npd_link_parameter;
      const linkLabel = div === 'TS' ? 'Hasil Pemantauan' : 'Parameter Baru';
      const linkHtml = linkUrl
        ? `<a href="${esc(linkUrl)}" target="_blank" rel="noopener" class="link-pill">${linkLabel} ↗</a>`
        : `<span style="color:#94a3b8;font-size:0.78rem;">-</span>`;

      const stClass = p.status === 'DONE' ? 'st-done'
        : p.status === 'On Progress' ? 'st-progress'
        : p.status === 'HOLD' ? 'st-hold' : 'st-todo';

      return `
        <tr>
          <td><strong>${esc(p.kode)}</strong></td>
          <td>${divBadge}</td>
          <td><strong>${esc(p.judul)}</strong>${subInfo}</td>
          <td>${linkHtml}</td>
          <td>${esc(p.pic_utama)}</td>
          <td><span class="badge ${stClass}">${esc(p.status)}</span></td>
          <td style="white-space:nowrap;">${esc(p.target_selesai || '-')}</td>
          <td class="text-right" style="white-space:nowrap;">
            <button type="button" class="btn-secondary btn-sm" onclick="AppModule.openEditProject('${p.id}')">Edit</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ==================== MODAL ADD / EDIT PROJECT ====================
  function toggleDivisiFields(divisi) {
    const isTs = divisi === 'TS';
    document.getElementById('fields-npd').classList.toggle('hidden', isTs);
    document.getElementById('fields-ts').classList.toggle('hidden', !isTs);

    // Set required hanya saat TS aktif
    ['ts-dept', 'ts-jenis-mesin', 'ts-no-mesin', 'ts-jenis-defect'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.required = isTs;
    });
  }

  function renderDeptDropdown(selectedValue = '') {
    const select = document.getElementById('ts-dept');
    const activeDepts = window.AppState.masterDepts.filter(d => d.aktif !== false);

    if (!activeDepts.length) {
      select.innerHTML = `<option value="">-- Isi Master Dept terlebih dahulu --</option>`;
      return;
    }

    select.innerHTML = `<option value="">-- Pilih Dept. / Bagian --</option>` +
      activeDepts.map(d => `<option value="${esc(d.nama_dept)}">${esc(d.nama_dept)}</option>`).join('');

    if (selectedValue) select.value = selectedValue;
  }

  function openNewProject() {
    document.getElementById('modal-project-title').textContent = 'Tambah Project Baru';
    document.getElementById('project-form').reset();
    document.getElementById('proj-id').value = '';
    document.getElementById('proj-divisi').disabled = false;
    document.getElementById('proj-divisi').value = 'NPD';
    document.getElementById('proj-kode').value = generateNextCodeClient('NPD');
    document.getElementById('proj-pic').value = window.AppState.user?.nama || '';
    renderDeptDropdown();
    toggleDivisiFields('NPD');
    document.getElementById('modal-project').classList.remove('hidden');
  }

  function openEditProject(id) {
    const p = window.AppState.projects.find(item => String(item.id) === String(id));
    if (!p) return;

    const div = p.divisi_kategori || 'NPD';
    document.getElementById('modal-project-title').textContent = `Edit Project (${p.kode})`;
    document.getElementById('proj-id').value = p.id;
    document.getElementById('proj-divisi').value = div;
    document.getElementById('proj-divisi').disabled = true; // Kunci divisi saat edit agar kode konsisten
    document.getElementById('proj-kode').value = p.kode;
    document.getElementById('proj-judul').value = p.judul || '';
    document.getElementById('proj-detail').value = p.detail || '';
    document.getElementById('proj-pic').value = p.pic_utama || '';
    document.getElementById('proj-target').value = p.target_selesai || '';
    document.getElementById('proj-status').value = p.status || 'To-Do';

    // NPD field
    document.getElementById('npd-link-parameter').value = p.npd_link_parameter || '';

    // TS fields
    renderDeptDropdown(p.ts_dept || '');
    document.getElementById('ts-jenis-mesin').value = p.ts_jenis_mesin || '';
    document.getElementById('ts-no-mesin').value = p.ts_no_mesin || '';
    document.getElementById('ts-jenis-defect').value = p.ts_jenis_defect || '';
    document.getElementById('ts-ref-standar').value = p.ts_ref_standar_npd || '';
    document.getElementById('ts-capa').value = p.ts_capa || '';
    document.getElementById('ts-link-pemantauan').value = p.ts_link_pemantauan || '';

    toggleDivisiFields(div);
    document.getElementById('modal-project').classList.remove('hidden');
  }

  async function saveProject(e) {
    e.preventDefault();
    const id = document.getElementById('proj-id').value;
    const divisi = document.getElementById('proj-divisi').value;
    const isTs = divisi === 'TS';

    const payload = {
      kode: document.getElementById('proj-kode').value.trim(),
      divisi_kategori: divisi,
      judul: document.getElementById('proj-judul').value.trim(),
      detail: document.getElementById('proj-detail').value.trim(),
      pic_utama: document.getElementById('proj-pic').value.trim(),
      target_selesai: document.getElementById('proj-target').value,
      status: document.getElementById('proj-status').value,
      npd_link_parameter: !isTs ? (document.getElementById('npd-link-parameter').value.trim() || null) : null,
      ts_dept: isTs ? document.getElementById('ts-dept').value : null,
      ts_jenis_mesin: isTs ? document.getElementById('ts-jenis-mesin').value.trim() : null,
      ts_no_mesin: isTs ? document.getElementById('ts-no-mesin').value.trim() : null,
      ts_jenis_defect: isTs ? document.getElementById('ts-jenis-defect').value.trim() : null,
      ts_ref_standar_npd: isTs ? (document.getElementById('ts-ref-standar').value.trim() || null) : null,
      ts_capa: isTs ? (document.getElementById('ts-capa').value.trim() || null) : null,
      ts_link_pemantauan: isTs ? (document.getElementById('ts-link-pemantauan').value.trim() || null) : null
    };

    if (window.db) {
      const query = id
        ? window.db.from('projects').update(payload).eq('id', id)
        : window.db.from('projects').insert([payload]);
      const { error } = await query;
      if (error) {
        showToast('Gagal menyimpan: ' + error.message);
        return;
      }
      await loadAllData();
    } else {
      if (id) {
        const idx = window.AppState.projects.findIndex(x => String(x.id) === String(id));
        if (idx >= 0) window.AppState.projects[idx] = { ...window.AppState.projects[idx], ...payload };
      } else {
        window.AppState.projects.unshift({ id: String(Date.now()), created_at: new Date().toISOString(), ...payload });
      }
      renderAll();
    }

    syncToGoogleSheets(payload);
    document.getElementById('modal-project').classList.add('hidden');
    showToast(id ? 'Project berhasil diperbarui.' : 'Project baru berhasil ditambahkan.');
  }

  // ==================== LOG PROGRES ====================
  function renderLogSelectAndHistory() {
    const sel = document.getElementById('log-project-select');
    sel.innerHTML = window.AppState.projects.map(p =>
      `<option value="${p.id}">[${esc(p.divisi_kategori || 'NPD')}] ${esc(p.kode)} — ${esc(p.judul)}</option>`
    ).join('');

    const listEl = document.getElementById('log-history-list');
    if (!window.AppState.logs.length) {
      listEl.innerHTML = `<p class="muted" style="margin-top:8px;">Belum ada riwayat LOG tercatat.</p>`;
      return;
    }

    listEl.innerHTML = window.AppState.logs.map(l => `
      <div style="padding:10px 0;border-bottom:1px solid #e2e8f0;">
        <strong>${esc(l.project_kode || '')}</strong> • <span class="badge st-progress">${esc(l.status_baru || '')}</span>
        <p style="font-size:0.86rem;margin-top:4px;">${esc(l.catatan)}</p>
        <small class="muted">Oleh ${esc(l.created_by || '-')} • ${(l.created_at || '').slice(0, 16).replace('T', ' ')}</small>
      </div>
    `).join('');
  }

  async function saveLog(e) {
    e.preventDefault();
    const projectId = document.getElementById('log-project-select').value;
    const statusBaru = document.getElementById('log-status').value;
    const catatan = document.getElementById('log-note').value.trim();
    const linkUpdate = document.getElementById('log-link-update').value.trim();

    const proj = window.AppState.projects.find(p => String(p.id) === String(projectId));
    if (!proj) return;

    const isTs = proj.divisi_kategori === 'TS';
    const projPatch = { status: statusBaru };
    if (linkUpdate) {
      if (isTs) projPatch.ts_link_pemantauan = linkUpdate;
      else projPatch.npd_link_parameter = linkUpdate;
    }

    const logEntry = {
      project_id: proj.id,
      project_kode: proj.kode,
      status_baru: statusBaru,
      catatan,
      created_by: window.AppState.user?.nama || 'PIC'
    };

    if (window.db) {
      await window.db.from('projects').update(projPatch).eq('id', proj.id);
      await window.db.from('project_logs').insert([logEntry]);
      await loadAllData();
    } else {
      Object.assign(proj, projPatch);
      window.AppState.logs.unshift({ ...logEntry, created_at: new Date().toISOString() });
      renderAll();
    }

    document.getElementById('log-form').reset();
    showToast('LOG progres berhasil disimpan.');
  }

  // ==================== MASTER DEPT (ADMIN) ====================
  function renderMasterDeptTable() {
    const tbody = document.getElementById('master-dept-tbody');
    if (!window.AppState.masterDepts.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#64748b;">Belum ada master Dept./Bagian. Silakan tambahkan di atas.</td></tr>`;
      return;
    }

    tbody.innerHTML = window.AppState.masterDepts.map(d => `
      <tr>
        <td>${d.urutan ?? 10}</td>
        <td><strong>${esc(d.nama_dept)}</strong></td>
        <td>${d.aktif !== false ? '<span class="badge st-done">Aktif</span>' : '<span class="badge st-hold">Nonaktif</span>'}</td>
        <td class="text-right">
          <button type="button" class="btn-secondary btn-sm" onclick="AppModule.toggleMasterDept('${d.id}', ${d.aktif !== false})">
            ${d.aktif !== false ? 'Nonaktifkan' : 'Aktifkan'}
          </button>
        </td>
      </tr>
    `).join('');
  }

  async function addMasterDept(e) {
    e.preventDefault();
    const nama = document.getElementById('new-dept-name').value.trim();
    const urutan = parseInt(document.getElementById('new-dept-order').value, 10) || 10;
    if (!nama) return;

    if (window.db) {
      const { error } = await window.db.from('master_dept').insert([{ nama_dept: nama, urutan, aktif: true }]);
      if (error) {
        showToast('Gagal menambah Dept: ' + error.message);
        return;
      }
      await loadAllData();
    } else {
      window.AppState.masterDepts.push({ id: String(Date.now()), nama_dept: nama, urutan, aktif: true });
      renderAll();
    }

    document.getElementById('master-dept-form').reset();
    showToast(`Dept "${nama}" ditambahkan.`);
  }

  async function toggleMasterDept(id, currentActive) {
    if (window.db) {
      await window.db.from('master_dept').update({ aktif: !currentActive }).eq('id', id);
      await loadAllData();
    } else {
      const d = window.AppState.masterDepts.find(x => String(x.id) === String(id));
      if (d) d.aktif = !currentActive;
      renderAll();
    }
    showToast('Status Dept diperbarui.');
  }

  // ==================== ONE-WAY SYNC GOOGLE SHEETS ====================
  function syncToGoogleSheets(projectPayload) {
    const url = window.APP_CONFIG?.APPS_SCRIPT_SYNC_URL;
    if (!url) return;
    // Mengirim divisi_kategori sebagai kategori agar struktur Google Sheet lama tetap kompatibel
    const sheetPayload = {
      ...projectPayload,
      kategori: projectPayload.divisi_kategori
    };
    fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sheetPayload)
    }).catch(() => {});
  }

  return {
    showToast,
    generateNextCodeClient,
    loadAllData,
    renderDashboard,
    renderProjectsTable,
    toggleDivisiFields,
    openNewProject,
    openEditProject,
    saveProject,
    saveLog,
    addMasterDept,
    toggleMasterDept
  };
})();
