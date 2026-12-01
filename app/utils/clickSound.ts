let audioContext: AudioContext | null = null;
let clickBuffer: AudioBuffer | null = null;
let bufferLoadPromise: Promise<void> | null = null;
let htmlAudioFallback: HTMLAudioElement | null = null;

const CLICK_SOUND_URL = "/ipod/sounds/ipod_click.wav";

const getAudioContext = (): AudioContext | null => {
  if (typeof window === "undefined") return null;
  if (!audioContext) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
    }
  }
  return audioContext;
};

const loadClickBuffer = async (): Promise<void> => {
  const ctx = getAudioContext();
  if (!ctx || clickBuffer) return;

  if (!bufferLoadPromise) {
    bufferLoadPromise = fetch(CLICK_SOUND_URL)
      .then((res) => res.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((decoded) => {
        clickBuffer = decoded;
      })
      .catch(() => {
        bufferLoadPromise = null;
      });
  }

  await bufferLoadPromise;
};

export const preloadClickSound = (): void => {
  if (typeof window === "undefined") return;
  void loadClickBuffer();
};

export const playClickSound = (): void => {
  if (typeof window === "undefined") return;

  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    if (clickBuffer) {
      const source = ctx.createBufferSource();
      source.buffer = clickBuffer;
      const gain = ctx.createGain();
      gain.gain.value = 0.65;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(0);
      return;
    }
    void loadClickBuffer();
  }

  if (!htmlAudioFallback) {
    htmlAudioFallback = new Audio(CLICK_SOUND_URL);
    htmlAudioFallback.volume = 0.65;
  }
  const clone = htmlAudioFallback.cloneNode(true) as HTMLAudioElement;
  clone.volume = 0.65;
  void clone.play().catch(() => {});
};
