import React, { useState, useEffect } from 'react';
import { translateText } from '../utils/translation';

interface TranslatedTextProps {
  text: string;
  targetLanguage: string;
  sourceLanguage?: string;
  className?: string;
  fallback?: string;
  children?: React.ReactNode;
}

/**
 * Component that automatically translates text content
 * Displays a loading indicator while translating and falls back to original text on error
 */
const TranslatedText: React.FC<TranslatedTextProps> = ({
  text,
  targetLanguage,
  sourceLanguage = 'en',
  className = '',
  fallback,
  children
}) => {
  const [translatedText, setTranslatedText] = useState<string>(text);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const performTranslation = async () => {
      // Don't translate if target is same as source or if text is empty
      if (targetLanguage === sourceLanguage || targetLanguage === 'en' || !text.trim()) {
        setTranslatedText(text);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const result = await translateText(text, targetLanguage, sourceLanguage);
        setTranslatedText(result.translatedText);
      } catch (err) {
        console.error('Translation error:', err);
        setError(err instanceof Error ? err.message : 'Translation failed');
        setTranslatedText(fallback || text); // Use fallback or original text
      } finally {
        setIsLoading(false);
      }
    };

    performTranslation();
  }, [text, targetLanguage, sourceLanguage, fallback]);

  // Show loading indicator
  if (isLoading) {
    return (
      <span className={`${className} inline-flex items-center text-gray-500`}>
        <svg className="animate-spin -ml-1 mr-2 h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        Translating...
      </span>
    );
  }

  // Show error state if needed (optional, usually we just show original text)
  if (error && !fallback) {
    return (
      <span className={`${className} text-red-500`} title={`Translation error: ${error}`}>
        {text}
      </span>
    );
  }

  // Render translated text
  return (
    <span className={className} title={targetLanguage !== 'en' ? `Original: ${text}` : undefined}>
      {translatedText}
      {children}
    </span>
  );
};

export default TranslatedText; 