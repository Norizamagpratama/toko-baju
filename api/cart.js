const { get, set, SIZES, userFromReq } = require("./_lib");

module.exports = async (req, res) => {                // keranjang tersimpan di akun pembeli
  try {
    const u = await userFromReq(req);
    if (!u) return res.status(401).json({ error: "Silakan masuk dulu" });
    const key = "cart:" + u.email;
    if (req.method === "GET") {
      const P = await get("products", []), C = await get(key, []);
      return res.status(200).json(C.filter(c => P.some(p => p.id === c.id)));
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak didukung" });
    const items = req.body && req.body.items;
    if (!Array.isArray(items) || items.length > 30) return res.status(400).json({ error: "Keranjang tidak valid" });
    const clean = [];
    for (const c of items) {
      const q = Math.round(+c.qty);
      if (Number.isFinite(+c.id) && SIZES.includes(c.size) && q >= 1 && q <= 50) clean.push({ id: +c.id, size: c.size, qty: q });
    }
    await set(key, clean);
    res.status(200).json(clean);
  } catch (e) { res.status(500).json({ error: "Kesalahan server: " + e.message }); }
};
