/**
 * Tải ảnh minh hoạ cho địa danh / món ăn của 63 tỉnh từ Wikimedia Commons.
 *
 * Chiến lược:
 *  - Món ăn: ưu tiên category của Commons (vd Category:Phở) -> đúng chủ thể.
 *  - Địa danh: tìm theo văn bản, lọc tiêu đề chặt (đúng dấu, từ khoá liền nhau,
 *    không nhắc tỉnh khác, không phải ảnh ở thành phố nước ngoài).
 *  - Tôn trọng giới hạn tần suất của Wikimedia (chờ + thử lại khi bị 429).
 *
 * Chạy: node scripts/fetch-commons-media.mjs [--dry] [--limit N] [--per-province N]
 * Yêu cầu: đã build @vlg/province-data (npm run build:packages).
 *
 * Kết quả:
 *  - Ảnh: apps/web/public/media/provinces/<tỉnh>/<loại>-<n>.<ext>
 *  - Manifest: apps/server/src/data/provinceMedia.ts (kèm tác giả / giấy phép)
 *  - Báo cáo: scripts/.cache/province-media-report.json
 */
import fs from "node:fs";
import path from "node:path";
import { PROVINCES } from "../packages/province-data/dist/index.js";

const API = "https://commons.wikimedia.org/w/api.php";
const UA = "VietnamLiveGames/1.0 (media seeding; contact: local-operator)";
const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : fallback;
};
const LIMIT_PROVINCES = argValue("--limit", PROVINCES.length);
const PER_PROVINCE = argValue("--per-province", 6);
const MIN_SCORE = argValue("--min-score", 3);
const BASE_DELAY_MS = argValue("--delay", 3200);
const OUT_IMG = path.resolve("apps/web/public/media/provinces");
const OUT_TS = path.resolve("apps/server/src/data/provinceMedia.ts");
const OUT_REPORT = path.resolve("scripts/.cache/province-media-report.json");

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

/** Giữ dấu tiếng Việt - cần thiết để phân biệt "phở" và "phố". */
const tokenize = (s) =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
const fold = (s) => norm(s);
const hasMarks = (s) => fold(s) !== s.toLowerCase();

/**
 * So khớp token có ý thức về dấu: từ khoá có dấu chỉ chấp nhận tiêu đề trùng dấu
 * hoặc không dấu; từ khoá không dấu chấp nhận mọi biến thể.
 */
const tokenEq = (termTok, titleTok) => {
  if (termTok === titleTok) return true;
  if (fold(termTok) !== fold(titleTok)) return false;
  if (!hasMarks(termTok)) return true;
  return !hasMarks(titleTok);
};

