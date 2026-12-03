// ============================================================================
// MODUL CETAK LAPORAN PDF (RINGKASAN DIVISI, HASIL TS, HASIL NPD) - v8.1
// ============================================================================
const pdfReportModule = (() => {
    function esc(str) {
        return String(str ?? '-')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function filterByDate(projects, dateFrom, dateTo) {
        return projects.filter(p => {
            const d = (p.start_date || p.created_at || '').slice(0, 10);
            if (!d) return true;
            if (dateFrom && d < dateFrom) return false;
            if (dateTo && d > dateTo) return false;
            return true;
        });
    }

    function buildHeader(title, subtitle, periodText) {
        const printedDate = new Date().toLocaleDateString('id-ID', {
            day: '2-digit', month: 'long', year: 'numeric'
        });
        return `
            <div class="print-header">
                <div>
                    <h1>${esc(title)}</h1>
                    <p>${esc(subtitle)}</p>
                </div>
                <div class="print-meta">
                    <div><strong>R&amp;D Product Department</strong></div>
                    <div>Periode: ${esc(periodText)}</div>
                    <div>Dicetak: ${printedDate}</div>
                </div>
            </div>
        `;
    }

    function buildDivisionSummaryHtml(divCode, divName, projects, periodText, pageBreak) {
        const total = projects.length;
        const done = projects.filter(p => p.status === 'Done').length;
        const inProgress = projects.filter(p => p.status === 'In Progress').length;
        const todo = projects.filter(p => p.status === 'To-Do').length;
        const hold = projects.filter(p => p.status === 'Hold').length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;

        return `
            <div class="print-section ${pageBreak ? 'page-break-before' : ''}">
                ${buildHeader(
                    `RINGKASAN PROJECT — DIVISI ${divCode}`,
                    divName,
                    periodText
                )}
                <div class="print-kpi-row">
                    <div class="print-kpi"><span>Total Project</span><strong>${total}</strong></div>
                    <div class="print-kpi"><span>Sudah Diselesaikan (Done)</span><strong>${done}</strong></div>
                    <div class="print-kpi"><span>Masih On Progress</span><strong>${inProgress}</strong></div>
                    <div class="print-kpi"><span>Masih To-Do</span><strong>${todo}</strong></div>
                </div>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>Divisi</th>
                            <th class="text-center">Total Project</th>
                            <th class="text-center">Selesai (Done)</th>
                            <th class="text-center">On Progress</th>
                            <th class="text-center">To-Do</th>
                            <th class="text-center">Hold</th>
                            <th class="text-center">% Selesai</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td><strong>${divCode}</strong> — ${esc(divName)}</td>
                            <td class="text-center"><strong>${total}</strong></td>
                            <td class="text-center">${done}</td>
                            <td class="text-center">${inProgress}</td>
                            <td class="text-center">${todo}</td>
                            <td class="text-center">${hold}</td>
                            <td class="text-center"><strong>${pct}%</strong></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
    }

    function buildTsReportHtml(tsProjects, periodText) {
        const rows = tsProjects.length
            ? tsProjects.map((p, i) => `
                <tr>
                    <td>${i + 1}</td>
                    <td><strong>${esc(p.project_code)}</strong><br><small>Target: ${esc(p.target_date)}</small></td>
                    <td>${esc(p.ts_dept)}</td>
                    <td><strong>${esc(p.ts_jenis_mesin)}</strong><br>No: ${esc(p.ts_no_mesin)}</td>
                    <td>${esc(p.ts_jenis_defect)}</td>
                    <td>${esc(p.ts_ref_standar_npd)}</td>
                    <td>${esc(p.ts_capa)}</td>
                    <td class="print-url">${p.ts_link_pemantauan ? esc(p.ts_link_pemantauan) : '-'}</td>
                    <td><strong>${esc(p.status)}</strong><br><small>${esc(p.pic_utama)}</small></td>
                </tr>
            `).join('')
            : `<tr><td colspan="9" class="text-center">Tidak ada data Technical Service pada periode ini.</td></tr>`;

        return `
            <div class="print-section">
                ${buildHeader(
                    'LAPORAN HASIL PEMANTAUAN TECHNICAL SERVICE (TS)',
                    'Rekap Investigasi Ketidaksesuaian Produksi, Mesin, CAPA & Link Hasil Pemantauan',
                    periodText
                )}
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>No</th>
                            <th>Kode &amp; Target</th>
                            <th>Dept. / Bagian</th>
                            <th>Jenis &amp; No. Mesin</th>
                            <th>Jenis Ketidaksesuaian</th>
                            <th>Ref. Standar NPD</th>
                            <th>CAPA</th>
                            <th>Link Hasil Pemantauan</th>
                            <th>Status &amp; PIC</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    }

    function buildNpdReportHtml(npdProjects, periodText) {
        const rows = npdProjects.length
            ? npdProjects.map((p, i) => `
                <tr>
                    <td>${i + 1}</td>
                    <td><strong>${esc(p.project_code)}</strong><br><small>Target: ${esc(p.target_date)}</small></td>
                    <td><strong>${esc(p.title)}</strong><br><small>${esc(p.detail)}</small></td>
                    <td class="print-url">${p.npd_link_parameter ? esc(p.npd_link_parameter) : '<em>Belum dilampirkan</em>'}</td>
                    <td>${esc(p.pic_utama)}</td>
                    <td><strong>${esc(p.status)}</strong></td>
                </tr>
            `).join('')
            : `<tr><td colspan="6" class="text-center">Tidak ada data New Product Development pada periode ini.</td></tr>`;

        return `
            <div class="print-section">
                ${buildHeader(
                    'LAPORAN HASIL NEW PRODUCT DEVELOPMENT (NPD)',
                    'Rekap Pengembangan Produk & Link Parameter / Standar Baru yang Diciptakan',
                    periodText
                )}
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>No</th>
                            <th>Kode &amp; Target</th>
                            <th>Judul &amp; Uraian Proyek</th>
                            <th>Link Parameter / Standar Baru</th>
                            <th>PIC Utama</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    }

    function printReport(allProjects, { type, dateFrom, dateTo }) {
        const filtered = filterByDate(allProjects, dateFrom, dateTo);
        const npdList = filtered.filter(p => (p.divisi_kategori || 'NPD') === 'NPD');
        const tsList = filtered.filter(p => p.divisi_kategori === 'TS');

        const periodText = (dateFrom || dateTo)
            ? `${dateFrom || 'Awal'} s/d ${dateTo || 'Sekarang'}`
            : 'Semua Periode';

        let html = '';
        if (type === 'SUMMARY_COMBINED') {
            html += buildDivisionSummaryHtml('NPD', 'New Product Development', npdList, periodText, false);
            html += buildDivisionSummaryHtml('TS', 'Technical Service', tsList, periodText, true);
        } else if (type === 'SUMMARY_NPD') {
            html += buildDivisionSummaryHtml('NPD', 'New Product Development', npdList, periodText, false);
        } else if (type === 'SUMMARY_TS') {
            html += buildDivisionSummaryHtml('TS', 'Technical Service', tsList, periodText, false);
        } else if (type === 'REPORT_TS') {
            html += buildTsReportHtml(tsList, periodText);
        } else if (type === 'REPORT_NPD') {
            html += buildNpdReportHtml(npdList, periodText);
        }

        document.getElementById('printReportArea').innerHTML = html;
        setTimeout(() => window.print(), 150);
    }

    return { printReport };
})();
