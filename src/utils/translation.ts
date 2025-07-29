// Google Cloud Translation API utility
// Using the API key provided by the user

const GOOGLE_TRANSLATE_API_KEY = 'AIzaSyB9jxCpFclGwigqmjBZkam0OfRipy8x5sw';
const TRANSLATE_API_URL = 'https://translation.googleapis.com/language/translate/v2';

export interface TranslationCache {
  [key: string]: { [targetLang: string]: string };
}

// In-memory cache to avoid redundant API calls
const translationCache: TranslationCache = {};

export interface TranslationResult {
  translatedText: string;
  sourceLanguage?: string;
}

/**
 * Translate text using Google Cloud Translation API
 * @param text - Text to translate
 * @param targetLanguage - Target language code (e.g., 'es', 'fr', 'de')
 * @param sourceLanguage - Source language code (optional, auto-detect if not provided)
 * @returns Promise with translated text
 */
export async function translateText(
  text: string,
  targetLanguage: string,
  sourceLanguage: string = 'en'
): Promise<TranslationResult> {
  // Don't translate if target language is the same as source
  if (targetLanguage === sourceLanguage || targetLanguage === 'en') {
    return { translatedText: text, sourceLanguage };
  }

  // Check cache first
  const cacheKey = `${text}-${sourceLanguage}`;
  if (translationCache[cacheKey] && translationCache[cacheKey][targetLanguage]) {
    return {
      translatedText: translationCache[cacheKey][targetLanguage],
      sourceLanguage
    };
  }

  try {
    const response = await fetch(`${TRANSLATE_API_URL}?key=${GOOGLE_TRANSLATE_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: text,
        target: targetLanguage,
        source: sourceLanguage,
        format: 'text'
      }),
    });

    if (!response.ok) {
      throw new Error(`Translation API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Translation API error: ${data.error.message}`);
    }

    const translatedText = data.data.translations[0].translatedText;
    const detectedSourceLanguage = data.data.translations[0].detectedSourceLanguage || sourceLanguage;

    // Cache the result
    if (!translationCache[cacheKey]) {
      translationCache[cacheKey] = {};
    }
    translationCache[cacheKey][targetLanguage] = translatedText;

    return {
      translatedText,
      sourceLanguage: detectedSourceLanguage
    };
  } catch (error) {
    console.error('Translation error:', error);
    // Return original text if translation fails
    return { translatedText: text, sourceLanguage };
  }
}

/**
 * Translate multiple texts in batch
 * @param texts - Array of texts to translate
 * @param targetLanguage - Target language code
 * @param sourceLanguage - Source language code (optional)
 * @returns Promise with array of translated texts
 */
export async function translateTexts(
  texts: string[],
  targetLanguage: string,
  sourceLanguage: string = 'en'
): Promise<string[]> {
  if (targetLanguage === sourceLanguage || targetLanguage === 'en') {
    return texts;
  }

  try {
    const response = await fetch(`${TRANSLATE_API_URL}?key=${GOOGLE_TRANSLATE_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: texts,
        target: targetLanguage,
        source: sourceLanguage,
        format: 'text'
      }),
    });

    if (!response.ok) {
      throw new Error(`Translation API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Translation API error: ${data.error.message}`);
    }

    return data.data.translations.map((translation: { translatedText: string }) => translation.translatedText);
  } catch (error) {
    console.error('Batch translation error:', error);
    // Return original texts if translation fails
    return texts;
  }
}

/**
 * Get supported language codes for Google Translate
 */
export const SUPPORTED_LANGUAGES = {
  'en': 'English',
  'es': 'Spanish',
  'fr': 'French', 
  'de': 'German',
  'it': 'Italian',
  'pt': 'Portuguese',
  'zh': 'Chinese (Simplified)',
  'ja': 'Japanese',
  'ko': 'Korean',
  'ar': 'Arabic',
  'ru': 'Russian',
  'hi': 'Hindi',
  'th': 'Thai',
  'vi': 'Vietnamese',
  'tr': 'Turkish',
  'pl': 'Polish',
  'nl': 'Dutch',
  'sv': 'Swedish',
  'da': 'Danish',
  'no': 'Norwegian'
};

/**
 * Clear translation cache (useful for memory management)
 */
export function clearTranslationCache(): void {
  Object.keys(translationCache).forEach(key => delete translationCache[key]);
}

/**
 * Get cache statistics
 */
export function getCacheStats(): { entries: number; languages: number } {
  const entries = Object.keys(translationCache).length;
  const languages = new Set();
  
  Object.values(translationCache).forEach(langMap => {
    Object.keys(langMap).forEach(lang => languages.add(lang));
  });

  return { entries, languages: languages.size };
} 