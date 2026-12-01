const { redis, get, set, admin, seed, SIZES, normalize, imgKey } = require("./_lib");
const TYPES = ["kaos", "long", "sweater", "hoodie"];
const int = v => Math.max(0, Math.round(+v) || 0);
const JPG = "data:image/jpeg;base64,";

module.exports = async (req, res) => {
  try {
    let P = await get("products", null);
    if (!P) P = seed;
    if (normalize(P) || !(await get("products", null))) await set("products", P);
    if (req.method === "GET") return res.status(200).json(P);          // publik: untuk pembeli
    if (!admin(req)) return res.status(401).json({ error: "Password penjual salah" });
    if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak didukung" });

    const b = req.body || {};
    const p = P.find(x => x.id === b.id);
    if (b.op === "set") {
      if (!p) return res.status(404).json({ error: "Produk tidak ditemukan" });
      if (b.price != null) p.price = int(b.price);
      if (b.size != null) {
        if (!SIZES.includes(b.size)) return res.status(400).json({ error: "Ukuran tidak valid" });
        p.sizes[b.size] = int(b.qty);
      }
      if (b.desc != null) p.desc = String(b.desc).trim().slice(0, 400);
    } else if (b.op === "add") {
      const n = String(b.name || "").trim().slice(0, 60);
      if (!n || !TYPES.includes(b.type)) return res.status(400).json({ error: "Data produk tidak lengkap" });
      P.push({ id: Date.now(), name: n, type: b.type, color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : "#6b7f9e",
        stripe: b.stripe ? "#2b3a55" : "", price: int(b.price), stock: 0,
        sizes: Object.fromEntries(SIZES.map(s => [s, int(b.sizes && b.sizes[s])])),
        desc: String(b.desc || "").trim().slice(0, 400) || "Bahan nyaman untuk dipakai sehari-hari." });
    } else if (b.op === "photo") {
      if (!p) return res.status(404).json({ error: "Produk tidak ditemukan" });
      if (typeof b.data !== "string" || !b.data.startsWith(JPG) || b.data.length > 600000) return res.status(400).json({ error: "Foto tidak valid atau terlalu besar" });
      if (p.photos.length >= 8) return res.status(400).json({ error: "Maksimal 8 foto per produk" });
      const n = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await redis(["SET", imgKey(p.id, n), b.data]);
      p.photos.push({ n, v: Date.now() });
    } else if (b.op === "unphoto") {
      const f = p && p.photos.find(x => x.n === b.n);
      if (!f) return res.status(404).json({ error: "Foto tidak ditemukan" });
      await redis(["DEL", imgKey(p.id, f.n)]);
      p.photos = p.photos.filter(x => x !== f);
    } else if (b.op === "photofirst") {                                  // jadikan foto utama (tampil di rel)
      const i = p ? p.photos.findIndex(x => x.n === b.n) : -1;
      if (i < 0) return res.status(404).json({ error: "Foto tidak ditemukan" });
      if (i > 0) p.photos.unshift(...p.photos.splice(i, 1));
    } else if (b.op === "del") {
      for (const f of (p ? p.photos : [])) await redis(["DEL", imgKey(b.id, f.n)]);
      P = P.filter(x => x.id !== b.id);
    } else return res.status(400).json({ error: "Operasi tidak dikenal" });

    normalize(P);
    await set("products", P);
    res.status(200).json(P);
  } catch (e) { res.status(500).json({ error: "Kesalahan server: " + e.message }); }
};
