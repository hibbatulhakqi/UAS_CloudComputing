# Panduan Lengkap Deployment ke Cloud Server & Akses Publik

Dokumen ini menjelaskan langkah demi langkah cara menjalankan **EduCloud Storage** secara lokal, mengemas proyek menjadi arsip `.zip`, men-deploy ke layanan cloud publik (Render, Railway, atau VPS Ubuntu/Compute Engine dengan Docker & Nginx), dan memverifikasi bahwa URL dapat diakses oleh publik.

---

## 1. Menjalankan & Menguji Secara Lokal

1. Pastikan **Node.js v22+** dan **npm** telah terpasang:
   ```bash
   node -v
   npm -v
   ```
2. Pasang seluruh dependensi proyek:
   ```bash
   npm install
   ```
3. Jalankan generator seed awal (opsional — server juga otomatis melakukan seeding saat pertama kali dijalankan):
   ```bash
   npm run seed
   ```
4. Jalankan mode pengembangan (full-stack Express + Vite):
   ```bash
   npm run dev
   ```
   Buka browser ke `http://localhost:3000`.
5. Uji mode produksi secara lokal sebelum deploy:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```
   Verifikasi endpoint kesehatan server: `http://localhost:3000/api/health`.

---

## 2. Opsi A — Deploy Cepat ke Render.com (Blueprint `render.yaml`)

1. Buat repository baru di GitHub dan unggah seluruh isi proyek (kecuali `node_modules/`, `dist/`, dan `storage_data/`).
2. Masuk ke [dashboard.render.com](https://dashboard.render.com) → klik **New +** → **Blueprint** (atau **Web Service**).
3. Hubungkan repository GitHub proyek ini. Render otomatis membaca berkas `render.yaml`:
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Environment Variables**:
     - `NODE_ENV=production`
     - `PORT=3000`
     - `STORAGE_ROOT=/var/data/educloud` (atau `./storage_data` jika menggunakan tier gratis tanpa disk persisten)
4. Klik **Deploy Web Service** dan tunggu proses build selesai.
5. Setelah status **Live**, salin URL publik (misal `https://educloud-bucket-storage.onrender.com`) dan buka dari browser/HP di luar jaringan lokal untuk memverifikasi akses publik.

---

## 3. Opsi B — Deploy ke Railway.app (`railway.json`)

1. Masuk ke [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo**.
2. Railway otomatis mendeteksi `railway.json`:
   - Build: `npm install && npm run build`
   - Start: `npm start`
3. Tambahkan **Volume** di tab *Settings / Volumes* dengan mount path `/app/storage_data` dan set environment variable `STORAGE_ROOT=/app/storage_data` serta `NODE_ENV=production`.
4. Pada tab **Networking**, klik **Generate Domain** untuk memperoleh URL publik HTTPS (`https://*.up.railway.app`).

---

## 4. Opsi C — Deploy ke VPS / Google Compute Engine (Docker + Nginx Reverse Proxy)

Cocok jika dosen meminta penempatan aplikasi pada server Linux / Cloud VM sendiri:

1. **Siapkan Server Linux (Ubuntu 22.04/24.04)** dan buka port firewall `80`, `443`, serta `22` (SSH):
   ```bash
   sudo ufw allow OpenSSH
   sudo ufw allow 'Nginx Full'
   sudo ufw enable
   ```
2. **Unggah Proyek ke Server** (menggunakan `git clone` atau `scp` arsip `.zip`):
   ```bash
   scp educloud-storage.zip user@IP_SERVER:/home/user/
   ssh user@IP_SERVER
   unzip educloud-storage.zip -d /opt/educloud-storage
   cd /opt/educloud-storage
   ```
3. **Jalankan Kontainer Docker dengan Volume Persisten**:
   ```bash
   docker build -t educloud-storage .
   docker run -d \
     --name educloud-app \
     --restart unless-stopped \
     -p 127.0.0.1:3000:3000 \
     -v educloud_data:/app/storage_data \
     -e NODE_ENV=production \
     -e STORAGE_ROOT=/app/storage_data \
     educloud-storage
   ```
   Verifikasi kontainer berjalan:
   ```bash
   docker ps
   curl http://127.0.0.1:3000/api/health
   ```
4. **Konfigurasi Nginx sebagai Public Reverse Proxy**:
   Buat berkas `/etc/nginx/sites-available/educloud`:
   ```nginx
   server {
       listen 80;
       server_name cloud-akademik.domain-anda.com;

       client_max_body_size 30M;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
   Aktifkan konfigurasi dan pasang SSL gratis (HTTPS) dengan Certbot:
   ```bash
   sudo ln -s /etc/nginx/sites-available/educloud /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d cloud-akademik.domain-anda.com
   ```

---

## 5. Checklist Verifikasi Akses Publik

- [ ] URL publik dapat dibuka dari browser mode **Incognito** maupun dari **perangkat lain** (jaringan seluler / non-localhost).
- [ ] Endpoint `GET /api/health` merespons HTTP `200 OK` dengan status `"ok"`.
- [ ] Ke-5 bucket bawaan (`bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip`) beserta folder dan 21 file valid langsung tampil.
- [ ] Upload file baru (PDF/DOCX/XLSX/JPG), pratinjau, unduh, dan pencarian berjalan normal pada URL publik.
