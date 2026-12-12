import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { parseTimetableWorkbook } from "../src/modules/academic/timetables.routes";

const workbookBuffer = async (formula = false) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Timetable");
  sheet.addRow(["Academic Year", "Term", "Class", "Day", "Period", "Start Time", "End Time", "Subject", "Teacher", "Room"]);
  sheet.addRow(["2026-2027", "Term 1", "Grade 9-B", "Monday", 1, "08:30", "09:15", "Biology", "Teacher A", "Lab 1"]);
  sheet.addRow(["2026-2027", "Term 1", "Grade 9-B", "Monday", 4, "13:00", "13:45", "Biology", "Teacher A", "Lab 1"]);
  if (formula) sheet.getCell("H2").value = { formula: '"Biology"', result: "Biology" };
  return Buffer.from(await workbook.xlsx.writeBuffer());
};

test("normalized import keeps repeated lessons as separate period rows", async () => {
  const rows = await parseTimetableWorkbook(await workbookBuffer());
  assert.equal(rows.length, 2);
  assert.equal(rows[0].subjectName, "Biology");
  assert.equal(rows[1].subjectName, "Biology");
  assert.equal(rows[0].periodNumber, 1);
  assert.equal(rows[1].periodNumber, 4);
  assert.notEqual(rows[0].start, rows[1].start);
});

test("import reports a reversed interval and rejects formula cells", async () => {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Timetable");
  sheet.addRow(["Class", "Day", "Start Time", "End Time", "Subject"]); sheet.addRow(["Grade 6-A", "Monday", "09:30", "08:30", "English"]);
  const parsed = await parseTimetableWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
  assert.ok(parsed[0].errors.some(error => /later than start/i.test(error)));
  await assert.rejects(parseTimetableWorkbook(await workbookBuffer(true)), /Formula cells are not accepted/);
});

test("import rejects ambiguous multiple populated worksheets", async () => {
  const workbook = new ExcelJS.Workbook(); workbook.addWorksheet("First").addRows([["Class"], ["Grade 6-A"]]); workbook.addWorksheet("Second").addRows([["Class"], ["Grade 7-A"]]);
  await assert.rejects(parseTimetableWorkbook(Buffer.from(await workbook.xlsx.writeBuffer())), /multiple populated sheets/i);
});

test("weekly grid workbook parses lessons and explicit lunch break slots", async () => {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Time Table");
  sheet.addRow(["2025-2026 Academic Year — Grade 11 A, Computer Science"]);
  sheet.addRow(["Grade 11 (A) Time Table"]);
  sheet.addRow([]);
  sheet.addRow(["Day", "9:00 - 10:00", "10:00 - 11:00", "11:00 - 12:00"]);
  sheet.addRow(["Monday", "CS-4223 (OODD)\nTeacher Name\n(Lab-108)", "CS-4223 (OODD)\nTeacher Name\n(Lab-108)", "LUNCH"]);
  sheet.mergeCells("B5:C5");
  sheet.addRow([]);
  sheet.addRow(["CS - 4223", "Object-Oriented Design and Development"]);
  const rows = await parseTimetableWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
  assert.equal(rows.length, 2);
  const lesson = rows.find(row => !row.isBreak)!;
  const lunch = rows.find(row => row.isBreak)!;
  assert.equal(lesson.className, "11 A");
  assert.equal(lesson.academicYear, "2025-2026");
  assert.equal(lesson.subjectName, "Computer Science");
  assert.equal(lesson.name, "Object-Oriented Design and Development");
  assert.equal(lesson.start, "09:00");
  assert.equal(lesson.end, "11:00");
  assert.equal(lesson.teacherName, "Teacher Name");
  assert.equal(lunch.name, "Lunch (Break)");
  assert.equal(lunch.periodNumber, 3);
  assert.equal(lunch.subjectName, "");
});
