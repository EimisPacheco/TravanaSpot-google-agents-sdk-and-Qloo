import { useState, useEffect, useCallback } from 'react';
import { translateText, translateTexts } from '../utils/translation';

export interface UseTranslationResult {
  translate: (text: string) => Promise<string>;
  translateBatch: (texts: string[]) => Promise<string[]>;
  isTranslating: boolean;
  translatedContent: { [key: string]: string };
}

/**
 * Custom hook for managing translations in React components
 * @param targetLanguage - Target language code
 * @param sourceLanguage - Source language code (default: 'en')
 * @returns Translation functions and state
 */
export function useTranslation(
  targetLanguage: string,
  sourceLanguage: string = 'en'
): UseTranslationResult {
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedContent, setTranslatedContent] = useState<{ [key: string]: string }>({});

  // Clear translated content when language changes
  useEffect(() => {
    setTranslatedContent({});
  }, [targetLanguage, sourceLanguage]);

  const translate = useCallback(async (text: string): Promise<string> => {
    if (!text || text.trim() === '') return text;
    
    // Check if already translated
    const cacheKey = `${text}-${targetLanguage}`;
    if (translatedContent[cacheKey]) {
      return translatedContent[cacheKey];
    }

    // Don't translate if target is same as source
    if (targetLanguage === sourceLanguage || targetLanguage === 'en') {
      return text;
    }

    setIsTranslating(true);
    try {
      const result = await translateText(text, targetLanguage, sourceLanguage);
      
      // Update translated content state
      setTranslatedContent(prev => ({
        ...prev,
        [cacheKey]: result.translatedText
      }));
      
      return result.translatedText;
    } catch (error) {
      console.error('Translation failed:', error);
      return text;
    } finally {
      setIsTranslating(false);
    }
  }, [targetLanguage, sourceLanguage, translatedContent]);

  const translateBatch = useCallback(async (texts: string[]): Promise<string[]> => {
    if (!texts || texts.length === 0) return texts;
    
    // Don't translate if target is same as source
    if (targetLanguage === sourceLanguage || targetLanguage === 'en') {
      return texts;
    }

    setIsTranslating(true);
    try {
      const translatedTexts = await translateTexts(texts, targetLanguage, sourceLanguage);
      
      // Update translated content state for batch
      const newTranslatedContent = { ...translatedContent };
      texts.forEach((text, index) => {
        const cacheKey = `${text}-${targetLanguage}`;
        newTranslatedContent[cacheKey] = translatedTexts[index];
      });
      
      setTranslatedContent(newTranslatedContent);
      
      return translatedTexts;
    } catch (error) {
      console.error('Batch translation failed:', error);
      return texts;
    } finally {
      setIsTranslating(false);
    }
  }, [targetLanguage, sourceLanguage, translatedContent]);

  return {
    translate,
    translateBatch,
    isTranslating,
    translatedContent
  };
}

/**
 * Hook for translating static UI text
 * @param uiTexts - Object with UI text keys and values
 * @param targetLanguage - Target language code
 * @returns Translated UI texts
 */
export function useUITranslation(
  uiTexts: { [key: string]: string },
  targetLanguage: string
) {
  const [translatedUI, setTranslatedUI] = useState<{ [key: string]: string }>(uiTexts);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const translateUI = async () => {
      if (targetLanguage === 'en') {
        setTranslatedUI(uiTexts);
        return;
      }

      setIsLoading(true);
      try {
        const textValues = Object.values(uiTexts);
        const translatedValues = await translateTexts(textValues, targetLanguage);
        
        const newTranslatedUI: { [key: string]: string } = {};
        Object.keys(uiTexts).forEach((key, index) => {
          newTranslatedUI[key] = translatedValues[index];
        });
        
        setTranslatedUI(newTranslatedUI);
      } catch (error) {
        console.error('UI translation failed:', error);
        setTranslatedUI(uiTexts); // Fall back to original
      } finally {
        setIsLoading(false);
      }
    };

    translateUI();
  }, [targetLanguage]); // Remove uiTexts from dependencies since it's now static

  return { translatedUI, isLoading };
} 