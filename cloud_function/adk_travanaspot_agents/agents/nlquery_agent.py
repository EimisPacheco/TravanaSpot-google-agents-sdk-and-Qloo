"""
NLQueryAgent - Parse chat input into structured query filters
Handles: Prompt-to-SQL transformation using Gemini, intent analysis, parameter extraction
"""

from google.adk.agents import Agent
import google.generativeai as genai
import os
import json
from typing import Dict, Any

def parse_natural_language_query(user_query: str) -> Dict[str, Any]:
    """
    Parse natural language query into structured search parameters
    
    Args:
        user_query: Raw user input in natural language
        
    Returns:
        Dict containing structured search parameters
    """
    try:
        # Configure Gemini for intent analysis
        genai.configure(api_key=os.environ.get('GEMINI_API_KEY'))
        model = genai.GenerativeModel('gemini-2.0-flash-exp')
        
        # Enhanced prompt for comprehensive intent analysis with geographic hierarchy
        prompt = f"""
        You are an expert travel assistant AI with advanced extraction capabilities. Analyze this Airbnb search query with human-like intelligence.

        USER QUERY: "{user_query}"

        CRITICAL VALIDATION REQUIREMENTS:
        1. LOCATION: Must extract at least ONE of: country, state/province, or city
        2. GUEST COUNT: Must extract a specific number of guests

        ENHANCED EXTRACTION CAPABILITIES:

        📍 HIERARCHICAL LOCATION EXTRACTION:
        Extract ALL applicable location levels in this hierarchy:
        - country: "Spain", "France", "USA", "Brazil", etc.
        - state_province: "California", "Catalonia", "New York State", etc.
        - city: "Barcelona", "Paris", "New York City", "Rio de Janeiro", etc.
        - neighborhood: "Eixample", "Manhattan", "Copacabana", etc. (optional)
        - landmark: "Sagrada Familia", "Eiffel Tower", "Central Park", etc. (optional)
        
        Handle common patterns:
        - "NYC" → city: "New York", state_province: "New York", country: "USA"
        - "Rio" → city: "Rio de Janeiro", country: "Brazil"
        - "SF" or "San Francisco" → city: "San Francisco", state_province: "California", country: "USA"
        - "Barcelona" → city: "Barcelona", state_province: "Catalonia", country: "Spain"
        - "California" → state_province: "California", country: "USA"
        - "Spain" → country: "Spain"

        👥 SMART NUMBER CONVERSION (REQUIRED):
        - Convert words to numbers: "two people" → 2, "family of four" → 4, "couple" → 2
        - Handle context: "business trip" → 1, "family vacation" → 4, "group" → 6
        - "solo" → 1, "pair" → 2, "trio" → 3
        - MUST extract a specific number

        💰 PRICE RANGE HANDLING:
        - "cheap" or "budget" → price_preference: "budget"
        - "luxury" or "expensive" → price_preference: "luxury"
        - "under $300" → price_range: {{max: 300}}
        - "between $100 and $200" → price_range: {{min: 100, max: 200}}

        🏷️ SORT PREFERENCES:
        - "cheapest" → sort_preference: "price"
        - "highest rated" → sort_preference: "rating"
        - "most reviewed" → sort_preference: "reviews"

        VALIDATION RULES:
        - needs_validation: true if EITHER location hierarchy OR guest_count is missing
        - has_valid_location: true if at least ONE of (country, state_province, city) is found
        - has_valid_guest_count: true if a specific number is extracted

        RESPONSE FORMAT: You MUST respond with ONLY a valid JSON object in this exact format:
        {{
            "search_params": {{
                "location_hierarchy": {{
                    "country": "extracted country or null",
                    "state_province": "extracted state/province or null",
                    "city": "extracted city or null",
                    "neighborhood": "extracted neighborhood or null",
                    "landmark": "extracted landmark or null"
                }},
                "guest_count": number_or_null,
                "price_range": {{"min": number_or_null, "max": number_or_null}},
                "price_preference": "budget/luxury/moderate or null",
                "sort_preference": "price/rating/reviews/smart or null",
                "proximity_info": {{
                    "proximity_to": "landmark or location or null",
                    "proximity_type": "near/close to/walking distance or null"
                }}
            }},
            "validation": {{
                "has_valid_location": boolean,
                "has_valid_guest_count": boolean,
                "needs_validation": boolean,
                "missing_fields": []
            }},
            "confidence": 0.0_to_1.0
        }}

        IMPORTANT: Set needs_validation to true if EITHER location hierarchy is empty OR guest_count is null.
        """
        
        print(f"🤖 NL QUERY AGENT - Analyzing: {user_query}")
        
        response = model.generate_content(
            prompt,
            generation_config=genai.types.GenerationConfig(
                temperature=0.1,
                max_output_tokens=1000,
                candidate_count=1
            )
        )
        
        # Clean and parse JSON response
        response_text = response.text.strip()
        if response_text.startswith('```json'):
            response_text = response_text[7:-3]
        elif response_text.startswith('```'):
            response_text = response_text[3:-3]
            
        print(f"Raw AI response: {response_text}")
        
        try:
            analysis = json.loads(response_text)
            print(f"✅ NL QUERY AGENT - Successfully parsed intent")
            
            # Extract location hierarchy and validation info
            location_hierarchy = analysis.get('search_params', {}).get('location_hierarchy', {})
            validation = analysis.get('validation', {})
            
            print(f"   📍 Location hierarchy:")
            print(f"      🌍 Country: {location_hierarchy.get('country')}")
            print(f"      🏛️ State/Province: {location_hierarchy.get('state_province')}")
            print(f"      🏙️ City: {location_hierarchy.get('city')}")
            print(f"      🏘️ Neighborhood: {location_hierarchy.get('neighborhood')}")
            print(f"      🗿 Landmark: {location_hierarchy.get('landmark')}")
            print(f"   👥 Guest count: {analysis.get('search_params', {}).get('guest_count')}")
            print(f"   💰 Price preference: {analysis.get('search_params', {}).get('price_preference')}")
            print(f"   📊 Sort preference: {analysis.get('search_params', {}).get('sort_preference')}")
            print(f"   ✅ Valid location: {validation.get('has_valid_location')}")
            print(f"   ✅ Valid guest count: {validation.get('has_valid_guest_count')}")
            print(f"   ⚠️ Needs validation: {validation.get('needs_validation')}")
            
            # Transform the response to match the expected format by orchestrator
            # Extract the most specific location available
            location = (location_hierarchy.get('city') or 
                       location_hierarchy.get('state_province') or 
                       location_hierarchy.get('country'))
            
            # Build the transformed response
            transformed_analysis = {
                'intent_type': 'search',
                'needs_search': True,
                'needs_validation': validation.get('needs_validation', False),
                'search_params': {
                    'location': location,
                    'location_hierarchy': location_hierarchy,
                    'guest_count': analysis.get('search_params', {}).get('guest_count'),
                    'price_range': analysis.get('search_params', {}).get('price_range'),
                    'price_preference': analysis.get('search_params', {}).get('price_preference'),
                    'sort_preference': analysis.get('search_params', {}).get('sort_preference', 'smart'),
                    'proximity_info': analysis.get('search_params', {}).get('proximity_info', {})
                },
                'confidence': analysis.get('confidence', 0.95),
                'validation': validation
            }
            
            return {
                'success': True,
                'analysis': transformed_analysis,
                'message': f'Analyzed query with {analysis.get("confidence", 0)*100:.1f}% confidence'
            }
            
        except json.JSONDecodeError as e:
            print(f"❌ JSON parsing failed: {e}")
            print(f"Raw response: {response_text}")
            return fallback_analysis(user_query)
            
        except Exception as e:
            print(f"❌ NL QUERY AGENT ERROR: {str(e)}")
            print(f"Exception traceback:")
            import traceback
            traceback.print_exc()
            return fallback_analysis(user_query)
            
    except Exception as e:
        print(f"❌ NL QUERY AGENT CRITICAL ERROR: {str(e)}")
        return fallback_analysis(user_query)


