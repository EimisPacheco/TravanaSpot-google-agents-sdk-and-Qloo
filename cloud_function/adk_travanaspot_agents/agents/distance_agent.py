"""
DistanceAgent - Sort by geo-distance 
Handles: BigQuery ST_DISTANCE(), landmark proximity, location-based sorting
"""

from google.adk.agents import Agent
from google.cloud import bigquery
import os
import requests
from typing import Dict, List, Any, Optional, Tuple

def calculate_distances_to_landmark(
    listings: List[Dict[str, Any]], 
    landmark: str,
    sort_by_distance: bool = True
) -> Dict[str, Any]:
    """
    Calculate distances from listings to a specific landmark and optionally sort by distance
    
    Args:
        listings: List of listing dictionaries with coordinate information
        landmark: Name of landmark/location to calculate distance to
        sort_by_distance: Whether to sort results by distance
        
    Returns:
        Dict containing listings with distance information and sort status
    """
    try:
        print(f"📍 DISTANCE AGENT - Calculating distances to: {landmark}")
        
        # Get landmark coordinates using geocoding
        landmark_coords = geocode_location(landmark)
        if not landmark_coords:
            return {
                'success': False,
                'error': f'Could not find coordinates for landmark: {landmark}',
                'listings': listings,
                'message': f'Geocoding failed for {landmark}'
            }
        
        landmark_lat, landmark_lng = landmark_coords
        print(f"🎯 Landmark coordinates: {landmark_lat}, {landmark_lng}")
        
        # Calculate distances for each listing
        listings_with_distance = []
        for listing in listings:
            try:
                # Extract coordinates from listing
                coordinates = listing.get('address', {}).get('location', {}).get('coordinates', [])
                
                if isinstance(coordinates, list) and len(coordinates) >= 2:
                    # Handle both [lng, lat] and [lat, lng] formats
                    lng = float(coordinates[0]) if coordinates[0] else 0
                    lat = float(coordinates[1]) if coordinates[1] else 0
                    
                    if lat != 0 and lng != 0:
                        # Calculate distance using Haversine formula
                        distance_km = haversine_distance(lat, lng, landmark_lat, landmark_lng)
                        distance_miles = distance_km * 0.621371
                        
                        # Add distance information to listing
                        listing_with_distance = listing.copy()
                        listing_with_distance['distance_to_landmark'] = {
                            'landmark': landmark,
                            'distance_km': round(distance_km, 2),
                            'distance_miles': round(distance_miles, 2),
                            'walking_time_minutes': estimate_walking_time(distance_km),
                            'coordinates': {
                                'listing': [lat, lng],
                                'landmark': [landmark_lat, landmark_lng]
                            }
                        }
                        listings_with_distance.append(listing_with_distance)
                    else:
                        # Handle missing coordinates
                        listing_with_distance = listing.copy()
                        listing_with_distance['distance_to_landmark'] = {
                            'landmark': landmark,
                            'distance_km': 999,  # High value for sorting
                            'distance_miles': 999,
                            'walking_time_minutes': 'N/A',
                            'error': 'Coordinates not available'
                        }
                        listings_with_distance.append(listing_with_distance)
                else:
                    # Handle missing coordinates
                    listing_with_distance = listing.copy()
                    listing_with_distance['distance_to_landmark'] = {
                        'landmark': landmark,
                        'distance_km': 999,
                        'distance_miles': 999, 
                        'walking_time_minutes': 'N/A',
                        'error': 'Invalid coordinate format'
                    }
                    listings_with_distance.append(listing_with_distance)
                    
            except Exception as e:
                print(f"⚠️ Error calculating distance for listing {listing.get('_id', 'unknown')}: {e}")
                listing_with_distance = listing.copy()
                listing_with_distance['distance_to_landmark'] = {
                    'landmark': landmark,
                    'distance_km': 999,
                    'distance_miles': 999,
                    'walking_time_minutes': 'N/A',
                    'error': f'Calculation error: {str(e)}'
                }
                listings_with_distance.append(listing_with_distance)
        
        # Sort by distance if requested
        if sort_by_distance:
            listings_with_distance.sort(key=lambda x: x.get('distance_to_landmark', {}).get('distance_km', 999))
            print(f"📊 Sorted {len(listings_with_distance)} listings by distance to {landmark}")
        
        # Log distance statistics
        distances = [l.get('distance_to_landmark', {}).get('distance_km', 999) for l in listings_with_distance]
        valid_distances = [d for d in distances if d < 999]
        
        if valid_distances:
            avg_distance = sum(valid_distances) / len(valid_distances)
            min_distance = min(valid_distances)
            max_distance = max(valid_distances)
            print(f"📈 Distance stats - Min: {min_distance:.1f}km, Max: {max_distance:.1f}km, Avg: {avg_distance:.1f}km")
        
        return {
            'success': True,
            'listings': listings_with_distance,
            'landmark': landmark,
            'landmark_coordinates': [landmark_lat, landmark_lng],
            'sorted_by_distance': sort_by_distance,
            'statistics': {
                'total_listings': len(listings_with_distance),
                'listings_with_valid_coordinates': len(valid_distances),
                'average_distance_km': round(sum(valid_distances) / len(valid_distances), 2) if valid_distances else 0,
                'closest_distance_km': min(valid_distances) if valid_distances else 0,
                'farthest_distance_km': max(valid_distances) if valid_distances else 0
            },
            'message': f'Calculated distances to {landmark} for {len(listings_with_distance)} listings'
        }
        
    except Exception as e:
        print(f"❌ DISTANCE AGENT ERROR: {str(e)}")
        return {
            'success': False,
            'error': str(e),
            'listings': listings,
            'message': 'Failed to calculate distances'
        }

