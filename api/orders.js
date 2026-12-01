const { get, set, admin, SIZES, normalize, userFromReq } = require("./_lib");
const SHIP = 15000;
const PAY = ["Transfer BCA", "Transfer Mandiri", "GoPay", "OVO", "QRIS", "Bayar di tempat (COD)"];
// menunggu = belum dibayar, baru = sudah bayar & perlu diproses, diproses, dikirim, selesai
const STATUS = ["menunggu", "baru", "diproses", "dikirim", "selesai"];
const txt = (v, n) => String(v || "").trim().slice(0, n);

module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      if (req.query && req.query.mine) {                                 // pembeli: hanya pesanan miliknya
        const u = await userFromReq(req);
        if (!u) return res.status(401).json({ error: "Silakan masuk dulu" });
        return res.status(200).json((await get("orders", [])).filter(o => o.email === u.email));
      }
      if (!admin(req)) return res.status(401).json({ error: "Password penjual salah" });   // penjual: semua pesanan
      return res.status(200).json(await get("orders", []));
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak didukung" });
    const b = req.body || {};

    if (b.op === "status") {                                             // penjual mengubah status
      if (!admin(req)) return res.status(401).json({ error: "Password penjual salah" });
      const O = await get("orders", []), o = O.find(x => x.id === b.id);
      if (!o || !STATUS.includes(b.status)) return res.status(400).json({ error: "Pesanan atau status tidak valid" });
      o.status = b.status;
      if (b.status === "selesai") o.doneAt = new Date().toISOString();   // dipakai untuk rekap pendapatan per bulan
      if (b.status === "baru" && !o.paidAt) o.paidAt = new Date().toISOString();
      await set("orders", O);
      return res.status(200).json(O);
    }

    const user = await userFromReq(req);
    if (!user) return res.status(401).json({ error: "Silakan masuk atau daftar dulu" });

    if (b.op === "paid") {                                               // pembeli menekan "Saya sudah bayar" (simulasi)
      const O = await get("orders", []), o = O.find(x => x.id === b.id);
      if (!o) return res.status(404).json({ error: "Pesanan tidak ditemukan" });
      if (o.email !== user.email) return res.status(403).json({ error: "Bukan pesanan Anda" });
      if (o.status === "menunggu") { o.status = "baru"; o.paidAt = new Date().toISOString(); await set("orders", O); }
      return res.status(200).json({ status: o.status });
    }

    const o = { nama: txt(b.nama, 80), hp: txt(b.hp, 20), alamat: txt(b.alamat, 300), kota: txt(b.kota, 60), pos: txt(b.pos, 5), bayar: b.bayar };
    if (!o.nama || !o.hp || !o.alamat || !o.kota || !/^\d{5}$/.test(o.pos)) return res.status(400).json({ error: "Data pengiriman belum lengkap" });
    if (!PAY.includes(o.bayar)) return res.status(400).json({ error: "Pilih metode pembayaran" });
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) return res.status(400).json({ error: "Keranjang kosong" });

    const P = await get("products", []);
    normalize(P);
    const need = {}, items = [];
    for (const c of b.items) {                                           // harga & stok selalu dari server
      const p = P.find(x => x.id === c.id), q = Math.round(+c.qty);
      if (!p || !SIZES.includes(c.size) || !(q >= 1 && q <= 50)) return res.status(400).json({ error: "Item keranjang tidak valid" });
      const k = p.id + "|" + c.size;
      need[k] = (need[k] || 0) + q;
      if (need[k] > (p.sizes[c.size] || 0)) return res.status(409).json({ error: `Stok ${p.name} ukuran ${c.size} tidak cukup (tersisa ${p.sizes[c.size] || 0})` });
      items.push({ name: p.name, size: c.size, qty: q, price: p.price });
    }
    P.forEach(p => SIZES.forEach(sz => { const n = need[p.id + "|" + sz]; if (n) p.sizes[sz] -= n; }));
    normalize(P);
    const cod = o.bayar.includes("COD");
    const order = { id: "RP" + String(Date.now()).slice(-6), date: new Date().toISOString(), email: user.email, ...o, items,
      total: items.reduce((a, i) => a + i.price * i.qty, 0) + SHIP, status: cod ? "baru" : "menunggu" };
    const O = await get("orders", []);
    O.unshift(order);
    await set("products", P);
    await set("orders", O.slice(0, 500));
    res.status(200).json(order);
  } catch (e) { res.status(500).json({ error: "Kesalahan server: " + e.message }); }
};