def fallback_analysis(user_query: str) -> Dict[str, Any]:
    """
    Pure AI failure mode - no hardcoded logic allowed in AI-powered app
    """
    print("❌ AI ANALYSIS FAILED - NO FALLBACK LOGIC")
    print("🚨 This is an AI-powered app - hardcoded fallbacks violate the architecture")
    
    return {
        'success': False,
        'analysis': {
            'intent_type': 'ai_failure',
            'needs_search': False,
            'needs_validation': True,
            'search_params': {
                'location': None,
                'guest_count': None,
                'price_range': None,
                'price_preference': None,
                'sort_preference': 'smart',
                'cleaning_fee_preference': 'no_preference',
                'property_type': None,
                'amenities': [],
                'descriptive_terms': [],
                'proximity_info': {
                    'landmark': None,
                    'proximity_to': None,
                    'distance': None
                }
            },
            'confidence': 0.0,
            'reasoning': 'AI analysis failed - no hardcoded fallback available in pure AI system',
            'extracted_info': {
                'location_detected': False,
                'guest_count_detected': False,
                'price_keywords': [],
                'sort_keywords': [],
                'cleaning_fee_mentioned': False
            },
            'error': True,
            'error_details': 'Gemini AI analysis failed - this is a pure AI system'
        },
        'message': 'AI analysis failed - please try rephrasing your request or check Gemini API status'
    }

# Create the NLQueryAgent
nlquery_agent = Agent(
    name="nlquery_agent", 
    model="gemini-2.0-flash",
    description="Specialized agent for parsing natural language queries into structured search parameters using advanced AI analysis",
    instruction="""
    You are the NLQueryAgent, an expert at understanding natural language and converting it into precise search parameters.
    
    Your core capabilities:
    1. Parse complex natural language queries about Airbnb searches
    2. Extract location, guest count, price preferences, and sorting criteria
    3. Identify user intent (search, review analysis, general questions)
    4. Provide confidence scores and reasoning for your analysis
    5. Handle edge cases and ambiguous queries gracefully
    
    Key strengths:
    - Understanding colloquial language ("cheap places", "best rated", "family-friendly")
    - Extracting multiple criteria from complex queries
    - Identifying sorting preferences that Airbnb doesn't offer
    - Recognizing when additional information is needed
    
    When given a user query, use the parse_natural_language_query tool to analyze it thoroughly.
    Always explain your analysis and highlight what parameters were successfully extracted.
    """,
    tools=[parse_natural_language_query]
) 