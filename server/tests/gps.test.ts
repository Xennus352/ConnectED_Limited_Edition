import test from "node:test";
import assert from "node:assert/strict";
import { parseGpsFix } from "../src/modules/transportation/gps";

const now = new Date("2026-10-25T12:00:00Z");
const fix = { latitude: 18.94, longitude: 96.43, speed: 36, heading: 0, accuracy: 8 };

test("GPS keeps device time, accuracy, and km/h, including zero coordinates", () => {
  const recordedAt = "2026-10-25T11:59:58Z";
  const result = parseGpsFix({ ...fix, latitude: 0, longitude: 0, recordedAt }, now);
  assert.equal(result.recordedAt.toISOString(), new Date(recordedAt).toISOString());
  assert.equal(result.speed, 36);
  assert.equal(result.accuracy, 8);
  assert.equal(result.latitude, 0);
  assert.equal(result.longitude, 0);
});

test("GPS rejects missing, null, blank, nonnumeric, and out-of-range coordinates", () => {
  for (const latitude of [undefined, null, "", "18.94", NaN, Infinity, 91, -91]) {
    assert.throws(() => parseGpsFix({ ...fix, latitude }, now));
  }
  for (const longitude of [undefined, null, "", NaN, 181, -181]) {
    assert.throws(() => parseGpsFix({ ...fix, longitude }, now));
  }
});

test("GPS rejects stale/future fixes so they cannot appear live", () => {
  for (const recordedAt of [null, "", "invalid", "2026-10-25T11:59:00Z", "2026-10-25T12:00:20Z"]) {
    assert.throws(() => parseGpsFix({ ...fix, recordedAt }, now));
  }
});

test("GPS allows unavailable speed/heading and rejects impossible telemetry", () => {
  assert.equal(parseGpsFix({ latitude: 18.94, longitude: 96.43 }, now).speed, 0);
  for (const extra of [{ speed: -1 }, { speed: 401 }, { accuracy: -2 }, { heading: NaN }]) {
    assert.throws(() => parseGpsFix({ ...fix, ...extra }, now));
  }
});
