export interface SpeakResult {
  supported: boolean;
  spoken: boolean;
}

export function speakMessageSpanish(text: string): SpeakResult {
  const clean = text.trim();
  if (!clean) {
    return { supported: true, spoken: false };
  }

  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof window.SpeechSynthesisUtterance === 'undefined'
  ) {
    return { supported: false, spoken: false };
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new window.SpeechSynthesisUtterance(clean);
    utterance.lang = 'es-ES';
    utterance.rate = 0.95;
    utterance.pitch = 1;

    const voices = synth.getVoices ? synth.getVoices() : [];
    const spanishVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('es')) ?? null;
    if (spanishVoice) {
      utterance.voice = spanishVoice;
    }

    synth.speak(utterance);
    return { supported: true, spoken: true };
  } catch {
    return { supported: false, spoken: false };
  }
}

export function cancelSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}
