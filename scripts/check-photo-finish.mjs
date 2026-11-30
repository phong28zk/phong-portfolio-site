// Acceptance checks for the race-start photo finish (run: node scripts/check-photo-finish.mjs, or npm run check:photo-finish).
// The director is pure TypeScript with no DOM, so node's built-in type stripping loads it directly.
import * as director from '../src/components/site/battle-shot-director.ts'

const failures = []
const check = (ok, msg) => {
  if (!ok) failures.push(msg)
}

const { BATTLE_SECONDS, CAR_SPEED, FINISH_Z, NOSE_OFFSET, carPoses, carTime, playbackRate } = director
const needed = { BATTLE_SECONDS, CAR_SPEED, FINISH_Z, NOSE_OFFSET, carPoses, carTime, playbackRate }
for (const [name, value] of Object.entries(needed)) check(value !== undefined, `director does not export ${name}`)

if (failures.length === 0) {
  const noses = (t) => {
    const p = carPoses(carTime(t))
    return { w11: p.w11.z + NOSE_OFFSET.w11, rb16b: p.rb16b.z + NOSE_OFFSET.rb16b }
  }

  check(Math.abs(BATTLE_SECONDS - 8.0) <= 0.05, `shot length ${BATTLE_SECONDS} s, expected 8.0 s (3 s finish, 5 s follow)`)

  const early = noses(1.0)
  check(early.w11 > early.rb16b, `W11 should be ahead at t = 1.0 s (W11 ${early.w11.toFixed(3)} m, RB16B ${early.rb16b.toFixed(3)} m)`)

  // The moment the RB16B nose reaches the line, found by bisection (its nose only ever moves forward).
  let lo = 0
  let hi = BATTLE_SECONDS
  check(noses(lo).rb16b < FINISH_Z && noses(hi).rb16b > FINISH_Z, 'the RB16B nose does not cross the finish line inside the shot')
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (noses(mid).rb16b < FINISH_Z) lo = mid
    else hi = mid
  }
  const tLine = hi
  const at = noses(tLine)
  const lead = at.rb16b - at.w11
  check(Math.abs(lead / CAR_SPEED - 0.1) <= 0.005, `RB16B nose lead at the line is ${(lead / CAR_SPEED).toFixed(3)} s, expected about 0.1 s`)
  check(Math.abs(playbackRate(tLine) - 0.05) < 1e-3, `playback rate at the line is ${playbackRate(tLine).toFixed(3)}, expected 0.05 (a twentieth of full speed)`)
  check(tLine > 1.9 && tLine < 2.6, `line crossing at ${tLine.toFixed(3)} s, expected inside the slow-motion hold`)
  // the follow shot: the RB16B runs on flat out, the W11 has lifted and fallen far behind, still on the track
  const end = noses(BATTLE_SECONDS)
  check(end.rb16b - end.w11 > 30, `W11 only ${(end.rb16b - end.w11).toFixed(1)} m behind at the end, expected out of the frame (over 30 m)`)
  check(end.rb16b < 990, `RB16B nose at ${end.rb16b.toFixed(0)} m at the end, past the end of the track (1000 m)`)
  console.log(`line crossing t = ${tLine.toFixed(3)} s, rate ${playbackRate(tLine).toFixed(3)}, RB16B leads by ${lead.toFixed(1)} m (${(lead / CAR_SPEED).toFixed(3)} s)`)
}

if (failures.length) {
  console.error('photo finish check FAILED:\n- ' + failures.join('\n- '))
  process.exit(1)
}
console.log('photo finish check passed')
