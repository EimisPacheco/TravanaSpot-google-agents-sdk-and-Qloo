import React, { useState, useRef, useEffect } from 'react';
import { Send, MessageCircle, Sparkles, Mic, MicOff, Volume2, VolumeX, Pause, Play, ChevronDown } from 'lucide-react';
import { ChatMessage } from '../types';
import TranslatedText from './TranslatedText';
import { useSpeechToText, SpeechRecognitionResult } from '../utils/speechToText';
import { useTextToSpeech } from '../utils/textToSpeech';

interface ChatInterfaceProps {
  onSearch: (query: string, listings?: unknown[], responseMetadata?: { error_type?: string; needs_more_info?: boolean }) => void;
  isSearching: boolean;
  selectedLanguage?: string;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ onSearch, isSearching, selectedLanguage = 'en' }) => {
  const initialMessage = "Hi! I'm Little Airby, your personal Airbnb assistant powered by AI. Unlike Airbnb's limited search, I understand natural language and sort results exactly how YOU want them - cheapest first, most reviewed, highest rated. What kind of place are you looking for? 🎯";
  
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      type: 'assistant',
      content: initialMessage,
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [placeholderText, setPlaceholderText] = useState("Ask me anything - I understand natural language and sort results YOUR way...");
  const [speechText, setSpeechText] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [currentSpeakingId, setCurrentSpeakingId] = useState<string | null>(null);
  const [autoSpeakEnabled, setAutoSpeakEnabled] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [currentLoadingMessageId, setCurrentLoadingMessageId] = useState<string | null>(null);
  const [localIsSearching, setLocalIsSearching] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { startRecording, stopRecording } = useSpeechToText();
  const { speak, stop: stopSpeaking, pause: pauseSpeaking, resume: resumeSpeaking, isSpeaking, isPaused } = useTextToSpeech();

  // Translate placeholder text when language changes
  useEffect(() => {
    const translatePlaceholder = async () => {
      if (selectedLanguage === 'en') {
        setPlaceholderText("Ask me anything - I understand natural language and sort results YOUR way...");
      } else {
        try {
          const response = await fetch(`https://translation.googleapis.com/language/translate/v2?key=AIzaSyB9jxCpFclGwigqmjBZkam0OfRipy8x5sw`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              q: "Ask me anything - I understand natural language and sort results YOUR way...",
              target: selectedLanguage,
              source: 'en',
              format: 'text'
            }),
          });
          const data = await response.json();
          if (data.data?.translations?.[0]) {
            setPlaceholderText(data.data.translations[0].translatedText);
          }
        } catch (error) {
          console.error('Error translating placeholder:', error);
        }
      }
    };
    translatePlaceholder();
  }, [selectedLanguage]);

  // Load available voices and filter for Aaron/Martha
  useEffect(() => {
    const loadVoices = () => {
      const allVoices = window.speechSynthesis.getVoices();
      
      // Filter for Aaron (male) and Martha (female) voices
      const filteredVoices = allVoices.filter(voice => {
        const voiceName = voice.name.toLowerCase();
        return voiceName.includes('aaron') || voiceName.includes('martha');
      });
      
      // If no Aaron/Martha voices found, create fallback options
      if (filteredVoices.length === 0) {
        // Find best male and female voices as fallbacks
        const languageMap: { [key: string]: string[] } = {
          'en': ['en-US', 'en-GB', 'en-AU'],
          'es': ['es-ES', 'es-MX'],
          'fr': ['fr-FR', 'fr-CA'],
          'de': ['de-DE'],
          'it': ['it-IT'],
          'pt': ['pt-BR', 'pt-PT']
        };
        
        const targetLanguages = languageMap[selectedLanguage] || [selectedLanguage];
        const languageVoices = allVoices.filter(voice => 
          targetLanguages.some(lang => voice.lang.startsWith(lang))
        );
        
        // Find male and female voices
        const maleVoice = languageVoices.find(voice => {
          const name = voice.name.toLowerCase();
          return name.includes('male') || name.includes('man') || 
                 name.includes('david') || name.includes('daniel') ||
                 name.includes('alex') || name.includes('george');
        });
        
        const femaleVoice = languageVoices.find(voice => {
          const name = voice.name.toLowerCase();
          return name.includes('female') || name.includes('woman') || 
                 name.includes('sara') || name.includes('anna') ||
                 name.includes('samantha') || name.includes('victoria');
        });
        
        const fallbackVoices = [];
        if (maleVoice) fallbackVoices.push(maleVoice);
        if (femaleVoice) fallbackVoices.push(femaleVoice);
        
        setAvailableVoices(fallbackVoices.length > 0 ? fallbackVoices : languageVoices.slice(0, 2));
      } else {
        setAvailableVoices(filteredVoices);
      }
      
      // Auto-select default voice (prefer female/Martha)
      if (!selectedVoice && filteredVoices.length > 0) {
        const martha = filteredVoices.find(voice => voice.name.toLowerCase().includes('martha'));
        const aaron = filteredVoices.find(voice => voice.name.toLowerCase().includes('aaron'));
        setSelectedVoice(martha || aaron || filteredVoices[0]);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [selectedLanguage, selectedVoice]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Helper function to remove loading messages
  const removeLoadingMessage = () => {
    if (currentLoadingMessageId) {
      setMessages(prev => prev.filter(msg => msg.id !== currentLoadingMessageId));
      setCurrentLoadingMessageId(null);
      console.log('🗑️ Removed loading message with ID:', currentLoadingMessageId);
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Auto-resize textarea with max height limit
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      // Limit to maximum 2 lines (approximately 80px total)
      const maxHeight = 80; // This allows for 2 lines of text plus padding
      textareaRef.current.style.height = Math.min(scrollHeight, maxHeight) + 'px';
    }
  }, [inputValue]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isSearching) return;

    console.log('🎯 CHAT INTERFACE - Starting handleSubmit');
    console.log('📝 Input value:', inputValue);

    // Add user message to chat first
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = inputValue;
    setInputValue('');
    console.log('💬 User message added to chat:', userMessage);

    // Set the loading message ID without adding a static message
    const loadingId = `loading-${Date.now()}`;
    setCurrentLoadingMessageId(loadingId);
    console.log('⏳ Loading state initialized with ID:', loadingId);

    // Set local state to prevent multiple submissions
    setLocalIsSearching(true);

    try {
      // Call Google ADK Multi-Agent System for AI-powered intent analysis and search
      console.log('🚀 PHASE 1: CALLING ADK MULTI-AGENT SYSTEM...');
              const response = await fetch('https://us-central1-argon-acumen-268900.cloudfunctions.net/adk-travanaspot-agent-qloo-enhanced', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'search',  // Phase 1: Fast search only, no review analysis 
          message: currentInput
          // Let AI determine sort preference from natural language - don't override
        }),
      });

      console.log('📡 Cloud Function response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`Cloud Function error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      console.log('📊 Cloud Function response data:', data);
      
      // 🎯 LOG DETAILED AI ANALYSIS RESULTS IN UI CONSOLE
      if (data.results?.intent_analysis) {
        const analysis = data.results.intent_analysis;
        console.log('\n🎯 ===== AI ANALYSIS RESULTS (UI CONSOLE) =====');
        console.log('📝 USER INPUT:', currentInput);
        console.log('🎯 Intent Type:', analysis.intent_type);
        console.log('🔍 Needs Search:', analysis.needs_search);
        
        if (analysis.search_params) {
          const params = analysis.search_params;
          
          // Location Analysis
          if (params.location_hierarchy) {
            console.log('\n📍 LOCATION ANALYSIS:');
            console.log('   🌍 Country:', params.location_hierarchy.country || 'Not detected');
            console.log('   🏛️ State/Province:', params.location_hierarchy.state_province || 'Not detected');
            console.log('   🏙️ City:', params.location_hierarchy.city || 'Not detected');
            console.log('   🏘️ Neighborhood:', params.location_hierarchy.neighborhood || 'Not detected');
            console.log('   🗺️ Landmark:', params.location_hierarchy.landmark || 'Not detected');
          }
          
          // Guest Analysis
          console.log('\n👥 GUEST ANALYSIS:');
          console.log('   👥 Guest Count:', params.guest_count);
          console.log('   👨‍👩‍👧‍👦 Guest Type:', params.guest_type || 'Not detected');
          
          // Price Analysis
          console.log('\n💰 PRICE ANALYSIS:');
          if (params.price_range) {
            console.log('   💵 Specific Range:', params.price_range);
            if (params.price_range.min) console.log('      ⬆️ Minimum: $' + params.price_range.min);
            if (params.price_range.max) console.log('      ⬇️ Maximum: $' + params.price_range.max);
            if (params.price_range.exact) console.log('      🎯 Exact: $' + params.price_range.exact);
          } else {
            console.log('   💵 Specific Range: Not detected');
          }
          console.log('   📊 General Preference:', params.price_preference || 'Not detected');
          
          // Landmark & Proximity Analysis
          console.log('\n🏛️ LANDMARK & PROXIMITY ANALYSIS:');
          console.log('   🗿 Landmark:', params.landmark || 'Not detected');
          if (params.proximity_info) {
            console.log('   📍 Proximity Info:', params.proximity_info);
            console.log('      🎯 Proximity To:', params.proximity_info.proximity_to || 'Not specified');
            console.log('      📝 Proximity Words:', params.proximity_info.proximity_words || []);
            console.log('      📏 Distance:', params.proximity_info.distance || 'Not specified');
          } else {
            console.log('   📍 Proximity Info: Not detected');
          }
          
          // Other Preferences
          console.log('\n🏨 OTHER PREFERENCES:');
          console.log('   🧹 Cleaning Fee:', params.cleaning_fee_preference || 'no_preference');
          console.log('   🏨 Amenities:', params.amenities || []);
          console.log('   📊 Sort Preference:', params.sort_preference || 'smart');
        }
        
        // AI Intelligence Metrics
        console.log('\n🧠 AI INTELLIGENCE METRICS:');
        console.log('   🎯 Confidence:', (analysis.confidence * 100).toFixed(1) + '%');
        console.log('   🧠 Reasoning:', analysis.reasoning);
        
        // Debug Info
        if (analysis.extracted_info) {
          console.log('\n🔍 EXTRACTION DEBUG INFO:');
          console.log('   📍 Location Detected:', analysis.extracted_info.location_detected || false);
          console.log('   👥 Guest Count Detected:', analysis.extracted_info.guest_count_detected || false);
          console.log('   💰 Price Keywords:', analysis.extracted_info.price_keywords || []);
          console.log('   🧹 Cleaning Fee Mentioned:', analysis.extracted_info.cleaning_fee_mentioned || false);
          console.log('   📊 Sort Keywords:', analysis.extracted_info.sort_keywords || []);
        }
        
        console.log('✅ ===== AI ANALYSIS COMPLETE (UI CONSOLE) =====\n');
      }
      
      // 🚨 LOG ALL ERRORS IN UI CONSOLE WITH EXPLICIT AI MODEL ERROR DETECTION
      if (data.error) {
        console.error('\n🚨 ===== ERROR DETECTED (UI CONSOLE) =====');
        console.error('❌ Error Type:', data.error_type || 'Unknown');
        console.error('❌ Error Message:', data.error);
        console.error('❌ Error Details:', data.error_details || 'No details provided');
        console.error('❌ User Query:', currentInput);
        
        // ==========================================
        // EXPLICIT AI MODEL ERROR DETECTION IN UI
        // ==========================================
        if (data.error_type === 'ai_model_error' || data.ai_model_error === true) {
          console.error('\n🤖 ===== AI MODEL ERROR DETECTED (UI) =====');
          console.error('🤖 ERROR SOURCE:', data.error_source || 'Unknown AI source');
          console.error('🏷️ ERROR CATEGORY:', data.error_category || 'Unknown category');
          console.error('📊 AI ERROR DETAILS:', data.error_details || {});
          console.error('🔧 RAW AI ERROR:', data.raw_error || 'No raw error');
          console.error('🚨 THIS IS A GEMINI AI MODEL ERROR, NOT APPLICATION CODE');
          
          // Log specific AI error categories
          const errorCategory = data.error_category;
          if (errorCategory === 'gemini_safety_filter') {
            console.error('🛡️ GEMINI SAFETY FILTER BLOCKING REQUEST');
            console.error('🛡️ Google AI safety system flagged the user query');
            console.error('💡 User should rephrase to avoid sensitive keywords');
          } else if (errorCategory === 'gemini_quota_exceeded') {
            console.error('⏱️ GEMINI API QUOTA/RATE LIMIT EXCEEDED');
            console.error('⏱️ Google AI service temporarily unavailable');
            console.error('💡 User should try again in a few minutes');
          } else if (errorCategory === 'gemini_timeout') {
            console.error('⏰ GEMINI API REQUEST TIMEOUT');
            console.error('⏰ AI analysis took too long to complete');
            console.error('💡 User should try with simpler query');
          } else if (errorCategory === 'gemini_json_parse_error') {
            console.error('📄 GEMINI JSON PARSING ERROR');
            console.error('📄 AI returned invalid JSON format');
            console.error('💡 User should try rephrasing query');
          } else {
            console.error('❓ UNKNOWN AI MODEL ERROR CATEGORY');
            console.error('❓ This is still a Gemini AI issue, not code');
          }
          
          console.error('🤖 ===== AI MODEL ERROR CATEGORIZED (UI) =====\n');
        } else if (data.error_type === 'ai_agent_failure') {
          console.error('🚨 AI AGENT FAILURE DETECTED (Legacy Detection)');
          console.error('🚨 This is a Gemini API limitation, not code issue');
        } else {
          console.error('🔧 NON-AI ERROR DETECTED');
          console.error('🔧 This appears to be an application or network error');
        }
        
        console.error('❌ ===== ERROR LOG COMPLETE (UI CONSOLE) =====\n');
      }

      // Check if AI determined location/guest info is missing FIRST (before success check)
      if (data.needs_validation || (data.intent && data.intent.needs_validation)) {
        console.log('❌ AI VALIDATION FAILED - Missing required info');
        
        // CRITICAL FIX: Reset loading state in parent FIRST
        console.log('🔄 VALIDATION FAILED - Resetting loading state in parent FIRST');
        console.log('🔄 Current isSearching prop:', isSearching);
        onSearch(currentInput, undefined, { error_type: 'needs_more_info', needs_more_info: true }); // Pass undefined to reset loading only, don't change results
        console.log('🔄 Validation reset call completed');
        
        // IMPORTANT: Remove loading message immediately after state reset
        console.log('🗑️ Removing loading message immediately after state reset');
        removeLoadingMessage();
        
        // FORCE clear the currentLoadingMessageId to prevent any race conditions
        setCurrentLoadingMessageId(null);
        console.log('🔄 Force cleared loading message ID');
        
        // FORCE reset local searching state to unlock input immediately
        setLocalIsSearching(false);
        console.log('🔄 Force reset local searching state to false');
        
        // FORCE clear the currentLoadingMessageId to prevent any race conditions
        setCurrentLoadingMessageId(null);
        console.log('🔄 Force cleared loading message ID');
        
        const errorMessage: ChatMessage = {
          id: Date.now().toString(),
          type: 'assistant',
          content: data.message || `I need more information to help you find the perfect place! Please tell me:

📍 **Where** would you like to stay? (city, neighborhood, or area)
👥 **How many guests** will be staying? (number of people)

For example: "Find me a place for 2 guests in Paris" or "I need accommodation for 4 people near the beach in Barcelona"

This helps me search efficiently instead of looking through the entire planet! 🌍`,
          timestamp: new Date()
        };
        
        setMessages(prev => [...prev, errorMessage]);
        
        // Auto-speak the error message if enabled
        if (autoSpeakEnabled) {
          setTimeout(() => {
            handleSpeakMessage(errorMessage.id, errorMessage.content);
          }, 500);
        }
        
        return;
      }

      // Check for AI model errors SECOND (new enhanced detection)
      if (data.error && (data.error_type === 'ai_model_error' || data.ai_model_error === true)) {
        console.error('🚨 AI MODEL ERROR DETECTED in frontend');
        console.error('🤖 Error source:', data.error_source);
        console.error('🏷️ Error category:', data.error_category);
        console.error('📊 Error details:', data.error_details);
        
        // Create user-friendly message based on AI error category
        let aiErrorContent = '';
        const errorCategory = data.error_category;
        
        if (errorCategory === 'gemini_safety_filter') {
          aiErrorContent = `🛡️ **AI Safety Filter Activated**

Google's AI safety system flagged your request: "${currentInput}"

**Why this happened:**
• Certain keywords triggered safety filters
• This is a Google AI limitation, not our app

**Please try:**
• Rephrasing with different words
• "Find affordable places in Barcelona for 2 guests"
• "Budget accommodations under $300 in Rio"
• Avoiding potentially sensitive terms

**This is a Gemini AI model limitation** 🤖`;
        } else if (errorCategory === 'gemini_quota_exceeded') {
          aiErrorContent = `⏱️ **AI Service Temporarily Unavailable**

Our AI analysis service has reached its usage limit.

**What this means:**
• Google's Gemini API quota exceeded
• This is a service limitation, not our app

**Please:**
• Try again in a few minutes
• The service will reset automatically

**Your query:** "${currentInput}"

**This is a Gemini AI service limitation** 🤖`;
        } else if (errorCategory === 'gemini_timeout') {
          aiErrorContent = `⏰ **AI Analysis Timeout**

The AI took too long to analyze your request.

**What happened:**
• Gemini API request timed out
• Your query was too complex for quick analysis

**Please try:**
• A simpler, shorter query
• "Find places in Barcelona for 2 guests"

**Your query:** "${currentInput}"

**This is a Gemini AI performance limitation** 🤖`;
        } else {
          aiErrorContent = data.message || `🤖💥 **AI Model Error**

The AI model encountered an error processing your request.

**Technical details:**
• Error: ${data.error_details?.reason || 'Unknown AI error'}
• Category: ${errorCategory}
• Source: Gemini AI Model

**Please try:**
• Rephrasing your request
• Using simpler language
• Contact support if this persists

**Example:** "Find cheap places in Barcelona for 2 guests"

**This is a Gemini AI model error, not our application** 🤖`;
        }
        
        const aiModelErrorMessage: ChatMessage = {
          id: Date.now().toString(),
          type: 'assistant',
          content: aiErrorContent,
          timestamp: new Date()
        };
        
        setMessages(prev => [...prev, aiModelErrorMessage]);
        
        // CRITICAL FIX: Reset loading state in parent when AI model error occurs
        console.log('🔄 AI MODEL ERROR - Resetting loading state in parent');
        
        // IMPORTANT: Remove loading message immediately
        console.log('🗑️ Removing loading message immediately on AI model error');
        removeLoadingMessage();
        
        onSearch(currentInput, undefined); // Pass undefined to reset loading only, don't change results
        
        // Auto-speak the error message if enabled
        if (autoSpeakEnabled) {
          setTimeout(() => {
            handleSpeakMessage(aiModelErrorMessage.id, aiModelErrorMessage.content);
          }, 500);
        }
        
        return;
      }

      // Check for legacy AI agent failure (backward compatibility)
      if (data.error && data.error_type === 'ai_agent_failure') {
        console.error('🚨 AI AGENT FAILURE DETECTED (Legacy Detection)');
        console.error('🚨 Error details:', data.error_details);
        console.error('🚨 No hardcoded fallback available');
        
        const aiFailureMessage: ChatMessage = {
          id: Date.now().toString(),
          type: 'assistant',
          content: data.message || `🤖💥 **AI Agent Failure**

My AI brain couldn't understand your request. This is a system limitation - I don't have hardcoded fallback logic.

**What this means:**
• The Gemini AI agent failed to process your query
• No pattern matching or hardcoded rules are available
• This is pure AI-driven system behavior

**Please try:**
• Rephrasing your request more clearly
• Using simpler language
• Contact support if this persists

**Example:** "Find cheap places in Barcelona for 2 guests"`,
          timestamp: new Date()
        };
        
        setMessages(prev => [...prev, aiFailureMessage]);
        
        // CRITICAL FIX: Reset loading state in parent when AI agent failure occurs
        console.log('🔄 AI AGENT FAILURE - Resetting loading state in parent');
        
        // IMPORTANT: Remove loading message immediately
        console.log('🗑️ Removing loading message immediately on AI agent failure');
        removeLoadingMessage();
        
        onSearch(currentInput, undefined); // Pass undefined to reset loading only, don't change results
        
        // Auto-speak the error message if enabled
        if (autoSpeakEnabled) {
          setTimeout(() => {
            handleSpeakMessage(aiFailureMessage.id, aiFailureMessage.content);
          }, 500);
        }
        
        return;
      }



      // Process successful search results - check all possible response structures
      const listings = data.results?.listings || data.results?.listings_data?.listings || data.listings;
      
      console.log('🔍 Response structure check:', {
        success: data.success,
        hasListings: !!listings,
        listingsLength: listings?.length,
        dataKeys: Object.keys(data || {}),
        listings: listings ? `${listings.length} items` : 'undefined'
      });
      
      if (data.success && listings !== undefined) {
        console.log('✅ AGENTS CONFIRMED SEARCH EXECUTION - Setting loading state now');
        console.log('🚀 PHASE 1: FAST SEARCH DATA RECEIVED from Cloud Function');
        console.log('📊 Number of listings:', listings.length);
        
        // NOW set the loading state since agents confirmed they executed a search
        console.log('🚀 Setting parent loading state since search was executed');
        onSearch(currentInput, undefined); // Start loading state in parent
        
        // Update loading message to show search is happening
        if (currentLoadingMessageId) {
          setMessages(prev => prev.map(msg => 
            msg.id === currentLoadingMessageId 
              ? { ...msg, content: "🤖 AI is analyzing listings and applying smart sorting...\nDoing what Airbnb can't: sorting by price, reviews, and ratings simultaneously" }
              : msg
          ));
        }
        
        // Small delay to show the search loading message
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // REMOVE LOADING MESSAGE FOR SUCCESSFUL RESULTS
        console.log('🗑️ Removing loading message for successful results');
        removeLoadingMessage();
        
        // CHECK FOR EMPTY RESULTS - SHOW USER-FRIENDLY MESSAGE
        if (listings.length === 0) {
          console.warn('⚠️ No listings returned - showing user-friendly message');
          
          // REMOVE LOADING MESSAGE FOR EMPTY RESULTS
          console.log('🗑️ Removing loading message for empty results');
          removeLoadingMessage();
          
          // Detailed technical information for developers
          console.group('🔧 DEVELOPER DEBUG INFO - Search Agent Limitation');
          console.warn('🤖⚠️ **Search Agent Limitation**');
          console.log('');
          console.log('No listings were found. This could indicate:');
          console.log('');
          console.log('**Possible causes:**');
          console.log('• Vector Search Agent failed (MongoDB vector search unavailable)');
          console.log('• Atlas Search Agent failed (keyword search unavailable)');
          console.log('• Location not found in database');
          console.log('• All search agents returned empty results');
          console.log('');
          console.log('**No hardcoded fallback available** - this is pure AI agent behavior.');
          console.log('');
          console.log('**Try:**');
          console.log('• Different location names');
          console.log('• Simpler search terms');
          console.log('• Check cloud function logs for agent status');
          console.log('');
          console.log('**Example:** "Find places in Barcelona for 2 guests"');
          console.groupEnd();
          
          const noResultsMessage: ChatMessage = {
            id: Date.now().toString(),
            type: 'assistant',
            content: `Hey there! 👋 Little Airby here! 

I searched high and low but couldn't find any places that match what you're looking for right now. 😅 

Let me help you out! Try:
• Different location names (like "Barcelona" instead of "BCN")
• Simpler search terms ("cheap places for 2 guests")
• Different destinations nearby

I'm always learning and getting better at understanding what you want! 🤖💙 Give it another shot?`,
            timestamp: new Date()
          };
          
          setMessages(prev => [...prev, noResultsMessage]);
          
          // PHASE 2: Pass empty results to parent (no results case)
          setLocalIsSearching(false); // Reset local state on no results
          onSearch(currentInput, []);
          
          if (autoSpeakEnabled) {
            setTimeout(() => {
              handleSpeakMessage(noResultsMessage.id, noResultsMessage.content);
            }, 500);
          }
          
          return;
        }

        // Log each listing to verify search data
        listings.forEach((listing: { name?: string; price?: unknown }, index: number) => {
          console.log(`📋 PHASE 1 LISTING ${index + 1}:`, {
            name: listing.name,
            price: listing.price
          });
        });

        // CHECK IF RESPONSE IS FROM AI OR FALLBACK USING BACKEND FLAG
        const isAIGenerated = data.ai_generated === true;
        const isFallback = !isAIGenerated;
        
        if (isFallback) {
          console.log("🔄 FALLBACK RESPONSE DETECTED IN UI");
          console.log("❌ THIS IS NOT AI GENERATED - USING MANUAL FALLBACK");
          console.log("📊 Backend ai_generated flag:", data.ai_generated);
        } else {
          console.log("✅ AI GENERATED RESPONSE DETECTED IN UI");
          console.log("🤖 THIS IS PERSONALIZED AI CONTENT");
          console.log("📊 Backend ai_generated flag:", data.ai_generated);
        }

        const assistantMessage: ChatMessage = {
          id: Date.now().toString(),
          type: 'assistant',
          content: data.message || `Found ${listings.length} listings! Click "Show Details" on any listing to get AI-powered review analysis. ⚡ Much faster this way! 🎯`,
          timestamp: new Date()
        };

        setMessages(prev => [...prev, assistantMessage]);
        
        // PHASE 2: Pass results to parent with clear logging
        console.log('🎯 PHASE 2: PASSING SEARCH RESULTS TO PARENT COMPONENT');
        setLocalIsSearching(false); // Reset local state on successful search
        onSearch(currentInput, listings);
        
        // Auto-speak response if enabled
        if (autoSpeakEnabled) {
          setTimeout(() => {
            handleSpeakMessage(assistantMessage.id, assistantMessage.content);
          }, 500);
        }
      } else {
        console.error('❌ Unexpected response structure:', data);
        throw new Error('Unexpected response structure from Cloud Function');
      }

    } catch (error) {
      console.error('❌ CLOUD FUNCTION ERROR:', error);
      
      // REMOVE LOADING MESSAGE ON ERROR TOO
      console.log('🗑️ Removing loading message on error');
      removeLoadingMessage();
      
      const errorMessage: ChatMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: `I'm having trouble connecting to my AI brain right now 🤖💭. Please try again in a moment!`,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, errorMessage]);
      
      // PHASE 2: Pass empty results to parent (error case)
      setLocalIsSearching(false); // Reset local state on error
      onSearch(currentInput, []);
      
      if (autoSpeakEnabled) {
        setTimeout(() => {
          handleSpeakMessage(errorMessage.id, errorMessage.content);
        }, 500);
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleAudioInput = async () => {
    if (isRecording) {
      // Stop recording
      stopRecording();
      setIsRecording(false);
    } else {
      // Start recording
      setSpeechError('');
      setSpeechText('');
      setIsRecording(true);
      
      try {
        await startRecording({
          language: selectedLanguage,
          onResult: (result: SpeechRecognitionResult) => {
            if (result.isFinal && result.transcript.trim()) {
              setInputValue(result.transcript.trim());
              setSpeechText(result.transcript.trim());
              setIsRecording(false);
            }
          },
          onError: (error: string) => {
            setSpeechError(error);
            setIsRecording(false);
          },
          onStart: () => {
            setSpeechText('Listening...');
          },
          onEnd: () => {
            setIsRecording(false);
          }
        });
      } catch (error) {
        setSpeechError(error instanceof Error ? error.message : 'Failed to start recording');
        setIsRecording(false);
      }
    }
  };

  const handleSpeakMessage = (messageId: string, content: string) => {
    // Stop any current speech
    if (isSpeaking()) {
      stopSpeaking();
    }

    setCurrentSpeakingId(messageId);
    
    speak(content, {
      voice: selectedVoice || undefined,
      language: selectedLanguage,
      rate: 0.9, // Slightly slower for better comprehension
      onStart: () => {
        setCurrentSpeakingId(messageId);
      },
      onEnd: () => {
        setCurrentSpeakingId(null);
      },
      onError: (error) => {
        console.error('Text-to-speech error:', error);
        setCurrentSpeakingId(null);
      }
    });
  };

  const handleStopSpeaking = () => {
    stopSpeaking();
    setCurrentSpeakingId(null);
  };

  const quickQueries = [
    "Cheapest places near the beach in Barcelona for 2 guests",
    "Artistic lofts in Montreal for creative professionals, 2 guests", 
    "Rio de Janeiro for 2 guests, highest rated first with no cleaning fee",
    "Stylish apartments in Hong Kong for 2 business travelers with fast wifi"
  ];

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
      <div className="bg-gradient-to-r from-blue-600 to-teal-600 p-4">
        <div className="flex items-center justify-between text-white">
          <div className="flex items-center">
            <MessageCircle className="h-6 w-6 mr-2" />
            <div>
              <h3 className="font-semibold">
                <TranslatedText text="Little Airby by TravanaSpot" targetLanguage={selectedLanguage} />
              </h3>
              <p className="text-xs text-blue-100">
                <TranslatedText text="Smart search • Real sorting • Review intelligence" targetLanguage={selectedLanguage} />
                {currentSpeakingId && (
                  <span className="text-yellow-300 text-xs"> • 🔊 Speaking...</span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {/* Voice Selector */}
            <div className="relative">
              <button
                onClick={() => setShowVoiceSelector(!showVoiceSelector)}
                className="flex items-center space-x-1 px-2 py-1 bg-white/10 hover:bg-white/20 rounded transition-colors text-xs"
                title="Choose AI voice"
              >
                <Volume2 className="h-3 w-3" />
                <span className="max-w-16 truncate">
                  {selectedVoice ? selectedVoice.name.split(' ')[0] : 'Voice'}
                </span>
                <ChevronDown className="h-2 w-2" />
              </button>
              
              {showVoiceSelector && (
                <div className="absolute top-full right-0 mt-1 bg-white rounded-lg shadow-xl border border-gray-200 z-50 min-w-[140px]">
                  <div className="py-1.5">
                    <div className="text-xs font-medium text-gray-500 px-3 pb-1.5">
                      Choose Voice:
                    </div>
                    <div>
                      {availableVoices.map((voice, index) => {
                        const isAaron = voice.name.toLowerCase().includes('aaron');
                        const isMartha = voice.name.toLowerCase().includes('martha');
                        const displayName = isAaron ? 'Male Voice' : isMartha ? 'Female Voice' : 'Voice';
                        const icon = isAaron || (!isMartha && voice.name.toLowerCase().includes('male')) ? '♂️' : '♀️';
                        
                        return (
                          <button
                            key={`${voice.name}-${index}`}
                            onClick={() => {
                              setSelectedVoice(voice);
                              setShowVoiceSelector(false);
                              const testPhrases: { [key: string]: string } = {
                                'en': 'Hello! I am your TravanaSpot assistant.',
                                'es': '¡Hola! Soy tu asistente de TravanaSpot.',
                                'fr': 'Bonjour! Je suis votre assistant TravanaSpot.',
                                'de': 'Hallo! Ich bin Ihr TravanaSpot-Assistent.',
                                'it': 'Ciao! Sono il tuo assistente TravanaSpot.',
                                'pt': 'Olá! Eu sou seu assistente TravanaSpot.'
                              };
                              
                              speak(testPhrases[selectedLanguage] || testPhrases['en'], {
                                voice: voice,
                                rate: 0.9,
                                volume: 0.8
                              });
                            }}
                            className={`w-full flex items-center px-3 py-1.5 ${
                              selectedVoice?.name === voice.name
                                ? 'bg-blue-50 text-blue-700'
                                : 'hover:bg-gray-50 text-gray-700'
                            }`}
                          >
                            <span className="text-base w-6">{icon}</span>
                            <span className="text-sm">{displayName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Auto-speech toggle */}
            <button
              onClick={() => setAutoSpeakEnabled(!autoSpeakEnabled)}
              className={`p-1 rounded transition-colors ${
                autoSpeakEnabled 
                  ? 'text-yellow-300 bg-yellow-500/20' 
                  : 'text-blue-200 hover:text-white'
              }`}
              title={autoSpeakEnabled ? 'Auto-speech ON' : 'Auto-speech OFF'}
            >
              {autoSpeakEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            
            <Sparkles className="h-4 w-4 animate-pulse" />
          </div>
        </div>
      </div>

      <div className="h-96 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl ${
              message.type === 'user' 
                ? 'bg-blue-600 text-white' 
                : message.id === currentLoadingMessageId
                  ? 'bg-gray-100 text-gray-800'
                  : 'bg-gradient-to-r from-gray-100 to-blue-50 text-gray-800 border border-blue-100'
            }`}>
              <div className="flex items-start justify-between">
                <p className="text-sm whitespace-pre-wrap flex-1 mr-2">
                  {message.type === 'assistant' ? (
                    <TranslatedText text={message.content} targetLanguage={selectedLanguage} />
                  ) : (
                    message.content
                  )}
                </p>
                {message.type === 'assistant' && (
                  <div className="flex items-center space-x-1 ml-2 flex-shrink-0">
                    {currentSpeakingId === message.id ? (
                      isPaused() ? (
                        <button
                          onClick={() => resumeSpeaking()}
                          className="text-blue-600 hover:text-blue-800 transition-colors"
                          title="Resume reading"
                        >
                          <Play className="h-3 w-3" />
                        </button>
                      ) : (
                        <button
                          onClick={() => pauseSpeaking()}
                          className="text-blue-600 hover:text-blue-800 transition-colors"
                          title="Pause reading"
                        >
                          <Pause className="h-3 w-3" />
                        </button>
                      )
                    ) : (
                      <button
                        onClick={() => handleSpeakMessage(message.id, message.content)}
                        className="text-gray-500 hover:text-blue-600 transition-colors"
                        title="Listen to response"
                      >
                        <Volume2 className="h-3 w-3" />
                      </button>
                    )}
                    {currentSpeakingId === message.id && (
                      <button
                        onClick={() => handleStopSpeaking()}
                        className="text-red-500 hover:text-red-700 transition-colors"
                        title="Stop reading"
                      >
                        <VolumeX className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
              <p className={`text-xs mt-1 ${
                message.type === 'user' ? 'text-blue-100' : 'text-gray-500'
              }`}>
                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}
        {(isSearching || localIsSearching) && (
          <div className="flex justify-start">
            <div className="bg-gradient-to-r from-blue-50 to-teal-50 text-gray-800 px-4 py-2 rounded-2xl border border-blue-200">
              <div className="flex items-center space-x-2">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
                <span className="text-sm">🤖 Analyzing listings with AI...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-gray-100">
        <div className="mb-3">
          <p className="text-xs text-gray-500 mb-2">
            <TranslatedText text="💡 Try these smart searches (impossible on Airbnb):" targetLanguage={selectedLanguage} />
          </p>
          <div className="grid grid-cols-2 gap-2">
            {quickQueries.map((query, index) => (
              <button
                key={index}
                onClick={() => setInputValue(query)}
                className="text-xs px-3 py-2 bg-gradient-to-r from-blue-50 to-teal-50 hover:from-blue-100 hover:to-teal-100 rounded-lg text-gray-700 transition-all duration-200 border border-blue-200 hover:border-blue-300 h-12 flex items-center justify-center text-center leading-tight overflow-hidden"
                style={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  textOverflow: 'ellipsis'
                }}
              >
                <TranslatedText text={query} targetLanguage={selectedLanguage} />
              </button>
            ))}
          </div>
        </div>
        
        {/* Speech Status */}
        {(speechText || speechError) && (
          <div className="mb-2 p-2 rounded-lg bg-gray-50 border border-gray-200">
            {speechError ? (
              <p className="text-red-600 text-xs">
                <TranslatedText text={`🎤 ${speechError}`} targetLanguage={selectedLanguage} />
              </p>
            ) : (
              <p className="text-blue-600 text-xs">
                <TranslatedText text={`🎤 ${speechText}`} targetLanguage={selectedLanguage} />
              </p>
            )}
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="flex space-x-2">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={placeholderText}
              className="w-full px-4 py-2 pr-12 border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none overflow-hidden min-h-[40px] max-h-[80px]"
              disabled={(isSearching && !localIsSearching) || isRecording}
              rows={1}
              style={{ lineHeight: '1.5' }}
            />
          </div>
          <button
            type="button"
            onClick={handleAudioInput}
            className={`w-10 h-10 rounded-full transition-all duration-200 shadow-lg hover:shadow-xl flex items-center justify-center flex-shrink-0 ${
              isRecording 
                ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse' 
                : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
            }`}
            disabled={isSearching && !localIsSearching}
            title={isRecording ? 'Stop recording' : 'Start voice input'}
          >
            {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            type="submit"
            disabled={!inputValue.trim() || (isSearching && !localIsSearching)}
            className="w-10 h-10 bg-gradient-to-r from-blue-600 to-teal-600 text-white rounded-full hover:from-blue-700 hover:to-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl flex items-center justify-center flex-shrink-0"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatInterface;