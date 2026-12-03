// =========================================================================
// MODUL LAPORAN PDF v8.1 (RINGKASAN DIVISI, PEMANTAUAN TS, HASIL NPD)
// =========================================================================
function openCustomPdfReportModal() {
  const startVal = document.getElementById('rep-start')?.value || '';
  const endVal = document.getElementById('rep-end')?.value || '';
  document.getElementById('pdf-rep-start').value = startVal;
  document.getElementById('pdf-rep-end').value = endVal;
  openModal('modal-pdf-report');
}

function getDivisiLabel(p) {
  const raw = String(p.divisi || p.kategori || 'NPD').trim().toUpperCase();
  return (raw === 'TS' || raw === 'TECHNICAL SERVICE') ? 'TS' : 'NPD';
}

function generateCustomPdfReport(actionMode = 'DOWNLOAD') {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    return showNotif(false, 'Library PDF Belum Siap', 'Pastikan koneksi internet aktif untuk memuat generator PDF.');
  }

  const reportType = document.getElementById('pdf-rep-type').value;
  const dateFrom = document.getElementById('pdf-rep-start').value;
  const dateTo = document.getElementById('pdf-rep-end').value;

  const filtered = (APP_DATA.projects || []).filter(p => {
    const refDate = toIsoDate(p.tgl_request) || (p.created_at ? p.created_at.slice(0, 10) : '');
    if (!refDate) return true;
    if (dateFrom && refDate < dateFrom) return false;
    if (dateTo && refDate > dateTo) return false;
    return true;
  });

  const npdList = filtered.filter(p => getDivisiLabel(p) === 'NPD');
  const tsList = filtered.filter(p => getDivisiLabel(p) === 'TS');

  const periodText = (dateFrom || dateTo)
    ? `${dateFrom || 'Awal'} s/d ${dateTo || 'Sekarang'}`
    : 'Semua Periode';
  const todayIndo = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const todayStr = new Date().toISOString().split('T')[0];

  const isLandscape = (reportType === 'REPORT_TS' || reportType === 'REPORT_NPD');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: isLandscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  function drawHeader(title, subtitle) {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(title, 14, 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`${subtitle}  |  Periode: ${periodText}  |  Dicetak: ${todayIndo}`, 14, 19);
  }

  function appendDivisionSummaryPage(divCode, fullName, list, addNewPageFirst) {
    if (addNewPageFirst) doc.addPage();
    drawHeader(`RINGKASAN PROJECT — DIVISI ${divCode}`, fullName);

    const total = list.length;
    const done = list.filter(p => ['Done', 'Approve'].includes(p.status_terkini)).length;
    const onProg = list.filter(p => ['On Progress', 'Stage Done', 'Review', 'Awaiting Decision'].includes(p.status_terkini)).length;
    const todo = list.filter(p => String(p.status_terkini || 'To - Do').toLowerCase() === 'to - do').length;
    const hold = list.filter(p => ['On Hold', 'Delayed'].includes(p.status_terkini)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    const kpis = [
      { label: 'TOTAL PROJECT', val: total, bg: [241, 245, 249], fg: [15, 23, 42] },
      { label: 'SUDAH DISELESAIKAN (DONE)', val: done, bg: [220, 252, 231], fg: [21, 128, 61] },
      { label: 'MASIH ON PROGRESS', val: onProg, bg: [219, 234, 254], fg: [29, 78, 216] },
      { label: 'MASIH TO-DO', val: todo, bg: [254, 243, 199], fg: [180, 83, 9] }
    ];

    kpis.forEach((k, i) => {
      const x = 14 + i * 46;
      doc.setFillColor(...k.bg);
      doc.roundedRect(x, 33, 43, 19, 2, 2, 'F');
      doc.setTextColor(...k.fg);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(k.label, x + 3, 39);
      doc.setFontSize(14);
      doc.text(String(k.val), x + 3, 48);
    });

    doc.autoTable({
      startY: 59,
      head: [['Divisi', 'Total Project', 'Selesai (Done)', 'On Progress', 'To-Do', 'Hold / Delay', '% Selesai']],
      body: [[
        `${divCode} — ${fullName}`,
        String(total),
        String(done),
        String(onProg),
        String(todo),
        String(hold),
        `${pct}%`
      ]],
      theme: 'grid',
      styles: { fontSize: 9.5, cellPadding: 3.5, halign: 'center' },
      columnStyles: { 0: { halign: 'left', fontStyle: 'bold' }, 6: { fontStyle: 'bold' } },
      headStyles: { fillColor: divCode === 'TS' ? [180, 83, 9] : [3, 105, 161], textColor: [255, 255, 255] },
      margin: { left: 14, right: 14 }
    });

    // Rincian per PIC pada divisi tersebut
    const picMap = {};
    list.forEach(p => {
      const pic = p.pic_utama || 'Belum Ditentukan';
      if (!picMap[pic]) picMap[pic] = { total: 0, done: 0, prog: 0, todo: 0 };
      picMap[pic].total++;
      if (['Done', 'Approve'].includes(p.status_terkini)) picMap[pic].done++;
      else if (String(p.status_terkini || 'To - Do').toLowerCase() === 'to - do') picMap[pic].todo++;
      else picMap[pic].prog++;
    });

    const picRows = Object.entries(picMap).map(([pic, st]) => [
      pic,
      String(st.total),
      String(st.done),
      String(st.prog),
      String(st.todo),
      `${st.total > 0 ? Math.round((st.done / st.total) * 100) : 0}%`
    ]);

    if (picRows.length > 0) {
      const nextY = doc.lastAutoTable.finalY + 10;
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(`Rincian Beban & Penyelesaian per PIC (${divCode})`, 14, nextY);

      doc.autoTable({
        startY: nextY + 3,
        head: [['Nama PIC Utama', 'Total Project', 'Done', 'On Progress', 'To-Do', '% Selesai']],
        body: picRows,
        theme: 'grid',
        styles: { fontSize: 8.5, cellPadding: 2.8, halign: 'center' },
        columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
        margin: { left: 14, right: 14 }
      });
    }
  }

  let fileName = `Laporan_RnD_${todayStr}.pdf`;

  if (reportType === 'SUMMARY_COMBINED') {
    appendDivisionSummaryPage('NPD', 'New Product Development', npdList, false);
    appendDivisionSummaryPage('TS', 'Technical Service', tsList, true);
    fileName = `Ringkasan_Divisi_NPD_dan_TS_${todayStr}.pdf`;
  } else if (reportType === 'SUMMARY_NPD') {
    appendDivisionSummaryPage('NPD', 'New Product Development', npdList, false);
    fileName = `Ringkasan_Divisi_NPD_${todayStr}.pdf`;
  } else if (reportType === 'SUMMARY_TS') {
    appendDivisionSummaryPage('TS', 'Technical Service', tsList, false);
    fileName = `Ringkasan_Divisi_TS_${todayStr}.pdf`;
  } else if (reportType === 'REPORT_TS') {
    drawHeader('LAPORAN HASIL PEMANTAUAN TECHNICAL SERVICE (TS)', 'Rekap Ketidaksesuaian Produksi, Mesin, CAPA & Link Hasil Pemantauan');
    const rows = tsList.length > 0
      ? tsList.map((p, idx) => [
          String(idx + 1),
          `${p.kode || '-'}
Target: ${p.target_selesai || '-'}`,
          p.ts_dept || p.posisi_terakhir || '-',
          `${p.ts_jenis_mesin || '-'}
No: ${p.ts_no_mesin || '-'}`,
          p.ts_jenis_defect || p.judul || '-',
          p.ts_ref_standar_npd || p.no_referensi || '-',
          p.ts_capa || p.step_terakhir || '-',
          p.link_hasil || '-',
          `${p.status_terkini || 'To - Do'}
(${p.pic_utama || '-'})`
        ])
      : [['-', '-', 'Tidak ada data Technical Service pada periode ini.', '-', '-', '-', '-', '-', '-']];

    doc.autoTable({
      startY: 32,
      head: [['No', 'Kode & Target', 'Dept./Bagian', 'Jenis & No. Mesin', 'Jenis Ketidaksesuaian', 'Ref. Standar NPD', 'CAPA / Tindakan', 'Link Hasil Pemantauan', 'Status & PIC']],
      body: rows,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2.2, valign: 'top', overflow: 'linebreak' },
      headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255] },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 25 },
        2: { cellWidth: 24 },
        3: { cellWidth: 28 },
        4: { cellWidth: 36 },
        5: { cellWidth: 28 },
        6: { cellWidth: 44 },
        7: { cellWidth: 48, textColor: [3, 105, 161] },
        8: { cellWidth: 28 }
      },
      margin: { left: 14, right: 14 }
    });
    fileName = `Laporan_Hasil_Pemantauan_TS_${todayStr}.pdf`;
  } else if (reportType === 'REPORT_NPD') {
    drawHeader('LAPORAN HASIL NEW PRODUCT DEVELOPMENT (NPD)', 'Rekap Pengembangan Produk & Link Parameter / Standar Baru yang Diciptakan');
    const rows = npdList.length > 0
      ? npdList.map((p, idx) => [
          String(idx + 1),
          `${p.kode || '-'}
Target: ${p.target_selesai || '-'}`,
          `${p.judul || '-'}
${p.detail || ''}`,
          p.link_hasil || 'Belum dilampirkan',
          p.no_sk_hasil ? `${p.hasil_evaluasi || 'Selesai'} (${p.no_sk_hasil})` : (p.hasil_evaluasi || '-'),
          p.pic_utama || '-',
          p.status_terkini || 'To - Do'
        ])
      : [['-', '-', 'Tidak ada data New Product Development pada periode ini.', '-', '-', '-', '-']];

    doc.autoTable({
      startY: 32,
      head: [['No', 'Kode & Target', 'Judul & Spesifikasi Pengembangan', 'Link Parameter / Standar Baru', 'Keputusan / No. SK', 'PIC Utama', 'Status']],
      body: rows,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 2.5, valign: 'top', overflow: 'linebreak' },
      headStyles: { fillColor: [3, 105, 161], textColor: [255, 255, 255] },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 28 },
        2: { cellWidth: 74 },
        3: { cellWidth: 64, textColor: [3, 105, 161] },
        4: { cellWidth: 38 },
        5: { cellWidth: 30 },
        6: { cellWidth: 26 }
      },
      margin: { left: 14, right: 14 }
    });
    fileName = `Laporan_Hasil_NPD_${todayStr}.pdf`;
  }

  closeModal('modal-pdf-report');
  doc.save(fileName);
  showNotif(true, 'Laporan PDF Siap', `File ${fileName} berhasil dibuat dan diunduh.`);
}
