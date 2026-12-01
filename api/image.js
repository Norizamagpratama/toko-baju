const { redis, imgKey } = require("./_lib");

module.exports = async (req, res) => {
  try {
    const id = String(req.query.id || "").replace(/\D/g, ""), n = String(req.query.n || "f").replace(/[^a-z0-9]/gi, "");
    const v = id && await redis(["GET", imgKey(id, n)]);
    if (!v) return res.status(404).end();
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable"); // URL berubah lewat ?v= saat foto diganti
    res.status(200).send(Buffer.from(v.split(",")[1], "base64"));
  } catch (e) { res.status(500).end(); }
};
