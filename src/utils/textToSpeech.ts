import { Send, MessageCircle, Sparkles, Zap, Mic, MicOff, Volume2, VolumeX, Pause, Play, ChevronDown } from 'lucide-react';

export interface TextToSpeechOptions {
  voice?: SpeechSynthesisVoice;
  rate?: number;
  pitch?: number;
  volume?: number;
  language?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
}

export interface TextToSpeechResult {
  speak: (text: string, options?: TextToSpeechOptions) => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  isSpeaking: () => boolean;
  isPaused: () => boolean;
  getVoices: () => SpeechSynthesisVoice[];
  getVoiceByLanguage: (language: string) => SpeechSynthesisVoice | null;
}

class TextToSpeechService {
  private synth: SpeechSynthesis;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private isCurrentlySpeaking = false;
  private isCurrentlyPaused = false;

  constructor() {
    this.synth = window.speechSynthesis;
  }

  /**
   * Get all available voices
   */
  getVoices(): SpeechSynthesisVoice[] {
    return this.synth.getVoices();
  }

  /**
   * Find the best voice for a given language
   */
  getVoiceByLanguage(language: string): SpeechSynthesisVoice | null {
    const voices = this.getVoices();
    
    // Language code mapping for better voice selection
    const languageMap: { [key: string]: string[] } = {
      'en': ['en-US', 'en-GB', 'en-AU', 'en'],
      'es': ['es-ES', 'es-MX', 'es-AR', 'es'],
      'fr': ['fr-FR', 'fr-CA', 'fr'],
      'de': ['de-DE', 'de-AT', 'de'],
      'it': ['it-IT', 'it'],
      'pt': ['pt-BR', 'pt-PT', 'pt'],
      'zh': ['zh-CN', 'zh-TW', 'zh-HK', 'zh'],
      'ja': ['ja-JP', 'ja'],
      'ko': ['ko-KR', 'ko'],
      'ar': ['ar-SA', 'ar-EG', 'ar']
    };

    const targetLanguages = languageMap[language] || [language];

    // Try to find exact language match
    for (const targetLang of targetLanguages) {
      const exactMatch = voices.find(voice => 
        voice.lang.toLowerCase().startsWith(targetLang.toLowerCase())
      );
      if (exactMatch) return exactMatch;
    }

    // Fallback to default voice
    return voices.find(voice => voice.default) || voices[0] || null;
  }

  /**
   * Speak the given text
   */
  speak(text: string, options: TextToSpeechOptions = {}): void {
    // Stop any current speech
    this.stop();

    if (!text || text.trim() === '') return;

    // Check if Web Speech API is supported
    if (!('speechSynthesis' in window)) {
      options.onError?.('Text-to-speech is not supported in this browser');
      return;
    }

    // Create new utterance
    this.currentUtterance = new SpeechSynthesisUtterance(text);

    // Set voice
    if (options.voice) {
      this.currentUtterance.voice = options.voice;
    } else if (options.language) {
      const voice = this.getVoiceByLanguage(options.language);
      if (voice) {
        this.currentUtterance.voice = voice;
      }
    }

    // Set speech parameters
    this.currentUtterance.rate = options.rate ?? 1.0;
    this.currentUtterance.pitch = options.pitch ?? 1.0;
    this.currentUtterance.volume = options.volume ?? 1.0;

    // Set language if voice doesn't handle it
    if (options.language && !this.currentUtterance.voice) {
      this.currentUtterance.lang = this.mapLanguageCode(options.language);
    }

    // Set event handlers
    this.currentUtterance.onstart = () => {
      this.isCurrentlySpeaking = true;
      this.isCurrentlyPaused = false;
      options.onStart?.();
    };

    this.currentUtterance.onend = () => {
      this.isCurrentlySpeaking = false;
      this.isCurrentlyPaused = false;
      this.currentUtterance = null;
      options.onEnd?.();
    };

    this.currentUtterance.onerror = (event) => {
      this.isCurrentlySpeaking = false;
      this.isCurrentlyPaused = false;
      this.currentUtterance = null;
      options.onError?.(event.error || 'Speech synthesis error');
    };

    this.currentUtterance.onpause = () => {
      this.isCurrentlyPaused = true;
    };

    this.currentUtterance.onresume = () => {
      this.isCurrentlyPaused = false;
    };

    // Start speaking
    this.synth.speak(this.currentUtterance);
  }

  /**
   * Stop current speech
   */
  stop(): void {
    if (this.synth.speaking || this.synth.pending) {
      this.synth.cancel();
    }
    this.isCurrentlySpeaking = false;
    this.isCurrentlyPaused = false;
    this.currentUtterance = null;
  }

  /**
   * Pause current speech
   */
  pause(): void {
    if (this.synth.speaking && !this.synth.paused) {
      this.synth.pause();
    }
  }

  /**
   * Resume paused speech
   */
  resume(): void {
    if (this.synth.paused) {
      this.synth.resume();
    }
  }

  /**
   * Check if currently speaking
   */
  isSpeaking(): boolean {
    return this.isCurrentlySpeaking || this.synth.speaking;
  }

  /**
   * Check if currently paused
   */
  isPaused(): boolean {
    return this.isCurrentlyPaused || this.synth.paused;
  }

  /**
   * Map language codes to Speech API format
   */
  private mapLanguageCode(language: string): string {
    const languageMap: { [key: string]: string } = {
      'en': 'en-US',
      'es': 'es-ES',
      'fr': 'fr-FR',
      'de': 'de-DE',
      'it': 'it-IT',
      'pt': 'pt-BR',
      'zh': 'zh-CN',
      'ja': 'ja-JP',
      'ko': 'ko-KR',
      'ar': 'ar-SA'
    };

    return languageMap[language] || language;
  }
}

// Export singleton instance
export const textToSpeechService = new TextToSpeechService();

// Export React hook
export const useTextToSpeech = (): TextToSpeechResult => {
  return {
    speak: (text: string, options?: TextToSpeechOptions) => 
      textToSpeechService.speak(text, options),
    stop: () => textToSpeechService.stop(),
    pause: () => textToSpeechService.pause(),
    resume: () => textToSpeechService.resume(),
    isSpeaking: () => textToSpeechService.isSpeaking(),
    isPaused: () => textToSpeechService.isPaused(),
    getVoices: () => textToSpeechService.getVoices(),
    getVoiceByLanguage: (language: string) => textToSpeechService.getVoiceByLanguage(language)
  };
}; 