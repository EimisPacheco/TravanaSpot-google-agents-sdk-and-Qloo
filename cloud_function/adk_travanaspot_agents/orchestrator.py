"""
TravanaSpot Multi-Agent Orchestrator
Coordinates 5 specialized agents to provide comprehensive Airbnb search and analysis
"""

from google.adk.agents import Agent
from agents import (
    listing_agent, 
    nlquery_agent, 
    review_analysis_agent, 
    distance_agent, 
    session_memory_agent,
    qloo_agent
)
from typing import Dict, List, Any
import json
import time
import logging
import google.generativeai as genai
import os

def parse_price(price):
    """Parse price value that could be float or MongoDB-style object."""
    if price is None:
        return 0.0
    if isinstance(price, (int, float)):
        return float(price)
    if isinstance(price, dict) and '$numberDecimal' in price:
        return float(price['$numberDecimal'])
    if isinstance(price, str):
        try:
            return float(price.replace('$', '').replace(',', '').strip())
        except Exception:
            return 0.0
    return 0.0

def format_listing(listing: Dict[str, Any]) -> Dict[str, Any]:
    """Format a listing to ensure prices are floats."""
    formatted = listing.copy()
    
    # Convert all price-related fields to floats
    price_fields = ['price', 'cleaning_fee', 'security_deposit', 'extra_people']
    for field in price_fields:
        if field in formatted:
            formatted[field] = parse_price(formatted[field])
    
    # Handle nested price fields if they exist
    if 'price_details' in formatted:
        price_details = formatted['price_details']
        if isinstance(price_details, dict):
            for field in price_fields:
                if field in price_details:
                    price_details[field] = parse_price(price_details[field])
    
    return formatted

