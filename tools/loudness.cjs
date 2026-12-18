// Short cues can fit entirely inside a 400 ms LUFS block. Compare the loudest
// 100 ms of K-weighted audio so silence and MP3 padding don't shift the mix.
module.exports = function loudness(samples, rate) {
  function filter(hz, q, high, mid, low) {
    const k = Math.tan((Math.PI * hz) / rate)
    const d = 1 + k / q + k * k
    const b0 = (high + (mid * k) / q + low * k * k) / d
    const b1 = (2 * (low * k * k - high)) / d
    const b2 = (high - (mid * k) / q + low * k * k) / d
    const a1 = (2 * (k * k - 1)) / d
    const a2 = (1 - k / q + k * k) / d
    let u = 0,
      v = 0
    return (x) => {
      const y = b0 * x + u
      u = b1 * x - a1 * y + v
      v = b2 * x - a2 * y
      return y
    }
  }
  const shelf = filter(1681.97445, 0.707175, 1.584865, 1.25872, 1)
  const cut = filter(38.13547, 0.500327, 1, 0, 0)
  const ring = new Float64Array(Math.round(rate / 10))
  let sum = 0,
    max = 0,
    peak = 0
  for (let i = 0; i < samples.length; i++) {
    const energy = cut(shelf(samples[i])) ** 2
    const j = i % ring.length
    sum += energy - ring[j]
    ring[j] = energy
    max = Math.max(max, sum)
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  return { level: 10 * Math.log10(max / ring.length), peak: 20 * Math.log10(peak) }
}
