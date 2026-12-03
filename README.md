# tampermonkey-hris

Userscript Tampermonkey untuk panduan fungsional LinovHR (tooltip penjelasan kolom).
Hanya membaca halaman: tidak memanggil API dan tidak mengubah data.

| Script | Halaman |
|---|---|
| `panduan-kolom-competency-v2.user.js` | Competency V2 – Competency Matrix Builder (ui.dauslab.me, prototype lokal, PeopleHub stage) |

## Install
1. Pasang ekstensi [Tampermonkey](https://www.tampermonkey.net/) di Chrome.
2. Buka: https://raw.githubusercontent.com/ahmadfirdaus22/tampermonkey-hris/main/panduan-kolom-competency-v2.user.js
3. Klik **Install**. Update otomatis lewat `@updateURL` (naikkan `@version` tiap ubah).

Untuk prototype lokal (`file://`): Chrome → Extensions → Tampermonkey → Details → aktifkan **Allow access to file URLs**.

## Menambah penjelasan
Edit array `KAMUS` (antara `KAMUS-START` dan `KAMUS-END`). `label` harus sama persis dengan teks header/label di layar.
Ganti `status: 'draft'` menjadi `'verified'` setelah dicek BA.
