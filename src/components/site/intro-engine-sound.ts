import { audioReady, loadSample, siteAudio } from './site-audio'

/**
 * Sound of the race-start intro, built from short recorded samples in `public/audio`: the start-light beep (one per
 * column of lights), then the engines, either the Mercedes W11 and the Red Bull RB16B of the battle shot (their pitch
 * and loudness follow its edit) or, if the poster stands in for it, one car crossing right to left.
 *
 * On a cold first load the browser keeps audio locked until the visitor has clicked or pressed a key, so everything
 * here quietly does nothing until then (see site-audio.ts). A sample that has not loaded is simply not played.
 */

/** What the engines do at time `t` of the battle shot (seconds): pitch of the firing tone, loudness, and where they are. */
export interface BattleSoundFrame {
  pitch: number
  level: number
  pan: number
}

export interface EngineSound {
  /** One column of the start lights comes on. */
  light(): void
  /** The two engines of the battle shot, driven by `curve`, for `duration` seconds. */
  battle(duration: number, curve: (t: number) => BattleSoundFrame): void
  /** One car crossing right to left in `duration` seconds (the poster fallback). */
  pass(duration: number): void
  /** Fades out whatever is playing and releases it. */
  stop(): void
}

const MASTER_GAIN = 0.5
const BEEP_GAIN = 0.8
const CURVE_STEP = 0.04
/** The recordings are of cars at speed already: `frame.pitch` of this value plays them at their own pitch. */
const NATURAL_PITCH = 380
const MIN_RATE = 0.6
/** Never faster than the recordings themselves: the edit's pitch climb would otherwise turn them into a scream. */
const MAX_RATE = 1
/** How loud each car is next to the other, and how far apart they sit in the stereo field. */
const W11_LEVEL = 0.55
const RB16B_LEVEL = 0.5
const SPREAD = 0.18

export function createEngineSound(): EngineSound {
  const audio = siteAudio()
  let master: GainNode | null = null
  let stopped = false
  let beep: AudioBuffer | null = null
  let w11: AudioBuffer | null = null
  let rb16b: AudioBuffer | null = null
  const sources: AudioBufferSourceNode[] = []
  if (audio) {
    void loadSample(audio, 'start-light-beep').then((buffer) => (beep = buffer))
    void loadSample(audio, 'w11-engine-loop').then((buffer) => (w11 = buffer))
    void loadSample(audio, 'rb16b-engine-loop').then((buffer) => (rb16b = buffer))
  }

  const output = (): { audio: AudioContext; master: GainNode } | null => {
    if (!audio || stopped || !audioReady(audio)) return null
    if (!master) {
      master = audio.createGain()
      master.gain.value = MASTER_GAIN
      master.connect(audio.destination)
    }
    return { audio, master }
  }

  /** A looping engine sample through its own level and pan; returns the controls to automate. */
  const engine = (ctx: AudioContext, to: AudioNode, buffer: AudioBuffer, at: number) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const level = ctx.createGain()
    level.gain.value = 0
    const pan = ctx.createStereoPanner()
    source.connect(level).connect(pan).connect(to)
    source.start(at)
    sources.push(source)
    return { source, level, pan }
  }
  const rateOf = (pitch: number) => Math.min(MAX_RATE, Math.max(MIN_RATE, pitch / NATURAL_PITCH))

  return {
    light() {
      const out = output()
      if (!out || !beep) return
      const source = out.audio.createBufferSource()
      source.buffer = beep
      const gain = out.audio.createGain()
      gain.gain.value = BEEP_GAIN
      source.connect(gain).connect(out.master)
      source.start(out.audio.currentTime + 0.01)
    },
    battle(duration, curve) {
      const out = output()
      if (!out || !w11 || !rb16b) return
      const now = out.audio.currentTime
      const first = engine(out.audio, out.master, w11, now)
      const second = engine(out.audio, out.master, rb16b, now)
      for (let t = 0; t <= duration + 1e-6; t += CURVE_STEP) {
        const frame = curve(t)
        const at = now + t
        const rate = rateOf(frame.pitch)
        first.source.playbackRate.linearRampToValueAtTime(rate, at)
        second.source.playbackRate.linearRampToValueAtTime(rate, at)
        // two cars side by side: spread them a little either side of where the pair is
        first.pan.pan.linearRampToValueAtTime(Math.max(-1, frame.pan - SPREAD), at)
        second.pan.pan.linearRampToValueAtTime(Math.min(1, frame.pan + SPREAD), at)
        first.level.gain.linearRampToValueAtTime(frame.level * W11_LEVEL, at)
        second.level.gain.linearRampToValueAtTime(frame.level * RB16B_LEVEL, at)
      }
      first.source.stop(now + duration)
      second.source.stop(now + duration)
    },
    pass(duration) {
      const out = output()
      if (!out || !w11) return
      const now = out.audio.currentTime
      const peak = now + duration * 0.55
      const end = now + duration
      const car = engine(out.audio, out.master, w11, now)
      // the pass climbs toward the peak, then drops after it
      car.source.playbackRate.setValueAtTime(0.8, now)
      car.source.playbackRate.linearRampToValueAtTime(1.3, peak)
      car.source.playbackRate.linearRampToValueAtTime(1, end)
      car.pan.pan.setValueAtTime(0.85, now)
      car.pan.pan.linearRampToValueAtTime(-0.85, end)
      car.level.gain.setValueAtTime(0, now)
      car.level.gain.linearRampToValueAtTime(0.5, now + duration * 0.2)
      car.level.gain.linearRampToValueAtTime(1, peak)
      car.level.gain.linearRampToValueAtTime(0, end)
      car.source.stop(end)
    },
    stop() {
      stopped = true
      const gain = master
      if (!audio || !gain) return
      gain.gain.cancelScheduledValues(audio.currentTime)
      gain.gain.setTargetAtTime(0, audio.currentTime, 0.04)
      globalThis.setTimeout(() => {
        for (const source of sources) {
          try {
            source.stop()
          } catch {
            /* already stopped */
          }
        }
        sources.length = 0
        gain.disconnect()
      }, 400)
      master = null
    },
  }
}
