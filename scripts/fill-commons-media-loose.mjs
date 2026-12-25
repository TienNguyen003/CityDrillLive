import fs from "node:fs";
import path from "node:path";
import { PROVINCES } from "../packages/province-data/dist/index.js";

const COMMONS = "https://commons.wikimedia.org/w/api.php";
const UA = "VietnamLiveGames/1.0 (media seeding; contact: local-operator)";
const DELAY_MS = Number(process.env.DELAY_MS ?? 2500);
const OUT_IMG = path.resolve("apps/web/public/media/provinces");
const OUT_TS = path.resolve("apps/server/src/data/provinceMedia.ts");

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (v) => (v ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

let lastRequest = 0;
let requests = 0;
const getJson = async (base, params, retries = 5) => {
  const wait = Math.max(0, DELAY_MS - (Date.now() - lastRequest));
  if (wait) await delay(wait);
  lastRequest = Date.now();
  requests++;
  const url = new URL(base);
  url.search = new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...params }).toString();
  let res;
  try { res = await fetch(url, { headers: { "user-agent": UA } }); }
  catch (error) { if (retries <= 0) throw error; await delay(20000); return getJson(base, params, retries - 1); }
  if (res.status === 429) {
    if (retries <= 0) throw new Error("429");
    const retryAfter = Math.min(120, Number(res.headers.get("retry-after") ?? 40));
    console.error(`  · 429 - chờ ${retryAfter}s`);
    await delay(retryAfter * 1000);
    return getJson(base, params, retries - 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

const marker = "Record<string, ProvinceMediaItem[]> = ";
const text = fs.readFileSync(OUT_TS, "utf8");
const start = text.indexOf(marker);
const manifest = JSON.parse(text.slice(start + marker.length).trim().replace(/;\s*$/, ""));
const usedTitles = new Set();
for (const items of Object.values(manifest)) for (const item of items) { const t=item.source?.split("/wiki/")[1]; if(t) usedTitles.add(decodeURIComponent(t).replace(/^File:/,"").replace(/_/g," ")); }

const hasMedia = (pid, label) => (manifest[pid] ?? []).some((m) => m.label === label);
const wantedFor = (p) => [
  ...p.landmarks.map((label, i) => ({ label, type: "landmark", index: i })),
  ...p.local_foods.map((label, i) => ({ label, type: "food", index: i })),
  ...p.culture.map((label, i) => ({ label, type: "culture", index: i })),
  ...p.festivals.map((label, i) => ({ label, type: "festival", index: i })),
];

const searchCommons = async (term) => {
  const data = await getJson(COMMONS, {
    generator: "search",
    gsrsearch: `filetype:bitmap ${term}`,
    gsrnamespace: "6",
    gsrlimit: "8",
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime",
    iiurlwidth: "960",
  });
  return Object.values(data.query?.pages ?? {}).map((page) => {
    const ii = page.imageinfo?.[0] ?? {};
    return { title: page.title.replace(/^File:/, ""), thumb: ii.thumburl, mime: ii.mime,
      license: strip(ii.extmetadata?.LicenseShortName?.value), artist: strip(ii.extmetadata?.Artist?.value).slice(0,90),
      description: strip(ii.extmetadata?.ImageDescription?.value) };
  });
};

const pick = (results, label, provinceName) => {
  const core = fold(label).split(/\s+/).filter(w=>w.length>=3);
  return results.find((r) => {
    if (!r.thumb || !r.mime?.startsWith("image/") || r.mime === "image/svg+xml") return false;
    if (!r.license || /fair use|non-free|all rights reserved/i.test(r.license)) return false;
    if (usedTitles.has(r.title)) return false;
    const hay = fold(r.title + " " + r.description);
    const hits = core.filter(w => hay.includes(w)).length;
    return hits >= Math.min(2, core.length) && hits >= 1;
  });
};

const writeManifest = () => {
  const header = `// TỰ SINH bởi scripts/fetch-commons-media.mjs - không sửa tay.\n// Nguồn ảnh: Wikimedia Commons. Mỗi mục ghi rõ tác giả và giấy phép.\nimport type { ProvinceMediaItem } from "@vlg/province-data";\n\nexport const PROVINCE_MEDIA: Record<string, ProvinceMediaItem[]> = `;
  fs.writeFileSync(OUT_TS, `${header}${JSON.stringify(manifest, null, 2)};\n`);
};

const downloadOne = async (p, item, found) => {
  const ext = found.mime === "image/png" ? ".png" : found.mime === "image/webp" ? ".webp" : ".jpg";
  const dir = path.join(OUT_IMG, p.id);
  fs.mkdirSync(dir, { recursive: true });
  let filename = `${item.type}-${item.index}${ext}`;
  for (let n = 1; fs.existsSync(path.join(dir, filename)); n++) filename = `${item.type}-${item.index}-${n}${ext}`;
  await delay(400);
  const res = await fetch(found.thumb, { headers: { "user-agent": UA } });
  if (!res.ok) { console.error(`  ! tải thất bại ${found.title}: HTTP ${res.status}`); return false; }
  fs.writeFileSync(path.join(dir, filename), Buffer.from(await res.arrayBuffer()));
  (manifest[p.id] ??= []).push({ label: item.label, type: item.type, url: `/media/provinces/${p.id}/${filename}`, credit: found.artist || "Wikimedia Commons", license: found.license, source: `https://commons.wikimedia.org/wiki/${encodeURIComponent(`File:${found.title}`)}` });
  usedTitles.add(found.title);
  return true;
};

const main = async () => {
  let added = 0;
  for (const [pi,p] of PROVINCES.entries()) {
    const missing = wantedFor(p).filter((it) => !hasMedia(p.id, it.label));
    let local = 0;
    for (const item of missing) {
      const terms = [`"${item.label}" ${p.name}`, `"${item.label}" Vietnam`, item.label];
      let found = null;
      for (const term of terms) {
        try { const results = await searchCommons(term); found = pick(results, item.label, p.name); if (found) break; }
        catch(e) { console.error(`  ! ${item.label}: ${e.message}`); }
      }
      if (found) { const ok = await downloadOne(p,item,found); if(ok) { added++; local++; } }
    }
    if (local>0) { writeManifest(); console.log(`[${pi+1}/63] ${p.name}: +${local} (tổng ${(manifest[p.id]??[]).length})`); }
    else console.log(`[${pi+1}/63] ${p.name}: +0 (tổng ${(manifest[p.id]??[]).length})`);
  }
  writeManifest();
  console.log(`\nĐã thêm ${added} ảnh. Tổng ${Object.values(manifest).reduce((a,b)=>a+b.length,0)}. Requests ${requests}.`);
};
await main();
