// ============================================================================
// LOGIKA BISNIS R&D MONITORING v8.1 (BERBASIS v8.0 ASLI)
// ============================================================================
const appModule = (() => {
    let state = {
        projects: [],
        logs: [],
        users: [],
        masterDepts: [],
        activeTab: 'ALL',
        searchQuery: '',
        statusFilter: 'ALL'
    };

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
            if (cur.getDay() !== 0) {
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

    function generateProjectCode(divisi) {
        const prefixDiv = divisi === 'TS' ? 'TS' : 'NPD';
        const now = new Date();
        const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
        const prefixFull = `${prefixDiv}-${ym}-`;

        let maxSeq = 0;
        state.projects.forEach(p => {
            if (p.project_code && p.project_code.startsWith(prefixFull)) {
                const tail = parseInt(p.project_code.slice(prefixFull.length), 10);
                if (!isNaN(tail) && tail > maxSeq) maxSeq = tail;
            }
        });
        const seq = String(maxSeq + 1).padStart(3, '0');
        return `${prefixFull}${seq}`;
    }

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
        const [projects, logs, users, masterDepts] = await Promise.all([
            dbClient.getProjects(),
            dbClient.getLogs(),
            dbClient.getUsers(),
            dbClient.getMasterDepts().catch(() => [])
        ]);
        state.projects = projects || [];
        state.logs = logs || [];
        state.users = users || [];
        state.masterDepts = masterDepts || [];
    }

    async function recalculateProjectStatus(projectId) {
        const project = state.projects.find(p => p.id === projectId);
        if (!project) return;

        const projLogs = await dbClient.getLogsByProject(projectId);

        if (!projLogs || projLogs.length === 0) {
            const nextStatus = project.status === 'Hold' ? 'Hold' : 'To-Do';
            await dbClient.updateProject(projectId, {
                status: nextStatus,
                completed_date: null
            });
            return;
        }

        const finalLog = projLogs.find(l => l.stage_status === 'Done' && l.is_final_done);
        if (finalLog) {
            await dbClient.updateProject(projectId, {
                status: 'Done',
                completed_date: finalLog.log_date
            });
            return;
        }

        const latestLog = projLogs[0];
        const mappedStatus = latestLog.stage_status === 'Hold' ? 'Hold' : 'In Progress';
        await dbClient.updateProject(projectId, {
            status: mappedStatus,
            completed_date: null
        });
    }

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
