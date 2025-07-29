const GOOGLE_SPEECH_API_KEY = 'AIzaSyB9jxCpFclGwigqmjBZkam0OfRipy8x5sw';

export interface SpeechRecognitionResult {
  transcript: string;
  confidence: number;
  isFinal: boolean;
}

export interface SpeechToTextOptions {
  language?: string;
  onResult: (result: SpeechRecognitionResult) => void;
  onError: (error: string) => void;
  onStart?: () => void;
  onEnd?: () => void;
}

class SpeechToTextService {
  private mediaRecorder: MediaRecorder | null = null;
  private audioContext: AudioContext | null = null;
  private websocket: WebSocket | null = null;
  private isRecording = false;
  private audioChunks: Blob[] = [];

  /**
   * Start recording and streaming to Google Speech-to-Text
   */
  async startRecording(options: SpeechToTextOptions): Promise<void> {
    try {
      // Check if required APIs are available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Speech recognition not supported in this browser');
      }

      if (!MediaRecorder) {
        throw new Error('Audio recording not supported in this browser');
      }

      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });

      // @ts-expect-error - webkitAudioContext is not in types but exists in Safari
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      // Use MediaRecorder with compatible format
      let recorderOptions = {};
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        recorderOptions = { mimeType: 'audio/webm;codecs=opus' };
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        recorderOptions = { mimeType: 'audio/mp4' };
      } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
        recorderOptions = { mimeType: 'audio/ogg;codecs=opus' };
      }
      
      this.mediaRecorder = new MediaRecorder(stream, recorderOptions);

      this.audioChunks = [];
      this.isRecording = true;

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = async () => {
        // Process accumulated audio chunks
        if (this.audioChunks.length > 0) {
          await this.processAudioBlob(new Blob(this.audioChunks), options);
        }
        this.cleanup();
        options.onEnd?.();
      };

      this.mediaRecorder.start(1000); // Collect data every second
      options.onStart?.();

    } catch (error) {
      console.error('Error starting speech recognition:', error);
      options.onError(error instanceof Error ? error.message : 'Failed to start recording');
    }
  }

  /**
   * Stop recording
   */
  stopRecording(): void {
    if (this.mediaRecorder && this.isRecording) {
      this.isRecording = false;
      this.mediaRecorder.stop();
      
      // Stop all tracks
      if (this.mediaRecorder.stream) {
        this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
      }
    }
  }

  /**
   * Process audio blob and send to Google Speech-to-Text API
   */
  private async processAudioBlob(audioBlob: Blob, options: SpeechToTextOptions): Promise<void> {
    try {
      // Convert audio blob to base64
      const audioBase64 = await this.blobToBase64(audioBlob);
      
      // Remove data URL prefix
      const audioContent = audioBase64.split(',')[1];

      const requestBody = {
        config: {
          encoding: 'WEBM_OPUS',
          // Omit sampleRateHertz for WEBM_OPUS - let Google detect it automatically
          languageCode: this.getLanguageCode(options.language),
          enableAutomaticPunctuation: true,
          model: 'latest_short'
        },
        audio: {
          content: audioContent
        }
      };

      const response = await fetch(
        `https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_SPEECH_API_KEY}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody)
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Speech API Error Details:', errorText);
        throw new Error(`Speech API error: ${response.status} ${response.statusText}. Details: ${errorText}`);
      }

      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const result = data.results[0];
        const alternative = result.alternatives[0];
        
        if (alternative && alternative.transcript) {
          options.onResult({
            transcript: alternative.transcript,
            confidence: alternative.confidence || 0.9,
            isFinal: true
          });
        }
      } else {
        options.onError('No speech detected. Please try speaking more clearly.');
      }

    } catch (error) {
      console.error('Error processing speech:', error);
      options.onError(error instanceof Error ? error.message : 'Failed to process speech');
    }
  }

  /**
   * Convert blob to base64
   */
  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Map language codes to Google Speech API format
   */
  private getLanguageCode(language?: string): string {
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

    return languageMap[language || 'en'] || 'en-US';
  }

  /**
   * Clean up resources
   */
  private cleanup(): void {
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    if (this.websocket) {
      this.websocket.close();
      this.websocket = null;
    }
    this.mediaRecorder = null;
    this.audioChunks = [];
  }

  /**
   * Check if recording is currently active
   */
  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }
}

// Export singleton instance
export const speechToTextService = new SpeechToTextService();

// Export hook for React components
export const useSpeechToText = () => {
  return {
    startRecording: (options: SpeechToTextOptions) => speechToTextService.startRecording(options),
    stopRecording: () => speechToTextService.stopRecording(),
    isRecording: () => speechToTextService.isCurrentlyRecording()
  };
}; 