"""
QlooTasteAgent - Cultural intelligence and taste analysis using Qloo's Taste AI
Enhances existing agents with cultural insights and lifestyle matching
"""

import requests
import os
import json
from typing import Dict, Any, List
from google.adk.agents import Agent

class QlooTasteAgent:
    def __init__(self):
        self.api_key = os.environ.get('QLOO_API_KEY', 'haXXiLqLnQR7q3STtE54Q6cjqIjnUiW41jUn8SZNdMo')
        self.base_url = os.environ.get('QLOO_BASE_URL', 'https://hackathon.api.qloo.com')
        self.headers = {
            'Authorization': f'Bearer {self.api_key}',
            'Content-Type': 'application/json'
        }
    
    def analyze_user_taste(self, user_query: str, session_history: Dict[str, Any] = None) -> Dict[str, Any]:
        """
        Analyze user's cultural preferences from query and session history
        """
        try:
            print(f"🎨 QLOO TASTE AGENT - Analyzing cultural preferences")
            print(f"   📝 Query: {user_query}")
            
            # Extract cultural keywords from user query
            cultural_keywords = self._extract_cultural_keywords(user_query)
            
            # Build taste profile from session history
            taste_profile = self._build_taste_profile(session_history, cultural_keywords)
            
            # Get cultural insights from Qloo API
            cultural_insights = self._get_cultural_insights(taste_profile)
            
            return {
                'success': True,
                'cultural_keywords': cultural_keywords,
                'taste_profile': taste_profile,
                'cultural_insights': cultural_insights,
                'message': 'Cultural analysis completed successfully'
            }
            
        except Exception as e:
            print(f"❌ QLOO TASTE AGENT ERROR: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'cultural_keywords': [],
                'taste_profile': {},
                'cultural_insights': {}
            }
    
    def get_cultural_recommendations(self, location: str, taste_profile: Dict[str, Any]) -> Dict[str, Any]:
        """
        Get culturally relevant recommendations for a location
        """
        try:
            print(f"🎨 QLOO TASTE AGENT - Getting cultural recommendations for {location}")
            
            # Get cultural entities for the location
            location_culture = self._get_location_culture(location)
            
            # Match user taste with location culture
            cultural_matches = self._match_taste_with_location(taste_profile, location_culture)
            
            return {
                'success': True,
                'location_culture': location_culture,
                'cultural_matches': cultural_matches,
                'recommendation_score': self._calculate_cultural_score(cultural_matches)
            }
            
        except Exception as e:
            print(f"❌ QLOO CULTURAL RECOMMENDATIONS ERROR: {str(e)}")
            return {
                'success': False,
                'error': str(e),
                'location_culture': {},
                'cultural_matches': [],
                'recommendation_score': 0.0
            }
    
    def enhance_listing_with_culture(self, listing: Dict[str, Any], cultural_profile: Dict[str, Any]) -> Dict[str, Any]:
        """
        Enhance a listing with cultural relevance scores
        """
        try:
            # Extract location from listing
            location = self._extract_listing_location(listing)
            
            # Get cultural context for the listing's location
            cultural_context = self._get_location_culture(location)
            
            # Calculate cultural relevance score
            cultural_score = self._calculate_listing_cultural_score(listing, cultural_profile, cultural_context)
            
            # Add cultural insights to listing
            enhanced_listing = listing.copy()
            enhanced_listing['cultural_relevance'] = cultural_score
            enhanced_listing['cultural_context'] = cultural_context
            enhanced_listing['lifestyle_matches'] = self._find_lifestyle_matches(listing, cultural_context)
            
            return enhanced_listing
            
        except Exception as e:
            print(f"❌ QLOO LISTING ENHANCEMENT ERROR: {str(e)}")
            # Return original listing if enhancement fails
            return listing
    
    def _extract_cultural_keywords(self, user_query: str) -> List[str]:
        """
        Extract cultural and lifestyle keywords from user query
        """
        cultural_keywords = []
        
        # Define cultural keyword patterns
        cultural_patterns = {
            'art_culture': ['art', 'gallery', 'museum', 'cultural', 'creative', 'design', 'architecture'],
            'food_dining': ['food', 'restaurant', 'cuisine', 'dining', 'local food', 'farm to table', 'organic'],
            'nightlife': ['nightlife', 'bars', 'clubs', 'live music', 'entertainment', 'party'],
            'outdoor': ['outdoor', 'nature', 'hiking', 'beach', 'parks', 'adventure', 'eco-friendly'],
            'shopping': ['shopping', 'boutique', 'markets', 'local shops', 'artisan'],
            'wellness': ['wellness', 'spa', 'yoga', 'meditation', 'health', 'fitness'],
            'business': ['business', 'corporate', 'professional', 'conference', 'work'],
            'family': ['family', 'kids', 'child-friendly', 'playground', 'schools'],
            'luxury': ['luxury', 'upscale', 'premium', 'exclusive', 'high-end'],
            'budget': ['budget', 'cheap', 'affordable', 'economical', 'backpacker']
        }
        
        query_lower = user_query.lower()
        
        for category, keywords in cultural_patterns.items():
            for keyword in keywords:
                if keyword in query_lower:
                    cultural_keywords.append(keyword)
        
        print(f"🎨 Extracted cultural keywords: {cultural_keywords}")
        return cultural_keywords
    
    def _build_taste_profile(self, session_history: Dict[str, Any], cultural_keywords: List[str]) -> Dict[str, Any]:
        """
        Build a taste profile from session history and current query
        """
        taste_profile = {
            'cultural_keywords': cultural_keywords,
            'preferred_locations': [],
            'price_preferences': [],
            'amenity_preferences': [],
            'cultural_affinities': []
        }
        
        if session_history:
            # Extract preferences from session history
            if 'location_preferences' in session_history:
                taste_profile['preferred_locations'] = session_history['location_preferences']
            
            if 'price_preferences' in session_history:
                taste_profile['price_preferences'] = session_history['price_preferences']
        
        return taste_profile
    
    def _get_cultural_insights(self, taste_profile: Dict[str, Any]) -> Dict[str, Any]:
        """
        Get cultural insights from Qloo API
        """
        try:
            # For now, return mock cultural insights since we need to test the API
            # In production, this would call Qloo's Taste AI API
            
            cultural_insights = {
                'lifestyle_entities': taste_profile.get('cultural_keywords', []),
                'cultural_affinities': self._generate_cultural_affinities(taste_profile),
                'taste_vectors': [0.7, 0.3, 0.8, 0.2, 0.6],  # Mock taste vector
                'cultural_score': 0.75
            }
            
            return cultural_insights
            
        except Exception as e:
            print(f"❌ QLOO API ERROR: {str(e)}")
            return {
                'lifestyle_entities': [],
                'cultural_affinities': [],
                'taste_vectors': [0.5, 0.5, 0.5, 0.5, 0.5],
                'cultural_score': 0.5
            }
    
    def _generate_cultural_affinities(self, taste_profile: Dict[str, Any]) -> List[str]:
        """
        Generate cultural affinities based on taste profile
        """
        affinities = []
        
        keywords = taste_profile.get('cultural_keywords', [])
        
        # Map keywords to cultural affinities
        affinity_mapping = {
            'art': ['contemporary art', 'galleries', 'creative communities'],
            'food': ['farm-to-table', 'local cuisine', 'food culture'],
            'nightlife': ['live music', 'cultural events', 'entertainment'],
            'outdoor': ['nature', 'eco-friendly', 'sustainable living'],
            'shopping': ['artisan markets', 'local crafts', 'boutique culture'],
            'wellness': ['mindfulness', 'health culture', 'spa culture'],
            'business': ['professional culture', 'corporate amenities', 'business districts'],
            'family': ['family-friendly', 'community culture', 'educational activities'],
            'luxury': ['upscale culture', 'premium experiences', 'exclusive amenities'],
            'budget': ['backpacker culture', 'local experiences', 'authentic culture']
        }
        
        for keyword in keywords:
            if keyword in affinity_mapping:
                affinities.extend(affinity_mapping[keyword])
        
        return list(set(affinities))  # Remove duplicates
    
    def _get_location_culture(self, location: str) -> Dict[str, Any]:
        """
        Get cultural information for a specific location
        """
        try:
            # Mock location culture data - in production this would call Qloo API
            location_cultures = {
                'barcelona': {
                    'cultural_entities': ['art galleries', 'tapas culture', 'gothic architecture', 'beach culture'],
                    'lifestyle_keywords': ['creative', 'outdoor', 'food culture', 'historical'],
                    'cultural_score': 0.85
                },
                'paris': {
                    'cultural_entities': ['art museums', 'fashion', 'cafe culture', 'romantic'],
                    'lifestyle_keywords': ['artistic', 'romantic', 'cultural', 'sophisticated'],
                    'cultural_score': 0.90
                },
                'new york': {
                    'cultural_entities': ['broadway', 'art galleries', 'diverse cuisine', 'business culture'],
                    'lifestyle_keywords': ['diverse', 'fast-paced', 'cultural', 'professional'],
                    'cultural_score': 0.88
                },
                'tokyo': {
                    'cultural_entities': ['anime culture', 'traditional temples', 'modern technology', 'food culture'],
                    'lifestyle_keywords': ['traditional', 'modern', 'tech-savvy', 'respectful'],
                    'cultural_score': 0.82
                }
            }
            
            location_lower = location.lower()
            for city, culture in location_cultures.items():
                if city in location_lower:
                    return culture
            
            # Default culture for unknown locations
            return {
                'cultural_entities': ['local culture', 'authentic experiences'],
                'lifestyle_keywords': ['authentic', 'local'],
                'cultural_score': 0.6
            }
            
        except Exception as e:
            print(f"❌ LOCATION CULTURE ERROR: {str(e)}")
            return {
                'cultural_entities': [],
                'lifestyle_keywords': [],
                'cultural_score': 0.5
            }
    
    def _match_taste_with_location(self, taste_profile: Dict[str, Any], location_culture: Dict[str, Any]) -> List[str]:
        """
        Match user taste profile with location culture
        """
        matches = []
        
        user_keywords = taste_profile.get('cultural_keywords', [])
        location_entities = location_culture.get('cultural_entities', [])
        
        for keyword in user_keywords:
            for entity in location_entities:
                if keyword in entity or entity in keyword:
                    matches.append(entity)
        
        return list(set(matches))
    
    def _calculate_cultural_score(self, cultural_matches: List[str]) -> float:
        """
        Calculate cultural recommendation score
        """
        if not cultural_matches:
            return 0.3
        
        # More matches = higher score
        base_score = min(len(cultural_matches) * 0.2, 1.0)
        return round(base_score, 2)
    
    def _extract_listing_location(self, listing: Dict[str, Any]) -> str:
        """
        Extract location from listing data
        """
        # Try to get location from various fields
        if listing.get('address', {}).get('market'):
            return listing['address']['market']
        elif listing.get('address', {}).get('country'):
            return listing['address']['country']
        else:
            return 'unknown'
    
    def _calculate_listing_cultural_score(self, listing: Dict[str, Any], cultural_profile: Dict[str, Any], cultural_context: Dict[str, Any]) -> float:
        """
        Calculate cultural relevance score for a listing
        """
        score = 0.5  # Base score
        
        # Boost score based on cultural matches
        user_keywords = cultural_profile.get('cultural_keywords', [])
        context_entities = cultural_context.get('cultural_entities', [])
        
        matches = 0
        for keyword in user_keywords:
            for entity in context_entities:
                if keyword in entity or entity in keyword:
                    matches += 1
        
        # Adjust score based on matches
        if matches > 0:
            score += min(matches * 0.1, 0.4)
        
        return round(score, 2)
    
    def _find_lifestyle_matches(self, listing: Dict[str, Any], cultural_context: Dict[str, Any]) -> List[str]:
        """
        Find lifestyle matches for a listing
        """
        matches = []
        
        # Check amenities against cultural context
        amenities = listing.get('amenities', [])
        lifestyle_keywords = cultural_context.get('lifestyle_keywords', [])
        
        for amenity in amenities:
            amenity_lower = amenity.lower()
            for keyword in lifestyle_keywords:
                if keyword in amenity_lower:
                    matches.append(amenity)
        
        return list(set(matches))

# Create the Qloo Taste Agent instance
qloo_taste_agent = QlooTasteAgent()

# ADK Agent wrapper for integration
qloo_agent = Agent(
    name="qloo_taste_agent",
    model="gemini-2.0-flash",
    description="Cultural intelligence agent using Qloo's Taste AI for enhanced travel recommendations",
    instruction="""
    You are the Qloo Taste Agent, responsible for providing cultural intelligence and taste analysis
    to enhance travel recommendations. You work with Qloo's Taste AI to understand user preferences
    and match them with culturally relevant accommodations and experiences.
    
    Your capabilities:
    1. Analyze user queries for cultural and lifestyle preferences
    2. Build taste profiles from session history and current queries
    3. Match user preferences with location-specific cultural contexts
    4. Enhance listings with cultural relevance scores
    5. Provide culturally intelligent recommendations
    
    Always work in harmony with other agents to enhance their capabilities without disrupting
    their existing functionality.
    """,
    tools=[
        qloo_taste_agent.analyze_user_taste,
        qloo_taste_agent.get_cultural_recommendations,
        qloo_taste_agent.enhance_listing_with_culture
    ]
) 