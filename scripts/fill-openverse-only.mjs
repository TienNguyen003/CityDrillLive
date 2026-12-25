import fs from "node:fs";
import path from "node:path";
import { PROVINCES } from "../packages/province-data/dist/index.js";

const OPENVERSE = "https://api.openverse.org/v1/images/";
const UA = "VietnamLiveGames/1.0 (media seeding; contact: local-operator)";
const OPENVERSE_API_KEY = process.env.OPENVERSE_API_KEY || "";
const DELAY_MS = 1200;
const OUT_IMG = path.resolve("apps/web/public/media/provinces");
const OUT_TS = path.resolve("apps/server/src/data/provinceMedia.ts");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const marker = "Record<string, ProvinceMediaItem[]> = ";
const text = fs.readFileSync(OUT_TS, "utf8");
const start = text.indexOf(marker);
const manifest = JSON.parse(text.slice(start + marker.length).trim().replace(/;\s*$/, ""));
const used = new Set();
for (const items of Object.values(manifest)) for (const item of items) { used.add(item.source || ""); used.add(item.url || ""); }
const hasMedia = (pid, label) => (manifest[pid] ?? []).some((m) => m.label === label);
const wantedFor = (p) => [
  ...p.landmarks.map((label, i) => ({ label, type: "landmark", index: i })),
  ...p.local_foods.map((label, i) => ({ label, type: "food", index: i })),
  ...p.culture.map((label, i) => ({ label, type: "culture", index: i })),
  ...p.festivals.map((label, i) => ({ label, type: "festival", index: i })),
];
const writeManifest = () => {
  const header = `// TỰ SINH bởi scripts/fetch-commons-media.mjs - không sửa tay.\n// Nguồn ảnh: Wikimedia Commons / Openverse. Mỗi mục ghi rõ tác giả và giấy phép.\nimport type { ProvinceMediaItem } from "@vlg/province-data";\n\nexport const PROVINCE_MEDIA: Record<string, ProvinceMediaItem[]> = `;
  fs.writeFileSync(OUT_TS, `${header}${JSON.stringify(manifest, null, 2)};\n`);
};
const pick = (results, label) => {
  const words = fold(label).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
  const main = words.find((w) => !["mon", "banh", "nui", "song", "den", "chua", "hoi", "lang", "cho", "khu", "dia", "dao", "nha", "vuon", "bien", "dong", "thac", "cau", "gao", "com", "bun", "pho", "che", "mam", "tom", "qua", "hon", "cap", "rach", "cua", "hai", "dong", "bac", "nam", "tay"].includes(w)) || words[0];
  return results.find((r) => {
    if (!r.thumb || !r.source) return false;
    if (used.has(r.source)) return false;
    const hay = fold((r.title || "") + " " + (r.description || ""));
    if (!main) return true;
    if (hay.includes(fold(label))) return true;
    return hay.includes(main);
  });
};
const search = async (q) => {
  await delay(DELAY_MS);
  const url = new URL(OPENVERSE);
  url.search = new URLSearchParams({ q, license: "cc0,by,by-sa,pdm", page_size: "10" }).toString();
  const headers = { "user-agent": UA };
  if (OPENVERSE_API_KEY) headers["Authorization"] = `Bearer ${OPENVERSE_API_KEY}`;
  const res = await fetch(url, { headers });
  if (!res.ok) return [];
  const data = await res.json();
  return (data?.results || []).map((r) => ({
    title: r.title || q,
    thumb: r.thumbnail || r.url,
    mime: (r.thumbnail || "").includes(".png") ? "image/png" : "image/jpeg",
    license: ((r.license || "").toUpperCase() + (r.license_version ? ` ${r.license_version}` : "")).trim(),
    artist: (r.creator || "Openverse").slice(0, 90),
    source: r.foreign_landing_url || r.url,
    description: r.title || "",
  }));
};
const download = async (p, item, found) => {
  const ext = found.mime === "image/png" ? ".png" : ".jpg";
  const dir = path.join(OUT_IMG, p.id);
  fs.mkdirSync(dir, { recursive: true });
  let filename = `${item.type}-${item.index}${ext}`;
  for (let n = 1; fs.existsSync(path.join(dir, filename)); n++) filename = `${item.type}-${item.index}-${n}${ext}`;
  try {
    const res = await fetch(found.thumb, { headers: { "user-agent": UA } });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 5000) return false;
    fs.writeFileSync(path.join(dir, filename), buf);
    (manifest[p.id] ??= []).push({ label: item.label, type: item.type, url: `/media/provinces/${p.id}/${filename}`, credit: found.artist || "Openverse", license: found.license || "CC", source: found.source });
    used.add(found.source);
    return true;
  } catch {
    return false;
  }
};

const only = new Set((process.env.ONLY || "").split(",").map((s) => s.trim()).filter(Boolean));
const list = only.size ? PROVINCES.filter((p) => only.has(p.id)) : PROVINCES;
let added = 0;
for (const [pi, p] of list.entries()) {
  const missing = wantedFor(p).filter((it) => !hasMedia(p.id, it.label));
  let local = 0;
  for (const item of missing) {
    let found = null;
    for (const term of [`${item.label} Vietnam`, `${item.label} ${p.name} Vietnam`, item.label]) {
      try { found = pick(await search(term), item.label); if (found) break; } catch {}
    }
    if (found) { const ok = await download(p, item, found); if (ok) { added++; local++; } }
  }
  if (local > 0) { writeManifest(); console.log(`[${pi + 1}/${list.length}] ${p.name}: +${local} (tổng ${(manifest[p.id] ?? []).length})`); }
  else console.log(`[${pi + 1}/${list.length}] ${p.name}: +0 (tổng ${(manifest[p.id] ?? []).length})`);
}
writeManifest();
console.log(`\nĐã thêm ${added} ảnh. Tổng ${Object.values(manifest).reduce((a, b) => a + b.length, 0)}.`);