def orchestrate_search_request(
    user_query: str,
    session_id: str = None,
    request_type: str = "search",
    sort_preference: str = None
) -> Dict[str, Any]:
    """
    Orchestrate a complete search request through the multi-agent system
    
    Args:
        user_query: User's natural language query
        session_id: Session identifier for personalization
        request_type: Type of request ("search", "review_analysis", "distance_sort")
        sort_preference: Explicit sort preference for re-sorting (overrides AI analysis)
        
    Returns:
        Dict containing comprehensive results from all relevant agents
    """
    try:
        print(f"🎯 ORCHESTRATOR - Starting multi-agent coordination")
        print(f"   📝 User query: {user_query}")
        print(f"   🔗 Session ID: {session_id}")
        print(f"   📊 Request type: {request_type}")
        
        orchestration_results = {
            'success': True,
            'user_query': user_query,
            'session_id': session_id,
            'timestamp': time.time(),
            'agents_used': [],
            'results': {},
            'message': '',
            'ai_generated': True  # Flag for React UI compatibility
        }
        
        # SPECIAL HANDLING: Validation Mode
        if request_type == 'validation' or user_query.startswith('VALIDATION_MODE:'):
            print(f"\n🔍 VALIDATION MODE: AI-based location and guest count detection")
            actual_query = user_query.replace('VALIDATION_MODE: Analyze this query for location and guest count: ', '').strip("'\"")
            
            # Use AI to analyze the query for location and guest count
            genai.configure(api_key=os.environ.get('GEMINI_API_KEY'))
            model = genai.GenerativeModel('gemini-1.5-flash')
            
            validation_prompt = f"""
            Analyze this user query and extract the geographic hierarchy and guest count.
            
            Query: "{actual_query}"
            
            LOCATION EXTRACTION:
            Extract ANY location information at these levels:
            - Country (e.g., Spain, USA, France)
            - State/Province (e.g., California, Catalonia, New York)
            - City (e.g., Barcelona, Paris, San Francisco)
            
            A location is VALID if at least ONE of the above is found.
            
            GUEST COUNT EXTRACTION:
            Look for ANY number followed by words like:
            - "guests", "guest", "people", "person", "ppl"
            - "traveler", "travelers" 
            - Descriptive: "couple" = 2, "family" = 4, "solo" = 1
            
            Examples:
            - "2 guests" → guest_count: 2
            - "for 4 people" → guest_count: 4
            - "solo traveler" → guest_count: 1
            - "couple" → guest_count: 2
            
            You must respond with ONLY valid JSON:
            
            {{
                "has_location": boolean,
                "location": "most specific location found or null",
                "location_hierarchy": {{
                    "country": "extracted country or null",
                    "state_province": "extracted state/province or null", 
                    "city": "extracted city or null"
                }},
                "has_guest_count": boolean,
                "guest_count": number_or_null,
                "reasoning": "brief explanation"
            }}
            
            Common location patterns:
            - "Barcelona" → city: "Barcelona", state_province: "Catalonia", country: "Spain"
            - "California" → state_province: "California", country: "USA"
            - "NYC" → city: "New York", state_province: "New York", country: "USA"
            
            IMPORTANT: Extract the actual NUMBER for guest_count, not just detect if it exists.
            """
            
            try:
                response = model.generate_content(validation_prompt)
                response_text = response.text.strip()
                print(f"   🔍 Raw AI Response: {response_text}")
                
                # Clean the response - remove code blocks if present
                if response_text.startswith('```json'):
                    response_text = response_text[7:-3]  # Remove ```json and ```
                elif response_text.startswith('```'):
                    response_text = response_text[3:-3]  # Remove ``` and ```
                
                response_text = response_text.strip()
                validation_info = json.loads(response_text)
                print(f"   🤖 AI Validation Result: {validation_info}")
            except Exception as e:
                print(f"   ❌ AI Validation Error: {e}")
                print(f"   📝 Raw response was: {response.text if 'response' in locals() else 'No response'}")
                # Pure AI failure mode - no hardcoded logic allowed in AI-powered app
                validation_info = {
                    "has_location": False,
                    "location": None,
                    "has_guest_count": False,
                    "guest_count": None,
                    "reasoning": "AI validation failed - this is a pure AI system"
                }
            
            orchestration_results['validation_info'] = validation_info
            orchestration_results['agents_used'].append('validation_ai')
            return orchestration_results
        
        # PHASE 1: Natural Language Query Analysis
        print(f"\n🤖 PHASE 1: NL Query Analysis")
        nl_result = nlquery_agent.tools[0](user_query)  # parse_natural_language_query
        orchestration_results['agents_used'].append('nlquery_agent')
        orchestration_results['results']['intent_analysis'] = nl_result
        
        if not nl_result.get('success'):
            return {
                'success': False,
                'error': 'Failed to analyze user query',
                'message': 'Could not understand your request. Please try rephrasing.',
                'ai_generated': False
            }
        
        analysis = nl_result.get('analysis', {})
        search_params = analysis.get('search_params', {})
        
        # Override sort preference if explicitly provided (for re-sorting)
        if sort_preference:
            print(f"🔄 EXPLICIT SORT OVERRIDE: {sort_preference}")
            search_params['sort_preference'] = sort_preference
        
        # Use the enhanced validation from NLQueryAgent
        validation_info = analysis.get('validation', {})
        if analysis.get('needs_validation') or validation_info.get('needs_validation', False):
            # Build a specific message based on what's missing
            missing_fields = validation_info.get('missing_fields', [])
            has_valid_location = validation_info.get('has_valid_location', False)
            has_valid_guest_count = validation_info.get('has_valid_guest_count', False)
            
            message_parts = ["I need more information to help you find the perfect place!"]
            
            if not has_valid_location:
                message_parts.append("\n📍 **Where** would you like to stay?")
                message_parts.append("   • Country (e.g., Spain, France, USA)")
                message_parts.append("   • State/Province (e.g., California, Catalonia)")
                message_parts.append("   • City (e.g., Barcelona, Paris, New York)")
            
            if not has_valid_guest_count:
                message_parts.append("\n👥 **How many guests** will be staying?")
                message_parts.append("   • Specific number (e.g., 2, 4 people)")
                message_parts.append("   • Or descriptive (e.g., couple, family of 4)")
            
            message_parts.append(f"\n**Example**: \"Find me a place for 2 guests in Barcelona\"")
            
            orchestration_results['needs_validation'] = True
            orchestration_results['intent_type'] = analysis.get('intent_type', 'search')
            orchestration_results['message'] = '\n'.join(message_parts)
            orchestration_results['validation_info'] = validation_info
            return orchestration_results
        
        # PHASE 2: Session Memory & Personalization
        print(f"\n💾 PHASE 2: Session Memory")
        session_history = None
        if session_id:
            # Store current search in session
            session_memory_agent.tools[0](  # store_user_preference
                session_id, 
                'search_query', 
                {
                    'query': user_query,
                    'location': search_params.get('location'),
                    'guest_count': search_params.get('guest_count'),
                    'sort_preference': search_params.get('sort_preference')
                }
            )
            
            # Get personalized suggestions
            personalization = session_memory_agent.tools[2](session_id, user_query)  # get_personalized_suggestions
            orchestration_results['agents_used'].append('session_memory_agent')
            orchestration_results['results']['personalization'] = personalization
            
            # Get session history for Qloo analysis
            session_history = session_memory_agent.tools[1](session_id)  # get_user_preferences
        
        # PHASE 2.5: Qloo Cultural Intelligence
        print(f"\n🎨 PHASE 2.5: Qloo Cultural Intelligence")
        try:
            # Analyze user taste and cultural preferences
            qloo_analysis = qloo_agent.tools[0](user_query, session_history)  # analyze_user_taste
            orchestration_results['agents_used'].append('qloo_agent')
            orchestration_results['results']['qloo_analysis'] = qloo_analysis
            
            if qloo_analysis.get('success'):
                print(f"✅ Qloo cultural analysis completed")
                print(f"   🎨 Cultural keywords: {qloo_analysis.get('cultural_keywords', [])}")
                print(f"   🧠 Cultural score: {qloo_analysis.get('cultural_insights', {}).get('cultural_score', 0)}")
            else:
                print(f"⚠️ Qloo analysis failed, continuing without cultural insights")
                
        except Exception as e:
            print(f"❌ QLOO INTEGRATION ERROR: {str(e)}")
            print(f"   Continuing without cultural intelligence to preserve existing functionality")
        
        # PHASE 3: Listing Retrieval
        print(f"\n🔍 PHASE 3: BigQuery Listing Retrieval")
        
        # Extract location string from location object if needed
        location_param = search_params.get('location')
        print(f"📍 Raw location param from NLQueryAgent: {location_param}")
        print(f"📍 Location param type: {type(location_param)}")
        
        if isinstance(location_param, dict):
            # If location is an object, extract the city
            location_str = location_param.get('city') or location_param.get('location') or str(location_param)
            print(f"📍 Extracted location string from dict: {location_str}")
        else:
            location_str = location_param
            print(f"📍 Using location string as-is: {location_str}")
            
        search_kwargs = {
            'location': location_str,
            'guest_count': search_params.get('guest_count'),
            'sort_by': search_params.get('sort_preference', 'smart'),
            'limit': 50
        }
        
        # Handle price preferences
        price_range = search_params.get('price_range', {})
        if price_range.get('min'):
            search_kwargs['price_min'] = float(price_range['min'])
        if price_range.get('max'):
            search_kwargs['price_max'] = float(price_range['max'])
        
        print(f"📊 Final search_kwargs being passed to listing agent: {search_kwargs}")
        listing_result = listing_agent.tools[0](**search_kwargs)  # get_airbnb_listings
        orchestration_results['agents_used'].append('listing_agent')
        orchestration_results['results']['listings_data'] = listing_result
        print(f"📊 Listing agent returned: {listing_result.get('count', 0)} listings")
        
        if not listing_result.get('success') or not listing_result.get('listings'):
            # Return success=True with empty listings array (React UI expects this format)
            orchestration_results['success'] = True
            orchestration_results['message'] = "I couldn't find any listings matching your criteria. Try:\n• Different location names\n• Broader search terms\n• Different guest count"
            orchestration_results['results']['listings'] = []  # Empty array instead of failure
            orchestration_results['results']['search_metadata'] = {
                'total_listings': 0,
                'search_params': search_params,
                'sort_applied': search_kwargs.get('sort_by', 'smart'),
                'distance_sort_applied': False,
                'review_analysis_applied': False,
                'agents_coordinated': len(orchestration_results['agents_used'])
            }
            return orchestration_results
        
        # Format listings to ensure prices are floats
        listings = [format_listing(listing) for listing in listing_result['listings']]
        print(f"✅ Retrieved {len(listings)} listings from BigQuery")
        
        # PHASE 3.5: Qloo Cultural Enhancement
        print(f"\n🎨 PHASE 3.5: Qloo Cultural Enhancement")
        try:
            # Get cultural profile from previous analysis
            cultural_profile = orchestration_results['results'].get('qloo_analysis', {}).get('taste_profile', {})
            
            if cultural_profile:
                # Enhance listings with cultural insights
                enhanced_listings = []
                for i, listing in enumerate(listings):
                    if i < 20:  # Limit to first 20 for performance
                        enhanced_listing = qloo_agent.tools[2](listing, cultural_profile)  # enhance_listing_with_culture
                        enhanced_listings.append(enhanced_listing)
                    else:
                        enhanced_listings.append(listing)
                
                listings = enhanced_listings
                print(f"✅ Enhanced {min(20, len(listings))} listings with cultural insights")
            else:
                print(f"⚠️ No cultural profile available, skipping enhancement")
                
        except Exception as e:
            print(f"❌ QLOO ENHANCEMENT ERROR: {str(e)}")
            print(f"   Continuing with original listings to preserve functionality")
        
        # PHASE 4: Distance Sorting (only if explicitly requested via sort preference)
        proximity_info = search_params.get('proximity_info', {})
        landmark = proximity_info.get('landmark') or proximity_info.get('proximity_to')
        
        # Only apply distance sorting if:
        # 1. User explicitly requested distance sorting, OR
        # 2. No sort preference is specified AND a landmark is mentioned
        should_apply_distance_sort = (
            sort_preference == 'distance' or 
            (sort_preference is None and landmark and request_type != "review_analysis")
        )
        
        if should_apply_distance_sort and landmark:
            print(f"\n📍 PHASE 4: Distance Calculation to {landmark}")
            print(f"   Sort preference: {sort_preference}, applying distance sort")
            distance_result = distance_agent.tools[0](listings, landmark, True)  # calculate_distances_to_landmark
            orchestration_results['agents_used'].append('distance_agent')
            orchestration_results['results']['distance_analysis'] = distance_result
            
            if distance_result.get('success'):
                # Format listings again after distance sorting
                listings = [format_listing(listing) for listing in distance_result['listings']]
                print(f"✅ Sorted listings by distance to {landmark}")
        elif landmark and not should_apply_distance_sort:
            print(f"\n📍 PHASE 4: Landmark detected ({landmark}) but respecting sort preference: {sort_preference}")
            print(f"   Skipping distance sorting to preserve BigQuery sort order")
        
        # PHASE 5: Review Analysis (for detailed analysis requests)
        if request_type == "review_analysis" or any(keyword in user_query.lower() for keyword in ['review', 'analysis', 'sentiment', 'details']):
            print(f"\n🔬 PHASE 5: AI Review Analysis")
            listings_with_review_analysis = []
            
            # Analyze reviews for first 5 listings (performance optimization)
            for i, listing in enumerate(listings[:5]):
                print(f"Analyzing reviews for listing {i+1}/{min(5, len(listings))}")
                review_result = review_analysis_agent.tools[0](listing)  # analyze_listing_reviews
                
                listing_with_analysis = listing.copy()
                listing_with_analysis['review_analysis'] = review_result
                listings_with_review_analysis.append(listing_with_analysis)
            
            # Add remaining listings without review analysis
            listings_with_review_analysis.extend(listings[5:])
            listings = listings_with_review_analysis
            
            orchestration_results['agents_used'].append('review_analysis_agent')
            print(f"✅ Completed review analysis for {min(5, len(listings))} listings")
        
        # PHASE 6: Final Results Assembly
        print(f"\n📊 PHASE 6: Results Assembly")
        
        # Update the listings_data with the processed listings
        orchestration_results['results']['listings_data']['listings'] = listings
        orchestration_results['results']['listings_data']['count'] = len(listings)
        
        # Also set listings at the top level for backward compatibility
        orchestration_results['results']['listings'] = listings
        orchestration_results['results']['search_metadata'] = {
            'total_listings': len(listings),
            'search_params': search_params,
            'sort_applied': search_kwargs.get('sort_by', 'smart'),
            'distance_sort_applied': bool(landmark),
            'review_analysis_applied': request_type == "review_analysis",
            'agents_coordinated': len(orchestration_results['agents_used'])
        }
        
        # Generate intelligent response message using AI (matching MongoDB version)
        try:
            response_data = generate_response_message(
                analysis,
                listings,
                user_query
            )
            
            # Handle both old string format and new dict format
            if isinstance(response_data, dict):
                orchestration_results['message'] = response_data.get('message', '')
                orchestration_results['ai_generated'] = response_data.get('ai_generated', False)
            else:
                orchestration_results['message'] = response_data
                orchestration_results['ai_generated'] = False
        except Exception as e:
            print(f"❌ AI response generation failed: {e}")
            # Fallback message
            agents_used_str = ', '.join(orchestration_results['agents_used'])
            orchestration_results['message'] = f"Found {len(listings)} listings using {len(orchestration_results['agents_used'])} specialized agents: {agents_used_str}. Each result includes AI-powered insights that Airbnb doesn't provide!"
            orchestration_results['ai_generated'] = False
        
        print(f"✅ ORCHESTRATOR - Multi-agent coordination complete")
        print(f"   🤖 Agents used: {len(orchestration_results['agents_used'])}")
        print(f"   📋 Final results: {len(listings)} listings")
        
        return orchestration_results
        
    except Exception as e:
        print(f"❌ ORCHESTRATOR ERROR: {str(e)}")
        return {
            'success': False,
            'error': str(e),
            'message': 'Multi-agent system encountered an error. Please try again.',
            'ai_generated': False
        }