const containsSequence = (titleToks, seq) => {
  if (!seq.length) return false;
  for (let i = 0; i + seq.length <= titleToks.length; i++) {
    let ok = true;
    for (let j = 0; j < seq.length; j++) {
      if (!tokenEq(seq[j], titleToks[i + j])) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
};

const stripProvince = (label, province) => {
  let out = label;
  const names = [province.name, ...province.aliases].filter((n) => n.length >= 2);
  for (const name of names) {
    const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    if (re.test(out)) out = out.replace(re, " ").replace(/\s+/g, " ").trim();
  }
  return out || label;
};

const acceptableLicense = (license) =>
  !!license && !/fair use|non-free|all rights reserved/i.test(license);

const FOREIGN_CITY =
  /paris|london|tokyo|seoul|bangkok|new york|berlin|moscow|beijing|taipei|osaka|kyoto|singapore|sydney|california|montparnasse|washington|houston|melbourne|toronto/;

const otherProvinceMentioned = (titleToks, province) =>
  PROVINCES.some(
    (p) =>
      p.id !== province.id &&
      [p.name, ...p.aliases].some((name) => {
        const toks = tokenize(name);
        return toks.length >= 2 ? containsSequence(titleToks, toks) : titleToks.some((t) => tokenEq(toks[0], t));
      }),
  );

const scoreCandidate = (candidate, term, province) => {
  const cleanTitle = candidate.title.replace(/^File:/, "").replace(/\.[a-z]+$/, "");
  const titleToks = tokenize(cleanTitle);
  if (otherProvinceMentioned(titleToks, province)) return -1;
  const core = stripProvince(term, province);
  const coreTokens = tokenize(core);
  if (!coreTokens.length) return -1;
  const primary = coreTokens.find((t) => t.length >= 3) ?? coreTokens[0];
  if (!titleToks.some((t) => tokenEq(primary, t))) return -1;
  const sequenceOk =
    coreTokens.length >= 2 ? containsSequence(titleToks, coreTokens) : titleToks.some((t) => tokenEq(coreTokens[0], t));
  if (!sequenceOk) return -1;
  let score = 3;
  for (const t of coreTokens) if (titleToks.some((tt) => tokenEq(t, tt))) score += 2;
  const provinceToks = tokenize(province.name);
  if (provinceToks.length && provinceToks.every((t) => titleToks.some((tt) => tokenEq(t, tt)))) score += 2;
  if (titleToks.some((t) => t === "vietnam" || t === "viet")) score += 2;
  if (candidate.description && tokenize(candidate.description).some((t) => tokenEq(primary, t))) score += 1;
  score -= Math.max(0, titleToks.length - 9) * 0.5;
  const folded = norm(cleanTitle);
  // Chỉ phạt tiêu đề dạng địa chỉ ("Số 87 Lê Hồng Phong..."), không phạt ngày tháng.
  if (/^so \d/.test(folded.trim()) || /\d+ (pho|street|duong|ward|phuong|ngo)\b/.test(folded)) score -= 5;
  if (/street|hotel|restaurant|address/.test(folded)) score -= 1;
  if (FOREIGN_CITY.test(folded) && !titleToks.some((t) => t === "vietnam" || t === "viet")) return -1;
  return score;
};

// ---------------------------------------------------------------------------
// Gọi API có tôn trọng rate limit
// ---------------------------------------------------------------------------

let lastRequest = 0;
let requests = 0;

const apiRequest = async (params, retries = 4) => {
  const wait = Math.max(0, BASE_DELAY_MS - (Date.now() - lastRequest));
  if (wait) await delay(wait);
  lastRequest = Date.now();
  requests++;
  const url = new URL(API);
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime",
    iiurlwidth: "960",
    ...params,
  }).toString();
  const res = await fetch(url, { headers: { "user-agent": UA } });
  const text = await res.text();
  if (res.status === 429 || /too many requests/i.test(text)) {
    if (retries <= 0) throw new Error("Wikimedia vẫn giới hạn tần suất sau nhiều lần thử");
    const retryAfter = Math.min(90, Number(res.headers.get("retry-after") ?? 20));
    console.error(`  · Commons giới hạn tần suất - chờ ${retryAfter}s`);
    await delay(retryAfter * 1000);
    return apiRequest(params, retries - 1);
  }
  if (!res.ok) throw new Error(`Commons HTTP ${res.status}`);
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    if (retries > 0) {
      console.error("  · Phản hồi không phải JSON - chờ 20s rồi thử lại");
      await delay(20_000);
      return apiRequest(params, retries - 1);
    }
    throw new Error("Phản hồi Commons không hợp lệ");
  }
  return Object.values(data.query?.pages ?? {}).map((p) => {
    const info = p.imageinfo?.[0] ?? {};
    const meta = info.extmetadata ?? {};
    const strip = (v) => (v ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    return {
      title: p.title,
      mime: info.mime,
      thumb: info.thumburl,
      license: strip(meta.LicenseShortName?.value),
      artist: strip(meta.Artist?.value).slice(0, 90),
      description: strip(meta.ImageDescription?.value).slice(0, 200),
    };
  });
};

const searchFiles = (term) =>
  apiRequest({
    generator: "search",
    gsrsearch: `filetype:bitmap ${term}`,
    gsrnamespace: "6",
    gsrlimit: "8",
  });

