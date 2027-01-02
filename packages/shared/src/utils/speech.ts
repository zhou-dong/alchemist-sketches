/**
 * Fixes for the browser's built-in text-to-speech (Web Speech API), applied in one place so that every
 * page that speaks benefits without changing its own code.
 *
 * 1. Pronunciation: the browser voices read text literally and have no pronunciation dictionary, so some
 *    terms are respelled for the voice only. The text on screen is not changed.
 * 2. Chrome cut-offs: Chrome's network voices (the "Google" ones) stop a long utterance after about
 *    15 seconds. Calling pause() then resume() now and then keeps the utterance going.
 */

// [pattern, spoken form]. Add a line here when a term is mispronounced.
const PRONUNCIATIONS: [RegExp, string][] = [
  // "k-th" is read letter by letter ("k, t, h"); "kayth" is read as the word it should be.
  [/\bk-th\b/gi, 'kayth'],
];

/** The text to hand to the voice: the same words, respelled where the voice would get them wrong. */
export function toSpoken(text: string): string {
  return PRONUNCIATIONS.reduce((spoken, [pattern, replacement]) => spoken.replace(pattern, replacement), text);
}

const KEEP_ALIVE_INTERVAL_MS = 10_000;

let installed = false;
let keepAliveTimer: ReturnType<typeof setInterval> | undefined;

function startKeepAlive() {
  if (keepAliveTimer !== undefined) return;
  keepAliveTimer = setInterval(() => {
    if (!speechSynthesis.speaking) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = undefined;
      return;
    }
    // Do not touch speech the user has paused.
    if (speechSynthesis.paused) return;
    speechSynthesis.pause();
    speechSynthesis.resume();
  }, KEEP_ALIVE_INTERVAL_MS);
}

/**
 * Wrap `speechSynthesis.speak` once for the whole app: respell the text for the voice, and keep long
 * utterances from network voices alive. Safe to call more than once.
 */
export function installSpeechFixes(): void {
  if (installed || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  installed = true;

  const originalSpeak = speechSynthesis.speak.bind(speechSynthesis);
  speechSynthesis.speak = (utterance: SpeechSynthesisUtterance) => {
    utterance.text = toSpoken(utterance.text);
    // Local voices do not have the cut-off problem, and pausing them would only cause a small hiccup.
    if (!utterance.voice?.localService) startKeepAlive();
    originalSpeak(utterance);
  };
}