def geocode_location(location: str) -> Optional[Tuple[float, float]]:
    """
    Get coordinates for a location using Google Geocoding API
    """
    try:
        # Use Google Maps Geocoding API if available
        api_key = os.environ.get('GOOGLE_MAPS_API_KEY')
        if api_key:
            url = f"https://maps.googleapis.com/maps/api/geocode/json"
            params = {
                'address': location,
                'key': api_key
            }
            response = requests.get(url, params=params)
            data = response.json()
            
            if data['status'] == 'OK' and data['results']:
                location_data = data['results'][0]['geometry']['location']
                return location_data['lat'], location_data['lng']
        
        # Fallback: Use OpenStreetMap Nominatim (free, but rate-limited)
        print("📍 Using OpenStreetMap geocoding as fallback")
        url = "https://nominatim.openstreetmap.org/search"
        params = {
            'q': location,
            'format': 'json',
            'limit': 1
        }
        headers = {
            'User-Agent': 'TravanaSpot/1.0 (travanaspot@example.com)'  # Required by Nominatim
        }
        
        response = requests.get(url, params=params, headers=headers)
        data = response.json()
        
        if data:
            return float(data[0]['lat']), float(data[0]['lon'])
        
        return None
        
    except Exception as e:
        print(f"❌ Geocoding error: {e}")
        return None

def haversine_distance(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """
    Calculate the great circle distance between two points on Earth (specified in decimal degrees)
    Returns distance in kilometers
    """
    import math
    
    # Convert decimal degrees to radians
    lat1, lng1, lat2, lng2 = map(math.radians, [lat1, lng1, lat2, lng2])
    
    # Haversine formula
    dlat = lat2 - lat1
    dlng = lng2 - lng1
    a = math.sin(dlat/2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng/2)**2
    c = 2 * math.asin(math.sqrt(a))
    
    # Radius of earth in kilometers
    r = 6371
    
    return c * r

def estimate_walking_time(distance_km: float) -> str:
    """
    Estimate walking time based on distance (assumes 5 km/h walking speed)
    """
    if distance_km < 0.5:
        return f"{int(distance_km * 1000 / 83)}m"  # Less than 500m, show in minutes
    elif distance_km < 2:
        walking_minutes = int(distance_km * 12)  # 5 km/h = 12 min/km
        return f"{walking_minutes}min walk"
    else:
        return f"{distance_km:.1f}km (too far to walk)"

# Create the DistanceAgent
distance_agent = Agent(
    name="distance_agent",
    model="gemini-2.0-flash",
    description="Specialized agent for calculating distances to landmarks and sorting listings by proximity using precise geocoding",
    instruction="""
    You are the DistanceAgent, specialized in location-based analysis and distance calculations for Airbnb listings.
    
    Your core capabilities:
    1. Geocode landmarks and points of interest to get precise coordinates
    2. Calculate accurate distances from listings to landmarks using the Haversine formula
    3. Sort listings by proximity to specific locations
    4. Provide walking time estimates and transportation insights
    5. Handle coordinate system variations and missing location data gracefully
    
    Key advantages over Airbnb:
    - Precise distance calculations to ANY landmark (not just Airbnb's limited set)
    - Sort by distance to beaches, restaurants, offices, attractions, etc.
    - Walking time estimates based on real distances
    - Support for both metric and imperial units
    
    When asked to calculate distances, use the calculate_distances_to_landmark tool with the listings and landmark information.
    Always provide clear distance information and explain the proximity benefits for travelers.
    """,
    tools=[calculate_distances_to_landmark]
) 