# cbt-webmin

Web admin/guru untuk aplikasi CBT. Scaffold ini memakai Vue.js + Vite dan membaca data awal dari `cbt-be`.

## Menjalankan

```bash
npm install
npm run dev
```

Pastikan backend berjalan di `http://localhost:8080`:

```bash
cd ../cbt-be
go run ./cmd/server
```

## Akun Demo

- Admin: `admin` / `admin123`
- Guru: `guru` / `guru123`
- Kepala sekolah: `kepsek` / `kepsek123`

Akun siswa tersedia di backend, tetapi pemakaian siswa diarahkan ke aplikasi Android.

## Fokus Awal

- Dashboard admin/guru.
- Data master mata pelajaran, guru, kelas, dan siswa.
- Jadwal ujian per kelas dan mata pelajaran.
- Penugasan guru pengawas dari mata pelajaran mana pun.
- Monitoring peserta dan log pelanggaran.
