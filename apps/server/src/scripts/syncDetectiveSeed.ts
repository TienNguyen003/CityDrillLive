import { migrate } from "../db/migrate.js";
import { DETECTIVE_SEED_CASES } from "../services/detective/seedCases.js";
import { upsertCase, getCaseBySlug } from "../services/detective/store.js";
import { assertValidDetectiveCase } from "../services/detective/validateCase.js";

const args = new Set(process.argv.slice(2));
const onlySlug = (() => {
  const i = process.argv.findIndex((a) => a === "--slug");
  return i >= 0 ? process.argv[i + 1] : undefined;
})();

migrate();

const cases = onlySlug
  ? DETECTIVE_SEED_CASES.filter((c) => c.slug === onlySlug)
  : DETECTIVE_SEED_CASES;

if (cases.length === 0) {
  console.error(onlySlug ? `Không tìm thấy case slug=${onlySlug} trong seedCases.ts` : "seedCases.ts rỗng");
  process.exit(1);
}

for (const c of cases) {
  assertValidDetectiveCase(c);
  const before = getCaseBySlug(c.slug);
  const saved = upsertCase(c);
  console.log(`${before ? "updated" : "inserted"} ${saved.code} ${saved.slug} (${saved.documents.length} docs)`);
}

console.log(`Done. Synced ${cases.length} detective case(s) to SQL.`);