const categoryFiles = (category) =>
  apiRequest({
    generator: "categorymembers",
    gcmtitle: `Category:${category}`,
    gcmtype: "file",
    gcmlimit: "24",
  });

const usedTitles = new Set();

/** Đọc manifest hiện có để chạy cộng dồn - không bao giờ xoá ảnh của tỉnh khác. */
const readExistingManifest = () => {
  if (!fs.existsSync(OUT_TS)) return {};
  const text = fs.readFileSync(OUT_TS, "utf8");
  const marker = "Record<string, ProvinceMediaItem[]> = ";
  const start = text.indexOf(marker);
  if (start < 0) return {};
  try {
    return JSON.parse(text.slice(start + marker.length).trim().replace(/;\s*$/, ""));
  } catch {
    console.error("  ! Không đọc được manifest cũ - bắt đầu lại từ đầu");
    return {};
  }
};

const existingManifest = readExistingManifest();
for (const items of Object.values(existingManifest)) {
  for (const item of items) {
    const title = item.source?.split("/wiki/")[1];
    if (title) usedTitles.add(decodeURIComponent(title));
  }
}

const queryVariants = (label, province) => {
  const variants = new Set();
  const add = (s) => {
    const v = s.replace(/\s+/g, " ").trim();
    if (v.length >= 3) variants.add(v);
  };
  const parts = (s) => s.split(/&|\/|,| - | -|\(|\)|·|\+/).map((p) => p.trim()).filter(Boolean);
  for (const part of parts(label)) add(part);
  add(label);
  const stripped = stripProvince(label, province);
  for (const part of parts(stripped)) add(part);
  add(stripped);
  if (province.local_foods.includes(label)) {
    add(`${stripped} Việt Nam`);
    add(`${stripped} Vietnamese food`);
  }
  return [...variants];
};

const categoryVariants = (label, province) => {
  // Chỉ dùng category trùng đúng tên món/địa danh; category rút gọn dễ lấy sai món.
  const core = stripProvince(label, province);
  return core.length >= 3 ? [core] : [];
};

const bestOf = (candidates, term, province) =>
  candidates
    .filter((r) => r.thumb && r.mime?.startsWith("image/") && acceptableLicense(r.license) && !usedTitles.has(r.title))
    .map((r) => ({ ...r, score: scoreCandidate(r, term, province) }))
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)[0];

const findImage = async (label, province) => {
  // 1) Category (chủ yếu cho món ăn) - chính xác nhất.
  for (const category of categoryVariants(label, province)) {
    try {
      const best = bestOf(await categoryFiles(category), category, province);
      if (best) {
        usedTitles.add(best.title);
        return { ...best, query: `Category:${category}` };
      }
    } catch (error) {
      console.error(`  ! ${label}: ${error.message}`);
    }
  }
  // 2) Tìm kiếm văn bản.
  for (const term of queryVariants(label, province)) {
    try {
      const best = bestOf(await searchFiles(term), term, province);
      if (best) {
        usedTitles.add(best.title);
        return { ...best, query: term };
      }
    } catch (error) {
      console.error(`  ! ${label}: ${error.message}`);
    }
  }
  return null;
};

const extFor = (mime) => (mime === "image/png" ? ".png" : mime === "image/webp" ? ".webp" : ".jpg");

const manifestHeader = `// TỰ SINH bởi scripts/fetch-commons-media.mjs - không sửa tay.
// Nguồn ảnh: Wikimedia Commons. Mỗi mục ghi rõ tác giả và giấy phép.
import type { ProvinceMediaItem } from "@vlg/province-data";

export const PROVINCE_MEDIA: Record<string, ProvinceMediaItem[]> = `;

const writeManifest = (manifest) => {
  fs.mkdirSync(path.dirname(OUT_TS), { recursive: true });
  fs.writeFileSync(OUT_TS, `${manifestHeader}${JSON.stringify(manifest, null, 2)};\n`);
};

