import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import ChatInterface from './components/ChatInterface';
import SearchResults from './components/SearchResults';
import MapView from './components/MapView';
import TranslatedText from './components/TranslatedText';
import TranslationStatus from './components/TranslationStatus';
import { useTranslation } from './hooks/useTranslation';
import { Listing } from './types';
import { TrendingUp, Filter, Star, MapPin as MapPinIcon, MessageCircle } from 'lucide-react';

function App() {
  // Start with empty state - ALL data comes from Cloud Function
  const [searchResults, setSearchResults] = useState<Listing[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [currentQuery, setCurrentQuery] = useState('');
  const [mapCenter, setMapCenter] = useState({ lat: 40.7128, lng: -74.0060 }); // Default NYC, will be updated with user location
  const [mapZoom, setMapZoom] = useState(10);
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [sortTimestamp, setSortTimestamp] = useState(Date.now());

  // Initialize translation hook
  const { isTranslating } = useTranslation(selectedLanguage);

  // Scroll to top on page load
  useEffect(() => {
    // Multiple attempts to ensure scroll-to-top works
    const scrollToTop = () => {
      window.scrollTo({ top: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    
    // Immediate scroll
    scrollToTop();
    
    // Delayed scroll to handle any late-loading content
    setTimeout(scrollToTop, 100);
    setTimeout(scrollToTop, 500);
    setTimeout(scrollToTop, 1000);
  }, []);

  // Get user's current location on app load
  useEffect(() => {
    const getUserLocation = (retryCount = 0) => {
      console.log(`🗺️ Requesting user location (attempt ${retryCount + 1})...`);
      
      if (!navigator.geolocation) {
        console.warn('⚠️ Geolocation is not supported by this browser');
        setLocationError('Geolocation not supported');
        return;
      }

      // Try to get location
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userLat = position.coords.latitude;
          const userLng = position.coords.longitude;
          
          console.log('✅ User location obtained:', { lat: userLat, lng: userLng });
          
          const newUserLocation = { lat: userLat, lng: userLng };
          setUserLocation(newUserLocation);
          setMapCenter(newUserLocation);
          setLocationError(null);
          
          console.log('🗺️ Map centered on user location');
        },
        (error) => {
          console.warn(`❌ Geolocation error (attempt ${retryCount + 1}):`, error);
          
          let errorMessage = 'Unable to get your location';
          let shouldRetry = false;
          
          switch(error.code) {
            case error.PERMISSION_DENIED:
              errorMessage = 'Location access denied. Please enable location access in your browser settings.';
              break;
            case error.POSITION_UNAVAILABLE:
              errorMessage = 'Location service is not available. Please check your device settings.';
              shouldRetry = true; // Retry for position unavailable
              break;
            case error.TIMEOUT:
              errorMessage = 'Location request timed out. Retrying...';
              shouldRetry = true; // Retry for timeout
              break;
          }
          
          // Retry logic for specific error types
          if (shouldRetry && retryCount < 3) {
            console.log(`🔄 Retrying geolocation in 2 seconds... (${retryCount + 1}/3)`);
            setTimeout(() => {
              getUserLocation(retryCount + 1);
            }, 2000);
            return;
          }
          
          setLocationError(errorMessage);
          console.log('🗺️ Using default location (NYC) due to geolocation error');
        },
        {
          enableHighAccuracy: false, // Changed to false for better compatibility
          timeout: 15000, // Reduced to 15 seconds
          maximumAge: 60000 // Reduced to 1 minute cache
        }
      );
    };

    // Start the geolocation process
    getUserLocation();
  }, []);

  const handleSearch = async (query: string, cloudFunctionResults?: unknown[], responseMetadata?: { error_type?: string; needs_more_info?: boolean }) => {
    console.log('🎯 APP.TSX - handleSearch called');
    console.log('📝 Query:', query);
    console.log('📊 Cloud Function Results:', cloudFunctionResults);
    console.log('📊 Response Metadata:', responseMetadata);
    console.log('📊 Results type:', typeof cloudFunctionResults);
    console.log('📊 Results is array:', Array.isArray(cloudFunctionResults));
    console.log('📊 Results length:', cloudFunctionResults?.length || 0);
    
    // Check if this is a validation failure reset (called from error/validation handlers)
    if (cloudFunctionResults === undefined && isSearching) {
      console.log('🔄 VALIDATION FAILURE RESET - Resetting loading state only');
      console.log('🔄 Current isSearching state:', isSearching);
      setIsSearching(false);
      console.log('🔄 Loading state reset to false');
      // Don't change search results - keep "Ready to Explore!" state
      return;
    }
    
    // CRITICAL: Handle validation errors - do NOT change search results
    if (responseMetadata?.error_type === 'needs_more_info' || responseMetadata?.needs_more_info) {
      console.log('🔄 VALIDATION ERROR - Keeping "Ready to Explore!" state');
      console.log('🔄 Not performing search due to incomplete input');
      setIsSearching(false);
      // Don't change search results - keep "Ready to Explore!" state
      return;
    }
    
    // Handle other error types that should also not change search results
    if (responseMetadata?.error_type && ['ai_model_error', 'ai_agent_failure', 'application_error'].includes(responseMetadata.error_type)) {
      console.log(`🔄 ERROR (${responseMetadata.error_type}) - Keeping current search results state`);
      setIsSearching(false);
      // Don't change search results - keep current state
      return;
    }
    
    // Only set loading state and query if this is the start of a search (no results yet)
    if (cloudFunctionResults === undefined) {
      console.log('🚀 STARTING NEW SEARCH - Setting loading state');
      setIsSearching(true);
      setCurrentQuery(query);
      // Don't set search results yet - keep previous results until we get new ones
      return;
    }
    
    // If we get here, we have actual results (even if empty array)
    console.log('📊 PROCESSING SEARCH RESULTS');
    
    // ONLY use Cloud Function results - NO MOCK DATA EVER
    if (cloudFunctionResults && Array.isArray(cloudFunctionResults) && cloudFunctionResults.length > 0) {
      console.log('✅ *** USING REAL AI DATA FROM CLOUD FUNCTION ***');
      console.log('✅ Number of real AI listings:', cloudFunctionResults.length);
      
      // Log sample listings
      cloudFunctionResults.slice(0, 3).forEach((listing, index) => {
        const listingObj = listing as { name?: string; price?: number; _id?: string; review_analysis?: { trust_score?: number; sentiment_analysis?: unknown; analysis_type?: string } };
        console.log(`📋 REAL AI LISTING ${index + 1}:`, {
          name: listingObj?.name || 'UNNAMED',
          price: listingObj?.price,
          id: listingObj?._id,
          hasReviewAnalysis: !!listingObj?.review_analysis,
          analysisType: listingObj?.review_analysis?.analysis_type || 'none'
        });
        
        if (listingObj?.review_analysis) {
          console.log(`🔬 REAL AI ANALYSIS for Listing ${index + 1}:`, {
            trust_score: listingObj.review_analysis.trust_score,
            sentiment: listingObj.review_analysis.sentiment_analysis,
            analysis_type: listingObj.review_analysis.analysis_type
          });
        }
      });
      
      const listings = (cloudFunctionResults as any[]).map(item => ({
        ...item,
        review_scores: {
            ...item.review_scores,
            rating: item.review_scores?.review_scores_rating ?? item.review_scores?.rating ?? 0
        }
    }));
      setSearchResults(listings as Listing[]);
      
      // Add a small delay so users can see the loading message
      setTimeout(() => {
        setIsSearching(false);
        console.log('✅ Real AI search results updated in state');
        // Scroll to map section when search results are loaded so users can see results
        setTimeout(() => {
          const mapSection = document.querySelector('[data-map-section]');
          if (mapSection) {
            mapSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            // Fallback: scroll to a reasonable position to show the map
            const headerHeight = 120; // Approximate header height
            window.scrollTo({ top: headerHeight, behavior: 'smooth' });
          }
        }, 200);
      }, 1500); // 1.5 second delay to show loading message

      // Update map center based on first result OR keep user location if no results
      if (cloudFunctionResults && cloudFunctionResults.length > 0) {
        const firstResult = cloudFunctionResults[0] as Listing;
        console.log('🗺️ First result for map:', firstResult?.name);
        if (firstResult.address?.location?.coordinates) {
          // Handle BigQuery coordinate format (strings or numbers)
          const latValue = firstResult.address.location.coordinates[1];
          const lngValue = firstResult.address.location.coordinates[0];
          
          const lat = typeof latValue === 'number' 
            ? latValue 
            : parseFloat(String(latValue));
          const lng = typeof lngValue === 'number' 
            ? lngValue 
            : parseFloat(String(lngValue));
            
          console.log('🗺️ Updating map center to search results location:', { lat, lng });
          
          if (!isNaN(lat) && !isNaN(lng)) {
            setMapCenter({ lat, lng });
          } else {
            console.warn('⚠️ Invalid coordinates for map center:', { lat, lng });
            // Keep current center (user location or default)
          }
        }
      } else {
        // No search results - keep user location if available, otherwise default
        if (userLocation) {
          console.log('🗺️ No search results, keeping user location centered');
          setMapCenter(userLocation);
        }
      }
      return;
    }

    // If we get here, we have empty results (real failure)
    console.log('ℹ️ No search results available - showing empty state');
    setSearchResults([]);
    
    // Clear loading state after delay
    setTimeout(() => {
      setIsSearching(false);
    }, 1500);
  };

  const handleLocationClick = (lat: number, lng: number, listingId: string) => {
    console.log(`🎯 Taking user to property location: ${lat}, ${lng}, listing: ${listingId}`);
    setMapCenter({ lat, lng });
    setMapZoom(20); // Maximum zoom for street-level detail
    setSelectedListingId(listingId); // Set the selected listing
    
    // Scroll to the map section when "Take me there" is clicked
    setTimeout(() => {
      const mapSection = document.querySelector('[data-map-section]');
      if (mapSection) {
        mapSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        // Fallback: scroll to a reasonable position to show the map
        const headerHeight = 120; // Approximate header height
        window.scrollTo({ top: headerHeight, behavior: 'smooth' });
      }
    }, 100);
  };

  const handleReSort = async (sortPreference: string) => {
    console.log(`🔄 APP.TSX - handleReSort called with preference: ${sortPreference}`);
    console.log(`🔄 APP.TSX - Current query: ${currentQuery}`);
    console.log(`🔄 APP.TSX - Current search results count: ${searchResults.length}`);
    
    if (!currentQuery) {
      console.warn('🔄 APP.TSX - No current query available for re-sort');
      return;
    }
    
    setIsSearching(true);

    try {
      const requestBody = {
        message: currentQuery,
        type: 'search',
        sort_preference: sortPreference // Add sort preference to request
      };
      
      console.log('🔄 APP.TSX - Sending re-sort request:', requestBody);
      
              const response = await fetch('https://us-central1-argon-acumen-268900.cloudfunctions.net/adk-travanaspot-agent-qloo-enhanced', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('🔄 APP.TSX - Re-sort response received:', data);
      
      if (data.success && data.results?.listings) {
        console.log(`✅ APP.TSX - Re-sorted results received: ${data.results.listings.length} listings`);
        console.log('✅ APP.TSX - First 3 re-sorted listings:', 
          data.results.listings.slice(0, 3).map((l: Listing) => ({ 
            name: l.name, 
            price: l.price, 
            rating: l.review_scores?.rating 
          }))
        );
        const resortListings = (data.results.listings as any[]).map(item => ({
        ...item,
        review_scores: {
            ...item.review_scores,
            rating: item.review_scores?.review_scores_rating ?? item.review_scores?.rating ?? 0
        }
    }));
        setSearchResults([...resortListings]);
        // Force re-render with a slight delay to ensure state is updated
        setTimeout(() => setSortTimestamp(Date.now()), 10);
      } else {
        console.warn('⚠️ APP.TSX - Re-sort failed:', data);
      }
    } catch (error) {
      console.error('❌ APP.TSX - Re-sort error:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const sortMapping: { [key: string]: string } = {
    'smart': 'smart',          // ✅ Maps correctly
    'price-low': 'price',      // ✅ Maps correctly  
    'price-high': 'price-high', // ✅ Maps correctly
    'rating': 'rating',        // ✅ Maps correctly
    'reviews': 'reviews',      // ✅ Maps correctly
    'newest': 'price'          // ✅ Maps correctly
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header selectedLanguage={selectedLanguage} onLanguageChange={setSelectedLanguage} />
      
      {/* Translation Status Indicator - Hidden */}
      <div className="hidden">
        <TranslationStatus 
          isTranslating={isTranslating}
          targetLanguage={selectedLanguage}
        />
      </div>
      
      {/* Problem Statement Banner - Full Width */}
      <div className="w-full bg-gradient-to-r from-red-50 to-orange-50 border-b border-red-200 px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row items-start space-y-4 sm:space-y-0 sm:space-x-4">
            <div className="flex-shrink-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-red-100 rounded-full flex items-center justify-center">
                <MessageCircle className="h-5 w-5 sm:h-6 sm:w-6 text-red-600" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base sm:text-lg font-semibold text-red-900 mb-2">
                <TranslatedText 
                  text="The Airbnb Problem We're Solving"
                  targetLanguage={selectedLanguage}
                />
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 text-xs sm:text-sm text-red-800">
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0"></div>
                    <span className="truncate">
                      <TranslatedText text="❌ No natural language search" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0"></div>
                    <span className="truncate">
                      <TranslatedText text="❌ Can't sort by price (cheapest first)" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0"></div>
                    <span className="truncate">
                      <TranslatedText text="❌ No sorting by review count or ratings" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0"></div>
                    <span className="truncate">
                      <TranslatedText text="❌ No distance-to-landmark sorting" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0"></div>
                    <span className="truncate">
                      <TranslatedText text="❌ No review sentiment analysis" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0"></div>
                    <span className="truncate">
                      <TranslatedText text="❌ Algorithm prioritizes host visibility over guest needs" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section - Full Width */}
      <div className="w-full bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-7xl mx-auto text-center space-y-4 sm:space-y-6">
          <div className="space-y-3 sm:space-y-4">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900">
              <span className="block bg-gradient-to-r from-blue-600 to-teal-600 bg-clip-text text-transparent">
                <TranslatedText text="Your Personal Airbnb Assistant" targetLanguage={selectedLanguage} />
              </span>
            </h1>
            <div className="max-w-4xl mx-auto">
              <p className="text-base sm:text-lg lg:text-xl text-gray-600 mb-3 sm:mb-4 px-2">
                <TranslatedText 
                  text="Finally, search Airbnb the way YOU want - with natural language and intelligent sorting that puts your comfort first."
                  targetLanguage={selectedLanguage}
                />
              </p>
              
              {/* What We Do Differently */}
              <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-3 sm:p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 text-xs sm:text-sm">
                  <div className="flex items-center justify-center space-x-2">
                    <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 text-green-600 flex-shrink-0" />
                    <span className="text-green-800 font-medium">
                      <TranslatedText text="✅ True price sorting" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center justify-center space-x-2">
                    <Star className="h-3 w-3 sm:h-4 sm:w-4 text-green-600 flex-shrink-0" />
                    <span className="text-green-800 font-medium">
                      <TranslatedText text="✅ Review intelligence" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center justify-center space-x-2 sm:col-span-2 lg:col-span-1">
                    <Filter className="h-3 w-3 sm:h-4 sm:w-4 text-green-600 flex-shrink-0" />
                    <span className="text-green-800 font-medium">
                      <TranslatedText text="✅ Multi-criteria ranking" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Layout - Full Width */}
      <main className="flex-1 w-full">
        <div className="min-h-[800px] flex flex-col lg:flex-row">
          {/* Left Column - Map and Listings (Scrollable) - Takes up 2/3 of screen on large screens */}
          <div className="flex-1 flex flex-col bg-white lg:border-r border-gray-200 order-2 lg:order-1">
            {/* Map Section - Always Full Width */}
            <div className="flex-shrink-0 p-4 sm:p-6 border-b border-gray-200" data-map-section>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 space-y-2 sm:space-y-0">
                <div className="flex-1">
                  <h3 className="text-lg sm:text-xl font-semibold text-gray-900 flex items-center">
                    <div className="w-3 h-3 bg-blue-600 rounded-full mr-3"></div>
                    <TranslatedText text="Interactive Map View" targetLanguage={selectedLanguage} />
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600 mt-1">
                    <TranslatedText text="Unlike Airbnb's limited map, see ALL results with smart clustering" targetLanguage={selectedLanguage} />
                    {userLocation && (
                      <span className="ml-2 text-green-600">
                        📍 <TranslatedText text="Showing your current location" targetLanguage={selectedLanguage} />
                      </span>
                    )}
                    {locationError && (
                      <span className="ml-2 text-orange-600">
                        ⚠️ <TranslatedText text={`Location: ${locationError}`} targetLanguage={selectedLanguage} />
                      </span>
                    )}
                  </p>
                </div>
                <div className="text-left sm:text-right flex-shrink-0">
                  <div className="text-sm font-medium text-blue-600">
                    <TranslatedText 
                      text={`${searchResults.length} listing${searchResults.length !== 1 ? 's' : ''} found`}
                      targetLanguage={selectedLanguage} 
                    />
                  </div>
                  <div className="text-xs text-gray-500">
                    <TranslatedText text={`Zoom: ${mapZoom}x`} targetLanguage={selectedLanguage} />
                  </div>
                </div>
              </div>
              
              {/* Map Container - Responsive Height */}
              <div className="w-full h-[300px] sm:h-[400px] lg:h-[500px] bg-white rounded-xl shadow-lg border border-gray-200">
                <MapView 
                  listings={searchResults}
                  center={mapCenter}
                  zoom={mapZoom}
                  userLocation={userLocation}
                  selectedListingId={selectedListingId}
                />
              </div>
            </div>

            {/* Listings Section (Scrollable) */}
            <div className="flex-1 min-h-[400px] lg:min-h-[600px] overflow-y-auto p-4 sm:p-6">
              <SearchResults 
                key={`search-results-${searchResults.length}-${sortTimestamp}-${searchResults[0]?.name || 'empty'}`}
                listings={searchResults}
                isLoading={isSearching}
                query={currentQuery}
                onLocationClick={handleLocationClick}
                onReSort={handleReSort}
                selectedLanguage={selectedLanguage}
              />
            </div>
          </div>

          {/* Right Column - Chat Interface - Responsive Width */}
          <div className="w-full lg:w-[450px] xl:w-[500px] flex-shrink-0 bg-gray-50 order-1 lg:order-2">
            <div className="h-full flex flex-col p-4 sm:p-6">
              {/* Chat Interface */}
              <div className="flex-shrink-0">
                <ChatInterface onSearch={handleSearch} isSearching={isSearching} selectedLanguage={selectedLanguage} />
              </div>
              
              {/* Key Differentiators - Fixed right below chat */}
              <div className="flex-shrink-0 mt-6 bg-gradient-to-br from-blue-50 to-teal-50 rounded-xl p-4 sm:p-6 border border-blue-200">
                <h4 className="font-semibold text-blue-900 mb-4 flex items-center">
                  <MapPinIcon className="h-5 w-5 mr-2" />
                  <TranslatedText text="Why TravanaSpot?" targetLanguage={selectedLanguage} />
                </h4>
                <div className="space-y-3 text-sm text-blue-800">
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                    <span>
                      <TranslatedText text="Customer-First: Ranking based on YOUR needs, not host visibility" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                    <span>
                      <TranslatedText text="True Sorting: Price, reviews, ratings - exactly how you want" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                    <span>
                      <TranslatedText text="AI-Powered: Natural language search with review intelligence" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                    <span>
                      <TranslatedText text="Complete Transparency: See pros, cons, and sentiment analysis" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                </div>
              </div>
              
              {/* Chrome Extension Section */}
              <div className="flex-shrink-0 mt-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-4 sm:p-6 border border-purple-200">
                <h4 className="font-semibold text-purple-900 mb-4 flex items-center">
                  <svg className="h-5 w-5 mr-2" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  <TranslatedText text="Try our TravanaSpot Chrome Extension" targetLanguage={selectedLanguage} />
                </h4>
                <div className="space-y-3 text-sm text-purple-800">
                  <p>
                    <TranslatedText text="Enhance your Airbnb browsing experience directly on their website!" targetLanguage={selectedLanguage} />
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-start space-x-3">
                      <div className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0"></div>
                      <span>
                        <TranslatedText text="AI-powered review analysis for every listing" targetLanguage={selectedLanguage} />
                      </span>
                    </div>
                    <div className="flex items-start space-x-3">
                      <div className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0"></div>
                      <span>
                        <TranslatedText text="Cultural insights powered by Qloo AI" targetLanguage={selectedLanguage} />
                      </span>
                    </div>
                  </div>
                  <div className="mt-4">
                    <a 
                      href="https://chrome.google.com/webstore" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-lg transition-colors"
                    >
                      <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm0 2.4c5.302 0 9.6 4.298 9.6 9.6s-4.298 9.6-9.6 9.6S2.4 17.302 2.4 12 6.698 2.4 12 2.4z"/>
                        <path d="M12 7.2c-2.65 0-4.8 2.15-4.8 4.8s2.15 4.8 4.8 4.8 4.8-2.15 4.8-4.8-2.15-4.8-4.8-4.8zm0 2.4c1.326 0 2.4 1.074 2.4 2.4s-1.074 2.4-2.4 2.4-2.4-1.074-2.4-2.4 1.074-2.4 2.4-2.4z"/>
                      </svg>
                      <TranslatedText text="Get Chrome Extension" targetLanguage={selectedLanguage} />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;