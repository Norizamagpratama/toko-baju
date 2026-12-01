# Rel Pakaian — Toko Baju

- `/` → halaman pembeli (bagikan link ini)
- `/admin.html` → halaman penjual (password): tambah/hapus produk, unggah foto, ubah harga & stok, proses pesanan

## Deploy
1. Upload folder ini ke repo GitHub (isi repo: `api/`, `public/`, `package.json`).
2. Di Vercel: **Add New → Project** → pilih repo → **Framework Preset: Other**, **Output Directory: `public`** → Deploy.
3. Di Vercel: tab **Storage** → **Marketplace → Upstash (Redis)** → buat database gratis dan hubungkan ke project (env `KV_REST_API_URL` / `KV_REST_API_TOKEN` atau `UPSTASH_REDIS_REST_*` terisi otomatis).
4. **Settings → Environment Variables** → tambah `ADMIN_PASSWORD` (password penjual Anda).
5. **Deployments → Redeploy** supaya variabel terbaca.

Link pembeli: `https://nama-project.vercel.app/`
Link penjual: `https://nama-project.vercel.app/admin.html`
