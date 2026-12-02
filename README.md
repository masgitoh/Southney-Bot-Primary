# SentinelBot — Discord Moderation, Embed & Avatar Log Bot

Repositori ini mendukung dua mode deployment:
1. **Mode Vercel Serverless (`api/` + `vercel.json`)** — Gratis tanpa kartu kredit! Menjalankan seluruh Slash Command via HTTP Interactions (`/api/interactions`) dan mengecek perubahan foto profil member secara berkala via `/api/cron/avatar-check` + `cron-job.org`.
2. **Mode Always-On Gateway (`bot-engine/`)** — Engine `discord.js` v14 mandiri untuk VPS/PaaS container.

## Fitur Utama
- **Moderasi Server**: `/ban`, `/kick`, `/timeout`, `/untimeout`, `/warn`, `/warnings`, `/purge`, `/mod-log set|status|disable`
- **Pesan Bot (Embed & Teks Biasa)**: `/say text` dan `/say embed`
- **Member Avatar Change Logs**: Memposting foto profil lama & foto profil baru beresolusi penuh ke channel yang Anda atur via `/avatar-log set channel:#channel`.

---

## Cara Deploy Gratis di Vercel + cron-job.org

### 1. Persiapan Discord Developer Portal
1. Buka aplikasi bot Anda di **Discord Developer Portal** → **General Information**, salin **Application ID** (`DISCORD_CLIENT_ID`) dan **Public Key** (`DISCORD_PUBLIC_KEY`).
2. Di menu **Bot**, salin **Token** (`DISCORD_TOKEN`) dan aktifkan **Server Members Intent** lalu **Save Changes**.
3. Invite bot ke server dengan scope `bot` + `applications.commands` dan izin moderasi + kirim pesan/embed + Manage Channels (bot membuat 1 channel privat `#sentinel-bot-state` untuk menyimpan konfigurasi dan cache avatar).

### 2. Deploy ke Vercel dari GitHub
1. Push repositori ini ke GitHub (`southney bot 1`).
2. Import repositori di **Vercel** (Framework Preset: **Vite**, Root Directory: biarkan root `./`).
3. Di menu **Environment Variables** Vercel, tambahkan:
   - `DISCORD_TOKEN` = token bot Discord Anda
   - `DISCORD_CLIENT_ID` = Application ID
   - `DISCORD_PUBLIC_KEY` = Public Key dari General Information
   - `CRON_SECRET` = kata sandi acak buatan Anda sendiri (untuk mengamankan endpoint cron & register)
4. Klik **Deploy** dan salin domain Vercel Anda (misal `https://southney-bot.vercel.app`).

### 3. Sambungkan Slash Commands & Interactions Endpoint
1. Daftarkan slash commands dengan membuka URL berikut di browser (ganti sesuai domain & secret Anda):
   `https://DOMAIN_VERCEL_ANDA/api/register-commands?token=CRON_SECRET_ANDA`
2. Buka **Discord Developer Portal** → **General Information** → **Interactions Endpoint URL**, isi dengan:
   `https://DOMAIN_VERCEL_ANDA/api/interactions`
   Lalu klik **Save Changes** (Discord akan otomatis memverifikasi endpoint Anda).

### 4. Aktifkan Member Profile Log via `cron-job.org`
1. Di server Discord Anda, jalankan `/avatar-log set channel:#nama-channel`.
2. Buka `cron-job.org` → **Create cronjob**, isi URL dengan:
   `https://DOMAIN_VERCEL_ANDA/api/cron/avatar-check?token=CRON_SECRET_ANDA`
3. Atur jadwal setiap **2 menit** atau **5 menit** sekali. Saat pertama kali jalan, bot mencatat foto profil awal semua member; pada pengecekan berikutnya, setiap member yang mengganti foto profilnya akan langsung diposting ke channel yang Anda pilih.
