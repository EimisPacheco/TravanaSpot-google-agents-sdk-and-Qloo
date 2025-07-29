export interface Listing {
  _id: string;
  name: string;
  price: number;
  review_scores?: {
    rating: number;
    accuracy?: number;
    cleanliness?: number;
    checkin?: number;
    communication?: number;
    location?: number;
    value?: number;
  };
  // Flat field structure from BigQuery
  review_scores_review_scores_rating?: number;
  number_of_reviews: number;
  bedrooms: number;
  bathrooms: number;
  accommodates: number;
  address?: {
    location?: {
      coordinates?: [number, number];
    };
    market?: string;
    country?: string;
  };
  amenities?: string[];
  images?: {
    picture_url?: string;
  };
  listing_url?: string;
  summary?: string;
  property_type?: string;
  room_type?: string;
  minimum_nights?: number;
  cancellation_policy?: string;
  cleaning_fee?: number;
  host?: {
    name?: string;
    picture_url?: string;
    response_rate?: number;
    response_time?: string;
    host_name?: string;
    host_picture_url?: string;
    host_response_rate?: number;
    host_response_time?: string;
    host_about?: string;
    host_location?: string;
    host_is_superhost?: boolean;
  };
  review_analysis?: {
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
    keyword_analysis?: Array<{
      keyword: string;
      positive: number;
      negative: number;
      total_mentions: number;
      positive_snippets?: string[];
      negative_snippets?: string[];
    }>;
    pros_and_cons?: {
    pros: string[];
      cons: string[];
    };
  };
}

export interface Review {
  _id: string;
  date: { $date: { $numberLong: string } };
  listing_id: string;
  reviewer_id: string;
  reviewer_name: string;
  comments: string;
}

export interface ChatMessage {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface SearchResults {
  listings: Listing[];
  total: number;
  query: string;
}

export interface ReviewAnalysis {
  analysis_type: string;
  best_for: string;
  cons: string[];
  highlight: string;
  keyword_analysis: {
    keyword: string;
    negative: number;
    positive: number;
    total_mentions: number;
    positive_snippets?: string[];
    negative_snippets?: string[];
  }[];
  pros: string[];
  recommendation: string;
  sentiment_analysis: {
    positive_percentage: number;
    neutral_percentage: number;
    negative_percentage: number;
    overall_sentiment: string;
  };
  summary?: string;
  trust_score: number;
  // Error fields
  error?: boolean;
  error_message?: string;
  error_type?: string;
  error_details?: string;
  listing_id?: string;
  // Optional fields
  listing_name?: string;
  reviews_analyzed?: number;
  pros_and_cons?: {
    pros: string[];
    cons: string[];
  };
}