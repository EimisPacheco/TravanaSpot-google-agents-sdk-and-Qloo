"""
TravanaSpot Cloud Function - ADK Multi-Agent Backend
Replaces the MongoDB backend with Google ADK multi-agent system + BigQuery
"""

import functions_framework
from flask import jsonify
import os
import time
from typing import Dict, Any
import traceback
import json
from datetime import datetime
from google.cloud import bigquery

# Initialize BigQuery client
bigquery_client = bigquery.Client()

# Custom JSON encoder to handle MongoDB-style decimal objects recursively
class MongoAwareJSONEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, (datetime, date)):
            return obj.isoformat()
        return super().default(obj)

# Import the ADK orchestrator
from orchestrator import root_agent

@functions_framework.http
def travanaspot_adk_agent(request):
    """
    ADK Multi-Agent System for Airbnb Search
    """
    headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '3600'
    }

    # Handle CORS preflight requests
    if request.method == 'OPTIONS':
        return ('', 204, headers)

    try:
        request_json = request.get_json(silent=True)
        print(f"📨 Request JSON: {request_json}")
        
        if not request_json:
            return jsonify({"error": "No JSON data provided"}), 400, headers

        # Check request type for Phase 1 vs Phase 2
        request_type = request_json.get('type', 'search')
        print(f"🎯 Request type: {request_type}")
        
        if request_type == 'search':
            # PHASE 1: Fast search only (no review analysis)
            # Accept either 'message' or 'query' field
            user_message = request_json.get('message', request_json.get('query', '')).strip()
            if not user_message:
                return jsonify({"error": "No message or query provided"}), 400, headers
            return handle_search_request(request_json, headers)
            
        elif request_type == 'review_analysis':
            # PHASE 2: On-demand review analysis for specific listing
            listing_id = request_json.get('listing_id')
            if not listing_id:
                return jsonify({"error": "No listing_id provided"}), 400, headers
            return handle_review_analysis_request(request_json, headers)
            
        else:
            return jsonify({"error": f"Unknown request type: {request_type}"}), 400, headers

    except Exception as e:
        print(f"❌ CRITICAL ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({
            "success": False,
            "error": f"Internal server error: {str(e)}"
        }), 500, headers

