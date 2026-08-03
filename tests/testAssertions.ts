export function requireItem<T>(items: ArrayLike<T>, index: number): T {
  const item = items[index];

  if (item === undefined) {
    throw new Error(`Expected item at index ${index}.`);
  }

  return item;
}

export function requireRecordValue<T>(record: Readonly<Record<string, T>>, key: string): T {
  const value = record[key];

  if (value === undefined) {
    throw new Error(`Expected record value for "${key}".`);
  }

  return value;
}

export function requireValue<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new Error(`Expected ${label}.`);
  }

  return value;
}
