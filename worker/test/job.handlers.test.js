import test from "node:test";
import assert from "node:assert/strict";
import { UnrecoverableError } from "bullmq";

import { executeHandler } from "../src/job.handlers.js";

// TEST 1: Valid number report

test("Number report calculates correct statistics", () => {
  const result = executeHandler("number-report", {
    values: [10, 20, 30, 40, 50],
  });

  assert.deepEqual(result, {
    count: 5,
    sum: 150,
    average: 30,
    minimum: 10,
    maximum: 50,
  });
});

// TEST 2: Negative numbers

test("Number report handles negative numbers", () => {
  const result = executeHandler("number-report", {
    values: [-10, 0, 10],
  });

  assert.equal(result.sum, 0);
  assert.equal(result.average, 0);
  assert.equal(result.minimum, -10);
  assert.equal(result.maximum, 10);
});

// TEST 3: Single value

test("Number report handles a single value", () => {
  const result = executeHandler("number-report", {
    values: [25],
  });

  assert.equal(result.count, 1);
  assert.equal(result.average, 25);
  assert.equal(result.minimum, 25);
  assert.equal(result.maximum, 25);
});

// TEST 4: Empty array

test("Number report rejects empty arrays", () => {
  assert.throws(
    () =>
      executeHandler("number-report", {
        values: [],
      }),
    UnrecoverableError
  );
});

// TEST 5: Invalid values

test("Number report rejects non-numeric values", () => {
  assert.throws(
    () =>
      executeHandler("number-report", {
        values: [10, "invalid", 30],
      }),
    UnrecoverableError
  );
});

// TEST 6: Text analysis

test("Text analysis calculates correct statistics", () => {
  const result = executeHandler("text-analysis", {
    text: "Hello TaskForge",
  });

  assert.deepEqual(result, {
    wordCount: 2,
    characterCount: 15,
    lineCount: 1,
  });
});

// TEST 7: Empty text

test("Text analysis handles empty text", () => {
  const result = executeHandler("text-analysis", {
    text: "",
  });

  assert.deepEqual(result, {
    wordCount: 0,
    characterCount: 0,
    lineCount: 0,
  });
});

// TEST 8: Multiline text

test("Text analysis handles multiple lines", () => {
  const result = executeHandler("text-analysis", {
    text: "Hello\nTaskForge",
  });

  assert.equal(result.wordCount, 2);
  assert.equal(result.lineCount, 2);
});

// TEST 9: Invalid text

test("Text analysis rejects non-string input", () => {
  assert.throws(
    () =>
      executeHandler("text-analysis", {
        text: 12345,
      }),
    UnrecoverableError
  );
});

// TEST 10: Unsupported job type

test("Unsupported task types are rejected", () => {
  assert.throws(
    () => executeHandler("unknown-task", {}),
    UnrecoverableError
  );
});