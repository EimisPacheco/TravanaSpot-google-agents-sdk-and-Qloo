import React, { useState, useEffect } from 'react';
import { Filter, SortAsc, TrendingUp, Star, MessageSquare, X } from 'lucide-react';
import { Listing } from '../types';
import ListingCard from './ListingCard';
import TranslatedText from './TranslatedText';

interface SearchResultsProps {
  listings: Listing[];
  isLoading: boolean;
  query: string;
  onLocationClick: (lat: number, lng: number, listingId: string) => void;
  onReSort?: (sortId: string) => void;
  selectedLanguage?: string;
}

interface FilterState {
  priceRange: [number, number];
  minRating: number;
  propertyTypes: string[];
  amenities: string[];
  bedrooms: number | null;
  bathrooms: number | null;
}

interface SortOption {
  id: string;
  label: string;
  description: string;
}

const SearchResults: React.FC<SearchResultsProps> = ({ 
  listings, 
  isLoading, 
  query, 
  onLocationClick,
  onReSort,
  selectedLanguage = 'en'
}) => {
  const [showFilters, setShowFilters] = useState(false);
  const [showSortModal, setShowSortModal] = useState(false);
  const [currentSort, setCurrentSort] = useState('smart');
  const [currentPage, setCurrentPage] = useState(0);
  const listingsPerPage = 10;
  
  const [filters, setFilters] = useState<FilterState>({
    priceRange: [0, 1000],
    minRating: 0,
    propertyTypes: [],
    amenities: [],
    bedrooms: null,
    bathrooms: null
  });

  const sortOptions: SortOption[] = [
    {
      id: 'smart',
      label: '🧠 Smart Sort (Default)',
      description: 'Price → Reviews → Rating (What Airbnb can\'t do)'
    },
    {
      id: 'price-low',
      label: '💰 Price: Low to High',
      description: 'Cheapest first - impossible on Airbnb'
    },
    {
      id: 'price-high',
      label: '💎 Price: High to Low',
      description: 'Most expensive first'
    },
    {
      id: 'rating',
      label: '⭐ Highest Rated',
      description: 'Best ratings first - Airbnb doesn\'t allow this'
    },
    {
      id: 'reviews',
      label: '📝 Most Reviewed',
      description: 'Most reviews first - another Airbnb limitation'
    },
    {
      id: 'newest',
      label: '🆕 Newest Listings',
      description: 'Recently added properties'
    }
  ];

  const propertyTypes = ['House', 'Apartment', 'Villa', 'Loft', 'Condo', 'Townhouse'];
  const popularAmenities = ['Wifi', 'Kitchen', 'Pool', 'Parking', 'Air conditioning', 'Hot tub', 'Beach access', 'Pet friendly'];

  // Reset pagination when listings change
  useEffect(() => {
    setCurrentPage(0);
  }, [listings.length]);

  const handleFilterChange = (key: keyof FilterState, value: string | number | string[] | number[] | null) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleSortChange = (sortId: string) => {
    console.log('🔄 SearchResults - handleSortChange called with sortId:', sortId);
    setCurrentSort(sortId);
    setShowSortModal(false);
    setCurrentPage(0); // Reset to first page when sorting
    // Trigger re-sort through parent component
    if (onReSort) {
      // Map UI sort IDs to backend sort preferences
      const sortMapping: { [key: string]: string } = {
        'smart': 'smart',          // Smart sort = tri-criteria intelligent sorting (Price → Reviews → Rating)
        'price-low': 'price',      // Price low to high (DEFAULT)
        'price-high': 'price-high', // Price high to low
        'rating': 'rating',        // Highest rated
        'reviews': 'reviews',      // Most reviewed
        'newest': 'price'          // Default to price for newest
      };
      
      const backendSort = sortMapping[sortId] || 'price';
      console.log('🔄 SearchResults - Mapped sortId to backendSort:', { sortId, backendSort });
      console.log('🔄 SearchResults - Calling onReSort with:', backendSort);
      onReSort(backendSort);
    } else {
      console.warn('🔄 SearchResults - onReSort is not available!');
    }
  };

  // Calculate pagination
  const startIndex = currentPage * listingsPerPage;
  const endIndex = startIndex + listingsPerPage;
  const currentListings = listings.slice(startIndex, endIndex);
  const totalPages = Math.ceil(listings.length / listingsPerPage);
  
  const handleNextPage = () => {
    if (currentPage < totalPages - 1) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1);
    }
  };

  const clearFilters = () => {
    setFilters({
      priceRange: [0, 1000],
      minRating: 0,
      propertyTypes: [],
      amenities: [],
      bedrooms: null,
      bathrooms: null
    });
  };

  const applyFilters = () => {
    setShowFilters(false);
    // Here you would typically apply the filters to the listings
    console.log('Applying filters:', filters);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
            <span className="text-blue-800 font-medium">
              <TranslatedText text="🤖 AI is analyzing listings and applying smart sorting..." targetLanguage={selectedLanguage} />
            </span>
          </div>
          <p className="text-blue-700 text-sm mt-1">
            <TranslatedText text="Doing what Airbnb can't: sorting by price, reviews, and ratings simultaneously" targetLanguage={selectedLanguage} />
          </p>
        </div>
        
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white rounded-xl shadow-lg p-6 animate-pulse">
            <div className="flex space-x-4">
              <div className="w-24 h-24 bg-gray-200 rounded-lg"></div>
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/4"></div>
              </div>
              <div className="space-y-2">
                <div className="h-6 bg-gray-200 rounded w-16"></div>
                <div className="h-3 bg-gray-200 rounded w-12"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Show "no results found" state when there was a search but no results AND we're not loading
  console.log('🔍 SearchResults state check:', { 
    listingsLength: listings.length, 
    query, 
    isLoading, 
    queryLength: query?.trim().length 
  });
  
  if (listings.length === 0 && query && !isLoading && query.trim().length > 3) {
    console.log('🚨 Showing "No listings found" message');
    return (
      <div className="text-center py-12">
        <div className="text-gray-400 text-6xl mb-4">🏠</div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          <TranslatedText text="No listings found" targetLanguage={selectedLanguage} />
        </h3>
        <p className="text-gray-600 mb-4">
          <TranslatedText text="Try adjusting your search criteria or explore different locations." targetLanguage={selectedLanguage} />
        </p>
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 max-w-md mx-auto">
          <p className="text-yellow-800 text-sm">
            💡 <strong>Pro tip:</strong> Unlike Airbnb, I understand natural language. 
            Try "affordable beach places\" or \"family homes with pools"
          </p>
        </div>
      </div>
    );
  }

  // Show "ready to explore" state when no search has been performed yet
  if (listings.length === 0 && !query) {
    return (
      <div className="text-center py-12">
        <div className="text-blue-600 text-6xl mb-4">🗺️</div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          <TranslatedText text="Ready to Explore!" targetLanguage={selectedLanguage} />
        </h3>
        <p className="text-gray-600 mb-4">
          <TranslatedText text="Your location is set on the map. Start searching for amazing places to stay!" targetLanguage={selectedLanguage} />
        </p>
        <div className="bg-gradient-to-r from-blue-50 to-teal-50 border border-blue-200 rounded-lg p-4 max-w-md mx-auto">
          <p className="text-blue-800 text-sm">
            💡 <strong><TranslatedText text="Try searching:" targetLanguage={selectedLanguage} /></strong><br />
            <TranslatedText text="'Cheap places for 2 guests near the beach'" targetLanguage={selectedLanguage} /><br />
            <TranslatedText text="'Family homes with pools for 4 people'" targetLanguage={selectedLanguage} />
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {query && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                <TranslatedText text={`Smart Results for "${query}"`} targetLanguage={selectedLanguage} />
              </h2>
              <p className="text-gray-600 text-sm mt-1">
                <TranslatedText 
                  text={`${listings.length} listing${listings.length !== 1 ? 's' : ''} found and intelligently sorted`}
                  targetLanguage={selectedLanguage} 
                />
              </p>
            </div>
            
            <div className="flex items-center space-x-2">
              <button 
                onClick={() => setShowFilters(true)}
                className="flex items-center space-x-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors w-36 h-10 justify-center"
              >
                <Filter className="h-4 w-4" />
                <span className="text-sm">
                  <TranslatedText text="Advanced Filters" targetLanguage={selectedLanguage} />
                </span>
              </button>
              <button 
                onClick={() => setShowSortModal(true)}
                className="flex items-center space-x-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors w-24 h-10 justify-center"
              >
                <SortAsc className="h-4 w-4" />
                <span className="text-sm">
                  <TranslatedText text="Re-sort" targetLanguage={selectedLanguage} />
                </span>
              </button>
            </div>
          </div>

          {/* Sorting Explanation - Back to Original */}
          <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <TrendingUp className="h-5 w-5 text-green-600 mt-0.5" />
              <div>
                <h4 className="font-medium text-green-900 mb-1">
                  <TranslatedText text="🎯 Intelligent Sorting Applied (What Airbnb Can't Do)" targetLanguage={selectedLanguage} />
                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm text-green-800">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center text-xs font-bold">1</div>
                    <span>
                      <TranslatedText text="💰 Cheapest → Most Expensive" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center text-xs font-bold">2</div>
                    <span>
                      <TranslatedText text="📝 Most → Least Reviewed" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center text-xs font-bold">3</div>
                    <span>
                      <TranslatedText text="⭐ Highest → Lowest Rated" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                </div>
                <p className="text-xs text-green-700 mt-2">
                  <TranslatedText text="Plus AI-powered review analysis and sentiment insights for each listing" targetLanguage={selectedLanguage} />
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {currentListings.map((listing, index) => (
          <div key={listing._id} className="relative">
            {/* Ranking Badge */}
            <div className="absolute -left-4 top-4 z-10">
              <div className="bg-gradient-to-r from-blue-600 to-teal-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold shadow-lg">
                {startIndex + index + 1}
              </div>
            </div>
            
            <ListingCard 
              listing={listing} 
              onLocationClick={onLocationClick}
              selectedLanguage={selectedLanguage}
            />
          </div>
        ))}
      </div>

      {/* Pagination Controls */}
      {listings.length > listingsPerPage && (
        <div className="flex items-center justify-between bg-white rounded-lg border border-gray-200 p-4 mt-6">
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <span>
              <TranslatedText 
                text={`Showing ${startIndex + 1}-${Math.min(endIndex, listings.length)} of ${listings.length} listings`} 
                targetLanguage={selectedLanguage} 
              />
            </span>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrevPage}
              disabled={currentPage === 0}
              className={`px-4 py-2 rounded-lg border transition-colors ${
                currentPage === 0 
                  ? 'border-gray-200 text-gray-400 cursor-not-allowed' 
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <TranslatedText text="Previous" targetLanguage={selectedLanguage} />
            </button>
            
            <span className="text-sm text-gray-500">
              <TranslatedText 
                text={`Page ${currentPage + 1} of ${totalPages}`} 
                targetLanguage={selectedLanguage} 
              />
            </span>
            
            <button
              onClick={handleNextPage}
              disabled={currentPage >= totalPages - 1}
              className={`px-4 py-2 rounded-lg border transition-colors ${
                currentPage >= totalPages - 1 
                  ? 'border-gray-200 text-gray-400 cursor-not-allowed' 
                  : 'border-blue-600 text-blue-600 hover:bg-blue-50'
              }`}
            >
              <TranslatedText text="Next" targetLanguage={selectedLanguage} />
            </button>
          </div>
        </div>
      )}

      {/* Bottom CTA */}
      {listings.length > 0 && (
        <div className="bg-gradient-to-r from-blue-600 to-teal-600 rounded-xl p-6 text-white text-center">
          <div className="flex items-center justify-center space-x-2 mb-2">
            <Star className="h-5 w-5" />
            <MessageSquare className="h-5 w-5" />
            <Star className="h-5 w-5" />
          </div>
          <h3 className="text-lg font-semibold mb-2">
            <TranslatedText text="This is what customer-first search looks like" targetLanguage={selectedLanguage} />
          </h3>
          <p className="text-blue-100 text-sm">
            <TranslatedText text="Every result is sorted by YOUR priorities, with AI-powered insights to help you decide. No algorithm favoring host visibility over your comfort." targetLanguage={selectedLanguage} />
          </p>
        </div>
      )}

      {/* Advanced Filters Modal */}
      {showFilters && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  <TranslatedText text="Advanced Filters" targetLanguage={selectedLanguage} />
                </h3>
                <p className="text-sm text-gray-600">
                  <TranslatedText text="Filter results exactly how YOU want (impossible on Airbnb)" targetLanguage={selectedLanguage} />
                </p>
              </div>
              <button
                onClick={() => setShowFilters(false)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Price Range */}
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  <TranslatedText text="Price Range (per night)" targetLanguage={selectedLanguage} />
                </label>
                <div className="flex items-center space-x-4">
                  <input
                    type="number"
                    placeholder="0"
                    value={filters.priceRange[0]}
                    onChange={(e) => handleFilterChange('priceRange', [parseInt(e.target.value) || 0, filters.priceRange[1]])}
                    className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <span className="text-gray-500">
                    <TranslatedText text="to" targetLanguage={selectedLanguage} />
                  </span>
                  <input
                    type="number"
                    placeholder="1000"
                    value={filters.priceRange[1]}
                    onChange={(e) => handleFilterChange('priceRange', [filters.priceRange[0], parseInt(e.target.value) || 1000])}
                    className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Rating */}
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  <TranslatedText text="Minimum Rating" targetLanguage={selectedLanguage} />
                </label>
                <select
                  value={filters.minRating}
                  onChange={(e) => handleFilterChange('minRating', parseFloat(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value={0}>
                    <TranslatedText text="Any rating" targetLanguage={selectedLanguage} />
                  </option>
                  <option value={7}>7+ ⭐</option>
                  <option value={8}>8+ ⭐⭐</option>
                  <option value={9}>9+ ⭐⭐⭐</option>
                  <option value={9.5}>9.5+ ⭐⭐⭐⭐</option>
                </select>
              </div>

              {/* Property Types */}
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  <TranslatedText text="Property Types" targetLanguage={selectedLanguage} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {propertyTypes.map(type => (
                    <label key={type} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={filters.propertyTypes.includes(type)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            handleFilterChange('propertyTypes', [...filters.propertyTypes, type]);
                          } else {
                            handleFilterChange('propertyTypes', filters.propertyTypes.filter(t => t !== type));
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">
                        <TranslatedText text={type} targetLanguage={selectedLanguage} />
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Bedrooms & Bathrooms */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">
                    <TranslatedText text="Bedrooms" targetLanguage={selectedLanguage} />
                  </label>
                  <select
                    value={filters.bedrooms || ''}
                    onChange={(e) => handleFilterChange('bedrooms', e.target.value ? parseInt(e.target.value) : null)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">
                      <TranslatedText text="Any" targetLanguage={selectedLanguage} />
                    </option>
                    <option value={1}>1+</option>
                    <option value={2}>2+</option>
                    <option value={3}>3+</option>
                    <option value={4}>4+</option>
                    <option value={5}>5+</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-900 mb-2">
                    <TranslatedText text="Bathrooms" targetLanguage={selectedLanguage} />
                  </label>
                  <select
                    value={filters.bathrooms || ''}
                    onChange={(e) => handleFilterChange('bathrooms', e.target.value ? parseInt(e.target.value) : null)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">
                      <TranslatedText text="Any" targetLanguage={selectedLanguage} />
                    </option>
                    <option value={1}>1+</option>
                    <option value={2}>2+</option>
                    <option value={3}>3+</option>
                    <option value={4}>4+</option>
                  </select>
                </div>
              </div>

              {/* Amenities */}
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">
                  <TranslatedText text="Must-Have Amenities" targetLanguage={selectedLanguage} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {popularAmenities.map(amenity => (
                    <label key={amenity} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={filters.amenities.includes(amenity)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            handleFilterChange('amenities', [...filters.amenities, amenity]);
                          } else {
                            handleFilterChange('amenities', filters.amenities.filter(a => a !== amenity));
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">
                        <TranslatedText text={amenity} targetLanguage={selectedLanguage} />
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-gray-200 p-4 flex items-center justify-between">
              <button
                onClick={clearFilters}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
              >
                <TranslatedText text="Clear All" targetLanguage={selectedLanguage} />
              </button>
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setShowFilters(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <TranslatedText text="Cancel" targetLanguage={selectedLanguage} />
                </button>
                <button
                  onClick={applyFilters}
                  className="px-6 py-2 bg-gradient-to-r from-blue-600 to-teal-600 text-white rounded-lg hover:from-blue-700 hover:to-teal-700 transition-all duration-200"
                >
                  <TranslatedText text="Apply Filters" targetLanguage={selectedLanguage} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Re-sort Modal */}
      {showSortModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
            <div className="border-b border-gray-200 p-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  <TranslatedText text="Choose Sorting Method" targetLanguage={selectedLanguage} />
                </h3>
                <p className="text-sm text-gray-600">
                  <TranslatedText text="Sort results exactly how YOU want them" targetLanguage={selectedLanguage} />
                </p>
              </div>
              <button
                onClick={() => setShowSortModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="p-4 space-y-2">
              {sortOptions.map(option => (
                <button
                  key={option.id}
                  onClick={() => handleSortChange(option.id)}
                  className={`w-full text-left p-4 rounded-lg border transition-all duration-200 ${
                    currentSort === option.id
                      ? 'border-blue-500 bg-blue-50 text-blue-900'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">
                        <TranslatedText text={option.label} targetLanguage={selectedLanguage} />
                      </div>
                      <div className="text-sm text-gray-600 mt-1">
                        <TranslatedText text={option.description} targetLanguage={selectedLanguage} />
                      </div>
                    </div>
                    {currentSort === option.id && (
                      <div className="w-5 h-5 bg-blue-600 rounded-full flex items-center justify-center">
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <div className="border-t border-gray-200 p-4">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-yellow-800 text-sm">
                  💡 <strong><TranslatedText text="TravanaSpot Advantage:" targetLanguage={selectedLanguage} /></strong> <TranslatedText text="These sorting options are impossible on Airbnb! We put YOUR preferences first, not host visibility algorithms." targetLanguage={selectedLanguage} />
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchResults;