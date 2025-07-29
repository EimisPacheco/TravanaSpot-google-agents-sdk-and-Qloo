// Quick test script for Google Cloud Translation API
const GOOGLE_TRANSLATE_API_KEY = 'AIzaSyB9jxCpFclGwigqmjBZkam0OfRipy8x5sw';
const TRANSLATE_API_URL = 'https://translation.googleapis.com/language/translate/v2';

async function testTranslation() {
  const testTexts = [
    'Hello, how are you?',
    'Your Personal Airbnb Assistant',
    'Interactive Map View',
    'No natural language search'
  ];

  const targetLanguages = ['es', 'fr', 'de', 'pt'];

  console.log('Testing Google Cloud Translation API...\n');

  for (const lang of targetLanguages) {
    console.log(`\n=== Testing ${lang.toUpperCase()} ===`);
    
    for (const text of testTexts) {
      try {
        const response = await fetch(`${TRANSLATE_API_URL}?key=${GOOGLE_TRANSLATE_API_KEY}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            q: text,
            target: lang,
            source: 'en',
            format: 'text'
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        
        if (data.error) {
          console.error(`❌ Error: ${data.error.message}`);
        } else {
          const translatedText = data.data.translations[0].translatedText;
          console.log(`✅ "${text}" → "${translatedText}"`);
        }
      } catch (error) {
        console.error(`❌ Failed to translate "${text}":`, error.message);
      }
    }
  }
}

// Run the test
if (typeof window === 'undefined') {
  // Node.js environment
  const fetch = require('node-fetch');
  testTranslation();
} else {
  // Browser environment
  testTranslation();
} 