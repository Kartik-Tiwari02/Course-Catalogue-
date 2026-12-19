const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const context = { window: {} };
vm.runInNewContext(fs.readFileSync("frontend/data.js", "utf8"), context);
const { PROGRAMMES: programmes, COURSES: courses } = context.window;
const excludedCourseImages = new Set([
  "assets/images/course-library/course-027.webp",
  "assets/images/course-library/course-084.webp",
  "assets/images/academic/hospitality-kitchen.webp",
]);
const ids = new Set();
for (const c of courses) {
  assert(!ids.has(c.id), `Duplicate ID ${c.id}`);
  ids.add(c.id);
  for (const field of ["title", "program", "prerequisites", "objective", "assessment", "source"])
    assert(c[field], `${c.id} lacks ${field}`);
  for (const field of ["topics", "outcomes"]) assert(c[field]?.length, `${c.id} lacks ${field}`);
  assert(c.credits === null || (Number.isInteger(c.credits) && c.credits > 0), c.id);
  assert(["Core", "Elective"].includes(c.type), c.id);
  for (const image of [c.image, c.detailImage]) {
    assert(!excludedCourseImages.has(image), `${c.id} uses an excluded image`);
    assert(fs.existsSync(path.join("frontend", image)), `${c.id} missing ${image}`);
  }
}
for (const p of programmes) {
  const own = courses.filter(c => c.program === p.id);
  for (let sem = 1; sem <= p.semesters; sem++)
    assert(own.some(c => c.semester === sem), `${p.id} missing semester ${sem}`);
  console.log(`${p.id}: ${own.length} courses, ${p.semesters} semesters`);
}
for (const c of courses)
  if (c.prerequisiteId) assert(ids.has(c.prerequisiteId), `${c.id} has a missing prerequisite`);
console.log(`Validated ${courses.length} records.`);
