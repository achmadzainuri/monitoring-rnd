// ============================================================================
// LOGIKA BISNIS R&D MONITORING v8.0
// - Pemisahan NPD vs Technical Service (TS)
// - Laporan per PIC (PIC Utama & PIC Tahapan) dengan SLA 6 Hari Kerja (Sen-Sab)
// - Rollback Status saat Hapus Log (kecuali HOLD)
// ============================================================================
const appModule = (() => {
    let state = {
        projects: [],
        logs: [],
        users: [],
        activeTab: 'ALL', // 'ALL', 'NPD', 'TS', 'PIC_REPORT', 'ADMIN_USERS'
        searchQuery: '',
        statusFilter: 'ALL'
    };

    // Hitung selisih hari kerja Senin - Sabtu (Minggu libur)
    function calcWorkingDaysMonSat(startDateStr, endDateStr) {
        if (!startDateStr || !endDateStr) return 0;
        const start = new Date(startDateStr);
        const end = new Date(endDateStr);
        start.setHours(0, 0, 0, 0);
        end.setHours(0, 0, 0, 0);

        if (end <= start) return 0;
        let count = 0;
        const cur = new Date(start);
        cur.setDate(cur.getDate() + 1);
        while (cur <= end) {
            if (cur.getDay() !== 0) { // 0 = Minggu
                count++;
            }
            cur.setDate(cur.getDate() + 1);
        }
        return count;
    }

    function getOverdueDays(project) {
        const refDate = project.status === 'Done' && project.completed_date
            ? project.completed_date
            : new Date().toISOString().split('T')[0];
        return calcWorkingDaysMonSat(project.target_date, refDate);
    }

    // Generate Kode Proyek Otomatis berbasis Divisi (NPD / TS) & Kategori
    function generateProjectCode(divisi, categoryDetail) {
        const prefixDiv = divisi === 'TS' ? 'TS' : 'NPD';
        const catCode = (categoryDetail || 'GEN')
            .replace(/[^A-Za-z]/g, '')
            .substring(0, 3)
            .toUpperCase();
        const now = new Date();
        const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
        const existingCount = state.projects.filter(p =>
            p.project_code && p.project_code.startsWith(`${prefixDiv}-${catCode}-${ym}`)
        ).length;
        const seq = String(existingCount + 1).padStart(3, '0');
        return `${prefixDiv}-${catCode}-${ym}-${seq}`;
    }

    // Pop-up Notifikasi Tanpa Kode Acak
    function showToast(message, type = 'success') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 300);
        }, 3200);
    }

    async function loadAllData() {
        const [projects, logs, users] = await Promise.all([
            dbClient.getProjects(),
            dbClient.getLogs(),
            dbClient.getUsers()
        ]);
        state.projects = projects || [];
        state.logs = logs || [];
        state.users = users || [];
    }

    // Aturan Evaluasi Status Proyek setelah Tambah / Edit / Hapus LOG
    async function recalculateProjectStatus(projectId) {
        const project = state.projects.find(p => p.id === projectId);
        if (!project) return;

        const projLogs = await dbClient.getLogsByProject(projectId);

        // Aturan: Jika semua log dihapus, status kembali ke 'To-Do' KECUALI status saat ini adalah 'Hold'
        if (!projLogs || projLogs.length === 0) {
            const nextStatus = project.status === 'Hold' ? 'Hold' : 'To-Do';
            await dbClient.updateProject(projectId, {
                status: nextStatus,
                completed_date: null
            });
            return;
        }

        // Cek apakah ada log berstatus Done & ditandai Final Done
        const finalLog = projLogs.find(l => l.stage_status === 'Done' && l.is_final_done);
        if (finalLog) {
            await dbClient.updateProject(projectId, {
                status: 'Done',
                completed_date: finalLog.log_date
            });
            return;
        }

        // Jika tidak ada final done, ambil status log terbaru
        const latestLog = projLogs[0];
        const mappedStatus = latestLog.stage_status === 'Hold' ? 'Hold' : 'In Progress';
        await dbClient.updateProject(projectId, {
            status: mappedStatus,
            completed_date: null
        });
    }

    // ========================================================================
    // FITUR 2: KALKULASI LAPORAN PER PIC (PIC UTAMA & PIC TAHAPAN)
    // ========================================================================
    function buildPicReportData(divisiFilter = 'ALL', roleMode = 'ALL') {
        const filteredProjects = state.projects.filter(p =>
            divisiFilter === 'ALL' ? true : (p.divisi_kategori || 'NPD') === divisiFilter
        );
        const filteredProjectIds = new Set(filteredProjects.map(p => p.id));

        const picMap = {};
        const ensurePic = (name) => {
            if (!name) return;
            if (!picMap[name]) {
                picMap[name] = {
                    picName: name,
                    total: 0,
                    todo: 0,
                    inProgress: 0,
                    hold: 0,
                    done: 0,
                    overdue: 0,
                    npdCount: 0,
                    tsCount: 0,
                    logCount: 0
                };
            }
        };

        // Inisialisasi semua user aktif agar PIC dengan 0 proyek tetap terlihat
        state.users.forEach(u => ensurePic(u.full_name));

        if (roleMode === 'ALL' || roleMode === 'PIC_UTAMA') {
            filteredProjects.forEach(p => {
                ensurePic(p.pic_utama);
                const row = picMap[p.pic_utama];
                row.total++;
                if ((p.divisi_kategori || 'NPD') === 'TS') row.tsCount++;
                else row.npdCount++;

                if (p.status === 'To-Do') row.todo++;
                else if (p.status === 'In Progress') row.inProgress++;
                else if (p.status === 'Hold') row.hold++;
                else if (p.status === 'Done') row.done++;

                if (p.status !== 'Done' && getOverdueDays(p) > 0) {
                    row.overdue++;
                }
            });
        }

        if (roleMode === 'ALL' || roleMode === 'PIC_TAHAPAN') {
            state.logs.forEach(l => {
                if (!filteredProjectIds.has(l.project_id)) return;
                ensurePic(l.pic_tahapan);
                picMap[l.pic_tahapan].logCount++;
                if (roleMode === 'PIC_TAHAPAN') {
                    const row = picMap[l.pic_tahapan];
                    row.total++;
                    if (l.stage_status === 'In Progress') row.inProgress++;
                    else if (l.stage_status === 'Hold') row.hold++;
                    else if (l.stage_status === 'Done') row.done++;
                }
            });
        }

        return Object.values(picMap).sort((a, b) => b.total - a.total);
    }

    function exportCsvReport(rows, filename) {
        if (!rows || rows.length === 0) {
            showToast('Tidak ada data untuk diekspor.', 'error');
            return;
        }
        const headers = Object.keys(rows[0]);
        const csvContent = [
            headers.join(','),
            ...rows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
        showToast(`Laporan ${filename} berhasil diunduh.`);
    }

    return {
        getState: () => state,
        setTab: (tab) => { state.activeTab = tab; },
        setSearch: (q) => { state.searchQuery = q.toLowerCase(); },
        setStatusFilter: (st) => { state.statusFilter = st; },
        calcWorkingDaysMonSat,
        getOverdueDays,
        generateProjectCode,
        showToast,
        loadAllData,
        recalculateProjectStatus,
        buildPicReportData,
        exportCsvReport
    };
})();
