# SentinelBot — Discord Moderation, Embed & Avatar Log Bot

Repositori ini berisi bot Discord (`discord.js` v14) dengan fitur:
- **Moderasi Server**: `/ban`, `/kick`, `/timeout`, `/untimeout`, `/warn`, `/warnings`, `/purge`, `/mod-log`
- **Pesan Bot (Embed & Teks Biasa)**: `/say text` dan `/say embed`
- **Member Avatar Change Logs**: Otomatis memposting foto profil lama dan foto profil baru beresolusi penuh saat member mengganti avatar global atau avatar server ke channel yang dikonfigurasi lewat `/avatar-log set channel:#channel`

## Struktur Proyek
- `bot-engine/` — Engine bot Discord mandiri (Node.js + `discord.js` v14) siap dijalankan di VPS, Railway, Render, atau Pterodactyl.
- `src/` & `server.ts` — Panel kontrol web & engine bot terintegrasi.

## Cara Mengisi Token Discord (PENTING)
Gunakan file template **`.env.example`** (di root proyek) atau **`bot-engine/.env.example`** sebagai acuan variabel environment:

```env
DISCORD_TOKEN=
DISCORD_CLIENT_ID=
DISCORD_GUILD_ID=
```

> **Catatan Keamanan:** Jangan pernah menempelkan token bot asli secara langsung ke file yang di-commit ke GitHub. Discord secara otomatis mendeteksi dan mencabut (revoke) token yang terunggah ke repositori GitHub.

### Opsi 1 — Menjalankan `bot-engine` secara mandiri (VPS / Lokal / Hosting)
1. Masuk ke folder `bot-engine/`:
   ```bash
   cd bot-engine
   npm install
   cp .env.example .env
   ```
2. Isi `DISCORD_TOKEN` dan `DISCORD_CLIENT_ID` di file `.env` (file `.env` sudah masuk `.gitignore` sehingga tidak ikut ter-push ke GitHub), atau masukkan melalui menu **Environment Variables / Secrets** di platform hosting Anda (Railway, Render, Fly.io, dll.).
3. Daftarkan slash commands dan jalankan bot:
   ```bash
   npm run deploy
   npm start
   ```

### Opsi 2 — Menjalankan di AI Studio
Masukkan `DISCORD_TOKEN` dan `DISCORD_CLIENT_ID` melalui panel **Settings → Secrets** di AI Studio.

## Pengaturan Discord Developer Portal
1. Buka aplikasi Anda di Discord Developer Portal → menu **Bot**.
2. Aktifkan **Server Members Intent** (wajib agar event perubahan foto profil member dapat diterima bot).
3. Invite bot dengan scope `bot` + `applications.commands`.
