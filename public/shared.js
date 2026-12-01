const $ = s => document.querySelector(s);
const rp = n => "Rp" + Number(n || 0).toLocaleString("id-ID");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const SHIP = 15000, SIZES = ["S", "M", "L", "XL"];

const PATH = {
  kaos: "M32 24 L10 38 L17 52 L28 47 L28 112 L72 112 L72 47 L83 52 L90 38 L68 24 Q50 36 32 24Z",
  long: "M32 24 L12 38 L6 104 L19 106 L28 62 L28 114 L72 114 L72 62 L81 106 L94 104 L88 38 L68 24 Q50 36 32 24Z"
};
PATH.sweater = PATH.hoodie = PATH.long;

const slideCount = p => p.photos && p.photos.length ? p.photos.length : 2;   // tanpa foto: gambar depan & belakang
function garment(p, i) {
  i = i || 0;
  if (p.photos && p.photos.length) { const f = p.photos[i % p.photos.length]; return `<img class="pic photo" src="/api/image?id=${p.id}&n=${f.n}&v=${f.v}" alt="">`; }
  const back = i === 1;
  const d = PATH[p.type] || PATH.long, id = "c" + p.id;
  let s = `<svg class="pic" viewBox="0 0 100 128" aria-hidden="true"><path d="M50 14 C50 8 56 8 56 4 C56 0 50 0 50 4" fill="none" stroke="#777" stroke-width="1.6"/><path d="M50 14 L14 32 M50 14 L86 32" stroke="#8a8680" stroke-width="2" stroke-linecap="round"/>`;
  s += `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${esc(p.color)}"/>`;
  if (p.stripe) { s += `<g clip-path="url(#${id})" fill="${esc(p.stripe)}">`; for (let y = 26; y < 118; y += 10) s += `<rect x="0" y="${y}" width="100" height="4"/>`; s += "</g>"; }
  const rib = `<path d="M28 108 H72 V114 H28Z M6 99 L19 101 L19.6 106 L6.6 104Z M94 99 L81 101 L80.4 106 L93.4 104Z" fill="rgba(0,0,0,.12)"/>`;
  const neckF = `<path d="M32 24 Q50 36 68 24 Q50 42 32 24Z" fill="rgba(0,0,0,.14)"/>`, neckB = `<path d="M33 24 Q50 29 67 24 Q50 32 33 24Z" fill="rgba(0,0,0,.16)"/>`;
  if (p.type === "hoodie") s += back
    ? `<path d="M34 24 Q50 20 66 24 Q73 48 50 57 Q27 48 34 24Z" fill="rgba(0,0,0,.14)"/>`
    : `<path d="M32 24 Q50 2 68 24 Q50 40 32 24Z" fill="rgba(0,0,0,.14)"/><path d="M38 90 L62 90 L66 106 L34 106Z" fill="rgba(0,0,0,.1)"/><path d="M45 34 L44 52 M55 34 L56 52" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>`;
  if (p.type === "sweater" || p.type === "long") s += rib + (back ? neckB : neckF);
  if (p.type === "kaos") s += back ? neckB : neckF;
  if (back) s += `<path d="M50 34 L50 112" stroke="rgba(0,0,0,.08)" stroke-width="1"/>`;
  return s + `<path d="${d}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1"/></svg>`;
}

function toast(t) { const e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 2400); }
function modal(h, w) { $("#m").innerHTML = `<div class="sheet ${w || ""}" role="dialog" aria-modal="true">${h}</div>`; $("#m").hidden = false; }
function closeM() { $("#m").hidden = true; }

async function api(path, body) {
  const headers = { "Content-Type": "application/json" };
  try { const pw = sessionStorage.getItem("pw"); if (pw) headers["x-admin-password"] = pw; } catch (e) {}
  try { const tk = localStorage.getItem("tk"); if (tk) headers["Authorization"] = "Bearer " + tk; } catch (e) {}
  const r = await fetch(path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || "Permintaan gagal"), { status: r.status });
  return d;
}

function resizePhoto(file, png, max) {   // kecilkan foto di browser agar ringan (maks 700px, JPEG)
  return new Promise((ok, no) => {
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => {
      const k = Math.min(1, (max || (png ? 900 : 700)) / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      let d = png ? c.toDataURL("image/png") : ""; if (!d || d.length > 550000) d = c.toDataURL("image/jpeg", png ? .9 : .8); if (d.length > 650000) d = c.toDataURL("image/jpeg", .6);
      ok(d);
    };
    im.onerror = () => no(new Error("File bukan gambar"));
    im.src = u;
  });
}
