const fs=require('fs');
let s=fs.readFileSync('DocRealViews.tsx','utf8');
s=s.replace(
`export function resolveDocLayout(doc: any): DocLayout {
  const l = doc?.layout || doc?.template;
  if (l === "receipt" || l === "chat" || l === "photo" || l === "a4") return l;
  const t = doc?.type;
  if (t === "receipt") return "receipt";
  if (t === "message" || t === "chat") return "chat";
  if (t === "photo" || t === "camera" || t === "cctv") return "photo";
  return "a4";
}`,
`export type DocLayout = "a4" | "receipt" | "chat" | "photo" | "note";

export function resolveDocLayout(doc: any): DocLayout {
  const l = doc?.layout || doc?.template;
  if (l === "receipt" || l === "chat" || l === "photo" || l === "a4" || l === "note") return l;
  const t = String(doc?.type || '').toLowerCase();
  if (t === "receipt") return "receipt";
  if (t === "message" || t === "chat") return "chat";
  if (t === "photo" || t === "camera" || t === "cctv") return "photo";
  if (t === "handwritten" || t === "note" || t === "handwriting") return "note";
  return "a4";
}`);
s=s.replace(`export type DocLayout = "a4" | "receipt" | "chat" | "photo";\n\nexport type DocLayout = "a4" | "receipt" | "chat" | "photo" | "note";`,`export type DocLayout = "a4" | "receipt" | "chat" | "photo" | "note";`);
fs.writeFileSync('DocRealViews.tsx',s); console.log('ok');
