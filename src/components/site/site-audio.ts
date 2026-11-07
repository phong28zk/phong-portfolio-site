/**
 * One AudioContext for the whole site (the intro and the pit-stop transition both use it), created on first use.
 *
 * Browsers keep a context suspended until the visitor has interacted with the page, so a cold first load is usually
 * silent; the context is resumed by the first click or key press, and by every call that wants to play something.
 */
let shared: AudioContext | null | undefined
const samples = new Map<string, Promise<AudioBuffer | null>>()

/** The shared context, or null where Web Audio is not available. */
export function siteAudio(): AudioContext | null {
  if (shared !== undefined) return shared
  try {
    const audio = new AudioContext()
    const wake = () => void audio.resume()
    window.addEventListener('pointerdown', wake, { once: true })
    window.addEventListener('keydown', wake, { once: true })
    shared = audio
  } catch {
    shared = null
  }
  return shared
}

/** Tries to start the context and says whether sound will come out right now. */
export function audioReady(audio: AudioContext): boolean {
  if (audio.state === 'suspended') void audio.resume()
  return audio.state === 'running'
}

/**
 * Fetches and decodes `public/audio/<name>.mp3` once (decoding works while the context is still locked). Resolves to
 * null if it cannot be loaded, so a missing file only means silence.
 */
export function loadSample(audio: AudioContext, name: string): Promise<AudioBuffer | null> {
  let sample = samples.get(name)
  if (!sample) {
    sample = fetch(`/audio/${name}.mp3`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText))))
      .then((bytes) => audio.decodeAudioData(bytes))
      .catch(() => null)
    samples.set(name, sample)
  }
  return sample
}
