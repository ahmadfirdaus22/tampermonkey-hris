// ==UserScript==
// @name         Panduan Kolom Competency V2 - Matrix Builder
// @namespace    linovhr-functional-guide
// @version      0.2.0
// @description  Penjelasan kolom yang punya aturan tersembunyi di Competency Matrix Builder (lock, revision, movement).
// @match        file:///*competency-v2-flow/*
// @match        https://ui.dauslab.me/*
// @match        https://peoplehubstage.automation.omron.com/admin/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/ahmadfirdaus22/tampermonkey-hris/main/panduan-kolom-competency-v2.user.js
// @downloadURL  https://raw.githubusercontent.com/ahmadfirdaus22/tampermonkey-hris/main/panduan-kolom-competency-v2.user.js
// ==/UserScript==

/*
 * Hanya membaca halaman dan menambahkan tooltip. Tidak memanggil API, tidak mengubah data.
 * Kolom yang sudah jelas dari namanya (No, Company, Matrix Code/Name, Competency Code/Name/Group,
 * Employee ID/Name, Organization, Job Level/Position) sengaja TIDAK diberi penjelasan.
 * Format KAMUS sama dengan panduan-kolom-mpp.user.js.
 */

(function () {
  'use strict';

  // Halaman Matrix dikenali dari isinya, bukan URL (route FE asli belum final, prototype jalan di iframe).
  // ponytail: tebakan via teks, ganti ke regex URL setelah route FE Competency V2 ada.
  const PAGE_MARKERS = ['Competency Standard', 'Job Attribute Criteria', 'Eligible Employee', 'Applied Employee'];

  const CANDIDATE_SELECTOR = 'th, label, .card__title, .sum__lbl, .rs-head';

  // ---- KAMUS-START ----------------------------------------------------------
  const KAMUS = [
    // List
    { id: 'CMX-L-01', label: 'Job Attribute',
      definition: 'Ringkasan kriteria matrix: jumlah dimensi (kolom, mis. Organization, Job Level) dan jumlah baris kriteria.',
      formula: '', example: '2 Dimensions, 3 Rows', status: 'draft', catatan: 'Detail aturannya lihat Job Attribute Criteria.' },
    { id: 'CMX-L-02', label: 'Applied Employee',
      definition: 'Jumlah karyawan aktif yang saat ini terkunci (locked) ke matrix ini. Satu karyawan hanya terkunci ke satu matrix.',
      formula: '', example: '', status: 'draft', catatan: 'Karyawan yang cocok kriteria tapi sudah terkunci ke matrix lain tidak dihitung di sini.' },
    { id: 'CMX-L-03', label: 'Remark',
      definition: 'Peringatan jika ada karyawan terkunci di matrix ini yang job attribute-nya sudah berubah dan tidak cocok lagi dengan kriteria (movement).',
      formula: '', example: '1 employee(s) no longer match this matrix criteria', status: 'draft', catatan: 'Karyawan tersebut TIDAK pindah otomatis; admin yang memindahkan.' },

    // Form
    { id: 'CMX-F-01', label: 'Job Attribute Criteria',
      definition: 'Menentukan karyawan mana yang masuk matrix. Antar baris = ATAU (cukup cocok satu baris). Dalam satu baris = DAN (semua kolom harus cocok).',
      formula: '', example: 'Baris 1: Org=Produksi, Level=Staff; Baris 2: Org=QA, Level=Staff → karyawan Staff di Produksi atau QA.', status: 'draft',
      catatan: 'Saat matrix Active disimpan, karyawan yang cocok dan belum punya matrix langsung dikunci ke matrix ini.' },
    { id: 'CMX-F-02', label: 'Version',
      definition: 'Versi kompetensi yang dipakai matrix ini. Revision yang belum terkunci selalu ikut versi kompetensi terbaru; revision yang terkunci tetap memakai versinya.',
      formula: '', example: '', status: 'draft',
      catatan: 'Mengubah kompetensi yang sudah dipakai matrix akan membuat versi kompetensi baru, bukan mengubah versi lama.' },
    { id: 'CMX-F-03', label: 'Required Level',
      definition: 'Target level kompetensi yang harus dimiliki karyawan, dipilih dari behavior tingkat teratas (tanpa parent) pada kompetensi tersebut.',
      formula: '', example: '', status: 'draft', catatan: 'Wajib diisi untuk setiap kompetensi.' },

    // Detail - Revision
    { id: 'CMX-R-01', label: 'Revision',
      definition: 'Assessment merujuk ke revision Competency Standard, bukan ke matrix. Satu revision dipakai lintas tahun sampai Competency Standard-nya diubah.',
      formula: '', example: '', status: 'draft',
      catatan: 'Revision terkunci saat dipakai assign form yang sudah published. Mengedit revision terkunci menyimpan Revision baru; assessment lama tetap di revision lama.' },
    { id: 'CMX-R-02', label: 'Effective Since',
      definition: 'Waktu revision ini mulai berlaku (saat revision dibuat).',
      formula: '', example: '', status: 'draft', catatan: '' },
    { id: 'CMX-R-03', label: 'Used By Assessment',
      definition: 'Assign form published yang memakai revision ini. Jika terisi, revision terkunci dan matrix tidak bisa dihapus.',
      formula: '', example: '', status: 'draft', catatan: '' },

    // Pill di judul matrix (ui.dauslab.me): dicocokkan lewat selector, bukan teks label.
    { id: 'CMX-P-01', label: 'Revision (R1, R2, …)', selector: '[data-cv2-live-rev]',
      definition: 'Nomor revision Competency Standard matrix ini. Assessment merujuk ke revision, bukan ke matrix; satu revision dipakai lintas tahun sampai Competency Standard-nya diubah.',
      formula: '', example: '', status: 'draft', catatan: 'Klik untuk melihat riwayat revision.' },
    { id: 'CMX-P-02', label: 'Version (v1, v2, …)', selector: '[data-cv2-live-ver]',
      definition: 'Versi kompetensi yang dipakai. Revision yang belum terkunci ikut versi terbaru; revision terkunci tetap memakai versinya.',
      formula: '', example: '', status: 'draft', catatan: 'Klik untuk melihat riwayat versi.' },
    { id: 'CMX-P-03', label: 'Locked', selector: '[data-cv2-live-rev] + span, [data-cv2-live-ver] + span',
      definition: 'Revision/versi ini sudah dipakai (assessment published atau matrix) sehingga tidak diubah di tempat. Menyimpan perubahan akan membuat revision/versi baru; data lama tetap memakai yang terkunci.',
      formula: '', example: '', status: 'draft', catatan: '' },

    // Detail - Eligible Employee
    { id: 'CMX-E-01', label: 'Applied Matrix',
      definition: 'Matrix tempat karyawan ini terkunci sekarang: This Matrix, kode matrix lain (Use Previous Matrix), atau Not Applied.',
      formula: '', example: '', status: 'draft', catatan: '' },
    { id: 'CMX-E-02', label: 'Movement',
      definition: 'Job attribute karyawan berubah setelah ia dikunci, sehingga tidak cocok lagi dengan kriteria matrix-nya. Karyawan tetap di matrix lama sampai admin memindahkannya.',
      formula: '', example: 'Pindah dari Accounting ke AFCP setelah dikunci ke matrix 000002.', status: 'draft',
      catatan: 'Perpanjangan kontrak dengan attribute yang sama tidak dianggap movement.' },
    { id: 'CMX-E-03', label: 'Total Eligible',
      definition: 'Jumlah karyawan aktif yang cocok dengan Job Attribute Criteria matrix ini, termasuk yang terkunci di matrix lain.',
      formula: '', example: '', status: 'draft', catatan: '' },
    { id: 'CMX-E-04', label: 'Use This Matrix',
      definition: 'Karyawan yang terkunci ke matrix ini.', formula: '', example: '', status: 'draft', catatan: '' },
    { id: 'CMX-E-05', label: 'Use Previous Matrix',
      definition: 'Karyawan yang cocok dengan kriteria ini tetapi masih terkunci ke matrix lain. Tidak pindah otomatis; centang untuk memindahkan.',
      formula: '', example: '', status: 'draft', catatan: '' },
  ];
  // ---- KAMUS-END ------------------------------------------------------------

  const STYLE = `
    .cmxg-target { text-decoration: underline dotted rgba(0,0,0,.35); text-underline-offset: 3px; cursor: help; }
    th.cmxg-target { text-decoration: underline dotted rgba(255,255,255,.7); }
    .cmxg-icon { display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px;
      margin-left: 4px; border-radius: 50%; background: #f59e0b; color: #fff; font: 700 10px/1 Arial, sans-serif;
      vertical-align: middle; cursor: help; }
    .cmxg-icon::after { content: 'i'; }
    .cmxg-tip { position: fixed; z-index: 2147483647; max-width: 360px; padding: 10px 12px; border-radius: 6px;
      background: #1f2937; color: #f9fafb; font: 12px/1.45 Arial, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.25);
      pointer-events: none; white-space: normal; text-align: left; }
    .cmxg-tip b { color: #fde68a; }
    .cmxg-tip .cmxg-row { margin-top: 6px; }
    .cmxg-tip .cmxg-badge { display: inline-block; margin-top: 8px; padding: 1px 6px; border-radius: 3px;
      background: #92400e; color: #fef3c7; font-size: 10px; }
  `;

  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ownText = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();

  let tipEl = null;
  function hideTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
  function showTip(entry, anchor) {
    hideTip();
    tipEl = document.createElement('div');
    tipEl.className = 'cmxg-tip';
    let html = `<b>${esc(entry.label)}</b><div class="cmxg-row">${esc(entry.definition)}</div>`;
    if (entry.formula) html += `<div class="cmxg-row"><b>Rumus:</b> ${esc(entry.formula)}</div>`;
    if (entry.example) html += `<div class="cmxg-row"><b>Contoh:</b> ${esc(entry.example)}</div>`;
    if (entry.catatan) html += `<div class="cmxg-row"><b>Catatan:</b> ${esc(entry.catatan)}</div>`;
    if (entry.status === 'draft') html += `<span class="cmxg-badge">Masih draf, belum diverifikasi</span>`;
    tipEl.innerHTML = html;
    document.body.appendChild(tipEl);
    const r = anchor.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
    let top = r.bottom + 6;
    if (top + t.height > window.innerHeight - 8) top = r.top - t.height - 6;
    tipEl.style.top = `${Math.max(8, top)}px`;
    tipEl.style.left = `${Math.min(Math.max(8, r.left), window.innerWidth - t.width - 8)}px`;
  }

  function isMatrixPage() {
    const txt = document.body ? document.body.innerText : '';
    return PAGE_MARKERS.some((m) => txt.includes(m));
  }

  const live = KAMUS.filter((e) => e.status !== 'unknown');
  const byLabel = new Map(live.filter((e) => !e.selector).map((e) => [e.label, e]));
  const bySelector = live.filter((e) => e.selector);

  function attach(el, entry, withIcon) {
    el.dataset.cmxg = entry.id;
    el.classList.add('cmxg-target');
    if (withIcon) {
      const icon = document.createElement('span');
      icon.className = 'cmxg-icon';
      // Jangan sampai klik ikon memicu sort kolom.
      icon.addEventListener('click', (ev) => { ev.stopPropagation(); ev.preventDefault(); });
      el.appendChild(icon);
    }
    el.removeAttribute('title'); // hindari tooltip ganda dengan title bawaan
    el.addEventListener('mouseenter', () => showTip(entry, el));
    el.addEventListener('mouseleave', hideTip);
  }

  function apply() {
    if (!isMatrixPage()) return;
    if (!document.getElementById('cmxg-style')) {
      const s = document.createElement('style');
      s.id = 'cmxg-style';
      s.textContent = STYLE;
      document.head.appendChild(s);
    }
    document.querySelectorAll(CANDIDATE_SELECTOR).forEach((el) => {
      if (el.dataset.cmxg) return;
      const entry = byLabel.get(ownText(el));
      if (entry) attach(el, entry, true);
    });
    // Pill kecil: tanpa ikon, cukup underline + tooltip.
    bySelector.forEach((entry) => document.querySelectorAll(entry.selector).forEach((el) => {
      if (!el.dataset.cmxg && (entry.id !== 'CMX-P-03' || ownText(el) === 'Locked')) attach(el, entry, false);
    }));
  }

  // Halaman di-render ulang via innerHTML / SPA: pasang ulang setelah DOM tenang.
  let timer = null;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(apply, 250); })
    .observe(document.body, { childList: true, subtree: true });
  window.addEventListener('scroll', hideTip, true);
  apply();
})();
