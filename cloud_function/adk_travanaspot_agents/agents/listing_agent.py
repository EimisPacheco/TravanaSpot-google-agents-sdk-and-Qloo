"""
ListingAgent - Main listing retriever & sorter using BigQuery
Handles: SQL SELECT, ORDER BY, filtering logic, price sorting, review sorting
"""

from google.adk.agents import Agent
from google.cloud import bigquery
import os
from typing import Dict, List, Any, Optional
import json
from google.cloud.bigquery import QueryJobConfig
import logging

def parse_price(price):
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

def get_airbnb_listings(
    location: str = None,
    guest_count: int = None, 
    price_min: float = None,
    price_max: float = None,
    sort_by: str = "smart",
    limit: int = 50
) -> Dict[str, Any]:
    """
    Retrieve Airbnb listings from BigQuery with smart sorting
    
    Args:
        location: City/area to search in
        guest_count: Number of guests
        price_min: Minimum price filter
        price_max: Maximum price filter
        sort_by: Sorting preference ("price", "rating", "reviews", "distance")
        limit: Maximum number of results
        
    Returns:
        Dict containing listings and search metadata
    """
    try:
        # Initialize BigQuery client
        client = bigquery.Client()
        
        # Base query - using the correct table structure from user's JSON
        base_query = """
        WITH listing_data AS (
        SELECT 
            _id,
            IFNULL(name, CONCAT('Listing ', _id)) as name,
            CAST(price AS FLOAT64) as price,
            IFNULL(description, '') as description,
            CAST(accommodates AS INT64) as accommodates,
            IFNULL(address_market, '') as market,
            IFNULL(address_country, '') as country,
            address_location_coordinates,
            CAST(number_of_reviews AS INT64) as number_of_reviews,
            ARRAY(
                SELECT amenity
                FROM UNNEST(amenities) as amenity 
                WHERE amenity != '' 
                AND amenity != '0.0'
                AND NOT REGEXP_CONTAINS(amenity, r'^[0-9]+\.?[0-9]*$')
            ) as amenities,
            IFNULL(images_picture_url, '') as images_picture_url,
            IFNULL(host_host_name, '') as host_host_name,
            CAST(host_host_is_superhost AS STRING) as host_host_is_superhost,
            -- Handle null ratings properly - convert null to 0 for sorting
            COALESCE(CAST(review_scores_review_scores_rating AS FLOAT64), 0.0) as review_scores_review_scores_rating,
            IFNULL(property_type, 'Apartment') as property_type,
            IFNULL(room_type, 'Entire home/apt') as room_type,
            IFNULL(listing_url, CONCAT('https://www.airbnb.com/rooms/', _id)) as listing_url,
            IFNULL(summary, CONCAT('Beautiful apartment in ', IFNULL(address_suburb, 'the city'))) as summary,
            CAST(minimum_nights AS INT64) as minimum_nights,
            IFNULL(cancellation_policy, '') as cancellation_policy,
            CAST(cleaning_fee AS FLOAT64) as cleaning_fee
        FROM `argon-acumen-268900.sample_airbnb.listingsAndReviews_flat`
        )
        SELECT * FROM listing_data WHERE 1=1 AND CAST(price AS FLOAT64) > 0
        """
        
        # Build WHERE conditions
        conditions = []
        params = []
        
        print(f"🔍 Building WHERE clause - Location: '{location}' (type: {type(location)}), Guest count: {guest_count} (type: {type(guest_count)})")
        
        if location and location.strip():
            # Search in multiple location fields for better matching
            # Handle different location formats (could be city, state, or country)
            location_conditions = []
            
            # For city names (most specific)
            location_conditions.append("LOWER(market) LIKE LOWER(@location)")
            
            # For country names
            location_conditions.append("LOWER(country) LIKE LOWER(@location)")
            
            # Combine all location conditions with OR
            conditions.append(f"AND ({' OR '.join(location_conditions)})")
            params.append(bigquery.ScalarQueryParameter("location", "STRING", f"%{location}%"))
            
        if guest_count:
            conditions.append("AND accommodates >= @guest_count")
            params.append(bigquery.ScalarQueryParameter("guest_count", "INT64", guest_count))
            
        if price_min:
            conditions.append("AND price >= @price_min")
            params.append(bigquery.ScalarQueryParameter("price_min", "FLOAT64", price_min))
            
        if price_max:
            conditions.append("AND price <= @price_max")
            params.append(bigquery.ScalarQueryParameter("price_max", "FLOAT64", price_max))
            
        # Add conditions to query
        where_clause = " ".join(conditions)
        print(f"🔍 Built WHERE clause: '{where_clause}'")
        
        # TravanaSpot's intelligent sorting - customer-first approach
        # Note: Use NULLS LAST for ratings so 0.0/null ratings appear at the end when sorting by rating
        sort_options = {
            'price': "price ASC, number_of_reviews DESC, review_scores_review_scores_rating DESC NULLS LAST",  # Price → Reviews → Rating
            'price-high': "price DESC, number_of_reviews DESC, review_scores_review_scores_rating DESC NULLS LAST",  # High to low price
            'reviews': "number_of_reviews DESC, review_scores_review_scores_rating DESC NULLS LAST, price ASC",  # Most reviewed first
            'rating': "review_scores_review_scores_rating DESC NULLS LAST, number_of_reviews DESC, price ASC",  # Highest rated first (0.0 ratings last)
            'distance': "price ASC",  # Will be overridden by distance agent
            'smart': "price ASC, number_of_reviews DESC, review_scores_review_scores_rating DESC NULLS LAST",  # Smart sort: Price → Reviews → Rating
            'semantic': "price ASC, review_scores_review_scores_rating DESC NULLS LAST",  # Vector search alias
            'meaning': "price ASC, review_scores_review_scores_rating DESC NULLS LAST"   # Vector search alias
        }
        
        order_clause = f"ORDER BY {sort_options.get(sort_by, sort_options['smart'])}"
        limit_clause = f"LIMIT {limit}"
        
        # Construct final query (table is already hardcoded in base_query)
        final_query = base_query + " " + where_clause + f" {order_clause} {limit_clause}"
        
        print(f"🔍 LISTING AGENT - Executing BigQuery: {final_query}")
        
        # Configure query job
        job_config = bigquery.QueryJobConfig(query_parameters=params)
        
        # Execute query
        query_job = client.query(final_query, job_config=job_config)
        results = query_job.result()
        
        # Convert to list and format for React UI
        listings = []
        for row in results:
            # Convert price to float and ensure it's not a MongoDB-style object
            price = float(row.price) if row.price is not None else 0.0
            
            listing = {
                '_id': row._id,
                'name': row.name,
                'price': price,  # Ensure it's a plain float
                'description': row.description,
                'accommodates': row.accommodates,
                'address': {
                    'market': row.market,
                    'country': row.country,
                    'location': {
                        'type': 'Point',
                        'coordinates': [
                            float(row.address_location_coordinates[0]),
                            float(row.address_location_coordinates[1])
                        ]
                    }
                },
                'amenities': row.amenities,  # Already cleaned in SQL
                'images': {
                    'picture_url': row.images_picture_url
                },
                'host': {
                    'host_name': row.host_host_name,
                    'host_is_superhost': row.host_host_is_superhost == 'true'
                },
                'number_of_reviews': row.number_of_reviews,
                'review_scores_review_scores_rating': row.review_scores_review_scores_rating,
                'property_type': row.property_type,
                'room_type': row.room_type,
                'listing_url': row.listing_url,
                'summary': row.summary,
                'minimum_nights': row.minimum_nights,
                'cancellation_policy': row.cancellation_policy,
                'cleaning_fee': float(row.cleaning_fee) if row.cleaning_fee is not None else None
            }
            
            # Ensure all price-related fields are floats
            for field in ['price', 'cleaning_fee', 'security_deposit', 'extra_people']:
                if hasattr(row, field):
                    listing[field] = float(getattr(row, field)) if getattr(row, field) is not None else 0.0
            
            listings.append(listing)
            
        print(f"✅ LISTING AGENT - Retrieved {len(listings)} listings from BigQuery")
        
        return {
            'success': True,
            'listings': listings,
            'count': len(listings),
            'search_params': {
                'location': location,
                'guest_count': guest_count,
                'price_range': {'min': price_min, 'max': price_max},
                'sort_by': sort_by
            },
            'message': f"Found {len(listings)} listings sorted by {sort_by}"
        }
        
    except Exception as e:
        print(f"❌ LISTING AGENT ERROR: {str(e)}")
        return {
            'success': False,
            'error': str(e),
            'listings': [],
            'count': 0,
            'message': 'Failed to retrieve listings from BigQuery'
        }

