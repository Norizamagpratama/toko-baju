const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

async function redis(cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: JSON.stringify(cmd) });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d.result;
}
async function get(key, def) { const v = await redis(["GET", key]); return v ? JSON.parse(v) : def; }
async function set(key, val) { await redis(["SET", key, JSON.stringify(val)]); }
function admin(req) { return !!process.env.ADMIN_PASSWORD && req.headers["x-admin-password"] === process.env.ADMIN_PASSWORD; }

const seed = [
 {id:1,name:"Kaos Heavyweight",type:"kaos",color:"#ede7da",stripe:"",price:149000,stock:24,desc:"Katun tebal 240 gsm, potongan boxy yang jatuh rapi di badan."},
 {id:2,name:"Kaos Garis Breton",type:"long",color:"#eee9df",stripe:"#2b3a55",price:189000,stock:12,desc:"Lengan panjang dengan garis klasik pelaut, katun lembut."},
 {id:3,name:"Sweater Biru Langit",type:"long",color:"#8fa6d6",stripe:"",price:259000,stock:9,desc:"Rajut halus, hangat tapi tidak gerah."},
 {id:4,name:"Sweater Hijau Zaitun",type:"long",color:"#4c5a3a",stripe:"",price:259000,stock:7,desc:"Warna tanah yang mudah dipadukan dengan celana apa pun."},
 {id:5,name:"Crewneck Terakota",type:"sweater",color:"#a5502f",stripe:"",price:279000,stock:10,desc:"Fleece tipis dengan ribbing kuat di leher dan ujung lengan."},
 {id:6,name:"Fleece Hoodie Abu",type:"hoodie",color:"#a3a7ad",stripe:"",price:349000,stock:15,desc:"Hoodie fleece tebal dengan kantong kanguru dan tali serut."},
 {id:7,name:"Garment-Dyed Crew Sage",type:"sweater",color:"#a9b09a",stripe:"",price:299000,stock:6,desc:"Dicelup setelah dijahit, warna jadi unik di tiap potong."},
 {id:8,name:"Hoodie Hitam",type:"hoodie",color:"#1e1e1f",stripe:"",price:369000,stock:18,desc:"Hoodie hitam pekat, kain padat dan tidak mudah pudar."}
];
const SIZES = ["S", "M", "L", "XL"];
// Stok per ukuran: produk lama (hanya "stock") dibagi rata ke S/M/L/XL sekali saja; stock = jumlah semua ukuran
function normalize(P) {
  let changed = false;
  P.forEach(p => {
    if (!p.photos) {   // galeri foto: foto depan/belakang lama dipindah jadi foto 1 dan 2
      p.photos = [];
      if (p.img) p.photos.push({ n: "f", v: p.img });
      if (p.imgBack) p.photos.push({ n: "b", v: p.imgBack });
      delete p.img; delete p.imgBack; changed = true;
    }
    if (!p.sizes) {
      const n = Math.max(0, p.stock | 0), b = Math.floor(n / 4), r = n % 4;
      p.sizes = {}; SIZES.forEach((s, i) => p.sizes[s] = b + (i < r ? 1 : 0)); changed = true;
    }
    const t = SIZES.reduce((a, s) => a + (p.sizes[s] || 0), 0);
    if (p.stock !== t) { p.stock = t; changed = true; }
  });
  return changed;
}
const imgKey = (pid, n) => n === "f" ? "img:" + pid : n === "b" ? "img:" + pid + ":back" : "img:" + pid + ":" + n;
const PAYDEFAULT = { cod: true, qr: 0, methods: [
  { id: 1, type: "bank", name: "BCA", number: "123 456 7890", holder: "Rel Pakaian", active: true },
  { id: 2, type: "bank", name: "Mandiri", number: "098 765 4321", holder: "Rel Pakaian", active: true },
  { id: 3, type: "ewallet", name: "GoPay", number: "0812-0000-1111", holder: "Rel Pakaian", active: true },
  { id: 4, type: "ewallet", name: "OVO", number: "0812-0000-1111", holder: "Rel Pakaian", active: true }] };
async function getPay() {                              // pengaturan pembayaran toko (diisi contoh saat pertama kali)
  let S = await get("pay", null);
  if (!S) { S = JSON.parse(JSON.stringify(PAYDEFAULT)); await set("pay", S); }
  return S;
}
const tokenOf = req => String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
async function userFromReq(req) {                     // pembeli yang sedang masuk (atau null)
  const t = tokenOf(req); if (!t) return null;
  const email = await redis(["GET", "sess:" + t]);
  return email ? await get("user:" + email, null) : null;
}
module.exports = { redis, get, set, admin, seed, SIZES, normalize, tokenOf, userFromReq, imgKey, getPay };