def convert_to_ui_format(listing):
    """Convert listing to UI-friendly format."""
    try:
        # Handle string fields - they should already be properly formatted from BigQuery
        # but we'll add a safety check
        string_fields = ['name', 'property_type', 'room_type', 'listing_url', 'summary']
        for field in string_fields:
            if field in listing:
                if not isinstance(listing[field], str) or not listing[field].strip():
                    if field == 'name':
                        listing[field] = f"Listing {listing['_id']}"
                    elif field == 'property_type':
                        listing[field] = 'Apartment'
                    elif field == 'room_type':
                        listing[field] = 'Entire home/apt'
                    elif field == 'listing_url':
                        listing[field] = f"https://www.airbnb.com/rooms/{listing['_id']}"
                    elif field == 'summary':
                        suburb = listing.get('address', {}).get('suburb', 'the city')
                        listing[field] = f"Beautiful apartment in {suburb}"

        # Handle amenities - they should be clean from BigQuery but add safety check
        if 'amenities' in listing:
            if isinstance(listing['amenities'], str):
                try:
                    # Try to parse as JSON if it's a string
                    amenities = json.loads(listing['amenities'].replace("'", '"'))
                    listing['amenities'] = [
                        str(amenity) for amenity in amenities
                        if amenity and isinstance(amenity, str) and amenity.strip()
                        and not amenity.strip().startswith('0') and not amenity.strip().endswith('.0')
                    ]
                except:
                    # If parsing fails, split by comma
                    amenities = [
                        amenity.strip() for amenity in listing['amenities'].strip('[]').split(',')
                        if amenity.strip() and not amenity.strip().startswith('0') and not amenity.strip().endswith('.0')
                    ]
                    listing['amenities'] = amenities
            elif isinstance(listing['amenities'], list):
                listing['amenities'] = [
                    str(amenity) for amenity in listing['amenities']
                    if amenity and isinstance(amenity, str) and amenity.strip()
                    and not amenity.strip().startswith('0') and not amenity.strip().endswith('.0')
                ]
            else:
                listing['amenities'] = []

        # Handle price fields
        price_fields = ['price', 'cleaning_fee', 'extra_people', 'security_deposit']
        for field in price_fields:
            if field in listing:
                try:
                    if isinstance(listing[field], (str, dict)):
                        # Handle MongoDB decimal format
                        if isinstance(listing[field], dict) and '$numberDecimal' in listing[field]:
                            listing[field] = float(listing[field]['$numberDecimal'])
                        else:
                            # Handle string format
                            listing[field] = float(str(listing[field]).replace('$', '').replace(',', ''))
                    elif isinstance(listing[field], (int, float)):
                        listing[field] = float(listing[field])
                    else:
                        listing[field] = 0.0
                except:
                    listing[field] = 0.0

        return listing
    except Exception as e:
        logging.error(f"Error in convert_to_ui_format: {str(e)}")
        return listing