class ListingAgent:
    def __init__(self):
        self.client = bigquery.Client()
        
    def search_listings(self, query_params: Dict[str, Any]) -> List[Dict[str, Any]]:
        try:
            # Extract parameters
            location = query_params.get('location', 'Barcelona')
            min_price = query_params.get('min_price', 0)
            max_price = query_params.get('max_price', 10000)
            guests = query_params.get('guests', 2)
            
            # Construct the BigQuery query
            query = f"""
            WITH listing_data AS (
                SELECT 
                    CAST(id AS STRING) as _id,
                    accommodates,
                    STRUCT(
                        country,
                        country_code,
                        government_area,
                        STRUCT(
                            coordinates,
                            is_location_exact,
                            'Point' as type
                        ) as location,
                        market,
                        street,
                        suburb
                    ) as address,
                    amenities,
                    STRUCT(
                        availability_30,
                        availability_60,
                        availability_90,
                        availability_365
                    ) as availability,
                    bathrooms,
                    bed_type,
                    bedrooms,
                    beds,
                    cancellation_policy,
                    cleaning_fee,
                    extra_people,
                    guests_included,
                    STRUCT(
                        host_about,
                        host_has_profile_pic,
                        host_id,
                        host_identity_verified,
                        host_is_superhost,
                        host_listings_count,
                        host_location,
                        host_name,
                        host_neighbourhood,
                        host_picture_url,
                        host_response_rate,
                        host_response_time,
                        host_thumbnail_url,
                        host_total_listings_count,
                        host_url,
                        host_verifications
                    ) as host,
                    house_rules,
                    STRUCT(
                        medium_url,
                        picture_url,
                        thumbnail_url,
                        xl_picture_url
                    ) as images,
                    interaction,
                    listing_url,
                    maximum_nights,
                    minimum_nights,
                    name,
                    number_of_reviews,
                    price,
                    property_type,
                    STRUCT(
                        review_scores_accuracy,
                        review_scores_checkin,
                        review_scores_cleanliness,
                        review_scores_communication,
                        review_scores_location,
                        review_scores_rating,
                        review_scores_value
                    ) as review_scores,
                    reviews,
                    room_type,
                    security_deposit,
                    summary
                FROM `argon-acumen-268900.airbnb_data.listings_barcelona`
                WHERE accommodates >= {guests}
                AND price BETWEEN {min_price} AND {max_price}
                AND market = '{location}'
            )
            SELECT 
                _id,
                accommodates,
                address,
                ARRAY(
                    SELECT TRIM(amenity)
                    FROM UNNEST(SPLIT(TRIM(REGEXP_REPLACE(amenities, r'[\[\]"]', '')), ',')) as amenity 
                    WHERE TRIM(amenity) != '' AND TRIM(amenity) != '0.0'
                    AND TRIM(amenity) NOT LIKE '%.%'
                    AND TRIM(amenity) NOT LIKE '0%'
                ) as amenities,
                availability,
                bathrooms,
                IFNULL(bed_type, '') as bed_type,
                bedrooms,
                beds,
                IFNULL(cancellation_policy, '') as cancellation_policy,
                cleaning_fee,
                extra_people,
                guests_included,
                host,
                IFNULL(house_rules, '') as house_rules,
                STRUCT(
                    IFNULL(images.medium_url, '') as medium_url,
                    IFNULL(images.picture_url, '') as picture_url,
                    IFNULL(images.thumbnail_url, '') as thumbnail_url,
                    IFNULL(images.xl_picture_url, '') as xl_picture_url
                ) as images,
                IFNULL(interaction, '') as interaction,
                IFNULL(listing_url, CONCAT('https://www.airbnb.com/rooms/', _id)) as listing_url,
                IFNULL(maximum_nights, '') as maximum_nights,
                IFNULL(minimum_nights, '') as minimum_nights,
                IFNULL(name, CONCAT('Listing ', _id)) as name,
                number_of_reviews,
                price,
                IFNULL(property_type, 'Apartment') as property_type,
                review_scores,
                reviews,
                IFNULL(room_type, 'Entire home/apt') as room_type,
                security_deposit,
                IFNULL(summary, CONCAT('Beautiful apartment in ', address.suburb)) as summary
            FROM listing_data
            ORDER BY price ASC
            LIMIT 10
            """
            
            # Configure the query job
            job_config = QueryJobConfig()
            query_job = self.client.query(query, job_config=job_config)
            
            # Get results
            results = query_job.result()
            
            # Convert to list of dictionaries
            listings = []
            for row in results:
                listing_dict = dict(row.items())
                
                # Add search info
                listing_dict['search_info'] = {
                    'agent_used': 'atlas_search',
                    'keyword_match': True,
                    'search_score': 50.0
                }
                
                # Add empty review analysis
                listing_dict['review_analysis'] = None
                
                # Convert numeric string fields to actual strings
                string_fields = ['name', 'property_type', 'room_type', 'listing_url', 'summary']
                for field in string_fields:
                    if field in listing_dict and isinstance(listing_dict[field], (int, float)):
                        if field == 'name':
                            listing_dict[field] = f"Listing {listing_dict['_id']}"
                        elif field == 'property_type':
                            listing_dict[field] = 'Apartment'
                        elif field == 'room_type':
                            listing_dict[field] = 'Entire home/apt'
                        elif field == 'listing_url':
                            listing_dict[field] = f"https://www.airbnb.com/rooms/{listing_dict['_id']}"
                        elif field == 'summary':
                            listing_dict[field] = f"Beautiful apartment in {listing_dict['address']['suburb']}"
                
                # Filter out invalid amenities
                if 'amenities' in listing_dict:
                    listing_dict['amenities'] = [
                        amenity for amenity in listing_dict['amenities']
                        if amenity and not str(amenity).startswith('0') and not str(amenity).endswith('.0')
                    ]
                
                listings.append(listing_dict)
            
            return listings
            
        except Exception as e:
            logging.error(f"Error in listing agent search: {str(e)}")
            return []

# Create the ListingAgent
listing_agent = Agent(
    name="listing_agent",
    model="gemini-2.0-flash",
    description="Specialized agent for retrieving and sorting Airbnb listings from BigQuery with intelligent multi-criteria ranking",
    instruction="""
    You are the ListingAgent, specialized in retrieving Airbnb listings from BigQuery with intelligent sorting that puts customer needs first.
    
    Your core capabilities:
    1. Execute BigQuery SQL queries to retrieve listings
    2. Apply smart multi-criteria sorting (Price → Reviews → Rating → Experience)
    3. Filter by location, guest count, price range, and other criteria
    4. Format results for the React UI in the exact expected structure
    """,
    tools=[get_airbnb_listings]
) 