# MotionDOM

Editor web berbasis [GrapesJS](https://grapesjs.com) untuk membuat website animasi multi-frame (Home, Profile, Gallery) tanpa menulis CSS animasi secara manual. Project dibuka dari layar awal, disimpan otomatis ke folder `My Project`, dan bisa dipratinjau di tab browser yang berjalan seperti website asli.

Proyek ini dikembangkan dari **`grapesjs-preset-webpage`**, lalu ditambah fitur prototype, layar awal, penyimpanan project, upload media, dan preview.

## Daftar Isi

- [Menjalankan](#menjalankan)
- [Layar Awal](#layar-awal)
- [Panduan Cepat](#panduan-cepat)
- [Panel Prototype](#panel-prototype)
- [Media](#media)
- [Preview](#preview)
- [Penyimpanan Project](#penyimpanan-project)
- [Atribut data-proto-*](#atribut-data-proto)
- [Struktur Folder](#struktur-folder)
- [API Lokal](#api-lokal)
- [Batasan Saat Ini](#batasan-saat-ini)
- [Opsi Plugin (Preset Asli)](#opsi-plugin-preset-asli)
- [Lisensi](#lisensi)

## Menjalankan

Syarat: Node.js dan npm.

**Cara termudah (Windows):** klik dua kali `start.bat`. Server akan berjalan di `http://localhost:8080`, dan Chrome terbuka otomatis setelah server siap. Jendela batch harus tetap terbuka selama bekerja.

**Manual:**

```sh
npm install
npm start
```

Buka `http://localhost:8080`.

`start.bat` akan menjalankan `npm install` otomatis jika folder `node_modules` belum lengkap.

> **Catatan build:** `npm run build` memakai `grapesjs-cli`. Jika build gagal dengan error `date-fns/format`, jalankan `npm install date-fns@2 --no-save`.

## Layar Awal

Setiap kali editor dibuka, layar awal muncul dengan tiga pilihan:

1. **Open Folder**: pilih folder website (dialog Windows). Sistem mendeteksi HTML, CSS, JS, dan assets, lalu menampilkan ringkasannya sebelum project dibuat. File disalin ke `My Project`, dan HTML disimpan sebagai `target.html`.
2. **Open My Project**: lanjutkan project yang sudah ada di folder `My Project`.
3. **Create New Project**: buat project baru dengan satu frame kosong.

Hasil deteksi Open Folder berisi: file HTML utama, file CSS yang digabung menjadi `assets/style.css`, file JS, jumlah assets, blok `<style>` inline yang dipindah ke CSS, dan referensi yang tidak ditemukan.

## Panduan Cepat

1. Pilih project di layar awal.
2. Klik ikon **Prototype** (play) di panel kanan.
3. Klik frame di daftar **Frames** untuk pindah ke frame itu di kanvas.
4. Pilih tombol atau teks di kanvas, lalu klik **+ Tambah interaksi**.
5. Atur Trigger, Action, Destination, dan Transition, lalu klik **Terapkan**.
6. Klik ikon **Preview** (mata) di toolbar untuk membuka halaman preview di tab baru.

## Panel Prototype

Tab Prototype berada di panel views, sebagai tombol kelima.

- **Frames**: daftar frame (Home, Profile, Gallery, dan frame duplikat). Klik frame untuk menampilkannya di kanvas. Memilih komponen di dalam frame juga memindahkan kanvas ke frame tersebut.
- **Duplicate Frame**: menduplikat frame yang dipilih. Frame baru disisipkan setelah frame asal dan lebar `.track` dihitung ulang otomatis.
- **Interaction**: form untuk tombol atau elemen biasa.
  - Trigger: `click`, `hover`, `delay`
  - Action: `navigate-frame`, `open-overlay`, `close-overlay`, `scroll-to`, `external-url`
  - Destination: pilih frame dari daftar (untuk `navigate-frame`), atau isi target bebas
  - Transition: `instant`, `dissolve`, `slide-left`, `slide-right`, `slide-up`, `smart-camera`, `custom`
  - Duration, Easing, Delay, dan JSON untuk transisi `custom`
  - **Area klik sesuai teks**: lebar area klik mengikuti teks, bukan lebar blok
  - **Terapkan** menulis perubahan ke elemen. **Batal** mengembalikan nilai tersimpan. **Hapus interaksi** menghapus semua atribut interaksi.

**Tampilan kanvas di editor:** hanya satu frame yang tampil. Saat frame berpindah, body kanvas memakai `data-page` frame itu, sehingga latar dan karakter ikut berpindah seperti di Preview. Grid galeri di kanvas juga terisi, dengan tampilan yang sama seperti `app.js`. Tampilan ini hanya ada di editor dan tidak masuk ke project.

## Media

Blok **Upload Gambar / Video** ada di kategori **Media** pada panel Blocks.

1. Drag blok ke kanvas. Pemilih file langsung terbuka.
2. Pilih file. File disalin ke `assets/` project, lalu elemen `<img>` atau `<video>` dipasang.
3. Jika pemilih tidak terbuka, klik ganda placeholder "Klik ganda untuk pilih gambar atau video".

Format yang diterima: PNG, JPG, GIF, WEBP, SVG, MP4, WEBM, dan MOV. Nama file yang sama tidak menimpa file lama, melainkan diberi nomor (`nama-2.png`).

Jika elemen media dihapus, file yang tidak dipakai lagi dipindahkan ke `_trash/` di folder project, bukan dihapus permanen. Jika elemen itu dikembalikan (Undo atau duplikat), file dipulihkan dari `_trash/`.

## Preview

Tombol **Preview** membuka halaman lengkap di tab browser baru. Halaman itu berisi struktur website dari editor, CSS situs, CSS hasil editor, `app.js` dari project, dan runtime alur.

- Setiap klik membuka tab baru. Tab lama tetap terbuka dan ikut diperbarui.
- Saat ada perubahan di editor, semua tab Preview yang terbuka ditulis ulang dengan kondisi terbaru. Frame yang sedang tampil dipertahankan. Akan ada kedipan singkat saat pembaruan.
- Navigasi situs (galeri, filter, footer, tombol animasi) dijalankan oleh `app.js` dari project. Runtime alur menangani aksi dari form Interaction.
- Popup browser harus diizinkan untuk `localhost:8080`.

## Penyimpanan Project

Project disimpan di folder `My Project/<nama project>/`:

```
My Project/<nama>/
  project.json          # nama, tanggal dibuat, atribut body
  target.html           # struktur halaman (hasil simpan editor)
  assets/
    style.css           # CSS situs asli (tidak pernah ditulis dari editor)
    editor.css          # CSS hasil editor (style yang dibuat/diubah di GrapesJS)
    app.js              # perilaku situs (galeri, filter, dan lain-lain)
    ...gambar, video, font
  _trash/               # media yang dihapus dari editor (bisa dipulihkan)
```

- **Autosave**: setiap perubahan disimpan ke folder project sekitar satu detik setelah perubahan terakhir. Status ditampilkan di pojok kiri bawah ("Menyimpan...", "Tersimpan HH:MM").
- **Pengaman**: server menolak menyimpan konten kosong yang akan menimpa file berisi, dan penulisan memakai file sementara lalu diganti, sehingga file tidak rusak jika terjadi error saat menyimpan.
- **Undo dan redo** hanya ada di memori selama project terbuka. Riwayat ini tidak disimpan ke folder project.
- **Atribut body** (misalnya `data-page`) disimpan di `project.json` dan diterapkan ke kanvas saat project dibuka.

## Atribut data-proto-*

| Atribut | Nilai | Keterangan |
| - | - | - |
| `data-proto-trigger` | `click`, `hover`, `delay` | Pemicu aksi |
| `data-proto-action` | `navigate-frame`, `open-overlay`, `close-overlay`, `scroll-to`, `external-url` | Aksi yang dijalankan |
| `data-proto-target` | id frame, id elemen, atau URL | Tujuan aksi |
| `data-proto-transition` | `instant`, `dissolve`, `slide-left`, `slide-right`, `slide-up`, `smart-camera`, `custom` | Jenis transisi |
| `data-proto-duration` | angka (ms) | Default `1300` |
| `data-proto-easing` | string CSS easing | Default `cubic-bezier(.72,0,.18,1)` |
| `data-proto-delay` | angka (ms) | Default `0` |
| `data-proto-custom` | JSON | Hanya untuk transisi `custom`: `pulseClasses`, `keyframes`, `rawCss` |
| `data-proto-hit` | `fit` | Area klik mengikuti lebar teks |

Frame ditandai dengan `data-proto-frame="true"`, `data-proto-page`, dan `data-proto-frame-name`.

## Struktur Folder

```
.
├── assets/                        # aset contoh (sumber lama), sekarang ada di My Project
├── My Project/                    # semua project (dibuat otomatis)
├── src/
│   ├── index.ts                   # entry plugin: opsi, tema, dan pemanggilan modul
│   ├── blocks.ts                  # block bawaan preset
│   ├── consts.ts                  # ID command dan konstanta
│   ├── panels.ts                  # tombol toolbar (Prototype, Preview, dan lainnya)
│   ├── grapesjs.d.ts              # deklarasi tipe untuk grapesjs 0.21
│   ├── commands/
│   │   ├── index.ts               # pendaftaran command
│   │   ├── openImport.ts          # modal import HTML
│   │   └── prototype.ts           # panel Prototype: frame, duplicate, form Interaction, tampilan kanvas
│   ├── media/
│   │   └── media.ts               # blok upload gambar/video dan pemindahan ke _trash
│   ├── project/
│   │   └── autosave.ts            # autosave ke folder project
│   ├── runtime/
│   │   ├── engine.ts              # runtime alur (JavaScript biasa, untuk Preview dan export)
│   │   └── preview.ts             # membuka Preview dan memperbaruinya
│   └── welcome/
│       └── welcome.ts             # layar awal (Open Folder, Open My Project, Create New Project)
├── index.html                     # halaman editor (memuat project yang dipilih)
├── start.bat                      # menjalankan server dan membuka Chrome (Windows)
├── open-browser.ps1               # menunggu server siap lalu membuka Chrome
├── webpack.config.js              # dev server dan API lokal
├── ATURAN_SPESIFIKASI_WEBSITE.md  # aturan perilaku website
├── package.json
└── tsconfig.json
```

## API Lokal

Semua endpoint berjalan di dev server (`localhost:8080`).

| Endpoint | Fungsi |
| - | - |
| `GET /api/projects` | Daftar project di `My Project` |
| `POST /api/projects/create` | Buat project baru dengan frame kosong |
| `GET /api/project/load?name=...` | Muat `target.html`, `assets/style.css`, `assets/editor.css`, dan atribut body |
| `POST /api/project/save` | Simpan `target.html`, `assets/editor.css`, dan atribut body |
| `POST /api/project/upload?name=...&file=...` | Unggah media ke `assets/` |
| `POST /api/project/asset` | Pindahkan media ke `_trash` (`trash`) atau pulihkan (`restore`) |
| `POST /api/project/export` | Tulis satu file HTML final ke `export/index.html` |
| `POST /api/open-folder/pick` | Buka dialog pilih folder dan kembalikan ringkasan deteksi |
| `POST /api/open-folder/import` | Impor folder yang dipilih menjadi project baru |
| `GET /project-files/<nama>/<path>` | Layani file aset project |

## Export

Tombol **Export HTML** di panel Prototype menghasilkan satu file HTML final:

```
My Project/<nama>/export/index.html
```

- File ini berisi struktur website dari editor, CSS situs asli, CSS hasil editor, CSS untuk frame duplikat, `app.js`, dan runtime alur. Tidak ada script editor di dalamnya.
- Aset tetap di folder `assets/` project. File memakai `<base href="../">`, sehingga bisa langsung dibuka dengan double-click dari disk, selama folder `assets/` berada di sebelahnya.
- Frame duplikat menyalin aturan latar dan karakter dari frame asalnya (`data-proto-source`), sehingga tampilannya sama dengan frame asal sampai Anda mengubahnya.

## Batasan Saat Ini

- **Smart-camera penuh hanya untuk frame 0 sampai 2.** Efek latar dan karakter bergantung pada aturan `body[data-page="0|1|2"]` di `assets/style.css`. Untuk frame duplikat, aturan yang disalin dari frame asal hanya memberi tampilan awal yang sama; perubahan posisi per frame belum bisa diatur dari panel.
- **Editor tidak menjalankan `app.js`.** Filter kategori dan klik slot galeri hanya bekerja di Preview dan di file export.
- **Open Folder** hanya memindai file HTML di folder utama. Subfolder tidak dipindai, dan `@import` di CSS belum diikuti.
- **Link font dari luar** (misalnya Google Fonts) di `<head>` tidak dibawa ke editor. Editor memakai font yang sudah ditetapkan untuk project.
- **Delay trigger** tidak diulang setelah pembaruan Preview.
- **Kanvas editor** sedikit lebih kecil dari jendela browser, sehingga posisi karakter bisa sedikit berbeda dari Preview. Preview dan file export adalah acuan yang akurat.

## Opsi Plugin (Preset Asli)

| Option | Description | Default |
| - | - | - |
| `blocks` | Which blocks to add | `['link-block', 'quote', 'text-basic']` |
| `block` | Add custom block options, based on block id | `(blockId) => ({})` |
| `modalImportTitle` | Modal import title | `'Import'` |
| `modalImportButton` | Modal import button text | `'Import'` |
| `modalImportLabel` | Import description inside import modal | `''` |
| `modalImportContent` | Default content to setup on import model open. Could also be a function with a dynamic content return (must be a string) eg. `modalImportContent: editor => editor.getHtml()` | `''` |
| `importViewerOptions` | Code viewer (eg. CodeMirror) options | `{}` |
| `textCleanCanvas` | Confirm text before cleaning the canvas | `'Are you sure to clean the canvas?'` |
| `showStylesOnChange` | Show the Style Manager on component change | `true` |
| `useCustomTheme` | Load custom preset theme | `true` |

Sumber asli preset: [GrapesJS/preset-webpage](https://github.com/GrapesJS/preset-webpage). Demo: [grapesjs.com/demo.html](http://grapesjs.com/demo.html).

## Lisensi

Copyright (c) 2017, Artur Arseniev
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

- Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.
- Redistributions in binary form must reproduce the above copyright notice, this
  list of conditions and the following disclaimer in the documentation and/or
  other materials provided with the distribution.
- Neither the name "GrapesJS" nor the names of its contributors may be
  used to endorse or promote products derived from this software without
  specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
