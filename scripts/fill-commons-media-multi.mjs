import fs from "node:fs";
import path from "node:path";
import { PROVINCES } from "../packages/province-data/dist/index.js";

const COMMONS = "https://commons.wikimedia.org/w/api.php";
const VIWIKI = "https://vi.wikipedia.org/w/api.php";
const ENWIKI = "https://en.wikipedia.org/w/api.php";
const OPENVERSE = "https://api.openverse.org/v1/images/";
const WIKIDATA = "https://www.wikidata.org/w/api.php";
const LOC = "https://www.loc.gov/photos/";
const UA = "VietnamLiveGames/1.0 (media seeding; contact: local-operator)";
const DELAY_MS = Number(process.env.DELAY_MS ?? 8000);
const OUT_IMG = path.resolve("apps/web/public/media/provinces");
const OUT_TS = path.resolve("apps/server/src/data/provinceMedia.ts");

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (v) => (v ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const normTitle = (t) => t.replace(/_/g, " ").trim().replace(/\s+/g, " ").replace(/^./, (c) => c.toUpperCase());

let lastRequest = 0, requests = 0;
const getJson = async (base, params, retries = 4) => {
  const wait = Math.max(0, DELAY_MS - (Date.now() - lastRequest));
  if (wait) await delay(wait);
  lastRequest = Date.now(); requests++;
  const url = new URL(base);
  url.search = new URLSearchParams(params).toString();
  let res;
  try { res = await fetch(url, { headers: { "user-agent": UA } }); }
  catch (error) { if (retries <= 0) throw error; await delay(15000); return getJson(base, params, retries - 1); }
  if (res.status === 429) { if (retries <= 0) return null; const ra=Math.max(30, Math.min(120, Number(res.headers.get("retry-after") ?? 60))); console.error(`  · 429 - chờ ${ra}s`); await delay(ra*1000); return getJson(base, params, retries-1); }
  if (!res.ok) return null;
  try { return await res.json(); } catch { return null; }
};
const commonsGet = (params) => getJson(COMMONS, { action: "query", format: "json", formatversion: "2", ...params });
const viwikiGet = (params) => getJson(VIWIKI, { action: "query", format: "json", formatversion: "2", ...params });
const enwikiGet = (params) => getJson(ENWIKI, { action: "query", format: "json", formatversion: "2", ...params });

const marker = "Record<string, ProvinceMediaItem[]> = ";
const readManifest = () => { const text=fs.readFileSync(OUT_TS,"utf8"); const start=text.indexOf(marker); return JSON.parse(text.slice(start+marker.length).trim().replace(/;\s*$/,"")); };
let manifest = readManifest();
const usedTitles = new Set();
for (const items of Object.values(manifest)) for (const item of items) { const t=item.source?.split("/wiki/")[1]; if(t) usedTitles.add(decodeURIComponent(t).replace(/^File:/,"").replace(/_/g," ")); const s=item.source||""; if(s) usedTitles.add("src:"+s); }

const hasMedia = (pid, label) => (manifest[pid] ?? []).some((m) => m.label === label);
const wantedFor = (p) => [
  ...p.landmarks.map((label, i) => ({ label, type: "landmark", index: i })),
  ...p.local_foods.map((label, i) => ({ label, type: "food", index: i })),
  ...p.culture.map((label, i) => ({ label, type: "culture", index: i })),
  ...p.festivals.map((label, i) => ({ label, type: "festival", index: i })),
];

const getCommonsInfo = async (titles) => {
  if (!titles.length) return new Map();
  const data = await commonsGet({ titles: titles.map(t=>`File:${t}`).join("|"), prop: "imageinfo", iiprop: "url|extmetadata|mime", iiurlwidth: "960" });
  const out = new Map();
  for (const page of data?.query?.pages ?? []) {
    const ii = page.imageinfo?.[0]; if (!ii || !ii.mime?.startsWith("image/") || ii.mime==="image/svg+xml") continue;
    const license = strip(ii.extmetadata?.LicenseShortName?.value);
    if (!license || /fair use|non-free|all rights reserved/i.test(license)) continue;
    out.set(page.title.replace(/^File:/,"").replace(/_/g," "), { thumb: ii.thumburl, mime: ii.mime, license, artist: strip(ii.extmetadata?.Artist?.value).slice(0,90), source:`https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g,'_'))}` , title: page.title.replace(/^File:/,"") });
  }
  return out;
};
const viwikiImage = async (title) => {
  const data = await viwikiGet({ titles: title, prop: "pageimages", piprop: "name", pilicense: "any", redirects: "1" });
  for (const page of data?.query?.pages ?? []) { if (page.pageimage) return page.pageimage.replace(/^File:/,"").replace(/^Tập tin:/,""); }
  return null;
};
const enwikiImage = async (title) => {
  const data = await enwikiGet({ titles: title, prop: "pageimages", piprop: "name", pilicense: "any", redirects: "1" });
  for (const page of data?.query?.pages ?? []) { if (page.pageimage) return page.pageimage.replace(/^File:/,""); }
  return null;
};
const wikiMediaList = async (lang, title) => {
  try {
    const url = `https://${lang}.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(title.replace(/ /g,'_'))}`;
    const res = await fetch(url, { headers: { "user-agent": UA } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.items || []).filter(x=>x.type==='image' && x.title).map(x=>x.title.replace(/^File:/,'').replace(/^Tập_tin:/,'').replace(/_/g,' ')).slice(0,8);
  } catch { return []; }
};
const wikidataImage = async (term) => {
  try {
    const search = await getJson(WIKIDATA, { action:'wbsearchentities', search: term, language:'vi', uselang:'vi', format:'json', limit:'3', origin:'*' });
    const ids = (search?.search || []).map(x=>x.id).filter(Boolean);
    if (!ids.length) return null;
    const data = await getJson(WIKIDATA, { action:'wbgetentities', ids: ids.join('|'), props:'claims', format:'json', origin:'*' });
    for (const id of ids) {
      const claim = data?.entities?.[id]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      if (claim) return String(claim).replace(/ /g,' ');
    }
  } catch {}
  return null;
};
const searchCommons = async (term) => {
  const data = await commonsGet({ generator:"search", gsrsearch:`filetype:bitmap ${term}`, gsrnamespace:"6", gsrlimit:"10", prop:"imageinfo", iiprop:"url|extmetadata|mime", iiurlwidth:"960" });
  return Object.values(data?.query?.pages ?? {}).map((page) => { const ii=page.imageinfo?.[0]??{}; return { title: page.title.replace(/^File:/,""), thumb: ii.thumburl, mime: ii.mime, license: strip(ii.extmetadata?.LicenseShortName?.value), artist: strip(ii.extmetadata?.Artist?.value).slice(0,90), description: strip(ii.extmetadata?.ImageDescription?.value), source:`https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g,'_'))}` }; });
};
const commonsCategory = async (category) => {
  const data = await commonsGet({ generator:"categorymembers", gcmtitle:`Category:${category}`, gcmtype:"file", gcmlimit:"12", prop:"imageinfo", iiprop:"url|extmetadata|mime", iiurlwidth:"960" });
  return Object.values(data?.query?.pages ?? {}).map((page) => { const ii=page.imageinfo?.[0]??{}; return { title: page.title.replace(/^File:/,""), thumb: ii.thumburl, mime: ii.mime, license: strip(ii.extmetadata?.LicenseShortName?.value), artist: strip(ii.extmetadata?.Artist?.value).slice(0,90), description: strip(ii.extmetadata?.ImageDescription?.value), source:`https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g,'_'))}` }; });
};
const searchOpenverse = async (q) => {
  const data = await getJson(OPENVERSE, { q, license:"cc0,by,by-sa,pdm", page_size:"10" });
  return (data?.results ?? []).map(r => ({ title: r.title || q, thumb: r.thumbnail || r.url, url: r.url, mime: r.thumbnail?.endsWith('.png')?'image/png':'image/jpeg', license: (r.license||'').toUpperCase() + (r.license_version?` ${r.license_version}`:''), artist: (r.creator || r.creator_url || 'Openverse').slice(0,90), source: r.foreign_landing_url || r.url, description: r.title || '' }));
};
const searchLOC = async (q) => {
  const data = await getJson(LOC, { q: `${q} Vietnam`, fo:'json', at:'results', c:'8' });
  return (data?.results || []).map(r => {
    const imgArr = Array.isArray(r.image_url) ? r.image_url : (r.image_url ? [r.image_url] : []);
    const thumb = imgArr.length ? imgArr[imgArr.length-1] : null;
    const rights = ((r.rights_information || r.rights || '') + '').toLowerCase();
    const ok = rights.includes('public domain') || rights.includes('no known restrictions') || rights.includes('no copyright restriction');
    if (!thumb || !ok) return null;
    return { title: (r.title||q).toString().slice(0,120), thumb, mime:'image/jpeg', license: 'Public domain (LOC)', artist: ((r.creator|| (r.contributors||[])[0] || 'Library of Congress')+'').slice(0,90), source: r.url || r.id || 'https://www.loc.gov/', description: ((r.description||[]).join(' ')+'').slice(0,200) };
  }).filter(Boolean);
};

const pick = (results, label) => {
  const words = fold(label).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>=3);
  const main = words.find(w=>!['mon','banh','nui','song','den','chua','hoi','lang','cho','khu','dia','dao','nha','vuon','bien','dong','thac','cau','gao','com','bun','pho','che','mam','tom','gao','hat','qua','hon','cap','rach','cua'].includes(w)) || words[0];
  return results.find((r) => {
    if (!r.thumb || !r.license) return false;
    if (/fair use|non-free|all rights reserved/i.test(r.license)) return false;
    if (usedTitles.has(r.title) || usedTitles.has('src:'+r.source)) return false;
    const hay = fold((r.title||'') + ' ' + (r.description||''));
    if (main && !hay.includes(main)) return false;
    return words.filter(w=>hay.includes(w)).length >= 1;
  });
};

const writeManifest = () => {
  const header = `// TỰ SINH bởi scripts/fetch-commons-media.mjs - không sửa tay.\n// Nguồn ảnh: Wikimedia Commons / Openverse. Mỗi mục ghi rõ tác giả và giấy phép.\nimport type { ProvinceMediaItem } from "@vlg/province-data";\n\nexport const PROVINCE_MEDIA: Record<string, ProvinceMediaItem[]> = `;
  fs.writeFileSync(OUT_TS, `${header}${JSON.stringify(manifest, null, 2)};\n`);
};
const downloadOne = async (p, item, found) => {
  const ext = (found.mime === "image/png" || (found.thumb||'').includes('.png')) ? ".png" : (found.mime === "image/webp" ? ".webp" : ".jpg");
  const dir = path.join(OUT_IMG, p.id); fs.mkdirSync(dir,{recursive:true});
  let filename = `${item.type}-${item.index}${ext}`;
  for (let n=1; fs.existsSync(path.join(dir, filename)); n++) filename = `${item.type}-${item.index}-${n}${ext}`;
  await delay(300);
  try {
    const res = await fetch(found.thumb, { headers: { "user-agent": UA } });
    if (!res.ok) { console.error(`  ! tải thất bại ${found.title}: HTTP ${res.status}`); return false; }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 5000) return false;
    fs.writeFileSync(path.join(dir, filename), buf);
    (manifest[p.id] ??= []).push({ label:item.label, type:item.type, url:`/media/provinces/${p.id}/${filename}`, credit: found.artist || "Open source", license: found.license, source: found.source || `https://commons.wikimedia.org/wiki/${encodeURIComponent(`File:${found.title}`)}` });
    usedTitles.add(found.title); usedTitles.add('src:'+(found.source||''));
    return true;
  } catch(e) { console.error(`  ! tải lỗi ${found.title}: ${e.message}`); return false; }
};

