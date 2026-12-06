/** Thin wrapper around the Web Speech API that prefers a British voice. */

export const speechSupported = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

let language = 'en-GB';
/** Set the language used to pick a voice (follows the chosen alphabet). */
export function setSpeechLang(lang: string): void {
  language = lang;
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const base = language.split('-')[0] ?? 'en';
  return (
    voices.find((v) => v.lang.replace('_', '-') === language) ??
    voices.find((v) => v.lang.startsWith(base)) ??
    voices[0]
  );
}

let runId = 0;

export function stopSpeaking(): void {
  runId++;
  if (speechSupported()) window.speechSynthesis.cancel();
}

/** Speak one phrase. Resolves when finished (or immediately if unsupported). */
export function speak(text: string, rate = 1): Promise<void> {
  if (!speechSupported()) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? language;
    u.rate = rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

/**
 * Speak a list of words one by one, calling onWord(i) before each
 * (used to highlight the tile being read). Cancelled by stopSpeaking().
 */
export async function speakSequence(
  words: readonly string[],
  onWord: (index: number) => void,
  rate = 1,
): Promise<void> {
  stopSpeaking();
  const id = runId;
  for (let i = 0; i < words.length; i++) {
    if (id !== runId) return;
    onWord(i);
    await speak(words[i] as string, rate);
  }
  if (id === runId) onWord(-1);
}
