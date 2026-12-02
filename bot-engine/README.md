# SentinelBot — Discord Bot Engine

Engine bot Discord berbasis **discord.js v14** untuk:
1. **Moderasi Server**: `/ban`, `/kick`, `/timeout`, `/untimeout`, `/warn`, `/warnings`, `/purge`, `/mod-log set|status|disable`
2. **Pesan Bot (Embed & Teks Biasa)**: `/say text` dan `/say embed`
3. **Member Avatar Change Logs**: Otomatis memposting foto profil lama & baru resolusi penuh saat member mengganti avatar global maupun avatar server ke text channel pilihan via `/avatar-log set channel:#nama-channel`.

Sudah dilengkapi server HTTP *healthcheck* (`GET /` dan `GET /health`) serta `Dockerfile` sehingga langsung siap di-deploy ke **Render**, **Koyeb**, **Railway**, maupun **Hugging Face Spaces**.

## Persiapan di Discord Developer Portal
1. Buka aplikasi bot Anda di Discord Developer Portal → **Bot**.
2. Aktifkan **Server Members Intent** (wajib agar event ganti foto profil `UserUpdate` dan `GuildMemberUpdate` berjalan).
3. Invite bot dengan scope `bot` + `applications.commands` dan izin moderasi + kirim embed.

## Deploy Gratis via PaaS (Render / Koyeb / Hugging Face)
1. Pilih repositori GitHub Anda dan atur **Root Directory** ke `bot-engine`.
2. **Build Command**: `npm install`
3. **Start Command**: `npm start`
4. Tambahkan **Environment Variables**:
   - `DISCORD_TOKEN` = token bot Anda
   - `DISCORD_CLIENT_ID` = Application/Client ID bot Anda
5. (Jika menggunakan Render/Hugging Face) gunakan layanan ping HTTP gratis ke URL app Anda agar tidak *sleep*.

## Menjalankan Secara Lokal
```bash
npm install
cp .env.example .env
# Isi DISCORD_TOKEN dan DISCORD_CLIENT_ID di .env
npm run deploy
npm start
```