def handle_search_request(request_json: Dict, headers: Dict) -> tuple:
    """
    PHASE 1: Handle search request
    """
    print("🚀 PHASE 1: Search request")
    
    # Extract additional parameters
    sort_preference = request_json.get('sort_preference')  # For re-sorting
    session_id = request_json.get('session_id', f"session_{int(time.time())}")

    print(f"🚀 ADK CLOUD FUNCTION - Processing request")
    print(f"   📝 Message: {request_json.get('message', 'N/A')}")
    print(f"   📊 Type: {request_json.get('type', 'search')}")
    print(f"   🔗 Session: {session_id}")

    # MANDATORY VALIDATION: Use AI to check for location and guest count BEFORE any search
    user_message = request_json.get('message', '').strip()
    
    # Use AI orchestrator to analyze if the query has essential information
    validation_result = root_agent.tools[0](  # orchestrate_search_request
        user_query=f"VALIDATION_MODE: Analyze this query for location and guest count: '{user_message}'",
        session_id=session_id,
        request_type="validation",  # Special validation mode
        sort_preference=None
    )
    
    print(f"🔍 AI Validation result: {validation_result}")
    
    # Extract validation information from AI analysis
    validation_info = validation_result.get('validation_info', {})
    has_location = validation_info.get('has_location', False)
    has_guest_count = validation_info.get('has_guest_count', False)
    location = validation_info.get('location')
    guest_count = validation_info.get('guest_count')
    
    print(f"🔍 AI Validation check - Location: {location} ({has_location}), Guests: {guest_count} ({has_guest_count})")
    
    # MANDATORY VALIDATION LOGIC
    # Case 1: Missing BOTH location AND guest count
    if not has_location and not has_guest_count:
        validation_message = "🤖 Hi there! I'm Little Airby, your travel buddy! ✨\n\nTo find you the perfect place, I need two essential details:\n\n📍 **Where would you like to stay?** (city, state, or country)\n👥 **How many guests?** (number of people)\n\nFor example: 'Find apartments in Barcelona for 4 people' or 'Show me places in California for 2 guests'\n\nOnce you provide both details, I'll search through thousands of amazing places for you! 🏠💫"
        
        return jsonify({
            "success": True,
            "needs_validation": True,
            "error_type": "needs_more_info",
            "needs_more_info": True,
            "message": validation_message,
            "validation_type": "missing_both",
            "missing_fields": ["location", "guest_count"],
            "intent": {"needs_validation": True},
            "ai_generated": False,
            "timestamp": time.time()
        }), 200, headers
    
    # Case 2: Has location but missing guest count
    elif has_location and not has_guest_count:
        validation_message = f"🤖 Great choice with {location}! I love that place! ✨\n\nJust need one more detail to find you the perfect spot:\n\n👥 **How many guests will be staying?**\n\nFor example: 'for 2 people', 'for 4 guests', or 'for a family of 5'\n\nOnce I know the guest count, I'll show you amazing places in {location}! 🏠💫"
        
        return jsonify({
            "success": True,
            "needs_validation": True,
            "error_type": "needs_more_info",
            "needs_more_info": True,
            "message": validation_message,
            "validation_type": "missing_guest_count",
            "missing_fields": ["guest_count"],
            "provided_location": location,
            "intent": {"needs_validation": True},
            "ai_generated": False,
            "timestamp": time.time()
        }), 200, headers
    
    # Case 3: Has guest count but missing location
    elif not has_location and has_guest_count:
        validation_message = f"🤖 Perfect! I'll find great places for {guest_count} {'person' if guest_count == 1 else 'people'}! ✨\n\nJust need to know:\n\n📍 **Where would you like to stay?**\n\nYou can tell me:\n• A city (like 'Barcelona' or 'New York')\n• A state/region (like 'California' or 'Catalonia')\n• A country (like 'Spain' or 'France')\n\nOnce I know the location, I'll find amazing places for your group! 🏠💫"
        
        return jsonify({
            "success": True,
            "needs_validation": True,
            "error_type": "needs_more_info",
            "needs_more_info": True,
            "message": validation_message,
            "validation_type": "missing_location",
            "missing_fields": ["location"],
            "provided_guest_count": guest_count,
            "intent": {"needs_validation": True},
            "ai_generated": False,
            "timestamp": time.time()
        }), 200, headers
    
    # Case 4: Has BOTH location AND guest count - proceed with search
    print(f"✅ Validation passed - Location: {location}, Guests: {guest_count}")
    
    # ORCHESTRATE THROUGH ADK MULTI-AGENT SYSTEM
    # This replaces all the MongoDB agents with ADK agents
    orchestration_result = root_agent.tools[0](  # orchestrate_search_request
        user_query=user_message,
        session_id=session_id,
        request_type=request_json.get('type', 'search'),
        sort_preference=sort_preference  # Pass sort preference for re-sorting
    )

    # Check for orchestration errors
    if not orchestration_result.get('success'):
        error_message = orchestration_result.get('message', 'Search failed')
        return jsonify({
            "success": False,
            "error": orchestration_result.get('error', 'Unknown error'),
            "message": error_message,
            "ai_generated": False,
            "timestamp": time.time()
        }), 200, headers

    # Extract results for React UI compatibility
    results = orchestration_result.get('results', {})
    listings = results.get('listings', [])
    
    # Ensure listings are in the exact format React UI expects
    formatted_listings = []
    for listing in listings:
        # The ListingAgent already formats listings correctly, but ensure consistency
        formatted_listing = {
            '_id': listing.get('_id'),
            'listing_url': listing.get('listing_url'),
            'name': listing.get('name'),
            'summary': listing.get('summary', ''),
            'description': listing.get('description', ''),
            'price': float(listing.get('price', 0)),  # Ensure price is a float
            'accommodates': int(listing.get('accommodates', 0)) if listing.get('accommodates') else 0,
            'bedrooms': float(listing.get('bedrooms', 0)) if listing.get('bedrooms') else 0,
            'bathrooms': float(listing.get('bathrooms', 0)) if listing.get('bathrooms') else 0,
            'number_of_reviews': int(listing.get('number_of_reviews', 0)) if listing.get('number_of_reviews') else 0,
            'review_scores_rating': listing.get('review_scores_review_scores_rating'),  # Use exact BigQuery column name
            'review_scores': {  # Build nested structure from flat BigQuery columns
                'accuracy': listing.get('review_scores_review_scores_accuracy'),
                'cleanliness': listing.get('review_scores_review_scores_cleanliness'), 
                'checkin': listing.get('review_scores_review_scores_checkin'),
                'communication': listing.get('review_scores_review_scores_communication'),
                'location': listing.get('review_scores_review_scores_location'),
                'value': listing.get('review_scores_review_scores_value'),
                'review_scores_rating': listing.get('review_scores_review_scores_rating')  # Use correct nested field name
            },
            'address': listing.get('address', {}),
            'property_type': listing.get('property_type', ''),
            'room_type': listing.get('room_type', ''),
            'amenities': listing.get('amenities', []),
            'host': listing.get('host', {}),
            'images': listing.get('images', {}),
            'reviews': listing.get('reviews', []),
            'cleaning_fee': float(listing.get('cleaning_fee', 0)) if listing.get('cleaning_fee') else 0,
            'minimum_nights': int(listing.get('minimum_nights', 1)) if listing.get('minimum_nights') else 1,
            'cancellation_policy': listing.get('cancellation_policy', ''),
            # ADK-specific enhancements
            'review_analysis': listing.get('review_analysis'),  # From ReviewAnalysisAgent
            'distance_to_landmark': listing.get('distance_to_landmark')  # From DistanceAgent
        }
        formatted_listings.append(formatted_listing)

    # Build response in EXACT format React UI expects
    response_data = {
        "success": True,
        "message": orchestration_result.get('message'),
        "results": {
            "listings": formatted_listings,
            "intent_analysis": results.get('intent_analysis', {}).get('analysis', {}),
            "search_metadata": results.get('search_metadata', {}),
            "personalization": results.get('personalization', {}),
            "distance_analysis": results.get('distance_analysis', {}),
            "agents_used": orchestration_result.get('agents_used', [])
        },
        "ai_generated": True,  # Flag for React UI
        "timestamp": time.time(),
        # Additional ADK metadata for debugging
        "adk_orchestration": {
            "agents_coordinated": len(orchestration_result.get('agents_used', [])),
            "total_listings_processed": len(formatted_listings),
            "multi_agent_system": True,
            "backend_type": "ADK_BigQuery"  # Identifies this as new backend
        }
    }

    print(f"✅ ADK CLOUD FUNCTION - Success")
    print(f"   📋 Listings returned: {len(formatted_listings)}")
    print(f"   🤖 Agents used: {len(orchestration_result.get('agents_used', []))}")
    print(f"   ⚡ Backend: ADK + BigQuery (not MongoDB)")

    # Use custom JSON encoder to handle MongoDB-style decimal objects recursively
    return json.dumps(response_data, cls=MongoAwareJSONEncoder), 200, {'Content-Type': 'application/json', **headers}

