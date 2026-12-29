export class SeededRng {
  private state: number

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1
  }

  nextFloat(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  int(minInclusive: number, maxExclusive: number): number {
    const min = Math.ceil(minInclusive)
    const max = Math.floor(maxExclusive)
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return min
    return min + Math.floor(this.nextFloat() * (max - min))
  }
}
