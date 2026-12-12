import assert from "node:assert/strict";
import test from "node:test";

import { boundAiHistory, featureForRole, featuresForRole, normalizeAiRole, systemInstructions } from "../src/modules/ai/ai.policy";
import { assignedClassWhere, linkedChildrenWhere, ownStudentWhere } from "../src/modules/ai/ai.scopes";

const roles = ["super-admin", "admin", "teacher", "student", "parent", "driver"] as const;

test("recognizes only the six source-defined roles", () => {
  for (const role of roles) assert.equal(normalizeAiRole(role), role);
  assert.equal(normalizeAiRole("visitor"), null);
});

test("all roles receive the shared assistant and only their own feature registry", () => {
  for (const role of roles) {
    const features = featuresForRole(role);
    assert.ok(features.some((feature) => feature.id === "assistant"));
    assert.equal(new Set(features.map((feature) => feature.id)).size, features.length);
    for (const feature of features) assert.ok(feature.title && feature.description && feature.prompt);
  }
  assert.equal(featureForRole("student", "announcement_draft"), null);
  assert.equal(featureForRole("parent", "my_schoolwork"), null);
  assert.equal(featureForRole("driver", "school_analytics"), null);
  assert.equal(featureForRole("teacher", "incident_draft"), null);
  assert.equal(featureForRole("teacher", "lesson_plan")?.id, "lesson_plan");
});

test("student tutor instructions protect active assessments", () => {
  const feature = featureForRole("student", "tutor");
  assert.ok(feature);
  const prompt = systemInstructions("student", feature, "en");
  assert.match(prompt, /hints/i);
  assert.match(prompt, /active homework or exams/i);
});

test("parent instructions constrain assistant responses to linked children", () => {
  const feature = featureForRole("parent", "child_progress");
  assert.ok(feature);
  assert.match(systemInstructions("parent", feature, "my"), /children explicitly linked/i);
  assert.match(systemInstructions("parent", feature, "my"), /Burmese/);
});

test("student, parent, and teacher data filters derive only from authenticated scopes", () => {
  assert.deepEqual(ownStudentWhere("student-from-session"), { studentId: "student-from-session" });
  assert.deepEqual(linkedChildrenWhere("parent-from-session"), { parentId: "parent-from-session" });
  assert.deepEqual(assignedClassWhere(["authorized-class-a", "authorized-class-b"]), { classId: { in: ["authorized-class-a", "authorized-class-b"] } });
});

test("AI history keeps recent messages within the aggregate provider payload budget", () => {
  const history = Array.from({ length: 8 }, (_, index) => ({ role: index % 2 ? "assistant" as const : "user" as const, content: `${index}`.repeat(2_500) }));
  const bounded = boundAiHistory(history);
  assert.equal(bounded.length, 3);
  assert.ok(bounded.reduce((total, item) => total + item.content.length, 0) <= 5_000);
  assert.equal(bounded.at(-1)?.content[0], "7");
});
