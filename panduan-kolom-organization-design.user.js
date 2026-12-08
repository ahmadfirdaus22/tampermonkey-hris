// ==UserScript==
// @name         Panduan Kolom Organization Design
// @namespace    linovhr-functional-guide
// @version      1.0.0
// @description  Penjelasan kolom yang punya aturan bisnis tersembunyi di semua menu Organization Design (Settings + MPP).
// @match        https://hcms-stage.linovhr.com/admin/organization/*
// @match        https://peoplehubstage.automation.omron.com/admin/organization/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/ahmadfirdaus22/tampermonkey-hris/main/panduan-kolom-organization-design.user.js
// @downloadURL  https://raw.githubusercontent.com/ahmadfirdaus22/tampermonkey-hris/main/panduan-kolom-organization-design.user.js
// ==/UserScript==

/*
 * Hanya membaca halaman dan menambahkan tooltip. Tidak memanggil API, tidak mengubah data.
 * Hanya kolom yang aturannya tidak terlihat dari namanya. Kolom "wajib diisi" biasa sengaja dilewati.
 * Menggantikan panduan-kolom-mpp.user.js (MPP Request / Worksheet / Balance sudah digabung ke sini).
 * Sumber aturan: FE Linov-UI-new 2/projects/core/organization + BE Core service (per 2026-12-08).
 */

