/**
 * Synthesised pass-by of a V6 hybrid at full chat, built from oscillators and filtered noise in Web Audio, so there
 * is no audio file to download or license. The car crosses right to left: the sound pans with it, climbs with the
 * acceleration, then drops a little after the closest point (Doppler).
 *
 * Browsers keep an AudioContext suspended until the visitor has interacted with the page, so on a cold first load this
 * is usually silent; `resume()` is retried on the first click or key press.
 */
export interface EngineSound {
  /** Starts the pass now; `duration` is how long the car takes to cross, in seconds. A no-op if the browser blocks audio. */
  pass(duration: number): void
  /** Fades out and releases the audio context. */
  stop(): void
}

const PEAK_GAIN = 0.22

export function createEngineSound(): EngineSound {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let stopped = false
  let wake: (() => void) | null = null

  try {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    // A suspended context is resumed by the first gesture the visitor makes.
    wake = () => void ctx?.resume()
    window.addEventListener('pointerdown', wake, { once: true })
    window.addEventListener('keydown', wake, { once: true })
  } catch {
    ctx = null
  }

  const noiseBuffer = (audio: AudioContext) => {
    const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    return buffer
  }

  return {
    pass(duration) {
      const audio = ctx
      if (!audio || !master || stopped) return
      void audio.resume()
      if (audio.state !== 'running') return
      const now = audio.currentTime
      const end = now + duration
      const peak = now + duration * 0.55

      const pan = audio.createStereoPanner()
      pan.pan.setValueAtTime(0.85, now)
      pan.pan.linearRampToValueAtTime(-0.85, end)
      pan.connect(master)

      const tone = audio.createBiquadFilter()
      tone.type = 'lowpass'
      tone.Q.value = 2.2
      tone.frequency.setValueAtTime(900, now)
      tone.frequency.exponentialRampToValueAtTime(4200, peak)
      tone.frequency.exponentialRampToValueAtTime(1500, end)
      tone.connect(pan)

      // Firing frequency of a V6 near 11,000 rpm is about 550 Hz; the pass climbs toward it, then drops after the peak.
      const pitch = (osc: OscillatorNode, scale: number) => {
        osc.frequency.setValueAtTime(190 * scale, now)
        osc.frequency.exponentialRampToValueAtTime(540 * scale, peak)
        osc.frequency.exponentialRampToValueAtTime(430 * scale, end)
      }
      const voices: OscillatorNode[] = []
      for (const [type, scale, level] of [
        ['sawtooth', 1, 0.5],
        ['sawtooth', 1.012, 0.4],
        ['square', 0.5, 0.25],
      ] as const) {
        const osc = audio.createOscillator()
        osc.type = type
        pitch(osc, scale)
        const gain = audio.createGain()
        gain.gain.value = level
        osc.connect(gain).connect(tone)
        osc.start(now)
        osc.stop(end + 0.05)
        voices.push(osc)
      }

      // Intake and tyre roar: band-passed noise that swells with the car and fades behind it.
      const hiss = audio.createBufferSource()
      hiss.buffer = noiseBuffer(audio)
      hiss.loop = true
      const band = audio.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = 2400
      band.Q.value = 0.7
      const hissGain = audio.createGain()
      hissGain.gain.value = 0.18
      hiss.connect(band).connect(hissGain).connect(pan)
      hiss.start(now)
      hiss.stop(end + 0.05)

      // Overall level: quick swell in, loudest at the closest point, gone as the car leaves the frame.
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(0, now)
      master.gain.linearRampToValueAtTime(PEAK_GAIN * 0.5, now + duration * 0.2)
      master.gain.linearRampToValueAtTime(PEAK_GAIN, peak)
      master.gain.linearRampToValueAtTime(0, end)
    },
    stop() {
      stopped = true
      if (wake) {
        window.removeEventListener('pointerdown', wake)
        window.removeEventListener('keydown', wake)
      }
      const audio = ctx
      if (!audio || !master) return
      master.gain.cancelScheduledValues(audio.currentTime)
      master.gain.setTargetAtTime(0, audio.currentTime, 0.04)
      globalThis.setTimeout(() => void audio.close().catch(() => {}), 300)
      ctx = null
    },
  }
}