def handle_review_analysis_request(request_json: Dict, headers: Dict) -> tuple:
    """
    PHASE 2: Handle on-demand review analysis for specific listing
    """
    print("🚀 PHASE 2: Review analysis request")
    
    listing_id = request_json.get('listing_id')
    if not listing_id:
        return jsonify({"error": "No listing_id provided"}), 400, headers
    
    print(f"📋 Analyzing listing: {listing_id}")
    
    try:
        # Fetch listing from BigQuery
        query = f"""
        SELECT *
        FROM `{os.environ['GOOGLE_CLOUD_PROJECT']}.{os.environ['BIGQUERY_DATASET']}.{os.environ['BIGQUERY_TABLE']}`
        WHERE CAST(_id AS STRING) = @_id
        LIMIT 1
        """
        
        job_config = bigquery.QueryJobConfig(
            query_parameters=[
                bigquery.ScalarQueryParameter("_id", "STRING", str(listing_id).split('.')[0])
            ]
        )
        
        query_job = bigquery_client.query(query, job_config=job_config)
        results = query_job.result()
        
        listing = None
        for row in results:
            listing = dict(row.items())
            break
            
        if not listing:
            print(f"❌ Listing not found: {listing_id}")
            return jsonify({
                "error": "Listing not found",
                "error_type": "not_found",
                "listing_id": listing_id
            }), 404, headers
        
        # Perform AI review analysis
        review_analysis = analyze_listing_reviews(listing)
        
        return jsonify({
            "success": True,
            "review_analysis": review_analysis,
            "timestamp": datetime.now().isoformat()
        }), 200, headers
        
    except Exception as e:
        error_msg = f"❌ ERROR in review analysis request: {str(e)}"
        print(error_msg)
        import traceback
        traceback.print_exc()
        return jsonify({
            "success": False,
            "error": str(e),
            "error_type": "analysis_error",
            "listing_id": listing_id
        }), 500, headers

