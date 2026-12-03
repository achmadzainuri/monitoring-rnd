// ============================================================================
// CONTROLLER UI & EVENT HANDLER UTAMA (v8.1)
// ============================================================================
document.addEventListener('DOMContentLoaded', async () => {
    authModule.initPasswordToggles();

    const loginView = document.getElementById('loginView');
    const appView = document.getElementById('appView');
    const currentUser = authModule.getCurrentUser();

    if (!currentUser) {
        loginView.classList.remove('hidden');
        appView.classList.add('hidden');
    } else {
        await bootDashboard(currentUser);
    }

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        const btn = e.target.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.textContent = 'Memverifikasi...';

        try {
            const user = await authModule.login(username, password);
            appModule.showToast(`Selamat datang, ${user.full_name}`);
            await bootDashboard(user);
        } catch (err) {
            appModule.showToast(err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Masuk ke Sistem';
        }
    });

    async function bootDashboard(user) {
        loginView.classList.add('hidden');
        appView.classList.remove('hidden');

        document.getElementById('currentUserName').textContent = user.full_name;
        document.getElementById('currentUserRole').textContent = user.role;

        if (user.role === 'ADMIN') {
            document.getElementById('tabAdminUsers').classList.remove('hidden');
        }

        bindGlobalEvents();
        await refreshUI();
    }

    async function refreshUI() {
        await appModule.loadAllData();
        populateDynamicSelects();
        renderActiveTab();
    }

    function populateDynamicSelects() {
        const st = appModule.getState();
        const userOptions = st.users.map(u => `<option value="${u.full_name}">${u.full_name} (${u.username})</option>`).join('');
        document.getElementById('projPicUtama').innerHTML = userOptions;
        document.getElementById('logPicTahapan').innerHTML = userOptions;

        const activeDepts = st.masterDepts.filter(d => d.is_active !== false);
        const deptSelect = document.getElementById('tsDept');
        if (activeDepts.length === 0) {
            deptSelect.innerHTML = `<option value="">-- Isi Master Dept terlebih dahulu --</option>`;
        } else {
            deptSelect.innerHTML = `<option value="">-- Pilih Dept. / Bagian --</option>` +
                activeDepts.map(d => `<option value="${d.nama_dept}">${d.nama_dept}</option>`).join('');
        }
    }

    function toggleDivisionFormFields(divisi) {
        const isTs = divisi === 'TS';
        document.getElementById('npdSpecificFields').classList.toggle('hidden', isTs);
        document.getElementById('tsSpecificFields').classList.toggle('hidden', !isTs);

        ['tsDept', 'tsJenisMesin', 'tsNoMesin', 'tsJenisDefect'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.required = isTs;
        });
    }

    function renderActiveTab() {
        const st = appModule.getState();
        document.querySelectorAll('.nav-tab').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === st.activeTab);
        });

        const projectSection = document.getElementById('projectSection');
        const picReportSection = document.getElementById('picReportSection');
        const adminSection = document.getElementById('adminSection');

        projectSection.classList.add('hidden');
        picReportSection.classList.add('hidden');
        adminSection.classList.add('hidden');

        if (st.activeTab === 'PIC_REPORT') {
            picReportSection.classList.remove('hidden');
            renderPicReport();
        } else if (st.activeTab === 'ADMIN_USERS') {
            adminSection.classList.remove('hidden');
            renderAdminSection();
        } else {
            projectSection.classList.remove('hidden');
            renderProjectDashboard();
        }
    }

    function renderProjectDashboard() {
        const st = appModule.getState();
        let list = st.projects;

        if (st.activeTab === 'NPD' || st.activeTab === 'TS') {
            list = list.filter(p => (p.divisi_kategori || 'NPD') === st.activeTab);
        }

        document.getElementById('kpiTotal').textContent = list.length;
        document.getElementById('kpiTodo').textContent = list.filter(p => p.status === 'To-Do').length;
        document.getElementById('kpiProgress').textContent = list.filter(p => p.status === 'In Progress').length;
        document.getElementById('kpiHold').textContent = list.filter(p => p.status === 'Hold').length;
        document.getElementById('kpiDone').textContent = list.filter(p => p.status === 'Done').length;

        const filtered = list.filter(p => {
            const matchStatus = st.statusFilter === 'ALL' || p.status === st.statusFilter;
            const hay = `${p.project_code} ${p.title} ${p.detail || ''} ${p.pic_utama} ${p.ts_dept || ''} ${p.ts_jenis_mesin || ''} ${p.ts_no_mesin || ''} ${p.ts_jenis_defect || ''}`.toLowerCase();
            return matchStatus && hay.includes(st.searchQuery);
        });

        const tbody = document.getElementById('projectTableBody');
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="text-center muted">Belum ada data proyek pada kategori ini.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map(p => {
            const isTs = (p.divisi_kategori || 'NPD') === 'TS';
            const divBadge = isTs
                ? `<span class="badge badge-ts">TS</span>`
                : `<span class="badge badge-npd">NPD</span>`;

            const statusClass = p.status.toLowerCase().replace(/[^a-z]/g, '');
            const overdueDays = p.status !== 'Done' ? appModule.getOverdueDays(p) : 0;
            const slaHtml = p.status === 'Done'
                ? `<span class="sla-ok">Selesai (${p.completed_date || '-'})</span>`
                : overdueDays > 0
                    ? `<span class="sla-late">Terlambat ${overdueDays} HK</span>`
                    : `<span class="sla-ok">On-Track</span>`;

            const tsInfo = isTs
                ? `<div class="ts-subinfo">Dept: <b>${p.ts_dept || '-'}</b> | Mesin: <b>${p.ts_jenis_mesin || '-'} (${p.ts_no_mesin || '-'})</b> | Ketidaksesuaian: <b>${p.ts_jenis_defect || '-'}</b></div>`
                : '';

            const linkUrl = isTs ? p.ts_link_pemantauan : p.npd_link_parameter;
            const linkLabel = isTs ? 'Hasil Pemantauan' : 'Parameter Baru';
            const linkHtml = linkUrl
                ? `<a href="${linkUrl}" target="_blank" rel="noopener" class="link-pill">${linkLabel} ↗</a>`
                : `<span class="muted">-</span>`;

            return `
                <tr>
                    <td>
                        <div class="code-row">${divBadge} <strong>${p.project_code}</strong></div>
                    </td>
                    <td>
                        <div class="proj-title">${p.title}</div>
                        <div class="proj-detail">${p.detail || '-'}</div>
                        ${tsInfo}
                    </td>
                    <td>${linkHtml}</td>
                    <td>${p.pic_utama}</td>
                    <td>
                        <div>Target: ${p.target_date}</div>
                        ${slaHtml}
                    </td>
                    <td><span class="status-pill status-${statusClass}">${p.status}</span></td>
                    <td class="action-cell">
                        <button class="btn-sm btn-primary" onclick="uiActions.openLogModal('${p.id}')">+ Log</button>
                        <button class="btn-sm btn-secondary" onclick="uiActions.openEditProjectModal('${p.id}')">Edit</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderPicReport() {
        const divFilter = document.getElementById('picReportDivisiFilter').value;
        const roleFilter = document.getElementById('picReportRoleFilter').value;
        const rows = appModule.buildPicReportData(divFilter, roleFilter);

        const tbody = document.getElementById('picReportTableBody');
        tbody.innerHTML = rows.map(r => {
            const pct = r.total > 0 ? Math.round((r.done / r.total) * 100) : 0;
            return `
                <tr>
                    <td><strong>${r.picName}</strong></td>
                    <td class="text-center">${r.npdCount}</td>
                    <td class="text-center">${r.tsCount}</td>
                    <td class="text-center"><strong>${r.total}</strong></td>
                    <td class="text-center"><span class="status-pill status-todo">${r.todo}</span></td>
                    <td class="text-center"><span class="status-pill status-inprogress">${r.inProgress}</span></td>
                    <td class="text-center"><span class="status-pill status-hold">${r.hold}</span></td>
                    <td class="text-center"><span class="status-pill status-done">${r.done}</span></td>
                    <td class="text-center">${r.logCount}</td>
                    <td class="text-center">${r.overdue > 0 ? `<span class="sla-late">${r.overdue}</span>` : '0'}</td>
                    <td>
                        <div class="progress-wrap">
                            <div class="progress-bar" style="width:${pct}%"></div>
                        </div>
                        <small>${pct}% Done</small>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderAdminSection() {
        const st = appModule.getState();

        const deptBody = document.getElementById('adminDeptTableBody');
        if (st.masterDepts.length === 0) {
            deptBody.innerHTML = `<tr><td colspan="4" class="text-center muted">Belum ada master Dept./Bagian. Silakan tambahkan di atas.</td></tr>`;
        } else {
            deptBody.innerHTML = st.masterDepts.map(d => `
                <tr>
                    <td>${d.urutan ?? 10}</td>
                    <td><strong>${d.nama_dept}</strong></td>
                    <td><span class="status-pill ${d.is_active !== false ? 'status-done' : 'status-hold'}">${d.is_active !== false ? 'Aktif' : 'Nonaktif'}</span></td>
                    <td>
                        <button class="btn-sm btn-secondary" onclick="uiActions.toggleDeptStatus('${d.id}', ${d.is_active !== false})">
                            ${d.is_active !== false ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                    </td>
                </tr>
            `).join('');
        }

        const tbody = document.getElementById('adminUsersTableBody');
        tbody.innerHTML = st.users.map(u => `
            <tr>
                <td>${u.username}</td>
                <td>${u.full_name}</td>
                <td><span class="badge ${u.role === 'ADMIN' ? 'badge-ts' : 'badge-npd'}">${u.role}</span></td>
                <td>
                    <button class="btn-sm btn-secondary" onclick="uiActions.resetUserPass('${u.id}', '${u.username}')">Reset Password</button>
                </td>
            </tr>
        `).join('');
    }

    function bindGlobalEvents() {
        document.getElementById('logoutBtn').addEventListener('click', authModule.logout);

        document.querySelectorAll('.nav-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                appModule.setTab(btn.dataset.tab);
                renderActiveTab();
            });
        });

        document.getElementById('searchInput').addEventListener('input', (e) => {
            appModule.setSearch(e.target.value);
            renderProjectDashboard();
        });

        document.getElementById('statusFilterSelect').addEventListener('change', (e) => {
            appModule.setStatusFilter(e.target.value);
            renderProjectDashboard();
        });

        const divSelect = document.getElementById('projDivisiKategori');
        divSelect.addEventListener('change', () => {
            toggleDivisionFormFields(divSelect.value);
            if (!document.getElementById('projId').value) {
                document.getElementById('projCode').value = appModule.generateProjectCode(divSelect.value);
            }
        });

        document.getElementById('btnNewProject').addEventListener('click', () => {
            document.getElementById('projectForm').reset();
            document.getElementById('projId').value = '';
            divSelect.disabled = false;
            const defaultDiv = appModule.getState().activeTab === 'TS' ? 'TS' : 'NPD';
            divSelect.value = defaultDiv;
            toggleDivisionFormFields(defaultDiv);
            document.getElementById('projCode').value = appModule.generateProjectCode(defaultDiv);
            document.getElementById('projStartDate').value = new Date().toISOString().split('T')[0];
            document.getElementById('projectModalTitle').textContent = 'Tambah Proyek Baru';
            document.getElementById('projectModal').classList.remove('hidden');
        });

        document.getElementById('projectForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('projId').value;
            const user = authModule.getCurrentUser();
            const divisi = document.getElementById('projDivisiKategori').value;
            const isTs = divisi === 'TS';

            const payload = {
                project_code: document.getElementById('projCode').value,
                divisi_kategori: divisi,
                title: document.getElementById('projTitle').value.trim(),
                detail: document.getElementById('projDetail').value.trim(),
                pic_utama: document.getElementById('projPicUtama').value,
                start_date: document.getElementById('projStartDate').value,
                target_date: document.getElementById('projTargetDate').value,
                npd_link_parameter: !isTs ? (document.getElementById('npdLinkParameter').value.trim() || null) : null,
                ts_dept: isTs ? document.getElementById('tsDept').value : null,
                ts_jenis_mesin: isTs ? document.getElementById('tsJenisMesin').value.trim() : null,
                ts_no_mesin: isTs ? document.getElementById('tsNoMesin').value.trim() : null,
                ts_jenis_defect: isTs ? document.getElementById('tsJenisDefect').value.trim() : null,
                ts_ref_standar_npd: isTs ? (document.getElementById('tsRefStandar').value.trim() || null) : null,
                ts_capa: isTs ? (document.getElementById('tsCapa').value.trim() || null) : null,
                ts_link_pemantauan: isTs ? (document.getElementById('tsLinkPemantauan').value.trim() || null) : null,
                updated_by: user.full_name
            };

            try {
                if (id) {
                    await dbClient.updateProject(id, payload);
                    appModule.showToast('Data proyek berhasil diperbarui.');
                } else {
                    payload.created_by = user.full_name;
                    payload.status = 'To-Do';
                    await dbClient.createProject(payload);
                    appModule.showToast('Proyek baru berhasil ditambahkan.');
                }
                document.getElementById('projectModal').classList.add('hidden');
                await refreshUI();
            } catch (err) {
                appModule.showToast(err.message, 'error');
            }
        });

        document.getElementById('logForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const projectId = document.getElementById('logProjectId').value;
            const stageStatus = document.getElementById('logStageStatus').value;
            const isFinalDone = stageStatus === 'Done' && document.getElementById('logIsFinalDone').checked;
            const linkUpdate = document.getElementById('logLinkResult').value.trim();

            const payload = {
                project_id: projectId,
                log_date: document.getElementById('logDate').value,
                pic_tahapan: document.getElementById('logPicTahapan').value,
                stage_status: stageStatus,
                is_final_done: isFinalDone,
                notes: document.getElementById('logNotes').value.trim()
            };

            try {
                await dbClient.createLog(payload);
                if (linkUpdate) {
                    const proj = appModule.getState().projects.find(p => p.id === projectId);
                    if (proj) {
                        const patch = proj.divisi_kategori === 'TS'
                            ? { ts_link_pemantauan: linkUpdate }
                            : { npd_link_parameter: linkUpdate };
                        await dbClient.updateProject(projectId, patch);
                    }
                }
                await appModule.recalculateProjectStatus(projectId);
                appModule.showToast('Progress log berhasil disimpan.');
                document.getElementById('logForm').reset();
                document.getElementById('logDate').value = new Date().toISOString().split('T')[0];
                await refreshUI();
                await uiActions.renderLogHistoryList(projectId);
            } catch (err) {
                appModule.showToast(err.message, 'error');
            }
        });

        document.getElementById('logStageStatus').addEventListener('change', (e) => {
            document.getElementById('finalDoneWrap').classList.toggle('hidden', e.target.value !== 'Done');
        });

        document.getElementById('picReportDivisiFilter').addEventListener('change', renderPicReport);
        document.getElementById('picReportRoleFilter').addEventListener('change', renderPicReport);
        document.getElementById('btnExportPicReport').addEventListener('click', () => {
            const divFilter = document.getElementById('picReportDivisiFilter').value;
            const roleFilter = document.getElementById('picReportRoleFilter').value;
            const data = appModule.buildPicReportData(divFilter, roleFilter);
            appModule.exportCsvReport(data, `Laporan_PIC_${divFilter}_${new Date().toISOString().slice(0, 10)}.csv`);
        });

        document.getElementById('btnExportProjects').addEventListener('click', () => {
            const st = appModule.getState();
            const rows = st.projects.filter(p =>
                st.activeTab === 'ALL' || st.activeTab === 'PIC_REPORT' ? true : (p.divisi_kategori || 'NPD') === st.activeTab
            );
            appModule.exportCsvReport(rows, `Laporan_Proyek_${st.activeTab}_${new Date().toISOString().slice(0, 10)}.csv`);
        });

        document.getElementById('btnOpenPdfReport').addEventListener('click', () => {
            document.getElementById('pdfReportModal').classList.remove('hidden');
        });

        document.getElementById('pdfReportForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const type = document.getElementById('pdfReportType').value;
            const dateFrom = document.getElementById('pdfDateFrom').value;
            const dateTo = document.getElementById('pdfDateTo').value;
            document.getElementById('pdfReportModal').classList.add('hidden');
            pdfReportModule.printReport(appModule.getState().projects, { type, dateFrom, dateTo });
        });

        document.getElementById('btnChangeOwnPass').addEventListener('click', () => {
            document.getElementById('changePassModal').classList.remove('hidden');
        });

        document.getElementById('changePassForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await authModule.changeOwnPassword(
                    document.getElementById('oldPasswordInput').value,
                    document.getElementById('newPasswordInput').value
                );
                appModule.showToast('Password Anda berhasil diubah.');
                document.getElementById('changePassModal').classList.add('hidden');
                e.target.reset();
            } catch (err) {
                appModule.showToast(err.message, 'error');
            }
        });

        document.getElementById('adminCreateDeptForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const nama_dept = document.getElementById('newDeptName').value.trim();
                const urutan = parseInt(document.getElementById('newDeptOrder').value, 10) || 10;
                await dbClient.createMasterDept({ nama_dept, urutan, is_active: true });
                appModule.showToast(`Dept "${nama_dept}" berhasil ditambahkan.`);
                e.target.reset();
                document.getElementById('newDeptOrder').value = '10';
                await refreshUI();
            } catch (err) {
                appModule.showToast(err.message, 'error');
            }
        });

        document.getElementById('adminCreateUserForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                await authModule.adminCreateUser(
                    document.getElementById('newUserUsername').value,
                    document.getElementById('newUserFullName').value,
                    document.getElementById('newUserPassword').value,
                    document.getElementById('newUserRole').value
                );
                appModule.showToast('Akun PIC baru berhasil dibuat.');
                e.target.reset();
                await refreshUI();
            } catch (err) {
                appModule.showToast(err.message, 'error');
            }
        });

        document.querySelectorAll('[data-close-modal]').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.getAttribute('data-close-modal');
                document.getElementById(target).classList.add('hidden');
            });
        });
    }

    window.uiActions = {
        openEditProjectModal: (projectId) => {
            const p = appModule.getState().projects.find(item => item.id === projectId);
            if (!p) return;
            const div = p.divisi_kategori || 'NPD';
            document.getElementById('projId').value = p.id;
            document.getElementById('projCode').value = p.project_code;
            document.getElementById('projDivisiKategori').value = div;
            document.getElementById('projDivisiKategori').disabled = true;
            document.getElementById('projTitle').value = p.title;
            document.getElementById('projDetail').value = p.detail || '';
            document.getElementById('projPicUtama').value = p.pic_utama;
            document.getElementById('projStartDate').value = p.start_date;
            document.getElementById('projTargetDate').value = p.target_date;

            toggleDivisionFormFields(div);
            document.getElementById('npdLinkParameter').value = p.npd_link_parameter || '';
            document.getElementById('tsDept').value = p.ts_dept || '';
            document.getElementById('tsJenisMesin').value = p.ts_jenis_mesin || '';
            document.getElementById('tsNoMesin').value = p.ts_no_mesin || '';
            document.getElementById('tsJenisDefect').value = p.ts_jenis_defect || '';
            document.getElementById('tsRefStandar').value = p.ts_ref_standar_npd || '';
            document.getElementById('tsCapa').value = p.ts_capa || '';
            document.getElementById('tsLinkPemantauan').value = p.ts_link_pemantauan || '';

            document.getElementById('projectModalTitle').textContent = `Edit Proyek (${p.project_code})`;
            document.getElementById('projectModal').classList.remove('hidden');
        },

        openLogModal: async (projectId) => {
            const p = appModule.getState().projects.find(item => item.id === projectId);
            if (!p) return;
            document.getElementById('logProjectId').value = p.id;
            document.getElementById('logModalTitle').textContent = `Progress Log: ${p.project_code} - ${p.title}`;
            document.getElementById('logDate').value = new Date().toISOString().split('T')[0];
            document.getElementById('logLinkResult').value = (p.divisi_kategori === 'TS' ? p.ts_link_pemantauan : p.npd_link_parameter) || '';
            document.getElementById('finalDoneWrap').classList.add('hidden');
            document.getElementById('logModal').classList.remove('hidden');
            await uiActions.renderLogHistoryList(projectId);
        },

        renderLogHistoryList: async (projectId) => {
            const logs = await dbClient.getLogsByProject(projectId);
            const container = document.getElementById('logHistoryList');
            if (!logs || logs.length === 0) {
                container.innerHTML = `<p class="muted">Belum ada catatan log pada proyek ini.</p>`;
                return;
            }
            container.innerHTML = logs.map(l => `
                <div class="log-item">
                    <div class="log-item-head">
                        <span><strong>${l.log_date}</strong> • PIC: <b>${l.pic_tahapan}</b> • Status: <b>${l.stage_status}</b> ${l.is_final_done ? '(FINAL DONE)' : ''}</span>
                        <button class="btn-sm btn-danger" onclick="uiActions.deleteLogItem('${l.id}', '${projectId}')">Hapus</button>
                    </div>
                    <div class="log-item-body">${l.notes}</div>
                </div>
            `).join('');
        },

        deleteLogItem: async (logId, projectId) => {
            if (!confirm('Hapus log ini? Jika seluruh log terhapus, status proyek akan kembali ke To-Do (kecuali Hold).')) return;
            try {
                await dbClient.deleteLog(logId);
                await appModule.recalculateProjectStatus(projectId);
                appModule.showToast('Log dihapus dan status proyek diperbarui.');
                await refreshUI();
                await uiActions.renderLogHistoryList(projectId);
            } catch (err) {
                appModule.showToast(err.message, 'error');
            }
        },

        toggleDeptStatus: async (deptId, currentStatus) => {
            try {
                await dbClient.updateMasterDept(deptId, { is_active: !currentStatus });
                appModule.showToast('Status Dept./Bagian diperbarui.');
                await refreshUI();
            } catch (err) {
                appModule.showToast(err.message, 'error');
            }
        },

        resetUserPass: async (userId, username) => {
            const newPass = prompt(`Masukkan password baru untuk user "${username}":`);
            if (!newPass) return;
            try {
                await authModule.adminResetPassword(userId, newPass);
                appModule.showToast(`Password untuk ${username} berhasil direset.`);
            } catch (err) {
                appModule.showToast(err.message, 'error');
            }
        }
    };
});
