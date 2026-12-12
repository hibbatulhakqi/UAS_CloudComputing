# LAPORAN PRAKTIKUM UJIAN AKHIR SEMESTER (UAS)
## Mata Kuliah: Cloud Computing
### Implementasi Simulasi Infrastruktur Object / Bucket Storage Akademik Berbasis Web (*EduCloud Storage*)

---

**Nama Mahasiswa:** `[Isi Nama Lengkap Anda]`  
**NIM:** `[Isi NIM Anda]`  
**Kelas / Program Studi:** `[Isi Kelas / Program Studi]`  
**Dosen Pengampu:** `[Isi Nama Dosen]`  
**URL Aplikasi Publik:** `[Tempelkan URL hasil deploy Anda, misal: https://...]`  

---

## 1. Ringkasan Proyek & Tujuan

Sebelumnya, dokumen akademik perguruan tinggi (data mahasiswa, berkas dosen, materi perkuliahan, dokumen administrasi, serta arsip akademik) tersimpan secara terpisah pada komputer lokal masing-masing bagian sehingga menyulitkan pencarian, kolaborasi, dan pencadangan terpusat.

Aplikasi **EduCloud Storage** dirancang untuk mensimulasikan infrastruktur **Cloud Object / Bucket Storage** berbasis web yang terpusat dan dapat diakses secara publik melalui peramban (browser). Seluruh objek berkas disimpan secara terisolasi per *bucket* pada server dengan metadata terindeks (ukuran, MIME type, ETag, checksum SHA-256, dan stempel waktu) sehingga pengelola akademik dapat membuat bucket, menata struktur folder, mengunggah/mengunduh berkas, serta melakukan pencarian dokumen secara cepat.

---

## 2. Arsitektur Sistem & Alur Data

### 2.1 Diagram Arsitektur (Mermaid)

```mermaid
flowchart LR
    User[Browser Pengguna / Publik] -->|HTTPS / REST API| Proxy[Cloud Reverse Proxy / Platform Edge]
    Proxy -->|Port 3000| Express[Express Backend Server - server.ts]

    subgraph Frontend_SPA [Antarmuka Web - React + Tailwind CSS]
        Sidebar[Panel Kiri: Daftar Bucket & Total Terpakai]
        Workspace[Panel Kanan: Breadcrumb, Search, Dropzone & Data Grid]
        Inspector[Modal Pratinjau PDF/JPG/DOCX/XLSX & Metadata]
    end

    Express -->|Menyajikan UI SPA| Frontend_SPA

    subgraph Storage_Engine [Backend Storage Engine - server/storage.ts]
        Router[API Routes: Buckets, Folders, Upload, Search, Objects]
        Validator[Validasi Nama, Path Confinement & Format File]
        Seed[Auto-Seed Generator - server/seed.ts & generators.ts]
    end

    Express --> Router
    Router --> Validator
    Validator -->|Simpan / Baca Biner| Disk[(Persistent Volume: STORAGE_ROOT/objects)]
    Validator -->|Atomic Write / Query| Meta[(Indeks Metadata: metadata.json)]
    Seed -->|Inisialisasi 5 Bucket + 21 File Valid| Disk
    Seed --> Meta
```

### 2.2 Penjelasan Alur Request & Data

