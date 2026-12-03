// Modul Laporan PDF (Ringkasan per Divisi, Pemantauan TS, Hasil NPD)
window.ReportModule = (function () {

  function filterByDate(projects, fromDate, toDate) {
    return projects.filter(p => {
      const refDate = (p.created_at || p.target_selesai || '').slice(0, 10);
      if (!refDate) return true;
      if (fromDate && refDate < fromDate) return false;
      if (toDate && refDate > toDate) return false;
      return true;
    });
  }

  function computeStats(list) {
    const total = list.length;
    const done = list.filter(p => p.status === 'DONE').length;
    const progress = list.filter(p => p.status === 'On Progress').length;
    const todo = list.filter(p => p.status === 'To-Do').length;
    const hold = list.filter(p => p.status === 'HOLD').length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, progress, todo, hold, pct };
  }

  function esc(str) {
    return String(str || '-')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderHeader(title, subtitle, periodText) {
    const printedAt = new Date().toLocaleDateString('id-ID', {
      day: '2-digit', month: 'long', year: 'numeric'
    });
    return `
      <div class="print-header">
        <div>
          <h1>${esc(title)}</h1>
          <p>${esc(subtitle)}</p>
        </div>
        <div class="print-meta">
          <div><strong>Departemen R&D Product</strong></div>
          <div>Periode: ${esc(periodText)}</div>
          <div>Dicetak: ${printedAt}</div>
        </div>
      </div>
    `;
  }

  function renderDivisionSummaryBlock(divLabel, fullTitle, projects, periodText, pageBreak) {
    const st = computeStats(projects);
    return `
      <div class="print-section ${pageBreak ? 'page-break-before' : ''}">
        ${renderHeader(
          `RINGKASAN KINERJA PROJECT — DIVISI ${divLabel}`,
          fullTitle,
          periodText
        )}

        <div class="print-summary-grid">
          <div class="print-stat-box">
            <span>Total Project</span>
            <strong>${st.total}</strong>
          </div>
          <div class="print-stat-box">
            <span>Sudah Diselesaikan (DONE)</span>
            <strong>${st.done}</strong>
          </div>
          <div class="print-stat-box">
            <span>Masih On Progress</span>
            <strong>${st.progress}</strong>
          </div>
          <div class="print-stat-box">
            <span>Masih To-Do</span>
            <strong>${st.todo}</strong>
          </div>
        </div>

        <table class="print-table">
          <thead>
            <tr>
              <th>Divisi</th>
              <th>Total Project</th>
              <th>Selesai (DONE)</th>
              <th>On Progress</th>
              <th>To-Do</th>
              <th>Hold</th>
              <th>Persentase Selesai</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>${divLabel}</strong> — ${esc(fullTitle)}</td>
              <td><strong>${st.total}</strong></td>
              <td>${st.done}</td>
              <td>${st.progress}</td>
              <td>${st.todo}</td>
              <td>${st.hold}</td>
              <td><strong>${st.pct}%</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  function renderTsMonitoringReport(tsProjects, periodText) {
    const rows = tsProjects.length
      ? tsProjects.map((p, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${esc(p.kode)}</strong><br><small>${esc(p.target_selesai)}</small></td>
            <td>${esc(p.ts_dept)}</td>
            <td><strong>${esc(p.ts_jenis_mesin)}</strong><br>No: ${esc(p.ts_no_mesin)}</td>
            <td>${esc(p.ts_jenis_defect)}</td>
            <td>${esc(p.ts_ref_standar_npd)}</td>
            <td>${esc(p.ts_capa)}</td>
            <td>${p.ts_link_pemantauan
              ? `<span class="print-url">${esc(p.ts_link_pemantauan)}</span>`
              : '-'}</td>
            <td><strong>${esc(p.status)}</strong><br><small>${esc(p.pic_utama)}</small></td>
          </tr>
        `).join('')
      : `<tr><td colspan="9" style="text-align:center;">Tidak ada data project Technical Service pada periode ini.</td></tr>`;

    return `
      <div class="print-section">
        ${renderHeader(
          'LAPORAN HASIL PEMANTAUAN TECHNICAL SERVICE (TS)',
          'Rekap Investigasi Ketidaksesuaian Mesin Produksi & Tindak Lanjut',
          periodText
        )}
        <table class="print-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Kode & Target</th>
              <th>Dept./Bagian</th>
              <th>Jenis & No. Mesin</th>
              <th>Jenis Ketidaksesuaian</th>
              <th>Ref. Standar NPD</th>
              <th>CAPA</th>
              <th>Link Hasil Pemantauan</th>
              <th>Status & PIC</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderNpdResultReport(npdProjects, periodText) {
    const rows = npdProjects.length
      ? npdProjects.map((p, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${esc(p.kode)}</strong><br><small>${esc(p.target_selesai)}</small></td>
            <td><strong>${esc(p.judul)}</strong><br><small>${esc(p.detail)}</small></td>
            <td>${p.npd_link_parameter
              ? `<span class="print-url">${esc(p.npd_link_parameter)}</span>`
              : '<em>Belum dilampirkan</em>'}</td>
            <td>${esc(p.pic_utama)}</td>
            <td><strong>${esc(p.status)}</strong></td>
          </tr>
        `).join('')
      : `<tr><td colspan="6" style="text-align:center;">Tidak ada data project NPD pada periode ini.</td></tr>`;

    return `
      <div class="print-section">
        ${renderHeader(
          'LAPORAN HASIL NEW PRODUCT DEVELOPMENT (NPD)',
          'Daftar Pengembangan Produk & Link Parameter / Standar Baru yang Diciptakan',
          periodText
        )}
        <table class="print-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Kode & Target</th>
              <th>Judul & Uraian Pengembangan</th>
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

  function generateAndPrint(allProjects, options) {
    const { type, dateFrom, dateTo } = options;
    const filtered = filterByDate(allProjects, dateFrom, dateTo);
    const npdList = filtered.filter(p => (p.divisi_kategori || 'NPD') === 'NPD');
    const tsList = filtered.filter(p => p.divisi_kategori === 'TS');

    const periodText = (dateFrom || dateTo)
      ? `${dateFrom || 'Awal'} s/d ${dateTo || 'Sekarang'}`
      : 'Semua Periode';

    let html = '';
    if (type === 'summary-combined') {
      html += renderDivisionSummaryBlock('NPD', 'New Product Development', npdList, periodText, false);
      html += renderDivisionSummaryBlock('TS', 'Technical Service', tsList, periodText, true);
    } else if (type === 'summary-npd') {
      html += renderDivisionSummaryBlock('NPD', 'New Product Development', npdList, periodText, false);
    } else if (type === 'summary-ts') {
      html += renderDivisionSummaryBlock('TS', 'Technical Service', tsList, periodText, false);
    } else if (type === 'detail-ts') {
      html += renderTsMonitoringReport(tsList, periodText);
    } else if (type === 'detail-npd') {
      html += renderNpdResultReport(npdList, periodText);
    }

    const printContainer = document.getElementById('print-area');
    printContainer.innerHTML = html;

    setTimeout(() => {
      window.print();
    }, 150);
  }

  return { generateAndPrint };
})();
