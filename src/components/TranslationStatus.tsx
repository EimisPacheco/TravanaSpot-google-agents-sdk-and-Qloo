import React from 'react';
import { Globe, CheckCircle, AlertCircle, Loader } from 'lucide-react';

interface TranslationStatusProps {
  isTranslating: boolean;
  targetLanguage: string;
  translatedCount?: number;
  totalCount?: number;
  error?: string | null;
}

const TranslationStatus: React.FC<TranslationStatusProps> = ({
  isTranslating,
  targetLanguage,
  translatedCount = 0,
  totalCount = 0,
  error
}) => {
  // Don't show for English
  if (targetLanguage === 'en') {
    return null;
  }

  const getLanguageName = (code: string): string => {
    const languages: { [key: string]: string } = {
      'es': 'Spanish',
      'fr': 'French',
      'de': 'German',
      'it': 'Italian',
      'pt': 'Portuguese',
      'zh': 'Chinese',
      'ja': 'Japanese',
      'ko': 'Korean',
      'ar': 'Arabic',
      'ru': 'Russian',
      'hi': 'Hindi'
    };
    return languages[code] || code.toUpperCase();
  };

  const getStatusColor = () => {
    if (error) return 'bg-red-50 border-red-200 text-red-800';
    if (isTranslating) return 'bg-blue-50 border-blue-200 text-blue-800';
    return 'bg-green-50 border-green-200 text-green-800';
  };

  const getStatusIcon = () => {
    if (error) return <AlertCircle className="h-4 w-4" />;
    if (isTranslating) return <Loader className="h-4 w-4 animate-spin" />;
    return <CheckCircle className="h-4 w-4" />;
  };

  const getStatusText = () => {
    if (error) return `Translation Error: ${error}`;
    if (isTranslating && totalCount > 0) {
      return `Translating to ${getLanguageName(targetLanguage)}... (${translatedCount}/${totalCount})`;
    }
    if (isTranslating) return `Translating to ${getLanguageName(targetLanguage)}...`;
    return `Translated to ${getLanguageName(targetLanguage)}`;
  };

  return (
    <div className={`fixed top-20 right-4 z-50 p-3 rounded-lg border shadow-lg transition-all duration-300 ${getStatusColor()}`}>
      <div className="flex items-center space-x-2">
        <Globe className="h-4 w-4" />
        {getStatusIcon()}
        <span className="text-sm font-medium">
          {getStatusText()}
        </span>
      </div>
      
      {/* Progress bar for batch translations */}
      {isTranslating && totalCount > 0 && (
        <div className="mt-2 w-full bg-white bg-opacity-50 rounded-full h-1.5">
          <div 
            className="bg-current h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${(translatedCount / totalCount) * 100}%` }}
          />
        </div>
      )}
      
      {/* Google Translate attribution */}
      <div className="mt-1 text-xs opacity-75">
        Powered by Google Translate
      </div>
    </div>
  );
};

export default TranslationStatus; 