1. **Permintaan Antarmuka (Client SPA):** Pengguna mengakses URL publik aplikasi; Express menyajikan bundel produksi React (`dist/index.html`) beserta aset statisnya.
2. **Ringkasan & Navigasi Bucket:** Frontend memanggil `GET /api/storage/summary` untuk menghitung kapasitas terpakai (*real-time*) setiap bucket dan total kuota, serta `GET /api/buckets/:bucketName/items?path=...` untuk menampilkan folder dan file pada jalur aktif.
3. **Upload & Validasi Objek:** Saat pengguna melakukan *drag-and-drop* atau memilih berkas via tombol **Unggah file**, request `multipart/form-data` dikirim ke `POST /api/buckets/:bucketName/upload`. Backend memvalidasi ekstensi standar (`.pdf`, `.docx`, `.xlsx`, `.jpg`), mengamankan path agar tetap berada di dalam `STORAGE_ROOT/objects`, menulis berkas fisik ke disk, menghitung hash `SHA-256` & `ETag`, lalu memperbarui `metadata.json` secara atomik.
4. **Pencarian Lintas Bucket & Folder:** Input `"Cari nama..."` memanggil `GET /api/search?q=...&bucket=...` untuk mencocokkan kata kunci pada bucket aktif atau seluruh bucket sekaligus, menampilkan lokasi lengkap (`bucket / folder`) pada hasil.
5. **Pratinjau & Unduhan Publik:** Endpoint `GET /api/objects/:id/preview` dan `GET /api/objects/:id/download` mengalirkan (*stream*) berkas langsung dari disk server dengan header keamanan `X-Content-Type-Options: nosniff` dan `Content-Disposition` yang sesuai.

---

## 3. Penjelasan Implementasi Komponen (Sesuai Bobot Penilaian)

### 3.1 Membuat Bucket Storage (Bobot 15%)
- **Implementasi:** Modul `server/seed.ts` dan `server/storage.ts` otomatis menginisialisasi 5 bucket wajib pada saat server dijalankan:
  1. `bucket-akademik` — Penyimpanan data mahasiswa
  2. `bucket-dosen` — Penyimpanan data dosen
  3. `bucket-materi` — Penyimpanan materi perkuliahan
  4. `bucket-administrasi` — Dokumen administrasi
  5. `bucket-arsip` — Penyimpanan arsip akademik
- **Fitur Pengelolaan:** Panel kiri (`src/components/BucketSidebar.tsx`) menyediakan tombol **Buat bucket** dengan validasi penamaan standar object storage (3–63 karakter, huruf kecil, angka, tanda hubung) serta tombol **Hapus bucket** pada panel atas yang dilengkapi dialog konfirmasi. Ukuran item per bucket dan indikator **Total terpakai** diperbarui otomatis setiap kali ada perubahan data.

### 3.2 Membuat Struktur Folder (Bobot 20%)
- **Implementasi:** Setiap bucket memiliki struktur folder terorganisasi sejak awal:
  - `bucket-akademik`: `Data Mahasiswa`, `Data Nilai`, `Kartu_Rencana_Studi`, `Transkrip_Nilai`
  - `bucket-dosen`: `Data Dosen`, `RPS`, `Materi_Pengajaran`
  - `bucket-materi`: `Pertemuan_01_07`, `Pertemuan_08_14`, `Modul_Praktikum`
  - `bucket-administrasi`: `Surat_Keputusan`, `Administrasi_Umum`, `Keuangan_Akademik`
  - `bucket-arsip`: `Arsip_Tahun_2025`, `Arsip_Tahun_2026`, `Akreditasi_Dokumen`
- **Fitur Sub-folder & Navigasi:** Tombol **Folder baru** memungkinkan pembuatan folder di level root bucket maupun di dalam sub-folder mana pun. Navigasi antar-level didukung melalui *breadcrumb* interaktif (`bucket / folder / sub-folder`).

### 3.3 Melakukan Upload File & Seed File Contoh (Bobot 15%)
- **Implementasi Upload:** Panel kanan menyediakan area **Drag & Drop** serta tombol **Unggah file** yang mengirim berkas ke folder aktif menggunakan `multer`. Validasi dilakukan di sisi klien dan server untuk format **PDF, DOCX, XLSX, dan JPG** (dilengkapi opsi *Mode uji: izinkan format lain* bila diperlukan pengujian format tambahan).
- **Generator File Valid (`server/generators.ts`):** Sistem menyediakan skrip generator (`npm run seed` / otomatis saat boot) yang menghasilkan **21 berkas biner valid** (minimal 4 format berbeda: PDF 1.4 valid, Office Open XML `.docx`, Office Open XML `.xlsx`, dan JFIF `.jpg` di setiap bucket). Pengguna juga dapat melihat pratinjau langsung (gambar, PDF, teks DOCX, tabel XLSX), memeriksa checksum SHA-256, mengunduh, maupun menghapus file.

