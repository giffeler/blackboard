export class SeededRandom {
  private state: number;

  constructor(seed = Date.now()) {
    if (!Number.isFinite(seed)) {
      throw new TypeError("seed must be a finite number.");
    }

    this.state = Math.trunc(seed) >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let value = this.state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pickRange(range: [number, number]): number {
    return this.range(range[0], range[1]);
  }
}
