export function readConstrainedNumber(input: HTMLInputElement): number {
  const fallback = Number(input.defaultValue);

  if (!Number.isFinite(fallback)) {
    throw new TypeError(`Input "${input.id}" must have a finite default value.`);
  }

  const parsed = input.value.trim() === "" ? Number.NaN : Number(input.value);
  const minimum = readConstraint(input.min, Number.NEGATIVE_INFINITY);
  const maximum = readConstraint(input.max, Number.POSITIVE_INFINITY);
  const step = readConstraint(input.step, 0);
  let value = Number.isFinite(parsed) ? parsed : fallback;

  value = clamp(value, minimum, maximum);

  if (step > 0) {
    const stepBase = Number.isFinite(minimum) ? minimum : 0;
    value = stepBase + Math.round((value - stepBase) / step) * step;
    value = clamp(value, minimum, maximum);
    value = Number(value.toFixed(getDecimalPlaces(input.step)));
  }

  input.value = String(value);
  return value;
}

function readConstraint(value: string, fallback: number): number {
  if (value === "") {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function getDecimalPlaces(value: string): number {
  return value.includes(".") ? (value.split(".")[1]?.length ?? 0) : 0;
}
