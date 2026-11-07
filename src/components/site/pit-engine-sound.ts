import { LAUNCH_AT } from './pit-stop-controller'
import { audioReady, loadSample, siteAudio } from './site-audio'

/**
 * The sound of the pit-stop transition: a recording of a Red Bull pit stop (`public/audio/pit-stop.mp3`, wheel guns,
 * clunks and the car, with the music filtered off), played across the whole transition, coming in from the right and
 * leaving to the left. Silent until the browser lets the page play audio (a click on the link that starts the
 * transition is enough).
 */

export interface PitEngineSound {
  /** Plays the whole sequence now; `timeScale` is the speed the timeline runs at (1 normally). */
  play(timeScale: number): void
  /** Cuts it off, quickly. */
  stop(): void
}

const PEAK_GAIN = 0.55
/** The picture starts (seconds into the timeline) and the car has gone by this long after the launch begins. */
const START_AT = 0
const LAUNCH_LEN = 0.4
const FADE_LEN = 0.15

export function createPitEngineSound(): PitEngineSound {
  const audio = siteAudio()
  let sample: AudioBuffer | null = null
  let master: GainNode | null = null
  let source: AudioBufferSourceNode | null = null
  if (audio) void loadSample(audio, 'pit-stop').then((buffer) => (sample = buffer))

  const stop = () => {
    if (!audio) return
    const now = audio.currentTime
    const gain = master
    const playing = source
    master = null
    source = null
    if (!gain) return
    gain.gain.cancelScheduledValues(now)
    gain.gain.setTargetAtTime(0, now, 0.02)
    globalThis.setTimeout(() => {
      try {
        playing?.stop()
      } catch {
        /* already stopped */
      }
      gain.disconnect()
    }, 300)
  }

  return {
    stop,
    play(timeScale) {
      if (!audio) return
      stop()
      if (!sample || !audioReady(audio)) return
      const now = audio.currentTime + 0.02
      const at = (t: number) => now + t / timeScale
      const gain = audio.createGain()
      gain.gain.setValueAtTime(0, now)
      gain.connect(audio.destination)
      const pan = audio.createStereoPanner()
      pan.connect(gain)
      const voice = audio.createBufferSource()
      voice.buffer = sample
      // the recording is a little longer than the transition: play it just fast enough to finish with it
      voice.playbackRate.value = (timeScale * sample.duration) / (LAUNCH_AT + LAUNCH_LEN + FADE_LEN - START_AT)
      voice.connect(pan)
      master = gain
      source = voice

      const gone = LAUNCH_AT + LAUNCH_LEN
      // in from the right, settled in the middle of the box through the stop, away to the left on the launch
      pan.pan.setValueAtTime(0.7, at(START_AT))
      pan.pan.linearRampToValueAtTime(0, at(START_AT + 0.7))
      pan.pan.setValueAtTime(0, at(LAUNCH_AT))
      pan.pan.linearRampToValueAtTime(-0.9, at(gone))
      gain.gain.setValueAtTime(0, at(START_AT))
      gain.gain.linearRampToValueAtTime(PEAK_GAIN, at(START_AT + 0.12))
      gain.gain.setValueAtTime(PEAK_GAIN, at(gone))
      gain.gain.linearRampToValueAtTime(0, at(gone + FADE_LEN))
      voice.start(at(START_AT))
      voice.stop(at(gone + FADE_LEN))
    },
  }
}
