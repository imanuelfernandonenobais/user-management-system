# User Management System — Tugas 11

Prototype perkuliahan berdasarkan rancangan Tugas 10 dan 11.

## Teknologi
- Frontend: HTML, CSS, JavaScript.
- Backend: Node.js HTTP server (tanpa paket pihak ketiga).
- Komunikasi: HTTP REST API, JSON.
- Penyimpanan: JSON lokal; dibuat otomatis saat registrasi pertama.
- Node.js 20 atau lebih baru.

## Menjalankan di Windows (PowerShell)
1. Ekstrak ZIP, buka folder `user-management-system` dengan VS Code.
2. Buka Terminal > New Terminal.
3. Pastikan `node -v` berfungsi.
4. Jalankan `npm start`.
5. Buka http://localhost:3000 pada browser.
6. Klik Register dan buat akun contoh dengan email dummy serta password minimal 8 karakter.
7. Login menggunakan akun yang baru dibuat. Dashboard menampilkan jumlah akun, status sesi, dan data akun Anda sendiri. Navigasi Users, Profile, Search dan Logout dapat digunakan.

Tidak perlu menjalankan `npm install`, karena tidak ada dependensi eksternal.
Jika port 3000 digunakan, jalankan `$env:PORT="3001"; npm start`, lalu buka http://localhost:3001.

## Struktur folder
```
user-management-system/
  frontend/
    index.html
    styles.css
    app.js
  backend/
    server.js
  test/
    app.test.js
  .gitignore
  package.json
  README.md
```

## HTTP API

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | /api/health | Memeriksa layanan |
| POST | /api/register | Membuat akun |
| POST | /api/login | Memvalidasi akun dan membuat sesi |
| GET | /api/me | Menampilkan identitas pengguna yang login |
| GET | /api/dashboard | Mengambil statistik dan data akun sendiri |
| POST | /api/logout | Mengakhiri sesi |

Frontend mengirim request melalui fetch ke backend pada origin yang sama. Server mengembalikan respons JSON.

## Pengujian
Jalankan `npm test` di terminal. Pengujian mencakup halaman frontend, akses dashboard tanpa login, registrasi, akun duplikat, login gagal dan berhasil, sesi, dashboard, penyimpanan password dalam bentuk hash, serta logout.

## Mengunggah ke GitHub
1. Buat repository baru di akun GitHub dengan nama `user-management-system`.
2. Buat repository kosong tanpa README atau .gitignore.
3. Di terminal VS Code dari folder proyek:
```powershell
git init
git add .
git commit -m "Initial user management system"
git branch -M main
git remote add origin https://github.com/USERNAME/user-management-system.git
git push -u origin main
```
Ganti USERNAME dengan username GitHub sendiri. Jika diminta, selesaikan autentikasi melalui mekanisme GitHub. File data akun tidak ikut diunggah karena dikecualikan melalui .gitignore.

## Bukti untuk pengumpulan LMS
- Screenshot halaman Register, Login, Dashboard.
- Screenshot terminal backend berjalan dan hasil npm test.
- URL repository GitHub setelah berhasil di-push.
- ZIP source code.

## Batasan
Proyek ini adalah prototype lokal, belum layanan produksi. Sesi disimpan dalam memori (hilang saat server dimulai ulang), penyimpanan JSON ditujukan untuk satu instance, dan belum memakai HTTPS, rate limiting, database terpisah, autentikasi berbasis peran, atau pengelolaan akun admin. Agar data pribadi tidak terekspos, hanya record pengguna yang login ditampilkan; angka dashboard adalah agregat sesi. Font mengikuti fallback sistem jika Inter/Poppins belum tersedia. Untuk deployment publik, perlu pengamanan dan penyesuaian infrastruktur tambahan.
