const crypto = require("crypto");
const { redis, get, set, tokenOf, userFromReq } = require("./_lib");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString("hex");   // password tidak disimpan polos
async function session(email) {
  const t = crypto.randomBytes(32).toString("hex");
  await redis(["SET", "sess:" + t, email, "EX", 60 * 60 * 24 * 30]);          // sesi berlaku 30 hari
  return t;
}

module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      const u = await userFromReq(req);
      return u ? res.status(200).json({ nama: u.nama, email: u.email }) : res.status(401).json({ error: "Belum masuk" });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak didukung" });
    const b = req.body || {};

    if (b.op === "logout") { const t = tokenOf(req); if (t) await redis(["DEL", "sess:" + t]); return res.status(200).json({ ok: true }); }

    const email = String(b.email || "").trim().toLowerCase(), pw = String(b.password || "");
    if (!EMAIL.test(email)) return res.status(400).json({ error: "Format email tidak valid" });

    if (b.op === "register") {
      const nama = String(b.nama || "").trim().slice(0, 60);
      if (!nama) return res.status(400).json({ error: "Nama wajib diisi" });
      if (pw.length < 6 || pw.length > 100) return res.status(400).json({ error: "Password minimal 6 karakter" });
      if (await get("user:" + email, null)) return res.status(409).json({ error: "Email sudah terdaftar, silakan masuk" });
      const salt = crypto.randomBytes(16).toString("hex");
      await set("user:" + email, { nama, email, salt, hash: hash(pw, salt), createdAt: new Date().toISOString() });
      return res.status(200).json({ token: await session(email), user: { nama, email } });
    }

    if (b.op === "login") {
      const fk = "fail:" + email;
      if ((+(await redis(["GET", fk])) || 0) >= 8) return res.status(429).json({ error: "Terlalu banyak percobaan, coba lagi 15 menit lagi" });
      const u = await get("user:" + email, null);
      const ok = u && crypto.timingSafeEqual(Buffer.from(hash(pw, u.salt), "hex"), Buffer.from(u.hash, "hex"));
      if (!ok) { await redis(["INCR", fk]); await redis(["EXPIRE", fk, 900]); return res.status(401).json({ error: "Email atau password salah" }); }
      await redis(["DEL", fk]);
      return res.status(200).json({ token: await session(email), user: { nama: u.nama, email: u.email } });
    }
    res.status(400).json({ error: "Operasi tidak dikenal" });
  } catch (e) { res.status(500).json({ error: "Kesalahan server: " + e.message }); }
};
