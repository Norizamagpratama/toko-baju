const { redis, imgKey } = require("./_lib");

module.exports = async (req, res) => {
  try {
    const id = String(req.query.id || "").replace(/\D/g, ""), n = String(req.query.n || "f").replace(/[^a-z0-9]/gi, "");
    const proof = String(req.query.proof || "").replace(/[^a-f0-9]/g, "");   // bukti pembayaran: alamat acak, tidak bisa ditebak
    const key = req.query.qr ? "qr:store" : proof ? "proof:" + proof : id ? imgKey(id, n) : null;
    const v = key && await redis(["GET", key]);
    const m = v && /^data:(image\/(?:png|jpeg));base64,/.exec(v);
    if (!m) return res.status(404).end();
    res.setHeader("Content-Type", m[1]);
    res.setHeader("Cache-Control", proof ? "private, max-age=86400" : "public, max-age=31536000, immutable");
    res.status(200).send(Buffer.from(v.slice(m[0].length), "base64"));
  } catch (e) { res.status(500).end(); }
};
