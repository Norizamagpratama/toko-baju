const { redis, get, set, admin, seed } = require("./_lib");
const TYPES = ["kaos", "long", "sweater", "hoodie"];
const int = v => Math.max(0, Math.round(+v) || 0);
const JPG = "data:image/jpeg;base64,";

module.exports = async (req, res) => {
  try {
    let P = await get("products", null);
    if (!P) { P = seed; await set("products", P); }
    if (req.method === "GET") return res.status(200).json(P);          // publik: untuk pembeli
    if (!admin(req)) return res.status(401).json({ error: "Password penjual salah" });
    if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak didukung" });

    const b = req.body || {};
    const p = P.find(x => x.id === b.id);
    if (b.op === "set") {
      if (!p) return res.status(404).json({ error: "Produk tidak ditemukan" });
      if (b.price != null) p.price = int(b.price);
      if (b.stock != null) p.stock = int(b.stock);
    } else if (b.op === "add") {
      const n = String(b.name || "").trim().slice(0, 60);
      if (!n || !TYPES.includes(b.type)) return res.status(400).json({ error: "Data produk tidak lengkap" });
      P.push({ id: Date.now(), name: n, type: b.type, color: /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : "#6b7f9e",
        stripe: b.stripe ? "#2b3a55" : "", price: int(b.price), stock: int(b.stock), desc: "Bahan nyaman untuk dipakai sehari-hari." });
    } else if (b.op === "photo") {
      if (!p) return res.status(404).json({ error: "Produk tidak ditemukan" });
      if (typeof b.data !== "string" || !b.data.startsWith(JPG) || b.data.length > 600000) return res.status(400).json({ error: "Foto tidak valid atau terlalu besar" });
      await redis(["SET", "img:" + p.id, b.data]);
      p.img = Date.now();
    } else if (b.op === "unphoto") {
      if (!p) return res.status(404).json({ error: "Produk tidak ditemukan" });
      await redis(["DEL", "img:" + p.id]);
      delete p.img;
    } else if (b.op === "del") {
      await redis(["DEL", "img:" + b.id]);
      P = P.filter(x => x.id !== b.id);
    } else return res.status(400).json({ error: "Operasi tidak dikenal" });

    await set("products", P);
    res.status(200).json(P);
  } catch (e) { res.status(500).json({ error: "Kesalahan server: " + e.message }); }
};