const main = async () => {
  const provinces = PROVINCES.slice(0, LIMIT_PROVINCES);
  const manifest = JSON.parse(JSON.stringify(existingManifest));
  const report = { generatedAt: new Date().toISOString(), dry: DRY, minScore: MIN_SCORE, provinces: {} };
  let downloaded = 0;
  let attempted = 0;

  for (const [pi, province] of provinces.entries()) {
    const wanted = [
      ...province.landmarks.slice(0, 2).map((label) => ({ label, type: "landmark" })),
      ...province.local_foods.slice(0, 2).map((label) => ({ label, type: "food" })),
      ...province.culture.slice(0, 1).map((label) => ({ label, type: "culture" })),
      ...province.festivals.slice(0, 1).map((label) => ({ label, type: "festival" })),
    ].slice(0, PER_PROVINCE);

    const existing = manifest[province.id] ?? [];
    const rows = [];
    for (const [ii, item] of wanted.entries()) {
      const already = existing.find(
        (m) => m.label === item.label && m.type === item.type && (!m.url.startsWith("/media/") || fs.existsSync(path.join("apps/web/public", m.url))),
      );
      if (already) {
        rows.push({ ...item, matched: { ...already, title: "đã có", query: "existing", score: 0 } });
        continue;
      }
      attempted++;
      const found = await findImage(item.label, province);
      if (!found) {
        rows.push({ ...item, matched: null });
        continue;
      }
      const entry = {
        label: item.label,
        type: item.type,
        url: "",
        credit: found.artist || "Wikimedia Commons",
        license: found.license,
        source: `https://commons.wikimedia.org/wiki/${encodeURIComponent(found.title)}`,
        title: found.title,
        query: found.query,
        score: found.score,
      };
      if (!DRY) {
        const dir = path.join(OUT_IMG, province.id);
        fs.mkdirSync(dir, { recursive: true });
        const ext = extFor(found.mime);
        let filename = `${item.type}-${ii}${ext}`;
        for (let n = 1; fs.existsSync(path.join(dir, filename)); n++) {
          filename = `${item.type}-${ii}-${n}${ext}`;
        }
        await delay(400);
        const res = await fetch(found.thumb, { headers: { "user-agent": UA } });
        if (!res.ok) throw new Error(`Tải ảnh thất bại ${found.thumb}: HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(path.join(dir, filename), buf);
        entry.url = `/media/provinces/${province.id}/${filename}`;
        entry.bytes = buf.length;
        downloaded++;
      }
      rows.push({ ...item, matched: entry });
    }
    report.provinces[province.id] = rows;
    manifest[province.id] = [
      ...existing,
      ...rows
        .filter((r) => r.matched && r.matched.query !== "existing")
        .map((r) => ({
          label: r.matched.label,
          type: r.matched.type,
          url: r.matched.url,
          credit: r.matched.credit,
          license: r.matched.license,
          source: r.matched.source,
        })),
    ];

    const summary = rows.map((r) => `${r.label} => ${r.matched ? r.matched.title.replace("File:", "") : "—"}`);
    console.log(`[${pi + 1}/${provinces.length}] ${province.name}: ${summary.join(" | ")}`);

    if (!DRY) {
      writeManifest(manifest);
      fs.mkdirSync(path.dirname(OUT_REPORT), { recursive: true });
      fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2));
    }
  }

  const total = Object.values(manifest).reduce((a, b) => a + b.length, 0);
  console.log(`\nKhớp ${total} ảnh (${attempted} mục được thử, ${requests} request). DRY=${DRY}.`);
  if (DRY) {
    fs.mkdirSync(path.dirname(OUT_REPORT), { recursive: true });
    fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2));
    console.log(`Báo cáo: ${OUT_REPORT}`);
    return;
  }
  writeManifest(manifest);
  fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2));
  console.log(`Đã tải ${downloaded} ảnh. Manifest: ${OUT_TS}`);
};

await main();