def analyze_listing_reviews(listing: Dict) -> Dict:
    """
    Analyze reviews for a listing using ADK agents
    """
    try:
        # Extract reviews from BigQuery
        table_name = f"`{os.environ['GOOGLE_CLOUD_PROJECT']}.{os.environ['BIGQUERY_DATASET']}.{os.environ['BIGQUERY_TABLE']}`"
        
        # Ensure listing ID is a string without decimal point
        listing_id = str(listing['_id']).split('.')[0]
        
        query = f"""
        WITH listing_data AS (
            SELECT *
            FROM {table_name}
            WHERE CAST(_id AS STRING) = @_id
        )
        SELECT reviews.comments as review_text,
               review_scores_review_scores_rating as review_scores_rating,
               review_scores_review_scores_accuracy as review_scores_accuracy,
               review_scores_review_scores_cleanliness as review_scores_cleanliness,
               review_scores_review_scores_checkin as review_scores_checkin,
               review_scores_review_scores_communication as review_scores_communication,
               review_scores_review_scores_location as review_scores_location,
               review_scores_review_scores_value as review_scores_value
        FROM listing_data,
             UNNEST(reviews) as reviews
        """
        
        job_config = bigquery.QueryJobConfig(
            query_parameters=[
                bigquery.ScalarQueryParameter("_id", "STRING", str(listing_id).split('.')[0])
            ]
        )
        
        query_job = bigquery_client.query(query, job_config=job_config)
        results = query_job.result()
        
        reviews = []
        for row in results:
            if row.review_text:
                reviews.append({
                    'comments': row.review_text,
                    'reviewer_name': 'Guest'  # BigQuery doesn't have reviewer names
                })
        
        # Build listing data with reviews for AI analysis
        listing_data = listing.copy()
        listing_data['reviews'] = reviews
        
        print(f"🔬 Calling review_analysis_agent for listing: {listing.get('name', '')}")
        print(f"   📊 Total reviews to analyze: {len(reviews)}")
        
        # Use the review_analysis_agent to perform AI analysis
        from agents import review_analysis_agent
        ai_analysis = review_analysis_agent.tools[0](listing_data)  # analyze_listing_reviews
        
        print(f"✅ AI Analysis completed. Success: {ai_analysis.get('success', False)}")
        print(f"   🎯 Trust score: {ai_analysis.get('trust_score', 0)}")
        print(f"   😊 Sentiment breakdown available: {'sentiment_analysis' in ai_analysis}")
        print(f"   🔑 Keywords analyzed: {len(ai_analysis.get('keyword_analysis', []))}")
        print(f"   ✅❌ Pros/Cons available: {'pros_and_cons' in ai_analysis}")
        
        # Return the full AI analysis which includes sentiment_analysis, keyword_analysis, pros_and_cons
        return ai_analysis
        
    except Exception as e:
        print(f"❌ Error analyzing reviews: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            "error": str(e),
            "error_type": "analysis_error",
            "listing_id": listing.get('_id', 'unknown')
        }

# For local testing with Flask
if __name__ == "__main__":
    from flask import Flask, request as flask_request
    
    app = Flask(__name__)
    
    @app.route('/', methods=['POST', 'OPTIONS'])
    def local_endpoint():
        return travanaspot_adk_agent(flask_request)
    
    print("🚀 Starting ADK TravanaSpot Cloud Function locally...")
    print("📡 Endpoint: http://localhost:8080")
    print("🤖 Backend: ADK Multi-Agent System + BigQuery")
    app.run(host='0.0.0.0', port=8080, debug=True) 