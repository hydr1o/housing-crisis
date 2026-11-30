/**
 * A damped spring toward `target`. `damping` 1 is critical (no overshoot), below 1 bounces.
 * Springs (not tweens) so a hover that ends halfway reverses smoothly from wherever it is.
 */
export class Spring {
  value: number
  target: number
  velocity = 0

  constructor(value: number, public stiffness = 170, public damping = 0.75) {
    this.value = value
    this.target = value
  }

  get settled() {
    return this.velocity === 0 && this.value === this.target
  }

  /** Advances by `dt` seconds. Returns true if the value changed. */
  step(dt: number): boolean {
    if (this.settled) return false
    const c = 2 * Math.sqrt(this.stiffness) * this.damping
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      const a = this.stiffness * (this.target - this.value) - c * this.velocity
      this.velocity += a * h
      this.value += this.velocity * h
    }
    if (Math.abs(this.target - this.value) < 1e-4 && Math.abs(this.velocity) < 1e-3) {
      this.value = this.target
      this.velocity = 0
    }
    return true
  }
}