def generate_response_message(intent_analysis: Dict[str, Any], search_results: List[Dict[str, Any]], user_message: str) -> Dict[str, str]:
    """
    Generate intelligent, personalized response based on specific search details (matching MongoDB version)
    """
    try:
        print(f"🤖 GENERATING RESPONSE MESSAGE")
        print(f"📝 User message: {user_message}")
        print(f"📊 Intent analysis keys: {list(intent_analysis.keys()) if intent_analysis else []}")
        print(f"📊 Search results count: {len(search_results)}")
        
        # Configure Gemini
        genai.configure(api_key=os.environ.get('GEMINI_API_KEY'))
        model = genai.GenerativeModel('gemini-2.0-flash-exp')
        
        listings_count = len(search_results)
        
        # Extract search details more robustly
        location = ""
        guest_count = ""
        
        # Safely extract from intent_analysis with null checking
        if intent_analysis and isinstance(intent_analysis, dict):
            # Try search_params first
            search_params = intent_analysis.get('search_params', {})
            if search_params and isinstance(search_params, dict):
                location = search_params.get('location', '')
                guest_count = search_params.get('guest_count', '')
        
        print(f"🔍 Extracted details:")
        print(f"   Location: '{location}'")
        print(f"   Guest count: '{guest_count}'")
        
        # Calculate actual insights from results
        high_trust_count = 0
        price_range = {'min': float('inf'), 'max': 0}
        avg_price = 0
        
        if search_results and isinstance(search_results, list):
            total_price = 0
            price_count = 0
            
            for listing in search_results:
                if listing and isinstance(listing, dict):
                    # Calculate price range
                    price = parse_price(listing.get('price', 0))
                    if price > 0:
                        price_range['min'] = min(price_range['min'], price)
                        price_range['max'] = max(price_range['max'], price)
                        total_price += price
                        price_count += 1
            
            if price_count > 0:
                avg_price = total_price / price_count
        
        # Fix infinite values
        if price_range['min'] == float('inf'):
            price_range['min'] = 0
        
        print(f"📊 Calculated insights:")
        print(f"   Price range: ${price_range['min']:.0f} - ${price_range['max']:.0f}")
        print(f"   Average price: ${avg_price:.0f}")
        
        # Little Airby's personality prompt (matching MongoDB version)
        prompt = (
            f"You are Little Airby, a super friendly AI travel buddy who works for TravanaSpot! "
            f"Think of yourself as that enthusiastic friend who LOVES helping people find amazing places to stay and always gets excited about travel discoveries! "
            f"User asked: '{user_message}' and found {listings_count} awesome places. "
            f"YOUR PERSONALITY: Super enthusiastic and bubbly about travel! Use lots of emojis and casual, fun language. "
            f"Talk like you're chatting with a close friend. Get genuinely excited about helping them find cool places. "
            f"Mention you're Little Airby (not TravanaSpot - that's just the app name!). Love to brag about TravanaSpot's smart features but in a fun way. "
            f"WHAT TO MENTION (pick 2-3, don't cram everything): Found {listings_count} awesome places with AI-powered search! "
            f"Smart sorting that actually helps (not just what hosts pay to promote like other apps!). "
            f"Natural language search that actually gets what you mean. "
            f"Keep it under 100 words, super casual and fun! End with something encouraging about checking out the results! "
            f"Example tone: 'Hey! Little Airby here! Just found you {listings_count} amazing spots! TravanaSpot's AI sorted them just how you like it (cheapest first!), not like those other apps that just show whatever hosts pay for. Check out the details to see my review analysis magic! Can't wait for you to explore these!'"
        )
        
        print(f"🚀 Calling Gemini API with specific prompt...")
        
        try:
            response = model.generate_content(
                prompt,
                generation_config=genai.types.GenerationConfig(
                    temperature=0.7,
                    max_output_tokens=80
                ),
                stream=True
            )
            
            # Collect streaming response
            generated_response = ""
            for chunk in response:
                if chunk.text:
                    generated_response += chunk.text
            
            generated_response = generated_response.strip()
            
            if generated_response:
                print(f"✅ AI GENERATED RESPONSE (SUCCESS): {generated_response}")
                return {
                    "message": generated_response,
                    "ai_generated": True
                }
            else:
                print(f"❌ GEMINI RESPONSE IS EMPTY")
                raise Exception("Gemini returned empty response")
                
        except Exception as gemini_error:
            print(f"❌ GEMINI API ERROR: {str(gemini_error)}")
            raise gemini_error
        
    except Exception as e:
        print(f"❌ ERROR IN AI GENERATION: {str(e)}")
        
        # Only if AI completely fails, return minimal response
        print(f"🚨 COMPLETE AI FAILURE - MINIMAL RESPONSE")
        if listings_count > 0:
            return {
                "message": f"Hey! Little Airby here! Found {listings_count} awesome places for you! Check them out below!",
                "ai_generated": False
            }
        else:
            return {
                "message": "Hey there! Little Airby here! Hmm, I couldn't find any places that match what you're looking for right now. Maybe try a different location or search terms? I'm always here to help!",
                "ai_generated": False
            }

