"""
ReviewAnalysisAgent - Sentiment breakdown & keyword analytics
Handles: AI-powered review analysis, sentiment scoring, keyword extraction with positive/negative snippets
"""

from google.adk.agents import Agent
import google.generativeai as genai
import os
import json
from typing import Dict, List, Any

def analyze_listing_reviews(listing_data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Perform comprehensive AI-powered review analysis for a specific listing
    
    Args:
        listing_data: Dictionary containing listing information including reviews
        
    Returns:
        Dict containing detailed review analysis results
    """
    try:
        listing_name = listing_data.get('name', 'Property')
        listing_id = listing_data.get('_id', 'Unknown')
        reviews = listing_data.get('reviews', [])
        
        print(f"🔬 REVIEW ANALYSIS AGENT - Analyzing: {listing_name}")
        print(f"   📊 Total reviews: {len(reviews)}")
        
        if not reviews or len(reviews) == 0:
            return {
                'success': True,
                'analysis_type': 'no_reviews',
                'message': 'No reviews available for analysis',
                'trust_score': 0,
                'sentiment_analysis': {
                    'positive_percentage': 0,
                    'neutral_percentage': 0, 
                    'negative_percentage': 0
                },
                'keyword_analysis': [],
                'pros_and_cons': {
                    'pros': [],
                    'cons': []
                },
                'reviews_analyzed': 0,
                'reviews': []
            }
        
        # Extract review texts (limit to 15 most recent for performance)
        review_texts = []
        for review in reviews[:15]:
            comment = review.get('comments', '').strip()
            if comment and len(comment) > 10:  # Filter out very short reviews
                review_texts.append(comment)
        
        if not review_texts:
            return {
                'success': True,
                'analysis_type': 'no_valid_reviews',
                'message': 'No substantial review text found for analysis',
                'trust_score': 0,
                'sentiment_analysis': {
                    'positive_percentage': 0,
                    'neutral_percentage': 0,
                    'negative_percentage': 0
                },
                'keyword_analysis': [],
                'pros_and_cons': {
                    'pros': [],
                    'cons': []
                },
                'reviews_analyzed': len(reviews),
                'reviews': []
            }
        
        # Configure Gemini for review analysis
        genai.configure(api_key=os.environ.get('GEMINI_API_KEY'))
        model = genai.GenerativeModel('gemini-2.0-flash-exp')
        
        # Create comprehensive analysis prompt
        reviews_sample = '\n\n---\n\n'.join(review_texts[:10])  # Limit for token efficiency
        
        prompt = f"""
        Analyze these Airbnb reviews for the property "{listing_name}" and provide comprehensive insights. Return ONLY valid JSON with this exact structure:

        {{
            "trust_score": 0-100,
            "sentiment_analysis": {{
                "positive_percentage": 0-100,
                "neutral_percentage": 0-100,
                "negative_percentage": 0-100,
                "overall_sentiment": "positive|neutral|negative"
            }},
            "keyword_analysis": [
                {{
                    "keyword": "cleanliness",
                    "positive": 5,
                    "negative": 1,
                    "total_mentions": 6,
                    "positive_snippets": ["exact quotes mentioning cleanliness positively"],
                    "negative_snippets": ["exact quotes mentioning cleanliness negatively"]
                }}
            ],
            "pros_and_cons": {{
                "pros": ["specific positive aspects mentioned"],
                "cons": ["specific negative aspects mentioned"]
            }},
            "guest_insights": {{
                "recommended_for": ["couples", "families", "business travelers"],
                "not_recommended_for": ["light sleepers", "accessibility needs"],
                "best_features": ["top 3 most praised features"],
                "areas_for_improvement": ["top 3 most criticized areas"]
            }},
            "summary": "brief 2-sentence summary of overall guest experience"
        }}

        Focus on these key aspects: cleanliness, location, host communication, value for money, accuracy of listing, comfort, noise levels, amenities, check-in process.

        CRITICAL INSTRUCTIONS:
        - Extract REAL quotes from the actual reviews below
        - positive_snippets must contain ACTUAL phrases from reviews that mention the keyword positively
        - negative_snippets must contain ACTUAL phrases from reviews that mention the keyword negatively
        - Max 3 snippets per keyword
        - Use EXACT quotes, not paraphrases
        - Trust score should reflect overall reliability based on review patterns

        REVIEWS TO ANALYZE:
        {reviews_sample}
        """
        
        print(f"🤖 Sending review analysis request to Gemini...")
        
        response = model.generate_content(
            prompt,
            generation_config=genai.types.GenerationConfig(
                temperature=0.2,
                max_output_tokens=2000,
                candidate_count=1
            )
        )
        
        # Parse response
        response_text = response.text.strip()
        if response_text.startswith('```json'):
            response_text = response_text[7:-3]
        elif response_text.startswith('```'):
            response_text = response_text[3:-3]
            
        try:
            analysis = json.loads(response_text)
            
            # Validate and fix snippet counts
            keyword_analysis = analysis.get('keyword_analysis', [])
            for keyword in keyword_analysis:
                pos_snippets = keyword.get('positive_snippets', [])
                neg_snippets = keyword.get('negative_snippets', [])
                
                # Fix counts to match actual snippets
                keyword['positive'] = len(pos_snippets)
                keyword['negative'] = len(neg_snippets)
                keyword['total_mentions'] = len(pos_snippets) + len(neg_snippets)
            
            # Add metadata
            analysis['analysis_type'] = 'ai_powered'
            analysis['reviews_analyzed'] = len(review_texts)
            analysis['success'] = True
            # Add the last 3 review texts for display
            analysis['reviews'] = review_texts[:3]
            
            print(f"✅ REVIEW ANALYSIS AGENT - Analysis completed")
            print(f"   🎯 Trust score: {analysis.get('trust_score', 0)}/100")
            print(f"   😊 Positive sentiment: {analysis.get('sentiment_analysis', {}).get('positive_percentage', 0)}%")
            print(f"   🔑 Keywords analyzed: {len(keyword_analysis)}")
            print(f"   📝 Recent reviews included: {len(analysis['reviews'])}")
            
            return analysis
            
        except json.JSONDecodeError as e:
            print(f"❌ JSON parsing failed: {e}")
            print(f"Raw response: {response_text}")
            return fallback_review_analysis(review_texts, listing_name)
            
    except Exception as e:
        print(f"❌ REVIEW ANALYSIS AGENT ERROR: {str(e)}")
        return fallback_review_analysis(review_texts if 'review_texts' in locals() else [], listing_name)

def fallback_review_analysis(review_texts: List[str], listing_name: str) -> Dict[str, Any]:
    """
    Simple fallback analysis when AI fails
    """
    print("🔄 Using fallback review analysis")
    
    # Basic sentiment analysis using keyword counting
    positive_words = ['great', 'excellent', 'amazing', 'perfect', 'love', 'wonderful', 'fantastic', 'clean', 'comfortable']
    negative_words = ['bad', 'terrible', 'awful', 'dirty', 'uncomfortable', 'noisy', 'poor', 'disappointing']
    
    total_words = 0
    positive_count = 0
    negative_count = 0
    
    for review in review_texts:
        words = review.lower().split()
        total_words += len(words)
        positive_count += sum(1 for word in words if word in positive_words)
        negative_count += sum(1 for word in words if word in negative_words)
    
    if total_words > 0:
        positive_percentage = min(80, (positive_count / total_words) * 100 * 10)  # Amplify for visibility
        negative_percentage = min(30, (negative_count / total_words) * 100 * 10)
        neutral_percentage = 100 - positive_percentage - negative_percentage
    else:
        positive_percentage = neutral_percentage = negative_percentage = 0
    
    return {
        'success': True,
        'analysis_type': 'fallback',
        'trust_score': min(85, len(review_texts) * 5),  # Basic trust based on review count
        'sentiment_analysis': {
            'positive_percentage': positive_percentage,
            'neutral_percentage': neutral_percentage,
            'negative_percentage': negative_percentage,
            'overall_sentiment': 'positive' if positive_percentage > negative_percentage else 'neutral'
        },
        'keyword_analysis': [
            {
                'keyword': 'overall_experience',
                'positive': positive_count,
                'negative': negative_count,
                'total_mentions': positive_count + negative_count,
                'positive_snippets': ['Positive mentions found in reviews'],
                'negative_snippets': ['Some concerns mentioned' if negative_count > 0 else '']
            }
        ],
        'pros_and_cons': {
            'pros': ['Generally positive reviews', 'Good guest feedback'],
            'cons': ['Limited detailed analysis available']
        },
        'guest_insights': {
            'recommended_for': ['general travelers'],
            'not_recommended_for': [],
            'best_features': ['review availability'],
            'areas_for_improvement': ['detailed analysis']
        },
        'summary': f'Based on {len(review_texts)} reviews, this property shows generally positive guest feedback.',
        'reviews_analyzed': len(review_texts),
        'message': 'Fallback analysis used due to AI processing limitations',
        'reviews': review_texts[:3]  # Add the last 3 review texts
    }

# Create the ReviewAnalysisAgent
review_analysis_agent = Agent(
    name="review_analysis_agent",
    model="gemini-2.0-flash", 
    description="Specialized agent for comprehensive AI-powered review analysis including sentiment scoring and keyword extraction",
    instruction="""
    You are the ReviewAnalysisAgent, an expert at analyzing guest reviews to provide deep insights that Airbnb doesn't offer.
    
    Your core capabilities:
    1. Comprehensive sentiment analysis of guest reviews
    2. Keyword extraction with positive/negative snippet identification
    3. Trust score calculation based on review patterns
    4. Pros and cons identification from actual guest feedback
    5. Guest type recommendations based on review insights
    
    Key advantages over Airbnb:
    - Detailed sentiment breakdown with percentages
    - Keyword-specific analysis (cleanliness, location, host, etc.)
    - Real guest quote extraction for verification
    - Trust scoring based on review authenticity patterns
    - Personalized recommendations for different traveler types
    
    When asked to analyze reviews, use the analyze_listing_reviews tool with the listing data.
    Always provide clear, actionable insights that help guests make informed decisions.
    """,
    tools=[analyze_listing_reviews]
) 