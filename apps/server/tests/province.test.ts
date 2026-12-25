import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDefaultKeywords,
  DEFAULT_MATCHUPS,
  PROVINCES,
  PROVINCE_BY_ID,
  resolveProvinceByAlias,
  validateProvinceData,
} from "@vlg/province-data";

test("bộ dữ liệu có đúng 63 đơn vị, 5 thành phố trực thuộc TW", () => {
  assert.equal(PROVINCES.length, 63);
  assert.equal(PROVINCES.filter((p) => p.type === "city").length, 5);
  const cities = PROVINCES.filter((p) => p.type === "city").map((p) => p.name).sort();
  assert.deepEqual(cities, ["Cần Thơ", "Hà Nội", "Hải Phòng", "TP. Hồ Chí Minh", "Đà Nẵng"].sort());
});

test("không có lỗi hay cảnh báo dữ liệu", () => {
  const issues = validateProvinceData();
  assert.deepEqual(issues, []);
});

test("id tỉnh là duy nhất và mọi tỉnh có nội dung riêng", () => {
  const ids = new Set(PROVINCES.map((p) => p.id));
  assert.equal(ids.size, 63);
  for (const p of PROVINCES) {
    assert.ok(p.landmarks.length >= 2, `${p.name} cần địa danh`);
    assert.ok(p.local_foods.length >= 2, `${p.name} cần món ăn`);
    assert.ok(p.culture.length >= 1, `${p.name} cần văn hoá`);
    assert.ok(p.slogans.length >= 1, `${p.name} cần khẩu hiệu`);
    assert.notEqual(p.primary_color, p.secondary_color, `${p.name} màu phải khác nhau`);
  }
});

test("các cặp đấu mặc định đều hợp lệ", () => {
  for (const matchup of DEFAULT_MATCHUPS) {
    assert.ok(PROVINCE_BY_ID[matchup.a], `thiếu ${matchup.a}`);
    assert.ok(PROVINCE_BY_ID[matchup.b], `thiếu ${matchup.b}`);
    assert.notEqual(matchup.a, matchup.b);
  }
});

test("alias không mơ hồ và từ khoá mặc định chứa tên tỉnh", () => {
  const hanoi = PROVINCE_BY_ID["ha-noi"]!;
  assert.equal(resolveProvinceByAlias("HN")?.id, "ha-noi");
  assert.equal(resolveProvinceByAlias("Sài Gòn")?.id, "ho-chi-minh");
  assert.equal(resolveProvinceByAlias("không tồn tại"), null);
  const keywords = buildDefaultKeywords(hanoi);
  assert.ok(keywords.includes("Hà Nội"));
  assert.ok(keywords.length >= 2);
});

test("các vùng có đủ tỉnh", () => {
  const counts: Record<string, number> = {};
  for (const p of PROVINCES) counts[p.region] = (counts[p.region] ?? 0) + 1;
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), 63);
  assert.equal(counts["Đồng bằng sông Cửu Long"], 13);
  assert.equal(counts["Tây Nguyên"], 5);
});
