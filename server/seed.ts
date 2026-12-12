import fs from 'node:fs';
import path from 'node:path';
import {
  generateValidDocx,
  generateValidJpg,
  generateValidPdf,
  generateValidXlsx,
} from './generators.ts';
import {
  createBucket,
  createFolder,
  ensureStorageDirs,
  getMetadataFilePath,
  getObjectsBaseDir,
  readMetadata,
  saveFileObject,
  writeMetadata,
} from './storage.ts';

interface SeedBucketSpec {
  name: string;
  description: string;
  folders: string[];
}

interface SeedFileSpec {
  bucketName: string;
  folderPath: string;
  originalName: string;
  buildBuffer: () => Promise<Buffer> | Buffer;
}

const DEFAULT_BUCKETS: SeedBucketSpec[] = [
  {
    name: 'bucket-akademik',
    description: 'Penyimpanan data mahasiswa',
    folders: [
      'Data Mahasiswa',
      'Data Nilai',
      'Kartu_Rencana_Studi',
      'Transkrip_Nilai',
    ],
  },
  {
    name: 'bucket-dosen',
    description: 'Penyimpanan data dosen',
    folders: ['Data Dosen', 'RPS', 'Materi_Pengajaran'],
  },
  {
    name: 'bucket-materi',
    description: 'Penyimpanan materi perkuliahan',
    folders: ['Pertemuan_01_07', 'Pertemuan_08_14', 'Modul_Praktikum'],
  },
  {
    name: 'bucket-administrasi',
    description: 'Dokumen administrasi',
    folders: ['Surat_Keputusan', 'Administrasi_Umum', 'Keuangan_Akademik'],
  },
  {
    name: 'bucket-arsip',
    description: 'Penyimpanan arsip akademik',
    folders: ['Arsip_Tahun_2025', 'Arsip_Tahun_2026', 'Akreditasi_Dokumen'],
  },
];

