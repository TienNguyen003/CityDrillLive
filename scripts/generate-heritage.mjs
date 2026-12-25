import fs from "node:fs";
import path from "node:path";
import { PROVINCES } from "@vlg/province-data";

const dir = path.resolve("packages/province-data/src/heritage");
fs.mkdirSync(dir, { recursive: true });

const camel = (id) => id.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

for (const province of PROVINCES) {
  const file = path.join(dir, `${province.id}.json`);
  let data = null;
  if (fs.existsSync(file)) {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  }
  if (!data) {
    data = {
      provinceId: province.id,
      name: province.name,
      region: province.region,
      logo: null,
      heritage: {},
    };
  }
  data.provinceId = province.id;
  data.name = province.name;
  data.region = province.region;
  data.logo = data.logo ?? null;
  data.heritage = data.heritage ?? {};

  if (!Array.isArray(data.heritage.specialty) || data.heritage.specialty.length === 0) {
    const foods = Array.from(new Set(province.local_foods.filter(Boolean)));
    data.heritage.specialty = foods.map((food, index) => ({
      id: `${province.id}-specialty-${index + 1}`,
      name: food,
      description: `Äáº·c sáº£n ná»•i tiáº¿ng cá»§a ${province.name}.`,
      image: null,
      credit: "",
      license: "",
    }));
  }

  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

const imports = PROVINCES.map(
  (p) => `import ${camel(p.id)} from "./${p.id}.json" with { type: "json" };`,
).join("\n");
const entries = PROVINCES.map((p) => `  "${p.id}": ${camel(p.id)},`).join("\n");
const registry = `// Tá»° SINH bá»Ÿi scripts/generate-heritage.mjs - khĂ´ng sá»­a tay.\n${imports}\n\nexport const HERITAGE_REGISTRY: Record<string, unknown> = {\n${entries}\n};\n`;
fs.writeFileSync(path.join(dir, "registry.ts"), registry, "utf8");

console.log(`ÄĂ£ ghi ${PROVINCES.length} tá»‡p JSON di sáº£n + registry.ts`);

