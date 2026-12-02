---
title: SentinelBot Discord
emoji: 🛡️
colorFrom: indigo
colorTo: slate
sdk: docker
app_port: 7860
pinned: false
---

# SentinelBot — Discord Bot Engine

Engine bot Discord berbasis **discord.js v14** untuk:
1. **Moderasi Server**: `/ban`, `/kick`, `/timeout`, `/untimeout`, `/warn`, `/warnings`, `/purge`, `/mod-log set|status|disable`
2. **Pesan Bot (Embed & Teks Biasa)**: `/say text` dan `/say embed`
3. **Member Avatar Change Logs**: Otomatis memposting foto profil lama & baru resolusi penuh saat member mengganti avatar global maupun avatar server ke text channel pilihan via `/avatar-log set channel:#nama-channel`.

Sudah dilengkapi server HTTP *healthcheck* (`GET /` dan `GET /health` di port `7860`) serta `Dockerfile` sehingga langsung siap di-deploy ke **Hugging Face Spaces**, **Render**, **Koyeb**, maupun **Railway**.

## Persiapan di Discord Developer Portal
1. Buka aplikasi bot Anda di Discord Developer Portal → **Bot**.
2. Aktifkan **Server Members Intent** (wajib agar event ganti foto profil `UserUpdate` dan `GuildMemberUpdate` berjalan).
3. Invite bot ke server Anda dengan scope `bot` + `applications.commands` dan izin moderasi + kirim embed.

## Deploy Gratis ke Hugging Face Spaces + cron-job.org
1. Buat Space baru di Hugging Face dengan SDK **Docker** (visibilitas boleh **Private** atau **Public**).
2. Upload seluruh isi folder `bot-engine/` ke Space tersebut.
3. Di menu **Settings → Variables and secrets**, tambahkan sebagai **New secret**:
   - `DISCORD_TOKEN` = token bot Anda
   - `DISCORD_CLIENT_ID` = Application/Client ID bot Anda
4. Setelah status Space **Running**, salin URL endpoint `/health` Space Anda (mis. `https://username-nama-space.hf.space/health`).
5. Daftarkan URL tersebut di **cron-job.org** dengan jadwal ping setiap **6 jam** atau **1x sehari** agar Space tidak pernah *sleep*.