const ONLY = new Set((process.env.ONLY||'').split(',').map(s=>s.trim()).filter(Boolean));
const main = async () => {
  let added = 0;
  const list = ONLY.size ? PROVINCES.filter(p=>ONLY.has(p.id)) : PROVINCES;
  for (const [pi,p] of list.entries()) {
    const missing = wantedFor(p).filter((it) => !hasMedia(p.id, it.label));
    let local = 0;
    for (const item of missing) {
      let found = null;
      // 1) viwiki page image
      try { const file = await viwikiImage(normTitle(item.label)); if (file && !usedTitles.has(file.replace(/_/g,' '))) { const info=(await getCommonsInfo([file])).get(file.replace(/_/g,' ')); if(info) found=info; } } catch {}
      // 2) wikidata P18
      if (!found) { try { const file = await wikidataImage(item.label); if (file && !usedTitles.has(file.replace(/_/g,' '))) { const info=(await getCommonsInfo([file])).get(file.replace(/_/g,' ')); if(info) found=info; } } catch {} }
      // 3) commons search (1 query)
      if (!found) { try { found = pick(await searchCommons(`${item.label} ${p.name}`), item.label) || pick(await searchCommons(item.label), item.label); } catch {} }
      // 4) openverse (1 query)
      if (!found) { try { found = pick(await searchOpenverse(`${item.label} Vietnam`), item.label); } catch {} }
      if (found) { const ok = await downloadOne(p,item,found); if (ok) { added++; local++; } }
    }
    if (local>0) { writeManifest(); console.log(`[${pi+1}/63] ${p.name}: +${local} (tổng ${(manifest[p.id]??[]).length})`); }
    else console.log(`[${pi+1}/63] ${p.name}: +0 (tổng ${(manifest[p.id]??[]).length})`);
  }
  writeManifest();
  console.log(`\nĐã thêm ${added} ảnh. Tổng ${Object.values(manifest).reduce((a,b)=>a+b.length,0)}. Requests ${requests}.`);
};
await main();