const DEFAULT_SEED_FILES: SeedFileSpec[] = [
  // ======================== 1. bucket-akademik ========================
  // Data Mahasiswa
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Data Mahasiswa',
    originalName: 'Daftar_Mahasiswa_Aktif_2026.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Mahasiswa Aktif',
        ['NIM', 'Nama Mahasiswa', 'Program Studi', 'Semester', 'IPK'],
        [
          ['23101140012', 'Ahmad Fauzi', 'Teknik Informatika', 6, 3.84],
          ['23101140027', 'Siti Rahmawati', 'Teknik Informatika', 6, 3.91],
          ['23101140045', 'Budi Santoso', 'Sistem Informasi', 6, 3.68],
          ['23101140063', 'Dewi Lestari', 'Teknik Informatika', 4, 3.79],
          ['23101140088', 'Rizky Pratama', 'Teknik Informatika', 4, 3.72],
        ]
      ),
  },
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Data Mahasiswa',
    originalName: 'Biodata_Mahasiswa_Angkatan_2023.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'REKAP BIODATA MAHASISWA ANGKATAN 2023',
        'Fakultas Ilmu Komputer - Program Studi Teknik Informatika',
        [
          'Total Mahasiswa Terdaftar : 128 Mahasiswa Aktif',
          'Status Registrasi Ulang   : Terverifikasi Semester Genap 2025/2026',
          '----------------------------------------------------------------------',
          '1. 23101140012 - Ahmad Fauzi (Dosen Wali: Dr. Hendra Wijaya)',
          '2. 23101140027 - Siti Rahmawati (Dosen Wali: Dr. Hendra Wijaya)',
          '3. 23101140045 - Budi Santoso (Dosen Wali: Rina Kusumawati, M.T.)',
          '4. 23101140063 - Dewi Lestari (Dosen Wali: Fajar Nugroho, M.Cs.)',
        ]
      ),
  },
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Data Mahasiswa',
    originalName: 'Foto_KTM_23101140012_Ahmad_Fauzi.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'KARTU TANDA MAHASISWA',
        'BUCKET-AKADEMIK // DATA MAHASISWA',
        'NIM: 23101140012 - AHMAD FAUZI - TI',
        [37, 99, 235]
      ),
  },

  // Data Nilai
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Data Nilai',
    originalName: 'Rekap_Nilai_Cloud_Computing_TI5A.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Nilai Cloud Computing',
        ['NIM', 'Nama', 'Tugas', 'UTS', 'UAS', 'Nilai Akhir', 'Huruf'],
        [
          ['23101140012', 'Ahmad Fauzi', 92, 88, 94, 91.6, 'A'],
          ['23101140027', 'Siti Rahmawati', 95, 90, 92, 92.2, 'A'],
          ['23101140045', 'Budi Santoso', 84, 80, 86, 83.4, 'A-'],
          ['23101140063', 'Dewi Lestari', 88, 85, 89, 87.4, 'A'],
        ]
      ),
  },
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Data Nilai',
    originalName: 'Berita_Acara_Nilai_UTS_2026.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'BERITA ACARA PENYERAHAN NILAI UTS 2025/2026',
        'Mata Kuliah: IF402 Cloud Computing - Kelas TI-5A',
        [
          'Dosen Pengampu : Dr. Hendra Wijaya, M.Kom.',
          'Jumlah Peserta : 42 Mahasiswa',
          'Rata-rata Nilai: 84.5 (Kategori Baik Sekali)',
          'Status Validasi: Disahkan oleh Ketua Program Studi',
        ]
      ),
  },
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Data Nilai',
    originalName: 'Laporan_Evaluasi_Nilai_Mahasiswa.docx',
    buildBuffer: () =>
      generateValidDocx(
        'LAPORAN EVALUASI HASIL STUDI MAHASISWA',
        'Semester Ganjil & Genap Tahun Akademik 2025/2026',
        [
          'Laporan ini merangkum distribusi nilai akhir mahasiswa pada kelompok keahlian Infrastruktur dan Komputasi Awan.',
          'Tingkat kelulusan mencapai 97.6% dengan peningkatan skor praktikum object storage sebesar 14% dibandingkan tahun sebelumnya.',
        ],
        [
          ['Grade', 'Jumlah Mahasiswa', 'Persentase'],
          ['A / A-', '31', '73.8%'],
          ['B+ / B', '10', '23.8%'],
          ['C', '1', '2.4%'],
        ]
      ),
  },

  // Kartu_Rencana_Studi
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Kartu_Rencana_Studi',
    originalName: 'KRS_23101140012_Ahmad_Fauzi.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'KARTU RENCANA STUDI (KRS) - SEMESTER GENAP 2025/2026',
        'Program Studi S1 Teknik Informatika - Fakultas Ilmu Komputer',
        [
          'Nama Mahasiswa : Ahmad Fauzi',
          'NIM            : 23101140012',
          'Dosen Wali     : Dr. Hendra Wijaya, M.Kom.',
          '----------------------------------------------------------------------',
          '1. IF402  - Cloud Computing & Infrastruktur Terdistribusi (3 SKS)',
          '2. IF405  - Keamanan Jaringan & Sistem Informasi (3 SKS)',
          '3. IF408  - Rekayasa Perangkat Lunak Lanjut (3 SKS)',
          '4. IF412  - Arsitektur Microservices (3 SKS)',
          '----------------------------------------------------------------------',
          'Total SKS Diambil : 12 SKS  |  Status Persetujuan : DISETUJUI',
        ]
      ),
  },
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Kartu_Rencana_Studi',
    originalName: 'KRS_23101140027_Siti_Rahmawati.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'KARTU RENCANA STUDI (KRS) - SEMESTER GENAP 2025/2026',
        'Program Studi S1 Teknik Informatika - Fakultas Ilmu Komputer',
        [
          'Nama Mahasiswa : Siti Rahmawati',
          'NIM            : 23101140027',
          'Dosen Wali     : Dr. Hendra Wijaya, M.Kom.',
          '----------------------------------------------------------------------',
          '1. IF402  - Cloud Computing & Infrastruktur Terdistribusi (3 SKS)',
          '2. IF409  - Pembelajaran Mesin Terapan (3 SKS)',
          '3. IF412  - Arsitektur Microservices (3 SKS)',
          '----------------------------------------------------------------------',
          'Total SKS Diambil : 9 SKS   |  Status Persetujuan : DISETUJUI',
        ]
      ),
  },
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Kartu_Rencana_Studi',
    originalName: 'Rekap_Pengambilan_KRS_Semester_Genap.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Rekap KRS',
        ['NIM', 'Nama Mahasiswa', 'Total SKS', 'Dosen Wali', 'Status KRS'],
        [
          ['23101140012', 'Ahmad Fauzi', 20, 'Dr. Hendra Wijaya', 'Disetujui'],
          ['23101140027', 'Siti Rahmawati', 22, 'Dr. Hendra Wijaya', 'Disetujui'],
          ['23101140045', 'Budi Santoso', 18, 'Rina Kusumawati, M.T.', 'Disetujui'],
        ]
      ),
  },

  // Transkrip_Nilai
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Transkrip_Nilai',
    originalName: 'Transkrip_Sementara_23101140012.docx',
    buildBuffer: () =>
      generateValidDocx(
        'TRANSKRIP AKADEMIK SEMENTARA',
        'Fakultas Ilmu Komputer - Program Studi Teknik Informatika',
        [
          'Dokumen ini menerangkan rekapitulasi hasil studi mahasiswa atas nama Ahmad Fauzi (NIM: 23101140012) hingga Semester 5 Tahun Akademik 2025/2026.',
          'Indeks Prestasi Kumulatif (IPK): 3.84 dari skala 4.00 dengan total 108 SKS lulus.',
        ],
        [
          ['Kode', 'Mata Kuliah', 'SKS', 'Nilai'],
          ['IF301', 'Sistem Operasi', '3', 'A'],
          ['IF305', 'Jaringan Komputer', '3', 'A'],
          ['IF402', 'Cloud Computing', '3', 'A'],
        ]
      ),
  },
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Transkrip_Nilai',
    originalName: 'Transkrip_Resmi_23101140027.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'TRANSKRIP NILAI AKADEMIK SEMENTARA',
        'Mahasiswa: Siti Rahmawati (NIM: 23101140027)',
        [
          'Program Studi : S1 Teknik Informatika',
          'Total SKS     : 112 SKS Lulus',
          'IPK Kumulatif : 3.91 / 4.00 (Predikat Sangat Memuaskan)',
          'Catatan       : Dokumen terverifikasi BAAK Universitas.',
        ]
      ),
  },
  {
    bucketName: 'bucket-akademik',
    folderPath: 'Transkrip_Nilai',
    originalName: 'Legalisir_Transkrip_Scan.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'LEGALISIR TRANSKRIP',
        'BUCKET-AKADEMIK // TRANSKRIP NILAI',
        'VERIFIKASI CAP BASAH BAAK 2026',
        [14, 116, 144]
      ),
  },

  // ======================== 2. bucket-dosen ========================
  // Data Dosen
  {
    bucketName: 'bucket-dosen',
    folderPath: 'Data Dosen',
    originalName: 'Profil_Dosen_Tetap_Informatika.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Dosen Tetap',
        ['NIDN', 'Nama Dosen', 'Jabatan Fungsional', 'Bidang Keahlian'],
        [
          ['0412058801', 'Dr. Hendra Wijaya, M.Kom.', 'Lektor Kepala', 'Cloud Computing'],
          ['0422099002', 'Rina Kusumawati, S.T., M.T.', 'Lektor', 'Distributed Systems'],
          ['0418039303', 'Fajar Nugroho, M.Cs.', 'Asisten Ahli', 'DevOps & Containers'],
        ]
      ),
  },
  {
    bucketName: 'bucket-dosen',
    folderPath: 'Data Dosen',
    originalName: 'SK_Penugasan_Dosen_Wali_2026.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'SURAT TUGAS DOSEN PEMBIMBING AKADEMIK',
        'Nomor: 082/ST-FIK/II/2026',
        [
          'Menugaskan dosen tetap berikut sebagai Pembimbing Akademik (Dosen Wali):',
          '1. Dr. Hendra Wijaya, M.Kom. (Angkatan 2023 - Kelas TI-5A)',
          '2. Rina Kusumawati, S.T., M.T. (Angkatan 2023 - Kelas SI-5B)',
          '3. Fajar Nugroho, M.Cs. (Angkatan 2024 - Kelas TI-3A)',
        ]
      ),
  },
  {
    bucketName: 'bucket-dosen',
    folderPath: 'Data Dosen',
    originalName: 'Sertifikat_Kompetensi_Cloud_Dosen.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'SERTIFIKAT KOMPETENSI',
        'BUCKET-DOSEN // DATA DOSEN',
        'CLOUD ARCHITECT ASSOCIATE - HENDRA WIJAYA',
        [16, 185, 129]
      ),
  },

  // RPS
  {
    bucketName: 'bucket-dosen',
    folderPath: 'RPS',
    originalName: 'RPS_Cloud_Computing_IF402.docx',
    buildBuffer: () =>
      generateValidDocx(
        'RENCANA PEMBELAJARAN SEMESTER (RPS)',
        'Mata Kuliah: Cloud Computing (IF402) - Bobot 3 SKS',
        [
          'Capaian Pembelajaran Mata Kuliah: Mahasiswa mampu merancang, mengonfigurasi, dan men-deploy layanan infrastruktur cloud berbasis Object Storage dan komputasi terdistribusi.',
          'Dosen Pengampu: Dr. Hendra Wijaya, M.Kom.',
        ],
        [
          ['Minggu', 'Pokok Bahasan', 'Metode Evaluasi'],
          ['1 - 4', 'Virtualisasi & Arsitektur Cloud', 'Kuis & Lab'],
          ['5 - 10', 'Object Storage & Bucket Management', 'Praktikum'],
          ['11 - 16', 'Cloud Deployment & Security', 'Proyek UAS'],
        ]
      ),
  },
  {
    bucketName: 'bucket-dosen',
    folderPath: 'RPS',
    originalName: 'RPS_Keamanan_Jaringan_IF405.docx',
    buildBuffer: () =>
      generateValidDocx(
        'RENCANA PEMBELAJARAN SEMESTER (RPS)',
        'Mata Kuliah: Keamanan Jaringan & Sistem Informasi (IF405)',
        [
          'Membahas kriptografi terapan, pengamanan REST API, manajemen kunci akses cloud, serta mitigasi kerentanan web modern.',
          'Dosen Pengampu: Rina Kusumawati, S.T., M.T.',
        ],
        [
          ['Pertemuan', 'Topik', 'Luaran'],
          ['1 - 7', 'Kriptografi & TLS/HTTPS', 'Laporan Audit'],
          ['8 - 14', 'IAM, RBAC & Cloud Security', 'Proyek Simulasi'],
        ]
      ),
  },
  {
    bucketName: 'bucket-dosen',
    folderPath: 'RPS',
    originalName: 'Matriks_CPL_RPS_Informatika.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Matriks CPL',
        ['Kode MK', 'Nama Mata Kuliah', 'CPL Utama', 'Bobot SKS'],
        [
          ['IF402', 'Cloud Computing', 'CPL-04 Infrastruktur Awan', 3],
          ['IF405', 'Keamanan Jaringan', 'CPL-05 Keamanan Siber', 3],
          ['IF412', 'Arsitektur Microservices', 'CPL-06 Sistem Terdistribusi', 3],
        ]
      ),
  },

  // Materi_Pengajaran
  {
    bucketName: 'bucket-dosen',
    folderPath: 'Materi_Pengajaran',
    originalName: 'Panduan_Praktikum_Object_Storage.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'PANDUAN DOSEN: PRAKTIKUM INFRASTRUKTUR OBJECT STORAGE',
        'Laboratorium Komputasi Awan - Tahun Akademik 2025/2026',
        [
          'Tujuan Praktikum:',
          '1. Memahami konsep Bucket, Object Key, Metadata, dan ETag.',
          '2. Mengimplementasikan struktur hierarki folder virtual pada object storage.',
          '3. Melakukan validasi format file upload serta integritas checksum SHA-256.',
          '4. Menyiapkan deployment aplikasi cloud storage agar dapat diakses publik.',
        ]
      ),
  },
  {
    bucketName: 'bucket-dosen',
    folderPath: 'Materi_Pengajaran',
    originalName: 'Silabus_Lab_Cloud_Computing.docx',
    buildBuffer: () =>
      generateValidDocx(
        'SILABUS PRAKTIKUM LABORATORIUM CLOUD COMPUTING',
        'Panduan Asisten & Dosen Pengampu Semester Genap 2026',
        [
          'Setiap mahasiswa wajib menyelesaikan 6 modul lab: (1) Provisioning VM, (2) Docker Container, (3) Object Bucket Storage, (4) REST API Gateway, (5) Search Indexing, dan (6) Public Cloud Deployment.',
        ]
      ),
  },
  {
    bucketName: 'bucket-dosen',
    folderPath: 'Materi_Pengajaran',
    originalName: 'Poster_Alur_Deployment_Cloud.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'ALUR DEPLOYMENT CLOUD',
        'BUCKET-DOSEN // MATERI PENGAJARAN',
        'BUILD -> CONTAINER -> REVERSE PROXY -> HTTPS',
        [15, 118, 110]
      ),
  },

  // ======================== 3. bucket-materi ========================
  // Pertemuan_01_07
  {
    bucketName: 'bucket-materi',
    folderPath: 'Pertemuan_01_07',
    originalName: 'Pertemuan_01_Pengenalan_Cloud_Computing.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'MATERI PERTEMUAN 01: KONSEP DASAR CLOUD COMPUTING',
        'Model Layanan IaaS, PaaS, SaaS & Karakteristik NIST',
        [
          '5 Karakteristik Esensial Cloud (NIST):',
          '1. On-demand self-service',
          '2. Broad network access (dapat diakses via web publik)',
          '3. Resource pooling',
          '4. Rapid elasticity',
          '5. Measured service (monitoring kuota & kapasitas terpakai)',
        ]
      ),
  },
  {
    bucketName: 'bucket-materi',
    folderPath: 'Pertemuan_01_07',
    originalName: 'Pertemuan_03_Arsitektur_Cloud_Storage.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'MATERI PERTEMUAN 03: ARSITEKTUR CLOUD STORAGE',
        'Mata Kuliah Cloud Computing - Modul Kuliah Teori',
        [
          'Perbandingan Model Penyimpanan Cloud:',
          '- Block Storage  : Cocok untuk OS disk dan database relasional IOPS tinggi.',
          '- File Storage   : Shared POSIX filesystem (NFS/SMB) untuk direktori bersama.',
          '- Object Storage : Flat namespace berbasis bucket, key, metadata, dan HTTP API.',
          'Keunggulan Object Storage untuk dokumen akademik: skalabilitas tinggi,',
          'akses via HTTP/REST API, integritas checksum, dan replikasi multi-zona.',
        ]
      ),
  },
  {
    bucketName: 'bucket-materi',
    folderPath: 'Pertemuan_01_07',
    originalName: 'Ringkasan_Materi_Pra_UTS.docx',
    buildBuffer: () =>
      generateValidDocx(
        'RINGKASAN MATERI PERTEMUAN 1 - 7 (PERSIAPAN UTS)',
        'Mata Kuliah Cloud Computing (IF402)',
        [
          'Dokumen rangkuman ini mencakup topik virtualisasi hypervisor, arsitektur storage terdistribusi, serta pengelolaan bucket dan hierarki folder.',
          'Mahasiswa disarankan mempelajari studi kasus sentralisasi dokumen akademik berbasis REST API.',
        ]
      ),
  },

  // Pertemuan_08_14
  {
    bucketName: 'bucket-materi',
    folderPath: 'Pertemuan_08_14',
    originalName: 'Pertemuan_10_Object_Storage_S3_Simulasi.docx',
    buildBuffer: () =>
      generateValidDocx(
        'PERTEMUAN 10: SIMULASI OBJECT STORAGE & BUCKET LIFECYCLE',
        'Materi Perkuliahan Cloud Computing - Minggu ke-10',
        [
          'Pada pertemuan ini mahasiswa mempelajari bagaimana objek disimpan dalam bucket terisolasi lengkap dengan penamaan key unik, validasi MIME type, dan mekanisme pencarian metadata.',
          'Studi kasus difokuskan pada migrasi dokumen kampus dari penyimpanan lokal yang tersebar ke penyimpanan cloud terpusat.',
        ]
      ),
  },
  {
    bucketName: 'bucket-materi',
    folderPath: 'Pertemuan_08_14',
    originalName: 'Pertemuan_12_Container_Docker_Deployment.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'MATERI PERTEMUAN 12: CONTAINERIZATION & PUBLIC DEPLOYMENT',
        'Implementasi Dockerfile, Volume Persisten & Reverse Proxy',
        [
          'Langkah Deployment Aplikasi Cloud Storage:',
          '1. Packaging aplikasi menggunakan Dockerfile multi-stage.',
          '2. Mount persistent volume untuk menjamin data bucket tidak hilang.',
          '3. Konfigurasi healthcheck (/api/health) dan TLS HTTPS publik.',
        ]
      ),
  },
  {
    bucketName: 'bucket-materi',
    folderPath: 'Pertemuan_08_14',
    originalName: 'Latihan_Soal_Pasca_UTS.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Latihan Soal',
        ['No', 'Topik', 'Tingkat Kesulitan', 'Referensi Pertemuan'],
        [
          [1, 'Desain Bucket & Object Key Akademik', 'Menengah', 'Pertemuan 9'],
          [2, 'Validasi Upload & Checksum SHA-256', 'Menengah', 'Pertemuan 10'],
          [3, 'Konfigurasi Dockerfile & Persistent Disk', 'Lanjut', 'Pertemuan 12'],
        ]
      ),
  },

  // Modul_Praktikum
  {
    bucketName: 'bucket-materi',
    folderPath: 'Modul_Praktikum',
    originalName: 'Modul_Lab_01_Bucket_Storage.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'MODUL PRAKTIKUM 01: MEMBANGUN SIMULASI BUCKET STORAGE',
        'Laboratorium Komputasi Awan - Panduan Langkah Praktikum',
        [
          'Instruksi Praktikum Mahasiswa:',
          '1. Siapkan 5 bucket standar untuk unit akademik kampus.',
          '2. Buat struktur folder di dalam masing-masing bucket.',
          '3. Uji unggah dokumen format PDF, DOCX, XLSX, dan JPG.',
          '4. Uji fitur pencarian lintas folder dan lakukan deployment publik.',
        ]
      ),
  },
  {
    bucketName: 'bucket-materi',
    folderPath: 'Modul_Praktikum',
    originalName: 'Rubrik_Penilaian_UAS_Cloud.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Rubrik UAS',
        ['Komponen Penilaian', 'Bobot (%)', 'Kriteria Keberhasilan'],
        [
          ['1. Membuat Bucket Storage', 15, '5 bucket baku tersedia dan dapat kelola bucket'],
          ['2. Membuat Struktur Folder', 20, 'Struktur folder sesuai dokumen & tambah sub-folder'],
          ['3. Melakukan Upload File', 15, 'Drag & drop, validasi PDF/DOCX/XLSX/JPG, min 3 file'],
          ['4. Fitur Pencarian Dokumen', 20, 'Pencarian cepat & akurat berdasarkan nama file'],
          ['5. Deploy Cloud & Akses Publik', 30, 'Ter-deploy di cloud server dan bisa diakses publik'],
        ]
      ),
  },
  {
    bucketName: 'bucket-materi',
    folderPath: 'Modul_Praktikum',
    originalName: 'Diagram_Topologi_Bucket_Storage.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'TOPOLOGI BUCKET STORAGE',
        'BUCKET-MATERI // MODUL PRAKTIKUM',
        'CLIENT -> REST API -> BUCKET -> OBJECT DISK',
        [217, 119, 6]
      ),
  },

  // ======================== 4. bucket-administrasi ========================
  // Surat_Keputusan
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Surat_Keputusan',
    originalName: 'SK_Kalender_Akademik_2025_2026.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'SURAT KEPUTUSAN REKTOR NOMOR 104/SK-AKD/2025',
        'Tentang Penetapan Kalender Akademik Tahun 2025/2026',
        [
          'Menetapkan jadwal perkuliahan Semester Genap 2025/2026:',
          '- Pengisian KRS Online        : 02 - 14 Februari 2026',
          '- Awal Perkuliahan            : 23 Februari 2026',
          '- Ujian Tengah Semester (UTS) : 13 - 24 April 2026',
          '- Ujian Akhir Semester (UAS)  : 15 - 26 Juni 2026',
          'Ditetapkan untuk menjadi pedoman seluruh civitas akademika.',
        ]
      ),
  },
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Surat_Keputusan',
    originalName: 'SK_Tim_Pengelola_Lab_Komputasi.docx',
    buildBuffer: () =>
      generateValidDocx(
        'SURAT KEPUTUSAN DEKAN FAKULTAS ILMU KOMPUTER',
        'Nomor: 045/SK-FIK/2026 tentang Tim Pengelola Infrastruktur Cloud Lab',
        [
          'Menetapkan tim dosen dan laboran pengelola infrastruktur cloud storage akademik untuk mendukung perkuliahan dan arsip terpusat.',
          'Tim bertanggung jawab atas pemeliharaan kapasitas, pencadangan berkala, dan keamanan akses publik.',
        ]
      ),
  },
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Surat_Keputusan',
    originalName: 'Daftar_Nomor_SK_Fakultas_2026.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Register SK 2026',
        ['Nomor SK', 'Perihal', 'Tanggal Terbit', 'Status'],
        [
          ['104/SK-AKD/2025', 'Kalender Akademik 2025/2026', '2025-08-10', 'Berlaku'],
          ['045/SK-FIK/2026', 'Tim Pengelola Lab Cloud', '2026-01-15', 'Berlaku'],
          ['082/ST-FIK/2026', 'Penugasan Dosen Wali', '2026-02-01', 'Berlaku'],
        ]
      ),
  },

  // Administrasi_Umum
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Administrasi_Umum',
    originalName: 'SOP_Pengelolaan_Dokumen_Digital.docx',
    buildBuffer: () =>
      generateValidDocx(
        'STANDAR OPERASIONAL PROSEDUR (SOP)',
        'Sentralisasi Dokumen Administrasi ke Infrastruktur Cloud Storage',
        [
          '1. Seluruh unit kerja wajib mengunggah dokumen resmi dalam format PDF, DOCX, XLSX, atau JPG ke bucket masing-masing.',
          '2. Penamaan file harus mengikuti format standar tanpa karakter khusus agar mudah ditemukan melalui fitur pencarian.',
        ]
      ),
  },
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Administrasi_Umum',
    originalName: 'Formulir_Peminjaman_Ruang_Lab.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'FORMULIR PEMINJAMAN LABORATORIUM KOMPUTASI AWAN',
        'Tata Usaha Fakultas Ilmu Komputer',
        [
          'Nama Peminjam / Ormawa : ............................................',
          'NIM / NIDN             : ............................................',
          'Tanggal Penggunaan     : ............................................',
          'Keperluan              : Praktikum / Uji Deployment Cloud Server',
          'Disetujui Kepala Lab   : [ Tanda Tangan & Stempel ]',
        ]
      ),
  },
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Administrasi_Umum',
    originalName: 'Scan_Stempel_Pengesahan_Fakultas.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'PENGESAHAN ADMINISTRASI',
        'BUCKET-ADMINISTRASI // UMUM',
        'DOKUMEN TERVERIFIKASI TATA USAHA FAKULTAS',
        [79, 70, 229]
      ),
  },

  // Keuangan_Akademik
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Keuangan_Akademik',
    originalName: 'RAB_Infrastruktur_Lab_Cloud_2026.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'RAB Lab Cloud',
        ['Pos Anggaran', 'Volume', 'Satuan', 'Estimasi Biaya (IDR)'],
        [
          ['Cloud VM & Storage Volume', 12, 'Bulan', 18000000],
          ['Domain & Sertifikat SSL', 1, 'Tahun', 450000],
          ['Backup Object Storage', 12, 'Bulan', 4800000],
        ]
      ),
  },
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Keuangan_Akademik',
    originalName: 'Laporan_Realisasi_Anggaran_Q1.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'LAPORAN REALISASI ANGGARAN INFRASTRUKTUR TI (TRIWULAN I 2026)',
        'Bagian Keuangan Akademik - Fakultas Ilmu Komputer',
        [
          'Total Pagu Anggaran Q1 : Rp 6.500.000',
          'Realisasi Belanja Cloud: Rp 5.850.000 (90.0%)',
          'Sisa Saldo Anggaran    : Rp 650.000',
          'Keterangan             : Seluruh langganan VM & domain aktif.',
        ]
      ),
  },
  {
    bucketName: 'bucket-administrasi',
    folderPath: 'Keuangan_Akademik',
    originalName: 'Nota_Pengadaan_Server_Cloud.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'BUKTI PENGADAAN CLOUD',
        'BUCKET-ADMINISTRASI // KEUANGAN',
        'INVOICE LAYANAN CLOUD VM & STORAGE 2026',
        [2, 132, 199]
      ),
  },

  // ======================== 5. bucket-arsip ========================
  // Arsip_Tahun_2025
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Arsip_Tahun_2025',
    originalName: 'Berita_Acara_Yudisium_2025.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'BERITA ACARA YUDISIUM PERIODE II TAHUN 2025',
        'Arsip Resmi Fakultas Ilmu Komputer',
        [
          'Pada hari Kamis tanggal 18 September 2025 telah dilaksanakan rapat yudisium',
          'kelulusan mahasiswa Program Studi Teknik Informatika.',
          'Jumlah Mahasiswa Lulus : 84 Mahasiswa',
          'Lulus Dengan Pujian    : 22 Mahasiswa',
          'Dokumen ini diarsipkan secara permanen pada bucket-arsip.',
        ]
      ),
  },
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Arsip_Tahun_2025',
    originalName: 'Rekap_Kelulusan_Mahasiswa_2025.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Kelulusan 2025',
        ['Program Studi', 'Lulusan 2025', 'Rata-rata IPK', 'Masa Studi (Thn)'],
        [
          ['Teknik Informatika', 84, 3.62, 4.1],
          ['Sistem Informasi', 67, 3.58, 4.2],
          ['Teknologi Informasi', 45, 3.65, 4.0],
        ]
      ),
  },
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Arsip_Tahun_2025',
    originalName: 'Dokumentasi_Wisuda_2025.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'ARSIP WISUDA 2025',
        'BUCKET-ARSIP // ARSIP TAHUN 2025',
        'DOKUMENTASI RESMI SIDANG SENAT TERBUKA',
        [124, 58, 237]
      ),
  },

  // Arsip_Tahun_2026
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Arsip_Tahun_2026',
    originalName: 'Laporan_Evaluasi_Kurikulum_2026.docx',
    buildBuffer: () =>
      generateValidDocx(
        'LAPORAN EVALUASI KURIKULUM BERBASIS OBE 2026',
        'Arsip Akademik Tahunan - Tim Penjaminan Mutu',
        [
          'Evaluasi mencakup pembaruan materi komputasi awan, praktik DevOps, dan tata kelola penyimpanan data akademik berbasis cloud.',
          'Seluruh berkas pendukung telah diindeks dan tersimpan aman pada bucket-arsip.',
        ]
      ),
  },
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Arsip_Tahun_2026',
    originalName: 'Log_Audit_Dokumen_Akademik_2026.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Audit Arsip 2026',
        ['Bucket', 'Kategori Dokumen', 'Integritas Checksum', 'Status Arsip'],
        [
          ['bucket-akademik', 'Data Mahasiswa & Nilai', 'SHA-256 Verified', 'Sinkron'],
          ['bucket-dosen', 'RPS & Pengajaran', 'SHA-256 Verified', 'Sinkron'],
          ['bucket-administrasi', 'SK & Keuangan', 'SHA-256 Verified', 'Sinkron'],
        ]
      ),
  },
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Arsip_Tahun_2026',
    originalName: 'Surat_Pengantar_Arsip_2026.pdf',
    buildBuffer: () =>
      generateValidPdf(
        'SURAT PENGANTAR PENYIMPANAN ARSIP DIGITAL 2026',
        'Unit Kearsipan & Penjaminan Mutu Akademik',
        [
          'Menyatakan bahwa seluruh arsip tahun berjalan 2026 telah dimigrasikan',
          'ke dalam bucket-arsip dengan standar penamaan dan format dokumen resmi.',
          'Format terverifikasi: PDF, DOCX, XLSX, dan JPG.',
        ]
      ),
  },

  // Akreditasi_Dokumen
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Akreditasi_Dokumen',
    originalName: 'Matriks_Penilaian_Akreditasi_BANPT.xlsx',
    buildBuffer: () =>
      generateValidXlsx(
        'Matriks Akreditasi',
        ['Kriteria', 'Indikator Kinerja', 'Skor', 'Status Dokumen'],
        [
          ['K1 - Visi Misi', 'Ketercapaian renstra prodi', 3.75, 'Lengkap'],
          ['K4 - SDM Dosen', 'Sertifikasi & kualifikasi dosen', 3.85, 'Lengkap'],
          ['K6 - Pendidikan', 'Ketersediaan RPS & materi cloud', 3.9, 'Lengkap'],
        ]
      ),
  },
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Akreditasi_Dokumen',
    originalName: 'Borang_Standar_6_Pendidikan.docx',
    buildBuffer: () =>
      generateValidDocx(
        'DOKUMEN PENDUKUNG BORANG AKREDITASI — KRITERIA 6 (PENDIDIKAN)',
        'Program Studi S1 Teknik Informatika',
        [
          'Berisi bukti implementasi sistem informasi dan penyimpanan materi pembelajaran berbasis cloud storage untuk akses dosen dan mahasiswa.',
          'Seluruh bukti RPS, modul praktikum, dan rekap nilai terhubung ke repositori pusat.',
        ]
      ),
  },
  {
    bucketName: 'bucket-arsip',
    folderPath: 'Akreditasi_Dokumen',
    originalName: 'Sertifikat_Akreditasi_Program_Studi.jpg',
    buildBuffer: () =>
      generateValidJpg(
        'AKREDITASI UNGGUL PRODI',
        'BUCKET-ARSIP // AKREDITASI DOKUMEN',
        'SK BAN-PT NO. 4412/SK/BAN-PT/AK/S/2025',
        [220, 38, 38]
      ),
  },
];

