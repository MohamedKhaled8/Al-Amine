export const audio = {
  quranUrl(reciterId: string, surahNumber: number): string {
    const padded = String(surahNumber).padStart(3, '0');
    return `https://cdn.islamic.network/quran/audio-surah/128/ar.${reciterId}/${padded}.mp3`;
  },
  async speak(text: string): Promise<void> {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ar-SA';
      window.speechSynthesis.speak(utter);
    }
  },
};
