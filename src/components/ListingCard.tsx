import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Star, MapPin, Users, Bed, Bath, Wifi, Car, Tv, Utensils, ExternalLink } from 'lucide-react';
import { Listing } from '../types';
import ReviewAnalysis from './ReviewAnalysis';
import TranslatedText from './TranslatedText';

interface ListingCardProps {
  listing: Listing;
  onLocationClick: (lat: number, lng: number) => void;
  selectedLanguage?: string;
}

interface ReviewAnalysisData {
  listing_id: string;
  listing_name: string;
  reviews_analyzed: number;
  average_scores: {
    overall: number;
    accuracy: number;
    cleanliness: number;
    checkin: number;
    communication: number;
    location: number;
    value: number;
  };
  reviews: string[];
  error?: string;
  error_type?: string;
}

const ListingCard: React.FC<ListingCardProps> = ({ listing, onLocationClick, selectedLanguage = 'en' }) => {
  const [showDetails, setShowDetails] = useState(false);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);

  // Helper function to safely extract numbers from BigQuery format (strings or numbers)
  const getNumber = (value: string | number | undefined | null, defaultValue: number = 0): number => {
    if (!value) return defaultValue;
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? defaultValue : parsed;
    }
    return defaultValue;
  };

  // Handle BigQuery format with null checks
  const price = getNumber(listing.price);
  // Check both nested and flat field structures for ratings
  const rawRating = getNumber(listing.review_scores?.rating || listing.review_scores_review_scores_rating);
  const rating = rawRating > 0 ? rawRating / 20 : 0; // Convert 100-scale to 5-star scale
  const reviewCount = getNumber(listing.number_of_reviews);
  const bedrooms = getNumber(listing.bedrooms);
  const bathrooms = getNumber(listing.bathrooms);
  const accommodates = getNumber(listing.accommodates);
  
  const lat = getNumber(listing.address?.location?.coordinates?.[1]);
  const lng = getNumber(listing.address?.location?.coordinates?.[0]);

  // Log coordinate issues for debugging
  if (isNaN(lat) || isNaN(lng)) {
    console.warn("⚠️ Invalid coordinates for listing:", listing.name, "lat:", lat, "lng:", lng, "coordinates:", listing.address?.location?.coordinates);
  }

  const getAmenityIcon = (amenity: string) => {
    if (amenity.toLowerCase().includes('wifi')) return <Wifi className="h-4 w-4" />;
    if (amenity.toLowerCase().includes('parking') || amenity.toLowerCase().includes('car')) return <Car className="h-4 w-4" />;
    if (amenity.toLowerCase().includes('tv') || amenity.toLowerCase().includes('cable')) return <Tv className="h-4 w-4" />;
    if (amenity.toLowerCase().includes('kitchen') || amenity.toLowerCase().includes('cooking')) return <Utensils className="h-4 w-4" />;
    return null;
  };

  const popularAmenities = listing.amenities?.slice(0, 8) || [];

  const handleShowDetails = async () => {
    setShowDetails(!showDetails);
    if (!showDetails && !listing.review_analysis) {
      await loadReviewAnalysis();
    }
  };

  const loadReviewAnalysis = async () => {
    if (isLoadingReviews || listing.review_analysis) {
      return; // Already loaded or loading
    }

    // Convert listing._id to string and remove any decimal points
    const listingId = String(listing._id).split('.')[0];
    console.log('🔍 PHASE 2: Loading review analysis for listing:', listingId);
    setIsLoadingReviews(true);

    try {
      const response = await fetch('https://us-central1-argon-acumen-268900.cloudfunctions.net/adk-travanaspot-agent-qloo-enhanced', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'review_analysis',
          listing_id: listingId
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('❌ Review analysis request failed:', errorData);
        listing.review_analysis = {
          listing_id: listingId,
          listing_name: listing.name,
          reviews_analyzed: 0,
          average_scores: {
            overall: 0,
            accuracy: 0,
            cleanliness: 0,
            checkin: 0,
            communication: 0,
            location: 0,
            value: 0
          },
          reviews: [],
          error: errorData.error || 'Failed to load review analysis',
          error_type: errorData.error_type || 'request_failed'
        } as ReviewAnalysisData;
        return;
      }

        const data = await response.json();
        console.log('📊 PHASE 2: Review analysis response data:', data);
        
        if (data.success && data.review_analysis) {
          listing.review_analysis = data.review_analysis;
            } else {
        listing.review_analysis = {
          listing_id: listingId,
          listing_name: listing.name,
          reviews_analyzed: 0,
          average_scores: {
            overall: 0,
            accuracy: 0,
            cleanliness: 0,
            checkin: 0,
            communication: 0,
            location: 0,
            value: 0
          },
          reviews: [],
          error: data.error || 'Failed to analyze reviews',
          error_type: data.error_type || 'analysis_failed'
        } as ReviewAnalysisData;
      }
    } catch (err) {
      console.error('❌ Error loading review analysis:', err);
      const error = err as Error;
      listing.review_analysis = {
        listing_id: listingId,
        listing_name: listing.name,
        reviews_analyzed: 0,
        average_scores: {
          overall: 0,
          accuracy: 0,
          cleanliness: 0,
          checkin: 0,
          communication: 0,
          location: 0,
          value: 0
        },
        reviews: [],
        error: error.message || 'Failed to load review analysis',
        error_type: 'request_error'
      } as ReviewAnalysisData;
    } finally {
      setIsLoadingReviews(false);
    }
  };

  const handleLocationClick = () => {
    const coordinates = listing.address?.location?.coordinates;
    if (coordinates && coordinates.length >= 2) {
      // Handle BigQuery coordinate format (strings or numbers)
      const lng = typeof coordinates[0] === 'number'
          ? coordinates[0]
          : parseFloat(String(coordinates[0]));
          
      const lat = typeof coordinates[1] === 'number'
          ? coordinates[1]
          : parseFloat(String(coordinates[1]));

      if (!isNaN(lat) && !isNaN(lng)) {
        onLocationClick(lat, lng);
      } else {
        console.warn("Cannot navigate to location - invalid coordinates");
      }
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
      {/* Summary Section - Always Visible */}
      <div className="p-6">
        <div className="flex items-start space-x-4">
          <div className="flex-shrink-0">
            <img
              src={listing.images?.picture_url || '/placeholder-image.jpg'}
              alt={listing.name || 'Property'}
              className="w-24 h-24 rounded-lg object-cover"
            />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="text-xl font-bold text-gray-900 truncate">
                  <TranslatedText text={listing.name || 'Unnamed Property'} targetLanguage={selectedLanguage} />
                </h3>
                <div className="flex items-center mt-1 text-gray-600">
                  <MapPin className="h-4 w-4 mr-1" />
                  <span className="text-sm">
                    {listing.address?.market || 'Barcelona'}, {listing.address?.country || 'Spain'}
                  </span>
                </div>
                <div className="flex items-center mt-2 space-x-4 text-sm text-gray-600">
                  <div className="flex items-center">
                    <Users className="h-4 w-4 mr-1" />
                    <span>
                      {accommodates} <TranslatedText text="guests" targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center">
                    <Bed className="h-4 w-4 mr-1" />
                    <span>
                      {bedrooms} <TranslatedText text={bedrooms !== 1 ? 'beds' : 'bed'} targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                  <div className="flex items-center">
                    <Bath className="h-4 w-4 mr-1" />
                    <span>
                      {bathrooms} <TranslatedText text={bathrooms !== 1 ? 'baths' : 'bath'} targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="text-right">
                <div className="text-2xl font-bold text-gray-900">${price.toFixed(2)}</div>
                <div className="text-sm text-gray-600">
                  <TranslatedText text="per night" targetLanguage={selectedLanguage} />
                </div>
                <div className="flex items-center mt-2">
                  <Star className="h-4 w-4 text-yellow-400 fill-current" />
                  <span className="ml-1 text-sm font-medium">{rating.toFixed(1)}</span>
                  <span className="ml-1 text-xs text-gray-500">
                    ({reviewCount} <TranslatedText text="reviews" targetLanguage={selectedLanguage} />)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex space-x-3 mt-4">
          {/* Take me there button */}
          <button
            onClick={handleLocationClick}
            disabled={isNaN(lat) || isNaN(lng)}
            className="flex-1 flex items-center justify-center py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            <MapPin className="h-4 w-4 mr-2" />
            <span className="text-sm font-medium">
              <TranslatedText text="Take me there" targetLanguage={selectedLanguage} />
            </span>
          </button>

          {/* View on Airbnb button */}
          <button
            onClick={() => {
              if (listing.listing_url) {
                window.open(listing.listing_url, '_blank', 'noopener,noreferrer');
              } else {
                console.warn("No Airbnb URL available for this listing");
              }
            }}
            disabled={!listing.listing_url}
            className="flex-1 flex items-center justify-center py-2 px-4 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            <span className="text-sm font-medium">
              <TranslatedText text="View on Airbnb" targetLanguage={selectedLanguage} />
            </span>
          </button>

          {/* Show Details button */}
          <button
            onClick={handleShowDetails}
            className="flex-1 flex items-center justify-center py-2 px-4 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <span className="text-sm font-medium text-gray-700 mr-2">
              <TranslatedText text={showDetails ? 'Show Less' : 'Show Details'} targetLanguage={selectedLanguage} />
            </span>
            {isLoadingReviews ? (
              <div className="animate-spin h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
            ) : showDetails ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Details Section */}
      {showDetails && (
        <div className="border-t border-gray-100">
          <div className="p-6 space-y-6">
            {/* Description */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-2">
                <TranslatedText text="Description" targetLanguage={selectedLanguage} />
              </h4>
              <p className="text-gray-700 text-sm leading-relaxed">
                <TranslatedText text={listing.summary || ''} targetLanguage={selectedLanguage} />
              </p>
            </div>

            {/* Host Information */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-900 mb-3">
                <TranslatedText text="Host Information" targetLanguage={selectedLanguage} />
              </h4>
              <div className="flex items-center space-x-3">
                <img
                  src={listing.host?.host_picture_url || '/placeholder-avatar.jpg'}
                  alt={listing.host?.host_name || 'Host'}
                  className="w-12 h-12 rounded-full object-cover"
                />
                <div>
                  <div className="font-medium text-gray-900">
                    {listing.host?.host_name || 'Host'}
                    {listing.host?.host_is_superhost && (
                      <span className="ml-2 inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                        <Star className="h-3 w-3 mr-1 fill-current" />
                        <TranslatedText text="Superhost" targetLanguage={selectedLanguage} />
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-gray-600">{listing.host?.host_location || 'Location not specified'}</div>
                  <div className="text-sm text-gray-600">
                    <TranslatedText text="Response rate:" targetLanguage={selectedLanguage} /> {getNumber(listing.host?.host_response_rate)}% • 
                    <TranslatedText text="Response time:" targetLanguage={selectedLanguage} /> <TranslatedText text={listing.host?.host_response_time || 'Not specified'} targetLanguage={selectedLanguage} />
                  </div>
                </div>
              </div>
              <p className="mt-3 text-sm text-gray-700">
                <TranslatedText text={listing.host?.host_about || ''} targetLanguage={selectedLanguage} />
              </p>
            </div>

            {/* Booking Details */}
            <div className="bg-blue-50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-900 mb-2">
                <TranslatedText text="Booking Details" targetLanguage={selectedLanguage} />
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">
                    <TranslatedText text="Property type:" targetLanguage={selectedLanguage} />
                  </span> <TranslatedText text={listing.property_type || 'Not specified'} targetLanguage={selectedLanguage} />
                </div>
                <div>
                  <span className="font-medium">
                    <TranslatedText text="Room type:" targetLanguage={selectedLanguage} />
                  </span> <TranslatedText text={listing.room_type || 'Not specified'} targetLanguage={selectedLanguage} />
                </div>
                <div>
                  <span className="font-medium">
                    <TranslatedText text="Minimum stay:" targetLanguage={selectedLanguage} />
                  </span> {listing.minimum_nights || 'Not specified'} <TranslatedText text="nights" targetLanguage={selectedLanguage} />
                </div>
                <div>
                  <span className="font-medium">
                    <TranslatedText text="Cancellation:" targetLanguage={selectedLanguage} />
                  </span> <TranslatedText text={listing.cancellation_policy || 'Not specified'} targetLanguage={selectedLanguage} />
                </div>
              </div>
              {listing.cleaning_fee !== undefined && listing.cleaning_fee !== null && (
                <div className="mt-2 text-sm">
                  <span className="font-medium">
                    <TranslatedText text="Cleaning fee:" targetLanguage={selectedLanguage} />
                  </span> ${getNumber(listing.cleaning_fee).toFixed(2)}
                </div>
              )}
            </div>

            {/* Amenities */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">
                <TranslatedText text="Popular Amenities" targetLanguage={selectedLanguage} />
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {popularAmenities.map((amenity: string, index: number) => (
                  <div key={index} className="flex items-center space-x-2 text-sm text-gray-700">
                    {getAmenityIcon(amenity) || <div className="w-4 h-4" />}
                    <span className="truncate">
                      <TranslatedText text={amenity} targetLanguage={selectedLanguage} />
                    </span>
                  </div>
                ))}
              </div>
              {(listing.amenities?.length || 0) > 8 && (
                <p className="text-sm text-gray-500 mt-2">
                  +{(listing.amenities?.length || 0) - 8} <TranslatedText text="more amenities" targetLanguage={selectedLanguage} />
                </p>
              )}
            </div>

            {/* Review Analysis with Loading State */}
            {isLoadingReviews ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin h-8 w-8 border-3 border-blue-600 border-t-transparent rounded-full mr-3"></div>
                <span className="text-gray-600">
                  <TranslatedText text="🤖 Loading AI review analysis..." targetLanguage={selectedLanguage} />
                </span>
              </div>
            ) : (
              <ReviewAnalysis listing={listing} selectedLanguage={selectedLanguage} />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ListingCard;