export async function seedDefaultStorage(forceReset = false): Promise<{
  seeded: boolean;
  buckets: number;
  folders: number;
  files: number;
}> {
  ensureStorageDirs();

  if (!forceReset) {
    const existing = readMetadata();
    if (existing.buckets.length > 0 && existing.files.length > 0) {
      return {
        seeded: false,
        buckets: existing.buckets.length,
        folders: existing.folders.length,
        files: existing.files.length,
      };
    }
  } else {
    const objectsDir = getObjectsBaseDir();
    if (fs.existsSync(objectsDir)) {
      fs.rmSync(objectsDir, { recursive: true, force: true });
    }
    const metaPath = getMetadataFilePath();
    if (fs.existsSync(metaPath)) {
      fs.unlinkSync(metaPath);
    }
    ensureStorageDirs();
    writeMetadata({ version: 1, buckets: [], folders: [], files: [] });
  }

  for (const spec of DEFAULT_BUCKETS) {
    createBucket(spec.name, spec.description, true);
    for (const folderName of spec.folders) {
      createFolder(spec.name, '', folderName);
    }
  }

  for (const fileSpec of DEFAULT_SEED_FILES) {
    saveFileObject({
      bucketName: fileSpec.bucketName,
      folderPath: fileSpec.folderPath,
      originalName: fileSpec.originalName,
      buffer: await fileSpec.buildBuffer(),
    });
  }

  const finalMeta = readMetadata();
  return {
    seeded: true,
    buckets: finalMeta.buckets.length,
    folders: finalMeta.folders.length,
    files: finalMeta.files.length,
  };
}

/**
 * Fills every existing folder (both default folders and any user-created custom folders)
 * with realistic dummy files (PDF, DOCX, XLSX, JPG) without deleting existing files.
 */
export async function populateExistingFolders(): Promise<{
  addedFiles: number;
  totalFolders: number;
  totalFiles: number;
}> {
  ensureStorageDirs();
  let meta = readMetadata();
  let addedFiles = 0;

  // 1. Seed any missing default academic files into matching existing buckets/folders
  for (const spec of DEFAULT_SEED_FILES) {
    const bucketExists = meta.buckets.some((b) => b.name === spec.bucketName);
    const folderExists = meta.folders.some(
      (fd) => fd.bucketName === spec.bucketName && fd.fullPath === spec.folderPath
    );
    const objectKey = `${spec.bucketName}/${spec.folderPath}/${spec.originalName}`;
    const alreadyExists = meta.files.some((f) => f.objectKey === objectKey);

    if (bucketExists && folderExists && !alreadyExists) {
      saveFileObject({
        bucketName: spec.bucketName,
        folderPath: spec.folderPath,
        originalName: spec.originalName,
        buffer: await spec.buildBuffer(),
      });
      addedFiles++;
    }
  }

  // Reload metadata after default fill
  meta = readMetadata();

  // 2. For any custom or still-sparse folder (< 3 files), generate contextual dummy files
  for (const folder of meta.folders) {
    const currentFiles = meta.files.filter(
      (f) => f.bucketName === folder.bucketName && f.folderPath === folder.fullPath
    );

    if (currentFiles.length >= 3) continue;

    const existingExts = new Set(currentFiles.map((f) => f.extension.toLowerCase()));
    const safeSlug = folder.name.replace(/[^\w-]+/g, '_');

    if (!existingExts.has('pdf') && currentFiles.length + (addedFiles >= 0 ? 0 : 0) < 3) {
      const pdfName = `Dokumen_${safeSlug}_2026.pdf`;
      const key = `${folder.bucketName}/${folder.fullPath}/${pdfName}`;
      if (!meta.files.some((f) => f.objectKey === key)) {
        saveFileObject({
          bucketName: folder.bucketName,
          folderPath: folder.fullPath,
          originalName: pdfName,
          buffer: generateValidPdf(
            `DOKUMEN AKADEMIK: ${folder.name.toUpperCase()}`,
            `Bucket: ${folder.bucketName} | Lokasi: /${folder.fullPath}`,
            [
              'Berkas ini dibuat otomatis oleh generator data dummy EduCloud Storage.',
              `Kategori Folder : ${folder.name}`,
              `Bucket Induk    : ${folder.bucketName}`,
              'Status Validasi : Format PDF 1.4 Valid & Terindeks.',
            ]
          ),
        });
        addedFiles++;
      }
    }

    meta = readMetadata();
    const countAfterPdf = meta.files.filter(
      (f) => f.bucketName === folder.bucketName && f.folderPath === folder.fullPath
    ).length;

    if (!existingExts.has('docx') && countAfterPdf < 3) {
      const docxName = `Catatan_${safeSlug}.docx`;
      const key = `${folder.bucketName}/${folder.fullPath}/${docxName}`;
      if (!meta.files.some((f) => f.objectKey === key)) {
        saveFileObject({
          bucketName: folder.bucketName,
          folderPath: folder.fullPath,
          originalName: docxName,
          buffer: await generateValidDocx(
            `RINGKASAN DOKUMEN: ${folder.name}`,
            `Direktori: ${folder.bucketName}/${folder.fullPath}`,
            [
              `Dokumen pengantar untuk pengelolaan berkas pada folder ${folder.name}.`,
              'Berisi catatan koordinasi dan daftar periksa kelengkapan data akademik.',
            ]
          ),
        });
        addedFiles++;
      }
    }

    meta = readMetadata();
    const countAfterDocx = meta.files.filter(
      (f) => f.bucketName === folder.bucketName && f.folderPath === folder.fullPath
    ).length;

    if (!existingExts.has('xlsx') && countAfterDocx < 3) {
      const xlsxName = `Rekap_Data_${safeSlug}.xlsx`;
      const key = `${folder.bucketName}/${folder.fullPath}/${xlsxName}`;
      if (!meta.files.some((f) => f.objectKey === key)) {
        saveFileObject({
          bucketName: folder.bucketName,
          folderPath: folder.fullPath,
          originalName: xlsxName,
          buffer: await generateValidXlsx(
            folder.name.slice(0, 28) || 'Rekap',
            ['No', 'Nama Item', 'Kategori', 'Status'],
            [
              [1, `Entri 01 - ${folder.name}`, folder.bucketName, 'Aktif'],
              [2, `Entri 02 - ${folder.name}`, folder.bucketName, 'Terverifikasi'],
              [3, `Entri 03 - ${folder.name}`, folder.bucketName, 'Tersimpan'],
            ]
          ),
        });
        addedFiles++;
      }
    }

    meta = readMetadata();
    const countAfterXlsx = meta.files.filter(
      (f) => f.bucketName === folder.bucketName && f.folderPath === folder.fullPath
    ).length;

    if (!existingExts.has('jpg') && countAfterXlsx < 3) {
      const jpgName = `Lampiran_Visual_${safeSlug}.jpg`;
      const key = `${folder.bucketName}/${folder.fullPath}/${jpgName}`;
      if (!meta.files.some((f) => f.objectKey === key)) {
        saveFileObject({
          bucketName: folder.bucketName,
          folderPath: folder.fullPath,
          originalName: jpgName,
          buffer: generateValidJpg(
            folder.name.slice(0, 26),
            `${folder.bucketName} // ${folder.name}`.slice(0, 36),
            'DATA DUMMY TERVERIFIKASI - EDUCLOUD',
            [37, 99, 235]
          ),
        });
        addedFiles++;
      }
    }
  }

  const finalMeta = readMetadata();
  return {
    addedFiles,
    totalFolders: finalMeta.folders.length,
    totalFiles: finalMeta.files.length,
  };
}

// Allow running directly via `npm run seed` (`node server/seed.ts [--reset | --populate]`)
const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isCliEntry) {
  const force = process.argv.includes('--reset');
  const populateOnly = process.argv.includes('--populate');

  if (populateOnly) {
    populateExistingFolders()
      .then((res) => {
        console.log(
          `[EduCloud Seed] Populated existing folders: +${res.addedFiles} dummy files added (${res.totalFolders} folders, ${res.totalFiles} total files).`
        );
      })
      .catch((err) => {
        console.error('[EduCloud Seed] Populate failed:', err);
        process.exit(1);
      });
  } else {
    seedDefaultStorage(force)
      .then((result) => {
        console.log(
          `[EduCloud Seed] Done (seeded=${result.seeded}): ${result.buckets} buckets, ${result.folders} folders, ${result.files} valid files.`
        );
      })
      .catch((err) => {
        console.error('[EduCloud Seed] Failed:', err);
        process.exit(1);
      });
  }
}
