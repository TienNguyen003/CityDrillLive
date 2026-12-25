import fs from "node:fs";
import path from "node:path";
import { PROVINCES } from "../packages/province-data/dist/index.js";

const UA = "VietnamLiveGames/1.0 (media seeding; contact: local-operator)";
const OUT_IMG = path.resolve("apps/web/public/media/provinces");
const OUT_TS = path.resolve("apps/server/src/data/provinceMedia.ts");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const normTitle = (t) => t.replace(/_/g, " ").trim().replace(/\s+/g, " ").replace(/^./, (c) => c.toUpperCase());
const marker = "Record<string, ProvinceMediaItem[]> = ";
const readManifest = () => { const text = fs.readFileSync(OUT_TS, "utf8"); const start = text.indexOf(marker); return JSON.parse(text.slice(start + marker.length).trim().replace(/;\s*$/, "")); };
const manifest = readManifest();
const used = new Set();
for (const items of Object.values(manifest)) for (const item of items) { if (item.source) used.add(item.source); }

const hasMedia = (pid, label) => (manifest[pid] ?? []).some((m) => m.label === label);
const wantedFor = (p) => [
  ...p.landmarks.map((label, i) => ({ label, type: "landmark", index: i })),
  ...p.local_foods.map((label, i) => ({ label, type: "food", index: i })),
  ...p.culture.map((label, i) => ({ label, type: "culture", index: i })),
  ...p.festivals.map((label, i) => ({ label, type: "festival", index: i })),
];
const writeManifest = () => {
  const header = `// TỰ SINH bởi scripts/fetch-commons-media.mjs - không sửa tay.\n// Nguồn ảnh: Wikimedia Commons / Wikipedia. Mỗi mục ghi rõ tác giả và giấy phép.\nimport type { ProvinceMediaItem } from "@vlg/province-data";\n\nexport const PROVINCE_MEDIA: Record<string, ProvinceMediaItem[]> = `;
  fs.writeFileSync(OUT_TS, `${header}${JSON.stringify(manifest, null, 2)};\n`);
};

const wikiPageImage = async (lang, title) => {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  url.search = new URLSearchParams({ action: "query", format: "json", formatversion: "2", titles: title, prop: "pageimages", piprop: "name|original", pilicense: "any", redirects: "1" }).toString();
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) return null;
  const data = await res.json();
  for (const page of data?.query?.pages ?? []) {
    if (page?.original?.source && page?.pageimage) return { file: page.pageimage.replace(/^File:/, "").replace(/^Tập tin:/, ""), original: page.original.source, pageTitle: page.title };
  }
  return null;
};

const download = async (p, item, found) => {
  const ext = found.original.toLowerCase().includes(".png") ? ".png" : found.original.toLowerCase().includes(".webp") ? ".webp" : ".jpg";
  const dir = path.join(OUT_IMG, p.id); fs.mkdirSync(dir, { recursive: true });
  let filename = `${item.type}-${item.index}${ext}`;
  for (let n = 1; fs.existsSync(path.join(dir, filename)); n++) filename = `${item.type}-${item.index}-${n}${ext}`;
  try {
    const imgRes = await fetch(found.original, { headers: { "user-agent": UA } });
    if (!imgRes.ok) return false;
    const buf = Buffer.from(await imgRes.arrayBuffer());
    if (buf.length < 5000) return false;
    fs.writeFileSync(path.join(dir, filename), buf);
    const source = `https://commons.wikimedia.org/wiki/${encodeURIComponent("File:" + found.file.replace(/ /g, "_"))}`;
    (manifest[p.id] ??= []).push({ label: item.label, type: item.type, url: `/media/provinces/${p.id}/${filename}`, credit: "Wikimedia Commons", license: "CC BY-SA (xem nguồn)", source });
    used.add(source);
    return true;
  } catch { return false; }
};

const only = new Set((process.env.ONLY || "").split(",").map((s) => s.trim()).filter(Boolean));
const list = only.size ? PROVINCES.filter((p) => only.has(p.id)) : PROVINCES;
let added = 0;
for (const [pi, p] of list.entries()) {
  const missing = wantedFor(p).filter((it) => !hasMedia(p.id, it.label));
  let local = 0;
  for (const item of missing) {
    let found = null;
    for (const [lang, q] of [["vi", normTitle(item.label)], ["vi", normTitle(`${item.label} (${p.name})`)], ["en", item.label], ["vi", normTitle(item.label.split("(")[0].trim())]]) {
      try {
        const r = await wikiPageImage(lang, q);
        if (r) {
          const source = `https://commons.wikimedia.org/wiki/${encodeURIComponent("File:" + r.file.replace(/ /g, "_"))}`;
          if (used.has(source)) continue;
          found = r; break;
        }
      } catch {}
      await delay(1200);
    }
    if (found) { const ok = await download(p, item, found); if (ok) { added++; local++; console.log(`  + ${p.name}: ${item.label}`); } }
    await delay(800);
  }
  if (local > 0) { writeManifest(); console.log(`[${pi + 1}/${list.length}] ${p.name}: +${local} (tổng ${(manifest[p.id] ?? []).length})`); }
  else console.log(`[${pi + 1}/${list.length}] ${p.name}: +0 (tổng ${(manifest[p.id] ?? []).length})`);
}
writeManifest();
console.log(`\nĐã thêm ${added} ảnh. Tổng ${Object.values(manifest).reduce((a, b) => a + b.length, 0)}.`);
