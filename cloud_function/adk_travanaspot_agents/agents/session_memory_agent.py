"""
SessionMemoryAgent - Personalization & preference memory
Handles: Session-level storage, user preferences, ADK context sharing, search history
"""

from google.adk.agents import Agent
from typing import Dict, List, Any, Optional
import json
import time

# In-memory session storage (for demo purposes)
# In production, this would be stored in a proper database
SESSION_STORAGE = {}

def store_user_preference(
    session_id: str,
    preference_type: str,
    preference_data: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Store user preference for the session
    
    Args:
        session_id: Unique session identifier
        preference_type: Type of preference (search_history, location_preference, sort_preference, etc.)
        preference_data: The preference data to store
        
    Returns:
        Dict containing storage status and current preferences
    """
    try:
        print(f"💾 SESSION MEMORY AGENT - Storing preference: {preference_type}")
        
        # Initialize session if it doesn't exist
        if session_id not in SESSION_STORAGE:
            SESSION_STORAGE[session_id] = {
                'created_at': time.time(),
                'last_updated': time.time(),
                'search_history': [],
                'location_preferences': [],
                'sort_preferences': {},
                'price_preferences': {},
                'guest_preferences': {},
                'interaction_count': 0
            }
        
        session = SESSION_STORAGE[session_id]
        session['last_updated'] = time.time()
        session['interaction_count'] += 1
        
        # Store different types of preferences
        if preference_type == 'search_query':
            # Store search history
            search_entry = {
                'timestamp': time.time(),
                'query': preference_data.get('query', ''),
                'location': preference_data.get('location'),
                'guest_count': preference_data.get('guest_count'),
                'sort_preference': preference_data.get('sort_preference'),
                'results_count': preference_data.get('results_count', 0)
            }
            session['search_history'].append(search_entry)
            
            # Keep only last 10 searches
            if len(session['search_history']) > 10:
                session['search_history'] = session['search_history'][-10:]
                
        elif preference_type == 'location_preference':
            # Track frequently searched locations
            location = preference_data.get('location', '').lower()
            if location and location not in session['location_preferences']:
                session['location_preferences'].append(location)
                
        elif preference_type == 'sort_preference':
            # Track sorting preferences
            sort_pref = preference_data.get('sort_preference')
            if sort_pref:
                if sort_pref not in session['sort_preferences']:
                    session['sort_preferences'][sort_pref] = 0
                session['sort_preferences'][sort_pref] += 1
                
        elif preference_type == 'price_preference':
            # Track price range preferences
            price_range = preference_data.get('price_range', {})
            if price_range:
                session['price_preferences'] = {
                    'typical_min': price_range.get('min'),
                    'typical_max': price_range.get('max'),
                    'budget_preference': preference_data.get('budget_preference')
                }
                
        elif preference_type == 'guest_preference':
            # Track guest count patterns
            guest_count = preference_data.get('guest_count')
            if guest_count:
                if 'typical_guest_count' not in session['guest_preferences']:
                    session['guest_preferences']['typical_guest_count'] = []
                session['guest_preferences']['typical_guest_count'].append(guest_count)
                
                # Keep only last 5 guest counts
                if len(session['guest_preferences']['typical_guest_count']) > 5:
                    session['guest_preferences']['typical_guest_count'] = session['guest_preferences']['typical_guest_count'][-5:]
        
        print(f"✅ SESSION MEMORY AGENT - Preference stored successfully")
        print(f"   📊 Session interactions: {session['interaction_count']}")
        print(f"   🔍 Search history: {len(session['search_history'])} queries")
        
        return {
            'success': True,
            'message': f'Stored {preference_type} preference successfully',
            'session_stats': {
                'interaction_count': session['interaction_count'],
                'search_history_count': len(session['search_history']),
                'favorite_locations': session['location_preferences'][:3],  # Top 3
                'preferred_sort': max(session['sort_preferences'].items(), key=lambda x: x[1])[0] if session['sort_preferences'] else 'smart'
            }
        }
        
    except Exception as e:
        print(f"❌ SESSION MEMORY AGENT ERROR: {str(e)}")
        return {
            'success': False,
            'error': str(e),
            'message': 'Failed to store preference'
        }

def get_user_preferences(session_id: str) -> Dict[str, Any]:
    """
    Retrieve user preferences for personalization
    
    Args:
        session_id: Unique session identifier
        
    Returns:
        Dict containing user preferences and recommendations
    """
    try:
        print(f"🔍 SESSION MEMORY AGENT - Retrieving preferences for session: {session_id}")
        
        if session_id not in SESSION_STORAGE:
            return {
                'success': True,
                'is_new_user': True,
                'message': 'New user session - no preferences stored yet',
                'recommendations': {
                    'suggested_sort': 'smart',
                    'suggested_locations': ['Popular destinations'],
                    'suggested_guest_count': 2
                }
            }
        
        session = SESSION_STORAGE[session_id]
        
        # Analyze preferences to make recommendations
        recommendations = {}
        
        # Most preferred sort method
        if session['sort_preferences']:
            preferred_sort = max(session['sort_preferences'].items(), key=lambda x: x[1])[0]
            recommendations['suggested_sort'] = preferred_sort
        else:
            recommendations['suggested_sort'] = 'smart'
        
        # Favorite locations
        recommendations['favorite_locations'] = session['location_preferences'][:5]
        
        # Typical guest count
        if session['guest_preferences'].get('typical_guest_count'):
            guest_counts = session['guest_preferences']['typical_guest_count']
            most_common_guests = max(set(guest_counts), key=guest_counts.count)
            recommendations['suggested_guest_count'] = most_common_guests
        else:
            recommendations['suggested_guest_count'] = 2
        
        # Price preferences
        if session['price_preferences']:
            recommendations['price_insights'] = session['price_preferences']
        
        # Recent searches for context
        recent_searches = session['search_history'][-3:] if session['search_history'] else []
        
        print(f"✅ SESSION MEMORY AGENT - Retrieved preferences")
        print(f"   🎯 Preferred sort: {recommendations['suggested_sort']}")
        print(f"   📍 Favorite locations: {len(recommendations['favorite_locations'])} stored")
        print(f"   👥 Typical guests: {recommendations['suggested_guest_count']}")
        
        return {
            'success': True,
            'is_new_user': False,
            'session_stats': {
                'interaction_count': session['interaction_count'],
                'days_since_first_visit': (time.time() - session['created_at']) / 86400,
                'search_history_count': len(session['search_history'])
            },
            'recommendations': recommendations,
            'recent_searches': recent_searches,
            'message': f'Retrieved preferences for returning user ({session["interaction_count"]} interactions)'
        }
        
    except Exception as e:
        print(f"❌ SESSION MEMORY AGENT ERROR: {str(e)}")
        return {
            'success': False,
            'error': str(e),
            'message': 'Failed to retrieve preferences'
        }

def get_personalized_suggestions(session_id: str, current_query: str) -> Dict[str, Any]:
    """
    Generate personalized suggestions based on user history
    
    Args:
        session_id: Unique session identifier
        current_query: User's current search query
        
    Returns:
        Dict containing personalized suggestions and insights
    """
    try:
        print(f"🎯 SESSION MEMORY AGENT - Generating personalized suggestions")
        
        # Get user preferences
        prefs_result = get_user_preferences(session_id)
        if not prefs_result['success']:
            return prefs_result
        
        recommendations = prefs_result.get('recommendations', {})
        
        suggestions = {
            'quick_searches': [],
            'personalized_tips': [],
            'location_suggestions': [],
            'search_improvements': []
        }
        
        # Generate quick searches based on history
        if recommendations.get('favorite_locations'):
            for location in recommendations['favorite_locations'][:2]:
                guest_count = recommendations.get('suggested_guest_count', 2)
                suggestions['quick_searches'].append(
                    f"Find places in {location.title()} for {guest_count} guests"
                )
        
        # Personalized tips based on preferences
        preferred_sort = recommendations.get('suggested_sort', 'smart')
        if preferred_sort == 'price':
            suggestions['personalized_tips'].append(
                "💡 You prefer budget-friendly options - try adding 'cheap' or 'under $100' to your searches"
            )
        elif preferred_sort == 'rating':
            suggestions['personalized_tips'].append(
                "💡 You value highly-rated places - I'll prioritize listings with excellent reviews"
            )
        elif preferred_sort == 'reviews':
            suggestions['personalized_tips'].append(
                "💡 You like well-reviewed properties - I'll show places with lots of guest feedback first"
            )
        
        # Location suggestions
        if recommendations.get('favorite_locations'):
            suggestions['location_suggestions'] = [
                f"Return to {loc.title()}" for loc in recommendations['favorite_locations'][:3]
            ]
        
        # Search improvement suggestions
        if current_query:
            query_lower = current_query.lower()
            if not any(word in query_lower for word in ['guest', 'people', 'person']):
                suggestions['search_improvements'].append(
                    f"💡 Add guest count: Try '{current_query} for {recommendations.get('suggested_guest_count', 2)} guests'"
                )
            
            if not any(word in query_lower for word in ['cheap', 'budget', 'under', 'expensive', 'luxury']):
                suggestions['search_improvements'].append(
                    "💡 Add price preference: Try 'budget-friendly' or 'luxury' to filter by price range"
                )
        
        print(f"✅ SESSION MEMORY AGENT - Generated {len(suggestions['quick_searches'])} personalized suggestions")
        
        return {
            'success': True,
            'suggestions': suggestions,
            'personalization_level': 'high' if prefs_result.get('session_stats', {}).get('interaction_count', 0) > 3 else 'basic',
            'message': 'Generated personalized suggestions based on your search history'
        }
        
    except Exception as e:
        print(f"❌ SESSION MEMORY AGENT ERROR: {str(e)}")
        return {
            'success': False,
            'error': str(e),
            'message': 'Failed to generate personalized suggestions'
        }

# Create the SessionMemoryAgent
session_memory_agent = Agent(
    name="session_memory_agent",
    model="gemini-2.0-flash",
    description="Specialized agent for managing user preferences, search history, and personalized recommendations",
    instruction="""
    You are the SessionMemoryAgent, responsible for learning user preferences and providing personalized experiences.
    
    Your core capabilities:
    1. Store and retrieve user search preferences and history
    2. Track location preferences, sorting habits, and price patterns
    3. Generate personalized search suggestions based on user behavior
    4. Provide contextual tips and recommendations for better search results
    5. Maintain session continuity across multiple interactions
    
    Key advantages for users:
    - Personalized search suggestions based on their history
    - Quick access to frequently searched locations
    - Adaptive recommendations that improve over time
    - Memory of preferred sorting and filtering options
    - Contextual tips for better search results
    
    Use the store_user_preference tool to save user interactions and preferences.
    Use get_user_preferences to retrieve stored preferences for personalization.
    Use get_personalized_suggestions to provide tailored recommendations.
    
    Always respect user privacy and provide clear value through personalization.
    """,
    tools=[store_user_preference, get_user_preferences, get_personalized_suggestions]
) 