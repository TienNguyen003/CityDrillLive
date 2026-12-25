/**
 * Lấp ảnh cho TẤT CẢ các mục nội dung còn thiếu của 63 tỉnh.
 *
 * Chiến lược (ưu tiên giảm số request vì Commons giới hạn tần suất):
 *  A. Hỏi vi.wikipedia theo lô 50 mục: ảnh chính của bài viết trùng tên nhãn.
 *     Ảnh chính thường nằm trên Commons dù tên tệp là tiếng Anh.
 *  B. Với nhãn còn lại: tìm Commons `intitle:"<nhãn>"` (chính xác cụm từ),
 *     rồi tìm toàn văn và chỉ nhận nếu mô tả chứa đúng cụm nhãn.
 *  C. Tải ảnh đã nhận, ghi manifest sau mỗi tỉnh (chạy cộng dồn, an toàn khi dừng).
 *
 * Chạy: node scripts/fill-commons-media.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { PROVINCES } from "../packages/province-data/dist/index.js";

const COMMONS = "https://commons.wikimedia.org/w/api.php";
const VIWIKI = "https://vi.wikipedia.org/w/api.php";
const UA = "VietnamLiveGames/1.0 (media seeding; contact: local-operator)";
const DELAY_MS = Number(process.env.DELAY_MS ?? 2500);
const OUT_IMG = path.resolve("apps/web/public/media/provinces");
const OUT_TS = path.resolve("apps/server/src/data/provinceMedia.ts");
const OUT_REPORT = path.resolve("scripts/.cache/fill-media-report.json");
const LIMIT = Number(process.env.LIMIT ?? PROVINCES.length);

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (v) => (v ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const fold = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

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
  try {
    res = await fetch(url, { headers: { "user-agent": UA } });
  } catch (error) {
    if (retries <= 0) throw error;
    console.error(`  · lỗi mạng (${error.cause?.code ?? error.message}) - chờ 20s rồi thử lại`);
    await delay(20_000);
    return getJson(base, params, retries - 1);
  }
  if (res.status === 429) {
    if (retries <= 0) throw new Error("Commons vẫn giới hạn tần suất sau nhiều lần thử");
    const retryAfter = Math.min(120, Number(res.headers.get("retry-after") ?? 40));
    console.error(`  · 429 - chờ ${retryAfter}s`);
    await delay(retryAfter * 1000);
    return getJson(base, params, retries - 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

const normalizeTitle = (t) => t.replace(/_/g, " ").trim().replace(/\s+/g, " ").replace(/^./, (c) => c.toUpperCase());

// ---------------------------------------------------------------------------
// Đọc manifest hiện có
// ---------------------------------------------------------------------------
const marker = "Record<string, ProvinceMediaItem[]> = ";
const existing = (() => {
  if (!fs.existsSync(OUT_TS)) return {};
  const text = fs.readFileSync(OUT_TS, "utf8");
  const start = text.indexOf(marker);
  return start < 0 ? {} : JSON.parse(text.slice(start + marker.length).trim().replace(/;\s*$/, ""));
})();
const usedTitles = new Set();
for (const items of Object.values(existing)) {
  for (const item of items) {
    const title = item.source?.split("/wiki/")[1];
    if (title) usedTitles.add(decodeURIComponent(title).replace(/^File:/, "").replace(/_/g, " "));
  }
}

const manifest = JSON.parse(JSON.stringify(existing));
const report = { generatedAt: new Date().toISOString(), provinces: {} };

const wantedFor = (p) => [
  ...p.landmarks.map((label, i) => ({ label, type: "landmark", index: i })),
  ...p.local_foods.map((label, i) => ({ label, type: "food", index: i })),
  ...p.culture.map((label, i) => ({ label, type: "culture", index: i })),
  ...p.festivals.map((label, i) => ({ label, type: "festival", index: i })),
];

const hasMedia = (provinceId, label) => (manifest[provinceId] ?? []).some((m) => m.label === label);

// Ảnh đã nhận trong lượt này, chờ tải: {province, item, title, thumb, artist, license}
const accepted = [];

// ---------------------------------------------------------------------------
// Pha A: ảnh chính từ vi.wikipedia (theo lô)
// ---------------------------------------------------------------------------
const phaseA = async (p, missing) => {
  const byTitle = new Map();
  for (const item of missing) {
    byTitle.set(normalizeTitle(item.label), item);
    byTitle.set(normalizeTitle(`${item.label}, ${p.name}`), item);
  }
  const titles = [...byTitle.keys()].slice(0, 50);
  if (!titles.length) return;
  const data = await getJson(VIWIKI, {
    titles: titles.join("|"),
    prop: "pageimages",
    piprop: "name",
    pilicense: "any",
    redirects: "1",
  });
  const alias = new Map();
  for (const r of data.query?.redirects ?? []) alias.set(normalizeTitle(r.from), normalizeTitle(r.to));
  for (const n of data.query?.normalized ?? []) alias.set(normalizeTitle(n.from), normalizeTitle(n.to));
  const resolve = (t) => {
    let cur = t;
    for (let i = 0; i < 5 && alias.has(cur); i++) cur = alias.get(cur);
    return cur;
  };
  const found = [];
  for (const page of data.query?.pages ?? []) {
    if (!page.pageimage) continue;
    const target = resolve(normalizeTitle(page.title));
    let item = null;
    for (const [t, it] of byTitle) if (resolve(t) === target) item = it;
    if (!item) continue;
    found.push({ item, file: page.pageimage.replace(/^File:/, "").replace(/^Tập tin:/, "") });
  }
  if (!found.length) return;
  // Tra metadata Commons theo lô.
  const dataC = await getJson(COMMONS, {
    titles: found.map((f) => `File:${f.file}`).join("|"),
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime",
    iiurlwidth: "960",
  });
  const infoByTitle = new Map();
  for (const page of dataC.query?.pages ?? []) {
    const ii = page.imageinfo?.[0];
    if (!ii || !ii.mime?.startsWith("image/") || ii.mime === "image/svg+xml") continue;
    infoByTitle.set(page.title.replace(/^File:/, "").replace(/_/g, " "), {
      thumb: ii.thumburl,
      mime: ii.mime,
      license: strip(ii.extmetadata?.LicenseShortName?.value),
      artist: strip(ii.extmetadata?.Artist?.value).slice(0, 90),
    });
  }
  for (const f of found) {
    const info = infoByTitle.get(f.file.replace(/_/g, " "));
    if (!info || !info.license || /fair use|non-free|all rights reserved/i.test(info.license)) continue;
    if (usedTitles.has(f.file)) continue;
    usedTitles.add(f.file);
    accepted.push({ province: p, item: f.item, title: f.file, ...info, via: "viwiki" });
  }
};

// ---------------------------------------------------------------------------
// Pha B: tìm kiếm Commons theo cụm từ chính xác
// ---------------------------------------------------------------------------
const searchCommons = async (term, mode) => {
  const data = await getJson(COMMONS, {
    generator: "search",
    gsrsearch: `filetype:bitmap ${mode === "intitle" ? `intitle:"${term}"` : `"${term}"`}`,
    gsrnamespace: "6",
    gsrlimit: "6",
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime",
    iiurlwidth: "960",
  });
  return Object.values(data.query?.pages ?? {}).map((page) => {
    const ii = page.imageinfo?.[0] ?? {};
    return {
      title: page.title.replace(/^File:/, ""),
      thumb: ii.thumburl,
      mime: ii.mime,
      license: strip(ii.extmetadata?.LicenseShortName?.value),
      artist: strip(ii.extmetadata?.Artist?.value).slice(0, 90),
      description: strip(ii.extmetadata?.ImageDescription?.value),
    };
  });
};

const phaseB = async (p, item) => {
  for (const mode of ["intitle", "text"]) {
    let results;
    try {
      results = await searchCommons(item.label, mode);
    } catch (e) {
      console.error(`  ! ${item.label}: ${e.message}`);
      continue;
    }
    const best = results.find((r) => {
      if (!r.thumb || !r.mime?.startsWith("image/") || r.mime === "image/svg+xml") return false;
      if (!r.license || /fair use|non-free|all rights reserved/i.test(r.license)) return false;
      if (usedTitles.has(r.title)) return false;
      if (mode === "intitle") return fold(r.title).includes(fold(item.label));
      return fold(r.description).includes(fold(item.label));
    });
    if (best) {
      usedTitles.add(best.title);
      accepted.push({ province: p, item, title: best.title, thumb: best.thumb, mime: best.mime, license: best.license, artist: best.artist, via: mode });
      return true;
    }
  }
  return false;
};

// ---------------------------------------------------------------------------
// Chạy
// ---------------------------------------------------------------------------
const writeManifest = () => {
  const header = `// TỰ SINH bởi scripts/fetch-commons-media.mjs - không sửa tay.
// Nguồn ảnh: Wikimedia Commons. Mỗi mục ghi rõ tác giả và giấy phép.
import type { ProvinceMediaItem } from "@vlg/province-data";

export const PROVINCE_MEDIA: Record<string, ProvinceMediaItem[]> = `;
  fs.writeFileSync(OUT_TS, `${header}${JSON.stringify(manifest, null, 2)};\n`);
};

const downloadAccepted = async () => {
  for (const a of accepted) {
    const ext = a.mime === "image/png" ? ".png" : a.mime === "image/webp" ? ".webp" : ".jpg";
    const dir = path.join(OUT_IMG, a.province.id);
    fs.mkdirSync(dir, { recursive: true });
    let filename = `${a.item.type}-${a.item.index}${ext}`;
    for (let n = 1; fs.existsSync(path.join(dir, filename)); n++) filename = `${a.item.type}-${a.item.index}-${n}${ext}`;
    await delay(500);
    const res = await fetch(a.thumb, { headers: { "user-agent": UA } });
    if (!res.ok) {
      console.error(`  ! tải thất bại ${a.title}: HTTP ${res.status}`);
      continue;
    }
    fs.writeFileSync(path.join(dir, filename), Buffer.from(await res.arrayBuffer()));
    (manifest[a.province.id] ??= []).push({
      label: a.item.label,
      type: a.item.type,
      url: `/media/provinces/${a.province.id}/${filename}`,
      credit: a.artist || "Wikimedia Commons",
      license: a.license,
      source: `https://commons.wikimedia.org/wiki/${encodeURIComponent(`File:${a.title}`)}`,
    });
  }
  accepted.length = 0;
};

const main = async () => {
  const provinces = PROVINCES.slice(0, LIMIT);
  for (const [pi, p] of provinces.entries()) {
    const missing = wantedFor(p).filter((item) => !hasMedia(p.id, item.label));
    if (missing.length) {
      report.provinces[p.id] = { missing: missing.length, before: (manifest[p.id] ?? []).length };
      try {
        await phaseA(p, missing);
        for (const item of missing) {
          if (hasMedia(p.id, item.label)) continue;
          if (accepted.some((a) => a.province.id === p.id && a.item.label === item.label)) continue;
          await phaseB(p, item);
        }
        await downloadAccepted();
      } catch (error) {
        console.error(`  ! ${p.name}: ${error.message} - bỏ qua, chạy tiếp tỉnh sau`);
        accepted.length = 0;
      }
      report.provinces[p.id].after = (manifest[p.id] ?? []).length;
      writeManifest();
      fs.mkdirSync(path.dirname(OUT_REPORT), { recursive: true });
      fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2));
    }
    console.log(`[${pi + 1}/${provinces.length}] ${p.name}: ${(manifest[p.id] ?? []).length} ảnh`);
  }
  const total = Object.values(manifest).reduce((a, b) => a + b.length, 0);
  console.log(`\nTổng ${total} ảnh / ${Object.values(manifest).filter((v) => v.length).length} tỉnh. ${requests} request.`);
};

await main();
