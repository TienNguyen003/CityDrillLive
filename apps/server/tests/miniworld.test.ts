import test from "node:test";
import assert from "node:assert/strict";
import { astar, nearestWalkable, walkable } from "../src/services/miniworld/pathfinding.js";
import type { Grid } from "../src/services/miniworld/pathfinding.js";
import { CityEngine } from "../src/services/miniworld/city.js";
import { CameraEngine } from "../src/services/miniworld/camera.js";
import { MINIWORLD_SETTINGS } from "../src/services/miniworld/settings.js";

const openGrid = (width: number, height: number): Grid =>
  Array.from({ length: height }, () => Array.from({ length: width }, () => 0));

// ---------------------------------------------------------------------------
// Pathfinding
// ---------------------------------------------------------------------------

test("Pathfinding: nearestWalkable tránh ô bị chặn", () => {
  const grid: Grid = [
    [1, 0, 0],
    [0, 0, 0],
  ];
  assert.deepEqual(nearestWalkable(grid, 0, 0, 2), [1, 0]);
  assert.deepEqual(nearestWalkable(grid, 2, 1, 1), [2, 1]);
  assert.equal(nearestWalkable([[1]], 0, 0, 1), null);
});

test("Pathfinding: A* trả về đường ngắn nhất trên lưới mở", () => {
  const grid = openGrid(5, 5);
  const path = astar(grid, [0, 0], [4, 4]);
  assert.equal(path.length, 8);
  assert.deepEqual(path[path.length - 1], [4, 4]);
  let prev: [number, number] = [0, 0];
  for (const point of path) {
    assert.ok(walkable(grid, point[0], point[1]));
    assert.equal(Math.abs(point[0] - prev[0]) + Math.abs(point[1] - prev[1]), 1);
    prev = point;
  }
});

test("Pathfinding: A* đi vòng qua tường và mọi bước đều kề nhau", () => {
  const grid = openGrid(5, 5);
  for (let y = 0; y < 4; y++) grid[y]![2] = 1;
  const path = astar(grid, [0, 0], [4, 0]);
  assert.equal(path.length, 12);
  assert.ok(path.some(([x, y]) => x === 2 && y === 4), "đường phải đi qua khe hở");
  let prev: [number, number] = [0, 0];
  for (const point of path) {
    assert.ok(walkable(grid, point[0], point[1]));
    assert.equal(Math.abs(point[0] - prev[0]) + Math.abs(point[1] - prev[1]), 1);
    prev = point;
  }
});

test("Pathfinding: A* trả về rỗng khi đích bị bao kín", () => {
  const grid = openGrid(5, 5);
  grid[1]![2] = 1;
  grid[2]![1] = 1;
  grid[2]![3] = 1;
  grid[3]![2] = 1;
  assert.deepEqual(astar(grid, [0, 0], [2, 2]), []);
});

test("Pathfinding: A* tự bám đích gần nhất khi đích không đi được", () => {
  const grid = openGrid(6, 6);
  grid[2]![2] = 1;
  const path = astar(grid, [0, 0], [2, 2]);
  const last = path[path.length - 1];
  assert.ok(last);
  assert.ok(walkable(grid, last![0], last![1]));
  assert.notDeepEqual(last, [2, 2]);
});

// ---------------------------------------------------------------------------
// Camera / khu vực
// ---------------------------------------------------------------------------

test("Camera: focus kẹp trong biên bản đồ", () => {
  const camera = new CameraEngine(100, 80);
  const snapshot = camera.focus(-50, 500, 9, "Thử");
  assert.equal(snapshot.target_x, 0);
  assert.equal(snapshot.target_y, 80);
  assert.equal(snapshot.target_zoom, 2);
  assert.equal(snapshot.mode, "focus");
  assert.equal(snapshot.focus_label, "Thử");
});

test("Camera: auto tour chuyển điểm sau mỗi chu kỳ", () => {
  const camera = new CameraEngine(100, 100);
  camera.setAutoPoints([
    { x: 10, y: 10, zoom: 1, label: "A" },
    { x: 90, y: 90, zoom: 1.5, label: "B" },
  ]);
  camera.resumeAuto();
  assert.equal(camera.state.mode, "auto");
  camera.tick(8.1);
  assert.equal(camera.state.targetX, 90);
  assert.equal(camera.state.targetY, 90);
  assert.equal(camera.state.focusLabel, "B");
});

test("City: focus zone cập nhật active_zone và camera", () => {
  const city = new CityEngine(MINIWORLD_SETTINGS);
  assert.equal(city.zones.length, 8);
  assert.ok(city.getZone("residential"));

  const camera = city.focusZone("park");
  assert.ok(camera);
  assert.equal(city.state.activeZone, "park");
  assert.equal(camera!.mode, "focus");
  assert.equal(camera!.focus_label, "Công viên");
  assert.equal(camera!.target_x, (24 + 12 / 2) * city.tileSize);
  assert.equal(camera!.target_y, (3 + 8 / 2) * city.tileSize);

  assert.equal(city.focusZone("khong-ton-tai"), null);
  assert.equal(city.state.activeZone, "park");
});

test("City: lưới va chạm chặn toà nhà và hồ nước", () => {
  const city = new CityEngine(MINIWORLD_SETTINGS);
  const grid = city.buildCollisionGrid();
  assert.equal(grid.length, city.heightTiles);
  assert.equal(grid[0]?.length, city.widthTiles);
  // shop_01 nằm tại (40, 5), kích thước 3x3.
  assert.equal(grid[5]![40], 1);
  // Tâm hồ nước bị chặn.
  assert.equal(grid[21]![48], 1);
  // Quảng trường trung tâm vẫn đi được.
  assert.equal(grid[13]![24], 0);
  assert.equal(city.isWalkableTile(grid, 24, 13), true);
  assert.equal(city.isWalkableTile(grid, -1, 0), false);
});
