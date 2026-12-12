import test from "node:test";
import assert from "node:assert/strict";
import { lessonPhase, overlaps, parseClockMinutes, schoolMinutes, schoolTime } from "../src/modules/academic/timetable-domain";

test("clock parsing accepts 24-hour and AM/PM values and rejects malformed values", () => {
  assert.equal(parseClockMinutes("08:30"), 510);
  assert.equal(parseClockMinutes("12:00 AM"), 0);
  assert.equal(parseClockMinutes("12:45 PM"), 765);
  assert.equal(parseClockMinutes("24:00"), null);
  assert.equal(parseClockMinutes("9:75"), null);
  assert.equal(parseClockMinutes("noon"), null);
});

test("lesson time round-trips in the configured Asia/Yangon timezone", () => {
  const value = schoolTime("10:00 AM");
  assert.ok(value);
  assert.equal(schoolMinutes(value), 600);
});

test("lesson intervals include their start and exclude their end", () => {
  const base = { lessonDay: "MONDAY", selectedDay: "MONDAY", currentDay: "MONDAY", start: 600, end: 645 };
  assert.equal(lessonPhase({ ...base, now: 599 }), "upcoming");
  assert.equal(lessonPhase({ ...base, now: 600 }), "current");
  assert.equal(lessonPhase({ ...base, now: 644.99 }), "current");
  assert.equal(lessonPhase({ ...base, now: 645 }), "completed");
  assert.equal(lessonPhase({ ...base, selectedDay: "TUESDAY", now: 600 }), "other_day");
});

test("adjacent class periods do not conflict while overlapping periods do", () => {
  assert.equal(overlaps(510, 555, 555, 600), false);
  assert.equal(overlaps(510, 556, 555, 600), true);
});
