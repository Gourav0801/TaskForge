import { UnrecoverableError } from "bullmq";

const numberReport = (payload) => {
  const { values } = payload;

  if (
    !Array.isArray(values) ||
    values.length === 0 ||
    values.length > 1000 ||
    !values.every(
      (value) =>
        Number.isFinite(value) &&
        Math.abs(value) <= 1e9
    )
  ) {
    throw new UnrecoverableError(
      "Provide an array of 1 to 1000 valid numbers"
    );
  }

  const sum = values.reduce(
    (total, value) => total + value,
    0
  );

  return {
    count: values.length,
    sum,
    average: sum / values.length,
    minimum: Math.min(...values),
    maximum: Math.max(...values),
  };
};

const textAnalysis = (payload) => {
  const { text } = payload;

  if (
    typeof text !== "string" ||
    text.length > 10000
  ) {
    throw new UnrecoverableError(
      "Provide valid text up to 10000 characters"
    );
  }

  const trimmedText = text.trim();

  return {
    wordCount: trimmedText
      ? trimmedText.split(/\s+/).length
      : 0,

    characterCount: Array.from(text).length,

    lineCount: text
      ? text.split(/\r\n|\r|\n/).length
      : 0,
  };
};

export const executeHandler = (taskType, payload) => {
  switch (taskType) {
    case "number-report":
      return numberReport(payload);

    case "text-analysis":
      return textAnalysis(payload);

    default:
      throw new UnrecoverableError(
        `Unsupported task type: ${taskType}`
      );
  }
};