### 3.4 Membuat dan Menggunakan Fitur Pencarian (Bobot 20%)
- **Implementasi:** Kolom pencarian **"Cari nama..."** terhubung dengan endpoint `GET /api/search`. Pengguna dapat memilih cakupan pencarian **Bucket aktif** atau **Semua bucket**, serta memfilter hasil berdasarkan format (**Semua, PDF, DOCX, XLSX, JPG**).
- **Akurasi & Indikator Lokasi:** Hasil pencarian menampilkan nama berkas sekaligus lokasi `bucket / folder` yang dapat diklik untuk langsung berpindah ke folder tersebut, serta menampilkan pesan *empty state* yang informatif apabila kata kunci tidak ditemukan.

### 3.5 Deploy ke Cloud Server & Akses Publik (Bobot 30%)
- **Implementasi:** Proyek dilengkapi konfigurasi siap produksi (`package.json`, `Dockerfile`, `.dockerignore`, `render.yaml`, `railway.json`, `.env.example`, dan `DEPLOY_GUIDE.md`).
- Server berjalan pada host `0.0.0.0` dan port konfigurabel (`process.env.PORT`), menyajikan frontend hasil kompilasi Vite (`dist/`) dan API backend dalam satu proses Node.js (`npm run build && npm start`), dengan penyimpanan objek persisten pada `STORAGE_ROOT`.

---

## 4. Checklist & Panduan Pengambilan Tangkapan Layar (Screenshot)

Lampirkan tangkapan layar berikut ke dalam laporan akhir PDF sesuai urutan pengujian:

| No | Tahap Pengujian (Bobot) | Bagian yang Harus Terlihat pada Screenshot | Status |
|---|---|---|---|
| 1 | **Bucket Storage (15%)** | Panel kiri menampilkan ke-5 bucket bawaan (`bucket-akademik` s.d. `bucket-arsip`), ukuran per bucket, dan **Total terpakai**; serta bukti pembuatan 1 bucket baru dan konfirmasi hapus bucket uji. | [ ] |
| 2 | **Struktur Folder (20%)** | Daftar folder di dalam `bucket-akademik` (`Data Mahasiswa`, `Data Nilai`, `Kartu_Rencana_Studi`, `Transkrip_Nilai`), `bucket-dosen`, serta bukti pembuatan **Folder baru** / sub-folder dan tampilan *breadcrumb*. | [ ] |
| 3 | **Upload File (15%)** | (a) Tampilan minimal 3–4 file valid (PDF, DOCX, XLSX, JPG) per bucket; (b) Proses unggah file baru melalui *drag-and-drop* / tombol **Unggah file**; (c) Pesan validasi saat menguji format tidak diizinkan; (d) Modal **Pratinjau & Detail** file. | [ ] |
| 4 | **Fitur Pencarian (20%)** | (a) Mengetik kata kunci pada kolom `"Cari nama..."` dengan hasil akurat beserta lokasi `bucket / folder`; (b) Pengujian pencarian mode **Semua bucket**; (c) Tampilan pesan kosong saat kata kunci tidak ditemukan. | [ ] |
| 5 | **Deploy Cloud & Akses Publik (30%)** | (a) Dashboard layanan cloud (`Render` / `Railway` / `VPS Docker + Nginx`) berstatus **Live / Running**; (b) Hasil akses `GET /api/health` (`200 OK`); (c) Tampilan aplikasi yang dibuka melalui **URL publik HTTPS** pada tab Incognito atau perangkat lain (terlihat jelas URL bar browser). | [ ] |

---

## 5. Kesimpulan

Aplikasi **EduCloud Storage** berhasil diimplementasikan sebagai simulasi Object/Bucket Storage berbasis web yang menyelesaikan masalah penyimpanan dokumen akademik tersebar. Seluruh fitur inti—manajemen 5+ bucket dengan perhitungan kapasitas *real-time*, hierarki folder bertingkat, unggah berkas tervalidasi beserta generator berkas valid, pencarian lintas bucket/folder, hingga kesiapan deployment cloud untuk akses publik—telah berjalan dan terverifikasi.
