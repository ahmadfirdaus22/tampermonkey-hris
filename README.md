# tampermonkey-hris

Userscript Tampermonkey untuk panduan fungsional LinovHR (tooltip penjelasan kolom).
Hanya membaca halaman: tidak memanggil API dan tidak mengubah data.

| Script | Halaman |
|---|---|
| `panduan-kolom-competency-v2.user.js` | Competency V2 – Competency Matrix Builder (ui.dauslab.me, prototype lokal, PeopleHub stage) |
| `panduan-kolom-organization-design.user.js` | Organization Design – semua menu Settings (Company, Organization, Job Position/Title/Level, Work Location, Employee Type, Cost Center, MPP Setting) + MPP Request/Worksheet/Balance + Org Chart Structure (HCMS stage, PeopleHub stage) |

## Install
1. Pasang ekstensi [Tampermonkey](https://www.tampermonkey.net/) di Chrome.
2. Buka link raw script yang diinginkan, mis.:
   - https://raw.githubusercontent.com/ahmadfirdaus22/tampermonkey-hris/main/panduan-kolom-competency-v2.user.js
   - https://raw.githubusercontent.com/ahmadfirdaus22/tampermonkey-hris/main/panduan-kolom-organization-design.user.js
3. Klik **Install**. Update otomatis lewat `@updateURL` (naikkan `@version` tiap ubah).

Untuk prototype lokal (`file://`): Chrome → Extensions → Tampermonkey → Details → aktifkan **Allow access to file URLs**.

## Menambah penjelasan
Edit array `KAMUS` (antara `KAMUS-START` dan `KAMUS-END`). `label` harus sama persis dengan teks header/label di layar.
Ganti `status: 'draft'` menjadi `'verified'` setelah dicek BA.

Panduan Organization Design menggantikan script MPP lama (`panduan-kolom-mpp.user.js` / `mpp-column-guide.user.js`). Hapus script lama dari Tampermonkey supaya ikon tidak dobel.
