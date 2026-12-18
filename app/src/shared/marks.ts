// PROTOTYPE timing marks. Logged with wall-clock time so logcat lines can be
// compared with the process start line ActivityManager writes.
const variant = process.env.EXPO_PUBLIC_VARIANT ?? "fabric"
const seen = new Set<string>()

export const mark = (name: string) => {
  if (seen.has(name)) return
  seen.add(name)
  console.log(`GRAFT ${variant} ${name} ${Date.now()}`)
}

export const rows = Array.from({ length: 1000 }, (_, i) => ({
  id: String(i),
  title: `Row ${i}`,
  subtitle: i % 3 === 0 ? "with a second line of text" : "plain"
}))

// Blocks the JS thread, to show which interactions keep running without it.
export const blockJs = (ms: number) => {
  const end = Date.now() + ms
  while (Date.now() < end) {}
}

// Counts requestAnimationFrame callbacks, so a scroll can report how many JS
// frames it dropped against a 60 Hz budget.
export const frameMeter = () => {
  let frames = 0
  let start = 0
  let running = false
  const tick = () => {
    if (!running) return
    frames++
    requestAnimationFrame(tick)
  }
  return {
    start() {
      frames = 0
      start = Date.now()
      running = true
      requestAnimationFrame(tick)
    },
    stop() {
      running = false
      const ms = Date.now() - start
      const expected = Math.round(ms / (1000 / 60))
      const line = `GRAFT ${variant} frames ${frames}/${expected} in ${ms}ms`
      console.log(line)
      return line
    }
  }
}

// Runs when the first variant module imports this file, before anything else.
mark("js-start")