(function () {
  'use strict';

  // Urutan penting: pola pertama yang cocok dipakai.
  const MENUS = {
    'MPP Request List':        /\/activities\/mpp\/mpp-request\/list/,
    'MPP Request Detail':      /\/activities\/mpp\/mpp-request\/[^/]+\/detail/,
    'MPP Worksheet':           /\/activities\/mpp\/mpp-worksheet/,
    'Balance Display':         /\/activities\/mpp\/mpp-balance(?!\w)/,
    'Company':                 /^\/admin\/organization\/settings\/company(\/|$)/,
    'Company Group':           /^\/admin\/organization\/settings\/company-group(\/|$)/,
    'Organization':            /^\/admin\/organization\/settings\/employment-attribute\/organization(\/|$)/,
    'Organization Level':      /^\/admin\/organization\/settings\/employment-attribute\/organization-level(\/|$)/,
    'Organization Group':      /^\/admin\/organization\/settings\/employment-attribute\/organization-group(\/|$)/,
    'Organization Chart':      /^\/admin\/organization\/settings\/employment-attribute\/organization-chart(\/|$)/,
    'Job Position':            /^\/admin\/organization\/settings\/employment-attribute\/job-position(-group)?(\/|$)/,
    'Job Position Combination':/^\/admin\/organization\/settings\/employment-attribute\/job-position-combination(\/|$)/,
    'Job Title':               /^\/admin\/organization\/settings\/employment-attribute\/job-title(-group)?(\/|$)/,
    'Job Level':               /^\/admin\/organization\/settings\/employment-attribute\/(job-level|job-level-group|base-level)(\/|$)/,
    'Work Location':           /^\/admin\/organization\/settings\/employment-attribute\/work-location(-group)?(\/|$)/,
    'Employee Type':           /^\/admin\/organization\/settings\/employment-attribute\/employee-type(-group)?(\/|$)/,
    'Cost Center':             /^\/admin\/organization\/settings\/cost-center(-group)?(\/|$)/,
    'Cost Center Combination': /^\/admin\/organization\/settings\/cost-center-combination(\/|$)/,
    'MPP Setting':             /^\/admin\/organization\/settings\/mpp(\/|$)/,
    'Org Chart Structure':     /^\/admin\/organization\/activities\/organization-chart-structure(\/|$)/,
  };

  const CODE_PER_COMPANY = 'Unik per company (company lain boleh pakai kode yang sama). Setelah disimpan, Code dan Company tidak bisa diubah.';
  const GROUP_MOVE = 'Satu data hanya punya satu group. Menambahkan ke group lain akan memindahkannya dari group lama. Group harus aktif dan dari company yang sama.';
  const SINGLE_COMPANY = 'Hanya bisa diisi jika memilih SATU company (dinonaktifkan saat multi-company).';
  const COMBINATION_FIELD = 'Hanya muncul dan wajib jika dimensi ini "Use" di Job Position Combination company tersebut. Pilihan harus aktif dan dari company yang sama.';

  // Banner sementara di atas halaman. Matikan (enabled: false) setelah perbaikan data selesai.
  const BANNER = {
    enabled: true,
    menus: ['MPP Worksheet', 'Balance Display'],
    titles: /^(MPP Worksheet|Man Power Planning Balance Display)$/,
    text: 'Perhatian: angka Bal / Existing / Current Headcount sedang diperbaiki. ' +
          'Beginning headcount saat import belum dihitung per business unit, sehingga ' +
          'angka gabungan bisa berlipat. Jangan dipakai untuk laporan dulu.',
  };

  // Semua entri berstatus draf (diturunkan dari kode, belum dicek BA). Tambah status: 'verified' setelah dicek.
  // title: true → label berupa judul card / tombol / header dialog (span), bukan <label>/<th>.
  // ---- KAMUS-START ----------------------------------------------------------
  const KAMUS = [
    // Company
    { menu: 'Company', label: 'Code', def: 'Unik di seluruh tenant (bukan per company). Tidak bisa diubah setelah disimpan.' },
    { menu: 'Company', label: 'Order Number', def: 'Unik di seluruh tenant. Dua company tidak boleh punya nomor urut yang sama.' },
    { menu: 'Company', label: 'Main Holding', def: 'Hanya satu company yang boleh jadi Main Holding. Matikan dulu flag di company lama sebelum memindahkannya.' },
    { menu: 'Company', label: 'Company Type', def: 'Holding tidak boleh punya Parent Company. Subsidiary wajib punya Parent Company.' },
    { menu: 'Company', label: 'Parent Company', def: 'Wajib jika Company Type = Subsidiary. Harus company aktif bertipe Holding dan bukan company ini sendiri.' },
    { menu: 'Company', label: 'Upload Logo', def: 'Wajib saat tambah company. Format JPG/JPEG/PNG, maksimal 3MB.' },

    // Company Group
    { menu: 'Company Group', label: 'Code', def: 'Unik di seluruh tenant. Tidak bisa diubah setelah disimpan.' },
    { menu: 'Company Group', label: 'Company', title: true, def: 'Satu company hanya punya satu Company Group. Menambahkannya ke sini akan memindahkannya dari group lama.' },

    // Organization
    { menu: 'Organization', label: 'Code', def: CODE_PER_COMPANY },
    { menu: 'Organization', label: 'Organization Level', def: 'Pilih Company dulu. Pilihan Level, Parent, Group, dan Location hanya berisi data aktif dari company itu.' },
    { menu: 'Organization', label: 'Parent Organization', def: 'Harus aktif, dari company yang sama, dan level-nya "Can Be Parent = Yes". Level parent harus 1 s.d. "Level Gap Control" tingkat di atas level organisasi ini.',
      note: 'Contoh: level anak 5, gap 2 → parent boleh level 3 atau 4.' },
    { menu: 'Organization', label: 'Holding Organization', def: 'Muncul dan wajib hanya jika Direct Main Holding aktif. Level organisasi ini harus di bawah (angka lebih besar) level Holding Organization.' },
    { menu: 'Organization', label: 'Allow Functional Oversight', def: 'Otomatis nonaktif jika company bertipe Holding. Jika aktif, muncul Functional Reporting Dropdown.' },
    { menu: 'Organization', label: 'Functional Reporting Dropdown', def: 'Hanya berisi organisasi dari parent company langsung (yang bertipe Holding). Company tanpa parent Holding tidak bisa mengisinya.' },

    // Organization Level
    { menu: 'Organization Level', label: 'Company', def: 'Bisa pilih lebih dari satu. Level dibuat terpisah di tiap company. Tidak bisa diubah setelah disimpan.' },
    { menu: 'Organization Level', label: 'Code', def: CODE_PER_COMPANY },
    { menu: 'Organization Level', label: 'Level', def: 'Angka unik per company (satu angka satu level) dan tidak bisa diubah setelah disimpan. Di form edit masih bisa diketik, tapi akan ditolak saat simpan.' },
    { menu: 'Organization Level', label: 'Level Gap Control', def: 'Seberapa jauh ke atas parent boleh dipilih. 0 atau 1 = hanya satu level di atas. Minimal 0 dan tidak melebihi level tertinggi di company.' },
    { menu: 'Organization Level', label: 'Can Be Parent', def: 'Jika "No", organisasi di level ini tidak bisa dipilih sebagai Parent Organization.' },
    { menu: 'Organization Level', label: 'Allow Functional Oversight', def: 'Otomatis nonaktif jika company bertipe Holding.' },

    // Organization Group
    { menu: 'Organization Group', label: 'Code', def: CODE_PER_COMPANY },
    { menu: 'Organization Group', label: 'Company', def: 'Jika memilih lebih dari satu company, group dibuat per company dan tombol tambah organisasi dinonaktifkan. ' + GROUP_MOVE },

    // Organization Chart
    { menu: 'Organization Chart', label: 'Synchronization', title: true, def: 'Membuat snapshot struktur per hari ini. Sync ulang di hari yang sama menimpa snapshot hari ini; snapshot lama ditutup per kemarin.',
      note: 'Chart TIDAK ter-update otomatis saat data organisasi berubah. Klik Synchronization dulu.' },
    { menu: 'Organization Chart', label: 'Organization Structure History', title: true, def: 'Daftar snapshot hasil Synchronization per tanggal, bukan perubahan data live.' },

    // Job Position
    { menu: 'Job Position', label: 'Code', def: CODE_PER_COMPANY + ' Pada bulk add kode dibuat otomatis: <KodeCompany>-JBP-000001.' },
    { menu: 'Job Position', label: 'Job Position Level', def: 'Angka lebih kecil = lebih senior. Daftar "Direct/Indirect Report to" hanya menampilkan posisi dengan level lebih kecil. Tidak boleh negatif.' },
    { menu: 'Job Position', label: 'Cross-Company Reporting', def: 'Jika aktif, Direct Report boleh posisi dari company lain, dan aturan level tidak dicek untuk posisi lintas company. Jika dimatikan, direct report lintas company dikosongkan.' },
    { menu: 'Job Position', label: 'Direct Report to', def: 'Atasan langsung (garis lapor utama, dipakai di Job Position Chart). Harus aktif, bukan posisi ini, tidak membentuk lingkaran atasan, dan (jika satu company) level-nya lebih kecil.' },
    { menu: 'Job Position', label: 'Indirect Report to', def: 'Atasan kedua / garis putus-putus (dotted line), mis. Finance Manager cabang → CFO HQ. Harus aktif, bukan posisi ini, dan level-nya lebih kecil (selalu dicek, termasuk lintas company).',
      note: 'Tidak ada cek company maupun lingkaran atasan untuk Indirect Report.' },
    { menu: 'Job Position', label: 'Status', def: 'Posisi tidak bisa dinonaktifkan selama masih ada posisi aktif yang Direct Report ke posisi ini. Menonaktifkan posisi tidak ikut menonaktifkan bawahannya.' },
    { menu: 'Job Position', label: 'Job Position Group', def: GROUP_MOVE },
    ...['Organization', 'Job Title', 'Job Level', 'Employee Type', 'Work Location']
      .map((label) => ({ menu: 'Job Position', label, def: COMBINATION_FIELD })),

    // Job Position Combination
    ...['Organization', 'Job Title', 'Job Level', 'Employee Type', 'Work Location']
      .map((label) => ({ menu: 'Job Position Combination', label,
        def: 'Use/Not Use menentukan field ini tampil dan wajib di form Job Position. Satu setting per company.',
        note: 'Tidak bisa diedit lagi jika company sudah punya Job Position.' })),
    { menu: 'Job Position Combination', label: 'Company', def: 'Satu setting kombinasi per company. Company tidak bisa diubah.' },

    // Job Title
    { menu: 'Job Title', label: 'Code', def: CODE_PER_COMPANY + ' Jika memilih banyak company, dibuat satu data per company dan kode dicek di tiap company.' },
    { menu: 'Job Title', label: 'Job Title Group', def: SINGLE_COMPANY + ' ' + GROUP_MOVE },
    { menu: 'Job Title', label: 'Group Name', def: 'Group tidak bisa dihapus selama masih dipakai job title atau data lain.' },

    // Job Level / Job Level Group / Base Level
    { menu: 'Job Level', label: 'Code', def: CODE_PER_COMPANY },
    { menu: 'Job Level', label: 'Base Level', def: SINGLE_COMPANY + ' Satu Job Level hanya boleh terhubung ke SATU Base Level.' },
    { menu: 'Job Level', label: 'Job Level Group', def: SINGLE_COMPANY + ' ' + GROUP_MOVE },
    { menu: 'Job Level', label: 'Base Level Code', def: CODE_PER_COMPANY + ' Saat duplikasi, kode baru dibuat otomatis sampai unik.' },
    { menu: 'Job Level', label: 'Level Order', def: 'Urutan tampilan. Tidak dicek unik, jadi dua base level boleh punya urutan yang sama.' },
    { menu: 'Job Level', label: 'Job Level List', title: true, def: 'Job level yang sudah terhubung ke base level lain tidak bisa ditambahkan. Base Level tidak bisa dihapus selama masih punya job level aktif.' },

    // Work Location
    { menu: 'Work Location', label: 'Code', def: CODE_PER_COMPANY },
    { menu: 'Work Location', label: 'Company', def: 'Bisa pilih lebih dari satu. Dibuat satu data per company dengan kode yang sama; simpan gagal jika kode sudah ada di salah satu company.' },
    { menu: 'Work Location', label: 'Work Location Group', def: SINGLE_COMPANY + ' ' + GROUP_MOVE },
    { menu: 'Work Location', label: 'Work Location in this Group', title: true, def: 'Tidak bisa menambah work location jika memilih lebih dari satu company. Work location yang sama tidak boleh dimasukkan dua kali.' },
    { menu: 'Work Location', label: 'Status', def: 'Data yang sudah dipakai di data lain tidak bisa dihapus, hanya dinonaktifkan. Menonaktifkan group tidak ikut menonaktifkan isinya.' },

    // Employee Type
    { menu: 'Employee Type', label: 'Working Length', def: 'Jika "Defined", jumlah bulan wajib dan tidak boleh negatif.',
      note: 'Setelah dipakai karyawan, Defined/Undefined dan jumlah bulannya tidak bisa diubah.' },
    { menu: 'Employee Type', label: 'Remind End Date', def: 'Hanya bisa aktif jika Working Length = Defined.' },
    { menu: 'Employee Type', label: 'Outsource', def: 'Hanya bisa aktif jika Working Length = Defined.' },
    { menu: 'Employee Type', label: 'Employee Type Group', def: SINGLE_COMPANY + ' ' + GROUP_MOVE },
    { menu: 'Employee Type', label: 'Working Length (Month)', def: 'Batas total masa kerja (bulan) untuk semua employee type di group ini. Saat movement, End Contract tidak boleh melewati tanggal mulai + N bulan. 0/kosong = tanpa batas.' },
    { menu: 'Employee Type', label: 'Employee Types in This Group', title: true, def: 'Tidak bisa menambah employee type jika memilih lebih dari satu company. Employee type yang sama tidak boleh dimasukkan dua kali.' },

    // Cost Center
    { menu: 'Cost Center', label: 'Cost Center Spesifications', def: 'Minimal 1. Hanya spesifikasi yang "Use" di Cost Center Combination yang tersedia. Versi group dan item (mis. Organization Group + Organization) tidak boleh bersamaan; Employee tidak boleh digabung dengan spesifikasi lain.',
      note: 'Terkunci setelah cost center punya detail mapping.' },
    { menu: 'Cost Center', label: 'Cost Center Specification', title: true, def: 'Tiap spesifikasi wajib punya minimal 1 nilai. Kombinasi yang persis sama tidak boleh dobel. Ratio Weight dijumlah hanya antar mapping dengan nilai identik di SEMUA dimensi (yang kosong harus sama-sama kosong), total maks 100%.',
      note: 'Jika kombinasi yang sama dipakai cost center lain, keduanya harus mengaktifkan Ratio Weight.' },
    { menu: 'Cost Center', label: 'Cost Center Group', def: 'Group harus aktif dan dari company yang sama.' },
    { menu: 'Cost Center', label: 'Status', def: 'Cost center yang sudah dipakai di data lain tidak bisa dihapus. Jika dihapus, semua detail mapping-nya ikut terhapus.' },

    // Cost Center Combination
    { menu: 'Cost Center Combination', label: 'Company', def: 'Satu setting per company, company tidak bisa diganti.',
      note: 'Tidak bisa diedit lagi jika company sudah punya minimal 1 Cost Center.' },
    { menu: 'Cost Center Combination', label: 'Employee', def: 'Jika Employee = Use, semua spesifikasi lain harus Not Use.' },
    ...['Organization Group', 'Job Level Group', 'Job Title Group', 'Employee Type Group', 'Work Location Group']
      .map((label) => ({ menu: 'Cost Center Combination', label,
        def: 'Tidak boleh Use bersamaan dengan versi item-nya (mis. Organization Group + Organization).' })),

    // MPP Setting
    { menu: 'MPP Setting', label: 'Code', def: CODE_PER_COMPANY },
    { menu: 'MPP Setting', label: 'Period Detail', def: 'End otomatis = Start + 1 tahun − 1 hari. Rentang tidak boleh tumpang tindih dengan MPP Setting lain di company yang sama.' },
    { menu: 'MPP Setting', label: 'MPP Requirement', def: 'Minimal 1 Use. Jika Company atau Company Group = Use, requirement lain otomatis Not Use dan terkunci.' },
    { menu: 'MPP Setting', label: 'Job Position', def: 'Jika Use, requirement lain mengikuti Job Position Combination company: dimensi wajib di kombinasi otomatis Use dan terkunci, versi group-nya tidak boleh dipakai.' },
    { menu: 'MPP Setting', label: 'Status', def: 'Tidak bisa dihapus jika salah satu period detail sudah dipakai di MPP Request atau MPP Balance.' },

    // MPP (Activities) — dari panduan-kolom-mpp.user.js
    { menu: 'MPP Worksheet', label: 'Req', def: 'Req adalah jumlah Balance Headcount (kuota) dari request yang sudah approved, untuk job level ini pada bulan tersebut, sesuai filter Business Unit dan Organization.', note: 'Sama dengan Balance Headcount di Balance Display.' },
    { menu: 'MPP Worksheet', label: 'Bal', def: 'Bal adalah jumlah Current Headcount (karyawan tercatat), untuk job level ini pada bulan tersebut, sesuai filter Business Unit dan Organization.', note: 'Angka tersimpan, bukan dihitung ulang saat halaman dibuka.' },
    { menu: 'MPP Worksheet', label: 'Rem', def: 'Rem adalah Bal dikurangi Req. Angka merah berarti karyawan tercatat melebihi kuota.', ex: 'Req 30, Bal 109 → Rem 79' },
    { menu: 'MPP Worksheet', label: 'Job Level', def: 'Job Level adalah pengelompokan baris. Jika filter Business Unit = All Business Units, angka di baris ini adalah penjumlahan semua business unit.' },
    { menu: 'MPP Worksheet', label: 'Total Headcount Request', def: 'Total Headcount Request adalah jumlah Req pada kolom bulan berjalan di tabel (bukan total 12 bulan), sesuai filter.', ex: 'Nov 2026: jumlah kolom Req bulan Nov = 1957', note: 'Teks "Period Year" di kartu hanya menunjukkan tahun periode yang dipilih, bukan berarti angkanya total setahun.' },
    { menu: 'MPP Worksheet', label: 'Total Headcount Existing', def: 'Total Headcount Existing adalah jumlah Bal pada kolom bulan berjalan di tabel (bukan total 12 bulan), sesuai filter.', note: 'Angka tersimpan, bukan hitungan karyawan aktif saat ini.' },
    { menu: 'MPP Worksheet', label: 'Total Headcount Balance', def: 'Total Headcount Balance adalah Total Headcount Existing dikurangi Total Headcount Request, pada bulan berjalan.' },
    { menu: 'MPP Worksheet', label: 'Fulfillment Rate', def: 'Fulfillment Rate adalah Total Headcount Existing dibagi Total Headcount Request, dikali 100%, pada bulan berjalan.' },
    { menu: 'MPP Worksheet', label: 'Business Unit', def: 'Business Unit adalah filter unit bisnis. All Business Units menjumlahkan General, IAB, dan DMS; memilih satu unit hanya menampilkan unit itu.' },
    { menu: 'Balance Display', label: 'MPP Setting', def: 'MPP Setting adalah rencana MPP untuk satu company dalam satu tahun.' },
    { menu: 'Balance Display', label: 'MPP Setting Detail', def: 'MPP Setting Detail adalah bulan dari rencana MPP. Satu baris adalah satu kombinasi business unit, job level, dan posisi pada bulan tersebut.', note: 'Business unit baris tidak ditampilkan di tabel ini.' },
    { menu: 'Balance Display', label: 'Current Headcount', def: 'Current Headcount adalah jumlah karyawan tercatat untuk kombinasi baris ini. Diisi dari Beginning Headcount saat request approved, lalu diperbarui saat hiring, mutasi, atau terminasi.', note: 'Sama dengan Bal di Worksheet.' },
    { menu: 'Balance Display', label: 'Balance Headcount', def: 'Balance Headcount adalah kuota yang direncanakan untuk kombinasi baris ini, dari kolom Balanced Headcount di Excel request.', note: 'Sama dengan Req di Worksheet. Bukan sisa.' },
    { menu: 'MPP Request List', label: 'Business Unit', def: 'Business Unit adalah unit bisnis pemilik request. Satu request berisi satu business unit untuk satu bulan.' },
    { menu: 'MPP Request List', label: 'MPP Setting Detail', def: 'MPP Setting Detail adalah bulan yang dicakup request ini.' },
    { menu: 'MPP Request List', label: 'Revision No.', def: 'Revision No. adalah nomor revisi request. 0 berarti request awal; perubahan setelah approved dilakukan lewat revisi.', note: 'Saat revisi approved, Current Headcount di-reset ke Beginning Headcount revisi.' },
    { menu: 'MPP Request Detail', label: 'Business Unit', def: 'Business Unit adalah unit bisnis pemilik request, dari satu sel di file Excel. Semua baris dalam satu file memakai unit yang sama.' },
    { menu: 'MPP Request Detail', label: 'Beginning Headcount', def: 'Beginning Headcount adalah jumlah karyawan aktif untuk kombinasi baris ini pada tanggal upload, dihitung otomatis oleh sistem (bukan dari Excel). Saat request approved, angka ini menjadi Current Headcount.' },
    { menu: 'MPP Request Detail', label: 'Balance Headcount', def: 'Balance Headcount adalah kuota yang diajukan, dari kolom Balanced Headcount di Excel. Angka ini menjadi Req di Worksheet.' },

    // Org Chart Structure
    { menu: 'Org Chart Structure', label: 'Company Scope', def: 'Hanya bisa dipilih di Legal Structure. Matrix Structure dipaksa Single Company. Mengganti scope mereset Company dan Organization.' },
    { menu: 'Org Chart Structure', label: 'Chart Scope', def: 'Terkunci di Organization Level, belum bisa diubah.' },
    { menu: 'Org Chart Structure', label: 'Show Dotted Line', def: 'Menampilkan garis Indirect Report. Hanya berlaku di Matrix Structure.' },
    { menu: 'Org Chart Structure', label: 'Show Vacant Position', def: 'Hanya berpengaruh di Matrix Structure, walau bisa dicentang di Legal Structure.' },
    { menu: 'Org Chart Structure', label: 'Show Multi-Holder Only', def: 'Menampilkan posisi dengan lebih dari satu pemegang, beserta atasannya agar hierarki tetap terlihat.' },
  ];
  // ---- KAMUS-END ------------------------------------------------------------

  const STYLE = `
    .odg-target { text-decoration: underline dotted rgba(0,0,0,.35); text-underline-offset: 3px; cursor: help; }
    .odg-icon { display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px;
      margin-left: 4px; border-radius: 50%; background: #f59e0b; color: #fff; font: 700 10px/1 Arial, sans-serif;
      vertical-align: middle; cursor: help; }
    .odg-icon::after { content: 'i'; }
    .odg-tip { position: fixed; z-index: 2147483647; max-width: 360px; padding: 10px 12px; border-radius: 6px;
      background: #1f2937; color: #f9fafb; font: 12px/1.45 Arial, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.25);
      pointer-events: none; white-space: normal; text-align: left; }
    .odg-tip b { color: #fde68a; }
    .odg-tip .odg-row { margin-top: 6px; }
    .odg-tip .odg-badge { display: inline-block; margin-top: 8px; padding: 1px 6px; border-radius: 3px;
      background: #92400e; color: #fef3c7; font-size: 10px; }
    .odg-banner { margin: 8px 16px; padding: 8px 12px; border-left: 4px solid #d97706; background: #fffbeb;
      color: #78350f; font: 13px/1.4 Arial, sans-serif; border-radius: 4px; }
  `;

  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Bintang "required" kadang ikut di teks label.
  const ownText = (el) => (el.textContent || '').replace(/\s+/g, ' ').replace(/\s*\*$/, '').trim();

  let tipEl = null;
  function hideTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
  function showTip(entry, anchor) {
    hideTip();
    tipEl = document.createElement('div');
    tipEl.className = 'odg-tip';
    let html = `<b>${esc(entry.label)}</b><div class="odg-row">${esc(entry.def)}</div>`;
    if (entry.ex) html += `<div class="odg-row"><b>Contoh:</b> ${esc(entry.ex)}</div>`;
    if (entry.note) html += `<div class="odg-row"><b>Catatan:</b> ${esc(entry.note)}</div>`;
    if (entry.status !== 'verified') html += `<span class="odg-badge">Masih draf, belum diverifikasi</span>`;
    tipEl.innerHTML = html;
    document.body.appendChild(tipEl);
    const r = anchor.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
    let top = r.bottom + 6;
    if (top + t.height > window.innerHeight - 8) top = r.top - t.height - 6;
    tipEl.style.top = `${Math.max(8, top)}px`;
    tipEl.style.left = `${Math.min(Math.max(8, r.left), window.innerWidth - t.width - 8)}px`;
  }

  const currentMenu = () => Object.keys(MENUS).find((m) => MENUS[m].test(location.pathname)) || null;

  // Ikon hanya di kemunculan pertama per halaman (header Req/Bal/Rem berulang per bulan di Worksheet).
  let iconPlaced = new Set();
  function attach(el, entry) {
    if (el.dataset.odg) return;
    el.dataset.odg = '1';
    el.classList.add('odg-target');
    el.addEventListener('mouseenter', () => showTip(entry, el));
    el.addEventListener('mouseleave', hideTip);
    if (iconPlaced.has(entry.label)) return;
    iconPlaced.add(entry.label);
    const icon = document.createElement('span');
    icon.className = 'odg-icon';
    icon.dataset.label = entry.label;
    // Jangan sampai klik ikon memicu sort kolom / klik tombol.
    icon.addEventListener('click', (ev) => { ev.stopPropagation(); ev.preventDefault(); });
    const host = el.matches('th') ? (el.querySelector(':scope > span, :scope > div') || el) : el;
    host.appendChild(icon);
  }

  function apply() {
    const menu = currentMenu();
    if (!menu) return;
    if (!document.getElementById('odg-style')) {
      const s = document.createElement('style');
      s.id = 'odg-style';
      s.textContent = STYLE;
      document.head.appendChild(s);
    }
    iconPlaced = new Set([...document.querySelectorAll('.odg-icon')].map((i) => i.dataset.label));
    const entries = KAMUS.filter((e) => e.menu === menu);
    const fields = new Map(entries.filter((e) => !e.title).map((e) => [e.label, e]));
    const titles = new Map(entries.filter((e) => e.title).map((e) => [e.label, e]));

    document.querySelectorAll('th, label, .worksheet-summary-card__label').forEach((el) => {
      const entry = fields.get(ownText(el));
      if (entry) attach(el, entry);
    });
    // Judul card / tombol / header dialog: hanya span daun, supaya tidak menempel ke isi tabel.
    if (titles.size) {
      document.querySelectorAll('span:not(.odg-icon)').forEach((el) => {
        if (el.children.length) return;
        const entry = titles.get(ownText(el));
        if (entry) attach(el, entry);
      });
    }
    applyBanner(menu);
  }

  function applyBanner(menu) {
    const existing = document.getElementById('odg-banner');
    if (!(BANNER.enabled && BANNER.menus.includes(menu))) { if (existing) existing.remove(); return; }
    if (existing) return;
    // Judul halaman, bukan teks yang sama di breadcrumb.
    const title = [...document.querySelectorAll('span, h1, h2, h3, div')]
      .find((e) => e.children.length === 0 && !e.closest('[class*="breadcrumb"]') && BANNER.titles.test(ownText(e)));
    const block = title && title.closest('div');
    if (!block || !block.parentElement) return;
    const b = document.createElement('div');
    b.id = 'odg-banner';
    b.className = 'odg-banner';
    b.textContent = BANNER.text;
    block.parentElement.insertBefore(b, block.nextSibling);
  }

  // Aplikasi Angular: halaman di-render ulang tanpa reload.
  let timer = null;
  let lastPath = location.pathname;
  new MutationObserver(() => {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      hideTip();
      const b = document.getElementById('odg-banner');
      if (b) b.remove();
    }
    clearTimeout(timer);
    timer = setTimeout(apply, 250);
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('scroll', hideTip, true);
  apply();
})();
