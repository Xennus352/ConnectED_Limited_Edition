import assert from "node:assert/strict";
import test from "node:test";

import { attendanceRate, attendanceSessionKey, attendanceStatus } from "../src/modules/records/attendance-domain";

test("session identity distinguishes daily attendance and repeated timetable occurrences", () => {
  assert.equal(attendanceSessionKey("class-a", "2026-10-11"), "class-a:2026-10-11:daily");
  assert.notEqual(
    attendanceSessionKey("class-a", "2026-10-11", "biology-am"),
    attendanceSessionKey("class-a", "2026-10-11", "biology-pm")
  );
});

test("attendance status keeps late separate while counting it as attended", () => {
  assert.equal(attendanceStatus(true, false), "present");
  assert.equal(attendanceStatus(true, true), "late");
  assert.equal(attendanceStatus(false, false), "absent");
  assert.equal(attendanceRate(8, 1, 10), 90);
  assert.equal(attendanceRate(0, 0, 0), null);
});