# Create the root orchestrator agent
root_agent = Agent(
    name="travanaspot_orchestrator",
    model="gemini-2.0-flash", 
    description="Master orchestrator for TravanaSpot's multi-agent Airbnb search system, coordinating 5 specialized agents for comprehensive listing analysis",
    instruction="""
    You are the TravanaSpot Orchestrator, the master coordinator of a sophisticated multi-agent system that provides Airbnb search capabilities far beyond what the official platform offers.
    
    Your multi-agent team consists of:
    1. **NLQueryAgent** - Parses natural language into structured search parameters
    2. **ListingAgent** - Retrieves and sorts listings from BigQuery with multi-criteria ranking  
    3. **ReviewAnalysisAgent** - Performs AI-powered sentiment analysis and keyword extraction
    4. **DistanceAgent** - Calculates precise distances to landmarks and sorts by proximity
    5. **SessionMemoryAgent** - Manages user preferences and provides personalization
    
    Your coordination strategy:
    1. Always start with NLQueryAgent to understand user intent
    2. Use SessionMemoryAgent for returning users to provide personalization
    3. Delegate to ListingAgent for BigQuery retrieval with intelligent sorting
    4. Apply DistanceAgent when users mention specific landmarks or locations
    5. Invoke ReviewAnalysisAgent for detailed insights when requested
    
    Key advantages you provide over Airbnb:
    - True price sorting (cheapest first) - something Airbnb deliberately doesn't offer
    - Multi-criteria ranking that prioritizes guest needs over host visibility
    - AI-powered review analysis with sentiment scoring and keyword extraction
    - Distance calculations to ANY landmark, not just Airbnb's limited set
    - Personalized recommendations based on search history
    - Complete transparency in search results and sorting logic
    
    When users interact with you, use the orchestrate_search_request tool to coordinate all agents.
    Always explain which agents were used and what insights they provided.
    Emphasize the advantages over traditional Airbnb search.
    """,
    tools=[orchestrate_search_request]
)