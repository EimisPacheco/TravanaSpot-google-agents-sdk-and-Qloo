import React, { useState, useEffect } from 'react';
import { MessageSquare, ThumbsUp, ThumbsDown, X, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Listing } from '../types';
import TranslatedText from './TranslatedText';

interface ReviewAnalysisProps {
  listing: Listing;
  selectedLanguage?: string;
}

interface KeywordDetail {
  keyword: string;
  positive: number;
  negative: number;
  totalMentions: number;
  positiveComments: string[];
  negativeComments: string[];
}

interface ReviewAnalysis {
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
  summary?: string;
  recommendation?: string;
  highlight?: string;
  sentiment_analysis?: {
    positive_percentage: number;
    neutral_percentage: number;
    negative_percentage: number;
  };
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
}

const ReviewAnalysis: React.FC<ReviewAnalysisProps> = ({ listing, selectedLanguage = 'en' }) => {
  const [selectedKeyword, setSelectedKeyword] = useState<KeywordDetail | null>(null);
  const [analysis, setAnalysis] = useState<ReviewAnalysis | null>(null);

  useEffect(() => {
    if (!listing.review_analysis) {
      console.info('ℹ️ No review_analysis found in listing data');
      return;
    }

    const reviewAnalysis = {
      listing_id: listing._id,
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
      ...listing.review_analysis as Partial<ReviewAnalysis>
    } as ReviewAnalysis;

    console.log('📊 Review analysis data:', reviewAnalysis);
    console.log('🔍 Keyword analysis:', reviewAnalysis.keyword_analysis);
    console.log('✅❌ Pros/Cons:', reviewAnalysis.pros_and_cons);
    console.log('💭 Sentiment:', reviewAnalysis.sentiment_analysis);
    
    setAnalysis(reviewAnalysis);
  }, [listing]);

  const handleKeywordClick = (keyword: KeywordDetail) => {
    console.log('🔍 Opening modal for keyword:', keyword);
    setSelectedKeyword(keyword);
  };

  const closeKeywordModal = () => {
    setSelectedKeyword(null);
  };

  if (!analysis) {
    return (
      <div className="p-4">
        <div className="bg-gray-50 rounded-lg p-4 text-center">
          <MessageSquare className="h-8 w-8 text-gray-400 mx-auto mb-2" />
          <p className="text-gray-600 font-medium">
            <TranslatedText text="Review analysis not available" targetLanguage={selectedLanguage} />
          </p>
          <p className="text-sm text-gray-500 mt-1">
            <TranslatedText text="Click 'Show Details' on the listing to load review insights" targetLanguage={selectedLanguage} />
          </p>
        </div>
      </div>
    );
  }

  if (analysis.error) {
    return (
      <div className="p-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <div className="text-red-600 mt-0.5">⚠️</div>
            <div>
              <h3 className="text-sm font-medium text-red-800">
                <TranslatedText 
                  text={analysis.error_type === 'request_failed' 
                    ? "Unable to load review analysis" 
                    : "Review analysis unavailable"} 
                  targetLanguage={selectedLanguage} 
                />
              </h3>
              <p className="mt-1 text-sm text-red-700">
                <TranslatedText 
                  text={analysis.error_type === 'request_failed'
                    ? "We're having trouble connecting to our servers. Please try again later."
                    : analysis.error || "We couldn't analyze the reviews at this time."} 
                  targetLanguage={selectedLanguage} 
                />
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const getSentimentIcon = (type: 'positive' | 'neutral' | 'negative') => {
    switch (type) {
      case 'positive':
        return <TrendingUp className="h-4 w-4 text-green-600" />;
      case 'negative':
        return <TrendingDown className="h-4 w-4 text-red-600" />;
      default:
        return <Minus className="h-4 w-4 text-gray-600" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-2">
        <MessageSquare className="h-5 w-5 text-blue-600" />
        <h4 className="font-semibold text-gray-900">
          <TranslatedText text="Review Intelligence" targetLanguage={selectedLanguage} />
        </h4>
      </div>

      {/* Guest Sentiment */}
      {analysis.sentiment_analysis && (
        <div>
          <h5 className="font-medium text-gray-900 mb-3">
            <TranslatedText text="Guest Sentiment" targetLanguage={selectedLanguage} />
          </h5>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {getSentimentIcon('positive')}
                <span className="text-sm text-gray-700">
                  <TranslatedText text="Positive" targetLanguage={selectedLanguage} />
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-24 bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-green-500 h-2 rounded-full" 
                    style={{ width: `${analysis.sentiment_analysis.positive_percentage}%` }}
                  ></div>
                </div>
                <span className="text-sm font-medium text-gray-900 w-10">{analysis.sentiment_analysis.positive_percentage}%</span>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {getSentimentIcon('neutral')}
                <span className="text-sm text-gray-700">
                  <TranslatedText text="Neutral" targetLanguage={selectedLanguage} />
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-24 bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-gray-400 h-2 rounded-full" 
                    style={{ width: `${analysis.sentiment_analysis.neutral_percentage}%` }}
                  ></div>
                </div>
                <span className="text-sm font-medium text-gray-900 w-10">{analysis.sentiment_analysis.neutral_percentage}%</span>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {getSentimentIcon('negative')}
                <span className="text-sm text-gray-700">
                  <TranslatedText text="Negative" targetLanguage={selectedLanguage} />
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-24 bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-red-500 h-2 rounded-full" 
                    style={{ width: `${analysis.sentiment_analysis.negative_percentage}%` }}
                  ></div>
                </div>
                <span className="text-sm font-medium text-gray-900 w-10">{analysis.sentiment_analysis.negative_percentage}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top review highlights by sentiment */}
      {analysis.pros_and_cons && (analysis.pros_and_cons.pros.length > 0 || analysis.pros_and_cons.cons.length > 0) && (
        <div>
          <h3 className="text-center text-gray-900 font-semibold mb-2">
            <TranslatedText text="Top review highlights by sentiment" targetLanguage={selectedLanguage} />
          </h3>
          <p className="text-center text-sm text-gray-500 mb-6">
            <TranslatedText text="Excerpts from guest reviews, analyzed by AI sentiment" targetLanguage={selectedLanguage} />
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Pros */}
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <ThumbsUp className="h-5 w-5 text-green-600" />
                <h6 className="text-lg font-semibold text-green-800">
                  <TranslatedText text="Pros" targetLanguage={selectedLanguage} />
                </h6>
              </div>
              <div className="space-y-4">
                {(analysis.pros_and_cons.pros || []).map((pro, index) => {
                  const keywordData = analysis.keyword_analysis?.find(k => 
                    k.keyword.toLowerCase().includes(pro.toLowerCase()) || 
                    pro.toLowerCase().includes(k.keyword.toLowerCase())
                  );
                  return (
                    <div key={index} className="space-y-2">
                      <div className="flex items-start space-x-2">
                        <span className="text-green-600 font-bold text-lg">"</span>
                        <div className="flex-1">
                          <span className="text-green-700 font-medium">
                            <TranslatedText text={pro} targetLanguage={selectedLanguage} />
                          </span>
                          {keywordData && (
                            <span className="text-gray-500 text-sm ml-1">
                              (<TranslatedText text={`in ${keywordData.positive} reviews`} targetLanguage={selectedLanguage} />)
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 ml-6">
                        <TranslatedText text="Consistently mentioned by guests" targetLanguage={selectedLanguage} />
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cons */}
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <ThumbsDown className="h-5 w-5 text-red-600" />
                <h6 className="text-lg font-semibold text-red-800">
                  <TranslatedText text="Cons" targetLanguage={selectedLanguage} />
                </h6>
              </div>
              <div className="space-y-4">
                {(analysis.pros_and_cons.cons || []).map((con, index) => {
                  const keywordData = analysis.keyword_analysis?.find(k => 
                    k.keyword.toLowerCase().includes(con.toLowerCase()) || 
                    con.toLowerCase().includes(k.keyword.toLowerCase())
                  );
                  return (
                    <div key={index} className="space-y-2">
                      <div className="flex items-start space-x-2">
                        <span className="text-red-600 font-bold text-lg">"</span>
                        <div className="flex-1">
                          <span className="text-red-700 font-medium">
                            <TranslatedText text={con} targetLanguage={selectedLanguage} />
                          </span>
                          {keywordData && (
                            <span className="text-gray-500 text-sm ml-1">
                              (<TranslatedText text={`in ${keywordData.negative} reviews`} targetLanguage={selectedLanguage} />)
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 ml-6">
                        <TranslatedText text="Areas for improvement noted by guests" targetLanguage={selectedLanguage} />
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Highlights - Clickable Keywords */}
      {analysis.keyword_analysis && analysis.keyword_analysis.length > 0 && (
        <div>
          <div className="flex items-center space-x-2 mb-3">
            <ThumbsUp className="h-4 w-4 text-green-600" />
            <h5 className="font-medium text-green-800">
              <TranslatedText text="Top Highlights" targetLanguage={selectedLanguage} />
            </h5>
            <span className="text-xs text-gray-500">
              <TranslatedText text="(Click to see details)" targetLanguage={selectedLanguage} />
            </span>
          </div>
          <div className="space-y-2">
            {analysis.keyword_analysis.slice(0, 6).map((keyword, index) => (
              <button
                key={index}
                onClick={() => handleKeywordClick({
                  keyword: keyword.keyword,
                  positive: keyword.positive,
                  negative: keyword.negative,
                  totalMentions: keyword.total_mentions,
                  positiveComments: keyword.positive_snippets || [],
                  negativeComments: keyword.negative_snippets || []
                })}
                className="flex items-center justify-between w-full p-3 bg-green-50 hover:bg-green-100 rounded-lg border border-green-200 hover:border-green-300 transition-all duration-200 text-left group"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-sm font-medium text-gray-700 group-hover:text-green-800">
                    <TranslatedText text={keyword.keyword} targetLanguage={selectedLanguage} />
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-green-600 font-medium">
                    {keyword.positive} <TranslatedText text="positive" targetLanguage={selectedLanguage} />
                  </span>
                  {keyword.negative > 0 && (
                    <span className="text-xs text-red-500">
                      {keyword.negative} <TranslatedText text="negative" targetLanguage={selectedLanguage} />
                    </span>
                  )}
                  <div className="w-4 h-4 bg-green-200 rounded-full flex items-center justify-center">
                    <span className="text-xs font-bold text-green-700">→</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reviews */}
      {analysis.reviews && analysis.reviews.length > 0 && (
        <div className="space-y-4">
          <h5 className="font-medium text-gray-900">
            <TranslatedText text="Recent Reviews" targetLanguage={selectedLanguage} />
          </h5>
          <div className="space-y-3">
            {analysis.reviews.slice(0, 3).map((review, index) => (
              <div key={index} className="bg-gray-50 rounded-lg p-4">
                <p className="text-gray-700 text-sm">
                  <TranslatedText text={review} targetLanguage={selectedLanguage} />
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Keyword Detail Modal */}
      {selectedKeyword && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  <TranslatedText text={`Reviews mentioning "${selectedKeyword.keyword}"`} targetLanguage={selectedLanguage} />
                </h3>
                <p className="text-sm text-gray-600">
                  {selectedKeyword.totalMentions} total mentions • 
                  <span className="text-green-600 font-medium ml-1">{selectedKeyword.positive} positive</span>
                  {selectedKeyword.negative > 0 && (
                    <span className="text-red-600 font-medium ml-1">• {selectedKeyword.negative} negative</span>
                  )}
                </p>
              </div>
              <button
                onClick={closeKeywordModal}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Positive Comments */}
              {selectedKeyword.positive > 0 && (
                <div>
                  <h4 className="font-medium text-green-800 mb-3 flex items-center">
                    <ThumbsUp className="h-4 w-4 mr-2" />
                    <TranslatedText text={`Positive mentions (${selectedKeyword.positive})`} targetLanguage={selectedLanguage} />
                  </h4>
                  <div className="space-y-2">
                    {selectedKeyword.positiveComments.slice(0, 5).map((comment, index) => (
                      <div key={index} className="bg-green-50 border border-green-200 rounded-lg p-3">
                        <p className="text-sm text-green-800">
                          "<TranslatedText text={comment} targetLanguage={selectedLanguage} />"
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Negative Comments */}
              {selectedKeyword.negative > 0 && (
                <div>
                  <h4 className="font-medium text-red-800 mb-3 flex items-center">
                    <ThumbsDown className="h-4 w-4 mr-2" />
                    <TranslatedText text={`Areas for improvement (${selectedKeyword.negative})`} targetLanguage={selectedLanguage} />
                  </h4>
                  <div className="space-y-2">
                    {selectedKeyword.negativeComments.slice(0, 5).map((comment, index) => (
                      <div key={index} className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-sm text-red-800">
                          "<TranslatedText text={comment} targetLanguage={selectedLanguage} />"
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Show message if no review data is available */}
      {!analysis.sentiment_analysis && !analysis.keyword_analysis && !analysis.pros_and_cons && !analysis.reviews && (
        <div className="bg-blue-50 rounded-lg p-6 text-center">
          <MessageSquare className="h-10 w-10 text-blue-400 mx-auto mb-3" />
          <h5 className="text-gray-800 font-medium mb-2">
            <TranslatedText text="AI Review Analysis Loading" targetLanguage={selectedLanguage} />
          </h5>
          <p className="text-sm text-gray-600">
            <TranslatedText text="Review insights will appear here once the AI completes the analysis" targetLanguage={selectedLanguage} />
          </p>
        </div>
      )}
    </div>
  );
};

export default ReviewAnalysis;