const { redis, set, admin, getPay } = require("./_lib");
const TYPES = ["bank", "ewallet"];
const txt = (v, n) => String(v || "").trim().slice(0, n);
const NUM = /^[0-9 +\-]{3,40}$/;
const IMG = /^data:image\/(png|jpeg);base64,/;

module.exports = async (req, res) => {
  try {
    const S = await getPay();
    if (req.method === "GET") {
      if (req.query && req.query.all) {                                  // penjual: semua rekening, termasuk yang nonaktif
        if (!admin(req)) return res.status(401).json({ error: "Password penjual salah" });
        return res.status(200).json(S);
      }
      return res.status(200).json({                                      // pembeli: hanya yang aktif
        methods: S.methods.filter(m => m.active).map(({ id, type, name, number, holder }) => ({ id, type, name, number, holder })),
        cod: !!S.cod, qris: S.qr || 0 });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak didukung" });
    if (!admin(req)) return res.status(401).json({ error: "Password penjual salah" });
    const b = req.body || {};

    if (b.op === "add") {
      const m = { id: Date.now(), type: b.type, name: txt(b.name, 30), number: txt(b.number, 40), holder: txt(b.holder, 60), active: true };
      if (!TYPES.includes(m.type) || !m.name || !m.holder) return res.status(400).json({ error: "Nama dan atas nama wajib diisi" });
      if (!NUM.test(m.number)) return res.status(400).json({ error: "Nomor hanya boleh angka, spasi, + atau tanda -" });
      S.methods.push(m);
    } else if (b.op === "edit") {
      const m = S.methods.find(x => x.id === b.id);
      if (!m) return res.status(404).json({ error: "Rekening tidak ditemukan" });
      if (b.type != null) { if (!TYPES.includes(b.type)) return res.status(400).json({ error: "Jenis tidak valid" }); m.type = b.type; }
      for (const f of [["name", 30], ["holder", 60]]) if (b[f[0]] != null) { const v = txt(b[f[0]], f[1]); if (!v) return res.status(400).json({ error: "Kolom tidak boleh kosong" }); m[f[0]] = v; }
      if (b.number != null) { const v = txt(b.number, 40); if (!NUM.test(v)) return res.status(400).json({ error: "Nomor hanya boleh angka, spasi, + atau tanda -" }); m.number = v; }
      if (b.active != null) m.active = !!b.active;
    } else if (b.op === "del") {
      S.methods = S.methods.filter(x => x.id !== b.id);
    } else if (b.op === "cod") {
      S.cod = !!b.on;
    } else if (b.op === "qrphoto") {
      if (typeof b.data !== "string" || !IMG.test(b.data) || b.data.length > 700000) return res.status(400).json({ error: "Gambar QR tidak valid atau terlalu besar" });
      await redis(["SET", "qr:store", b.data]);
      S.qr = Date.now();
    } else if (b.op === "qrdel") {
      await redis(["DEL", "qr:store"]);
      S.qr = 0;
    } else return res.status(400).json({ error: "Operasi tidak dikenal" });

    await set("pay", S);
    res.status(200).json(S);
  } catch (e) { res.status(500).json({ error: "Kesalahan server: " + e.message }); }
};
