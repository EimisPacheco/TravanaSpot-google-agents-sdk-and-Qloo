import React from 'react';
import { Search, MapPin, MessageSquare, Globe } from 'lucide-react';
import { useUITranslation } from '../hooks/useTranslation';

interface HeaderProps {
  selectedLanguage: string;
  onLanguageChange: (language: string) => void;
}

// Define static data outside component to prevent re-creation
const languages = [
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'es', name: 'Español', flag: '🇪🇸' },
  { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
  { code: 'it', name: 'Italiano', flag: '🇮🇹' },
  { code: 'pt', name: 'Português', flag: '🇵🇹' },
  { code: 'zh', name: '中文', flag: '🇨🇳' },
  { code: 'ja', name: '日本語', flag: '🇯🇵' },
  { code: 'ko', name: '한국어', flag: '🇰🇷' },
  { code: 'ar', name: 'العربية', flag: '🇸🇦' }
];

const uiTexts = {
  tagline: 'Your Airbnb Listing Assistant',
  subtitle1: 'Find your sweet spot, faster.',
  subtitle2: 'Smart search • Real sorting • Review intelligence',
  cta1: 'What Airbnb can\'t do',
  cta2: 'We make possible'
};

const Header: React.FC<HeaderProps> = ({ selectedLanguage, onLanguageChange }) => {
  // Use translation hook for UI texts
  const { translatedUI } = useUITranslation(uiTexts, selectedLanguage);

  return (
    <header className="bg-white shadow-sm border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="flex items-center">
                <div className="relative">
                  <MapPin className="h-8 w-8 text-blue-600" />
                  <MessageSquare className="h-4 w-4 text-teal-500 absolute -top-1 -right-1" />
                </div>
                <div className="ml-3">
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-teal-600 bg-clip-text text-transparent">
                    TravanaSpot
                  </h1>
                  <p className="text-xs text-gray-500 -mt-1">{translatedUI.tagline}</p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="hidden md:block">
            <div className="text-center">
              <p className="text-gray-800 text-sm font-semibold">
                {translatedUI.subtitle1}
              </p>
              <p className="text-gray-500 text-xs">
                {translatedUI.subtitle2}
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <div className="hidden lg:block text-right">
              <p className="text-xs text-gray-600">{translatedUI.cta1}</p>
              <p className="text-xs font-medium text-blue-600">{translatedUI.cta2}</p>
            </div>
            
            <button className="text-gray-500 hover:text-gray-700 transition-colors">
              <Search className="h-5 w-5" />
            </button>
            
            {/* Language Selector - Hidden */}
            <div className="hidden">
            <div className="flex items-center space-x-2 bg-gray-50 rounded-lg px-3 py-2 border border-gray-200">
              <Globe className="h-4 w-4 text-gray-600" />
              <select
                value={selectedLanguage}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="bg-transparent text-sm font-medium text-gray-700 focus:outline-none cursor-pointer"
              >
                {languages.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.flag} {language.name}
                  </option>
                ))}
              </select>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;