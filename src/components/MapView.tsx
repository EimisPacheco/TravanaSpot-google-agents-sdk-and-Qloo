import React, { useEffect, useRef, useState } from 'react';
import { DollarSign, Star } from 'lucide-react';
import { Listing } from '../types';

interface MapViewProps {
  listings: Listing[];
  center: { lat: number; lng: number };
  zoom: number;
  userLocation: { lat: number; lng: number } | null;
  selectedListingId: string | null;
}

// Google Maps API type declarations
declare global {
  interface Window {
    google: {
      maps: {
        importLibrary: (library: string) => Promise<unknown>;
      };
    };
  }
}

// Helper function to safely extract number from BigQuery format (strings or numbers)
const getNumber = (value: string | number | undefined | null): number => {
  if (typeof value === 'number') return value;
  return parseFloat(String(value)) || 0;
};

// Helper function to get review rating from listing (convert to 5-star scale)
const getReviewRating = (listing: Listing): number => {
  // Check both nested and flat field structures
  const rating = listing.review_scores?.rating || listing.review_scores_review_scores_rating;
  if (rating) {
    const numericRating = typeof rating === 'number' ? rating : parseInt(String(rating)) || 0;
    return numericRating > 0 ? Math.round(numericRating / 20) : 0; // Convert 100-scale to 5-star scale
  }
  return 0;
};

const MapView: React.FC<MapViewProps> = ({ listings, center, zoom, userLocation, selectedListingId }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<HTMLElement | null>(null);
  const isInitializingRef = useRef(false);
  const [markerMode, setMarkerMode] = useState<'price' | 'rating'>('price');

  useEffect(() => {
    let isMounted = true;

    const initializeMap = async () => {
      // Prevent multiple initializations
      if (isInitializingRef.current || mapInstanceRef.current) {
        return;
      }

      try {
        isInitializingRef.current = true;

        // Wait for Google Maps to load
        if (!window.google || !window.google.maps) {
          console.log('Waiting for Google Maps to load...');
          setTimeout(() => {
            if (isMounted) {
              isInitializingRef.current = false;
              initializeMap();
            }
          }, 100);
          return;
        }

        console.log('Google Maps loaded, trying to initialize 3D map...');
        
        try {
          // Try to import the maps3d library first
        await window.google.maps.importLibrary("maps3d");
        
        if (mapContainerRef.current && isMounted && !mapInstanceRef.current) {
          // Create the 3D map element
          const map3DElement = document.createElement('gmp-map-3d');
          map3DElement.setAttribute('mode', 'hybrid');
          map3DElement.setAttribute('center', `${center.lat}, ${center.lng}, 200`);
          map3DElement.setAttribute('range', '2000');
          map3DElement.setAttribute('tilt', '67.5');
          map3DElement.setAttribute('heading', '0');
          map3DElement.style.width = '100%';
          map3DElement.style.height = '100%';
          
          // Store reference and append to container
          mapInstanceRef.current = map3DElement;
          mapContainerRef.current.appendChild(map3DElement);
          
            console.log('✅ 3D Map initialized successfully');
          }
        } catch (maps3dError) {
          console.warn('❌ 3D Maps not available, falling back to 2D map:', maps3dError);
          await initialize2DMap();
        }
      } catch (error) {
        console.error('❌ Error initializing map:', error);
        await initialize2DMap();
      } finally {
        isInitializingRef.current = false;
      }
    };

    const initialize2DMap = async () => {
      try {
        console.log('🗺️ Initializing 2D map fallback...');
        
        // Import regular maps library
        const { Map } = await window.google.maps.importLibrary("maps") as any;
        const { AdvancedMarkerElement, PinElement } = await window.google.maps.importLibrary("marker") as any;
        
        if (mapContainerRef.current && isMounted && !mapInstanceRef.current) {
          // Clear the container first
          mapContainerRef.current.innerHTML = '';
          
          // Create regular 2D map
          const map = new Map(mapContainerRef.current, {
            center: center,
            zoom: 12,
            mapId: "DEMO_MAP_ID",
          });
          
          mapInstanceRef.current = map;
          console.log('✅ 2D Map initialized successfully');
          
          // Add markers to 2D map
          setTimeout(() => {
            if (isMounted) {
              add2DMarkers(map, AdvancedMarkerElement, PinElement);
            }
          }, 500);
        }
      } catch (error) {
        console.error('❌ Failed to initialize 2D map:', error);
      }
    };

    const add2DMarkers = (map: any, AdvancedMarkerElement: any, PinElement: any) => {
      // Add user location marker
      if (userLocation) {
        try {
          const userPin = new PinElement({
            background: "#10B981",
            borderColor: "#059669", 
            glyphColor: "white",
            glyph: "📍",
            scale: 1.2
          });

          new AdvancedMarkerElement({
            map: map,
            position: userLocation,
            content: userPin.element,
            title: 'You are here'
          });
          
          console.log('✅ User location marker added to 2D map');
        } catch (error) {
          console.error('❌ Error adding user location to 2D map:', error);
        }
      }

      // Add listing markers
      listings.forEach((listing, index) => {
        try {
          const coordinates = listing.address?.location?.coordinates;
          if (!coordinates || coordinates.length < 2) return;

          const lngCoord = coordinates[0];
          const latCoord = coordinates[1];
          
          const lng = getNumber(lngCoord);
          const lat = getNumber(latCoord);

          // Get display value based on mode
          let displayValue: string;
          let pinColor: string;
          
          // Check if this is the selected listing
          const isSelected = selectedListingId === listing._id;
          
          // Always calculate the price for display
          const basePrice = getNumber(listing.price);
          displayValue = `$${Math.round(basePrice)}`;
          
          // Set color based on selection
          if (isSelected) {
            pinColor = "#FF0000"; // Red for selected listing
          } else if (markerMode === 'price') {
            pinColor = "#4285F4"; // Blue for price
          } else {
            const rating = getReviewRating(listing);
            displayValue = rating > 0 ? `${rating.toFixed(0)}` : "0";
            pinColor = "#FF6B35"; // Orange for rating
          }

          // Create pin element with dynamic content
          const pin = new PinElement({
            background: pinColor,
            borderColor: isSelected ? "#CC0000" : (markerMode === 'price' ? "#1967D2" : "#CC4A2C"),
            glyphColor: "white",
            glyph: displayValue, // Always show the price/rating value
            scale: isSelected ? 1.5 : 1, // Make selected marker bigger
          });

          // Create marker element
          const markerElement = new AdvancedMarkerElement({
            map: map,
            position: { lat, lng },
            content: pin.element,
            title: listing.name || 'Property'
          });

          // Append the pin to the marker
          markerElement.append(pin);
          
          // Add click listener
          markerElement.addEventListener('gmp-click', () => {
            console.log(`Clicked on listing: ${listing.name}`);
          });

          // Add to map
          map.addOverlay(markerElement);
        } catch (error) {
          console.error(`Error creating 2D marker for listing ${index}:`, error);
        }
      });

      console.log(`✅ Added ${listings.length} listing markers to 2D map`);
    };

    const addMarkersToMap = async (mapElement: HTMLElement, listingsData: Listing[]) => {
      if (!mapElement) return;

      console.log(`Adding ${listingsData.length} listing markers + user location to map`);
      console.log('🔍 DEBUG: userLocation value:', userLocation);

      // Import required libraries
      const maps3dLib = await window.google.maps.importLibrary("maps3d");
      const markerLib = await window.google.maps.importLibrary("marker");
      const { Marker3DElement } = maps3dLib as any;
      const { PinElement } = markerLib as any;

      // Remove existing markers safely
      const existingMarkers = mapElement.querySelectorAll('gmp-marker-3d');
      existingMarkers.forEach(marker => {
        if (marker.parentNode === mapElement) {
          mapElement.removeChild(marker);
        }
      });

      // ADD USER LOCATION MARKER FIRST (if available)
      if (userLocation) {
        try {
          console.log('📍 Adding "You are here" marker at:', userLocation);
          
          // Force the map to center on user location
          mapElement.setAttribute('center', `${userLocation.lat}, ${userLocation.lng}, 300`);
          
          // Create special pin for user location
          const userPin = new PinElement({
            background: "#10B981", // Green color for user location
            borderColor: "#059669",
            glyphColor: "white",
            glyph: "📍", // User location emoji
            scale: 2.0 // Make it much larger
          });

          // Create user location marker with higher altitude
          const userMarker = new Marker3DElement({
            position: { lat: userLocation.lat, lng: userLocation.lng, altitude: 200 }, 
            altitudeMode: 'RELATIVE_TO_GROUND',
            title: 'You are here - Current Location'
          });

          // Append the pin to the marker
          userMarker.append(userPin);
          
          // Add to map
          mapElement.appendChild(userMarker);
          
          console.log('✅ User location marker added successfully at:', userLocation);
        } catch (error) {
          console.error('❌ Error creating user location marker:', error);
        }
      } else {
        console.log('❌ No user location available to add marker - userLocation is:', userLocation);
      }

      // Add listing markers (existing code)
      listingsData.forEach((listing, index) => {
        try {
          // Extract coordinates
          const coordinates = listing.address?.location?.coordinates;
          if (!coordinates || coordinates.length < 2) {
            console.warn(`No coordinates found for listing ${index}`);
            return;
          }

          const lngCoord = coordinates[0];
          const latCoord = coordinates[1];
          
          const lng = getNumber(lngCoord);
          const lat = getNumber(latCoord);

          // Get display value based on mode
          let displayValue: string;
          let pinColor: string;
          
          // Check if this is the selected listing
          const isSelected = selectedListingId === listing._id;
          
          // Always calculate the price for display
          const basePrice = getNumber(listing.price);
          displayValue = `$${Math.round(basePrice)}`;
          
          // Set color based on selection
          if (isSelected) {
            pinColor = "#FF0000"; // Red for selected listing
          } else if (markerMode === 'price') {
            pinColor = "#4285F4"; // Blue for price
          } else {
            const rating = getReviewRating(listing);
            displayValue = rating > 0 ? `${rating.toFixed(0)}` : "0";
            pinColor = "#FF6B35"; // Orange for rating
          }

          // Create pin element with dynamic content
          const pin = new PinElement({
            background: pinColor,
            borderColor: isSelected ? "#CC0000" : (markerMode === 'price' ? "#1967D2" : "#CC4A2C"),
            glyphColor: "white",
            glyph: displayValue, // Always show the price/rating value
            scale: isSelected ? 1.5 : 1, // Make selected marker bigger
          });

                       // Create marker element
             const markerElement = new Marker3DElement({
               position: { lat: lat, lng: lng, altitude: isSelected ? 100 : 50 }, // Selected marker higher
               altitudeMode: 'RELATIVE_TO_GROUND',
               title: listing.name || 'Property'
             });

          // Append the pin to the marker
          markerElement.append(pin);
          
          // Add click listener
          markerElement.addEventListener('gmp-click', () => {
            console.log(`Clicked on listing: ${listing.name}`);
          });

          // Add to map
          mapElement.appendChild(markerElement);
        } catch (error) {
          console.error(`Error creating marker for listing ${index}:`, error);
        }
      });

      const totalMarkers = listingsData.length + (userLocation ? 1 : 0);
      console.log(`✅ Successfully added ${totalMarkers} markers (${listingsData.length} listings + ${userLocation ? 1 : 0} user location)`);
    };

    // Initialize map
    initializeMap();

    // Cleanup function
    return () => {
      isMounted = false;
      isInitializingRef.current = false;
      
      // Clean up map instance
      if (mapInstanceRef.current && mapContainerRef.current) {
        try {
          if (mapInstanceRef.current.parentNode === mapContainerRef.current) {
            mapContainerRef.current.removeChild(mapInstanceRef.current);
          }
        } catch (error) {
          console.log('Map cleanup error:', error);
        }
        mapInstanceRef.current = null;
      }
    };
  }, []); // Empty dependency array - only run once

  // Update markers when listings, marker mode, OR userLocation change
  useEffect(() => {
    const updateMarkers = async () => {
      // Only add markers if the map is initialized
      if (!mapInstanceRef.current) {
        console.log('⏳ Map not ready yet, waiting...');
        return;
      }

      // For 3D maps, wait until they're fully loaded
        const mapElement = mapInstanceRef.current;
      if (mapElement.tagName === 'GMP-MAP-3D') {
        // Check if 3D map is ready by testing if we can import libraries
        try {
          await window.google.maps.importLibrary("maps3d");
          await window.google.maps.importLibrary("marker");
        } catch {
          console.log('⏳ 3D Map libraries not ready yet, retrying in 1 second...');
          setTimeout(updateMarkers, 1000);
          return;
        }
      }

      console.log('🔄 Updating markers due to dependency change');
      console.log('🔍 Current userLocation:', userLocation);
      console.log('🔍 Listings count:', listings.length);
      
      // Check if this is a 3D map or 2D map
      if (mapElement.tagName === 'GMP-MAP-3D') {
        // Handle 3D map markers
        try {
        const maps3dLib = await window.google.maps.importLibrary("maps3d");
        const markerLib = await window.google.maps.importLibrary("marker");
        const { Marker3DElement } = maps3dLib as any;
        const { PinElement } = markerLib as any;
        
        // Remove existing markers
        const existingMarkers = mapElement.querySelectorAll('gmp-marker-3d');
        existingMarkers.forEach(marker => {
          if (marker.parentNode === mapElement) {
            mapElement.removeChild(marker);
          }
        });

          // Add user location marker first (if available)
          if (userLocation) {
            try {
              console.log('📍 UPDATING: Adding user location marker at:', userLocation);
              
              // DON'T center on user location - let the center prop control the map center
              // Only center on user location if there are no listings (search results)
              if (listings.length === 0) {
                console.log('🎯 No listings found, centering on user location');
                mapElement.setAttribute('center', `${userLocation.lat}, ${userLocation.lng}, 300`);
              } else {
                console.log('🎯 Listings found, keeping search results center');
              }
              
              const userPin = new PinElement({
                background: "#10B981", // Green color for user location
                borderColor: "#059669",
                glyphColor: "white",
                glyph: "📍",
                scale: 2.5 // Even larger scale
              });

              const userMarker = new Marker3DElement({
                position: { lat: userLocation.lat, lng: userLocation.lng, altitude: 250 },
                altitudeMode: 'RELATIVE_TO_GROUND',
                title: 'You are here - Current Location'
              });

              userMarker.append(userPin);
              mapElement.appendChild(userMarker);
              
              console.log('✅ User location marker added successfully at scale 2.5');
            } catch (error) {
              console.error('❌ Error updating user location marker:', error);
            }
          } else {
            console.log('⚠️ No userLocation available during 3D map update');
          }

          // Add listing markers
        listings.forEach((listing, index) => {
          try {
            const coordinates = listing.address?.location?.coordinates;
            if (!coordinates || coordinates.length < 2) return;

            const lngCoord = coordinates[0];
            const latCoord = coordinates[1];
            
              const lng = getNumber(lngCoord);
              const lat = getNumber(latCoord);

              // Get display value based on mode
              let displayValue: string;
              let pinColor: string;
              
              // Check if this is the selected listing
              const isSelected = selectedListingId === listing._id;
              
              // Always calculate the price for display
              const basePrice = getNumber(listing.price);
              displayValue = `$${Math.round(basePrice)}`;
              
              // Set color based on selection
              if (isSelected) {
                pinColor = "#FF0000"; // Red for selected listing
              } else if (markerMode === 'price') {
                pinColor = "#4285F4"; // Blue for price
              } else {
                const rating = getReviewRating(listing);
                displayValue = rating > 0 ? `${rating.toFixed(0)}` : "0";
                pinColor = "#FF6B35"; // Orange for rating
              }

              // Create pin element with dynamic content
            const pin = new PinElement({
                background: pinColor,
                borderColor: isSelected ? "#CC0000" : (markerMode === 'price' ? "#1967D2" : "#CC4A2C"),
                glyphColor: "white",
                glyph: displayValue, // Always show the price/rating value
                scale: isSelected ? 1.5 : 1, // Make selected marker bigger
            });

            // Create marker element
            const markerElement = new Marker3DElement({
              position: { lat: lat, lng: lng, altitude: isSelected ? 100 : 50 }, // Selected marker higher
              altitudeMode: 'RELATIVE_TO_GROUND',
              title: listing.name || 'Property'
            });

            // Append the pin to the marker
            markerElement.append(pin);
            
            markerElement.addEventListener('gmp-click', () => {
              console.log(`Clicked on listing: ${listing.name}`);
            });

            mapElement.appendChild(markerElement);
          } catch (error) {
            console.error(`Error creating marker for listing ${index}:`, error);
          }
        });

        } catch (error) {
          console.error('❌ Error updating 3D map markers:', error);
        }
      } else {
        // Handle 2D map markers (if fallback was used)
        console.log('🗺️ Updating 2D map markers...');
        // Add 2D map marker logic here if needed
      }

      const totalMarkers = listings.length + (userLocation ? 1 : 0);
      console.log(`✅ Updated map with ${totalMarkers} markers (${userLocation ? '1 user + ' : ''}${listings.length} listings)`);
    };

    // Add a small delay to ensure map is fully loaded
    const timer = setTimeout(updateMarkers, 500);
    return () => clearTimeout(timer);
    
  }, [listings, markerMode, userLocation, selectedListingId]); // This will trigger when userLocation becomes available



  // Update map center and zoom when center or zoom changes
  useEffect(() => {
    if (mapInstanceRef.current) {
      // For 3D maps, we need to adjust the range based on zoom level
      // Higher zoom = lower range (closer view) - now supports zoom 20+ for street level
      const range = Math.max(200, 3500 - (zoom * 170)); // zoom 20 = ~200 range, zoom 18 = ~440 range, zoom 10 = ~1800 range
      
      // Adjust tilt based on zoom level - more top-down view for close zoom
      const tilt = zoom >= 18 ? 30 : zoom >= 15 ? 45 : 67.5; // Close zoom = 30°, medium = 45°, far = 67.5°
      
      mapInstanceRef.current.setAttribute('center', `${center.lat}, ${center.lng}, 200`);
      mapInstanceRef.current.setAttribute('range', range.toString());
      mapInstanceRef.current.setAttribute('tilt', tilt.toString());
      
      console.log(`🗺️ Map updated - Center: ${center.lat}, ${center.lng} | Zoom: ${zoom} | Range: ${range} | Tilt: ${tilt}°`);
    }
  }, [center, zoom]);

  const markerCount = mapInstanceRef.current 
    ? mapInstanceRef.current.querySelectorAll('gmp-marker-3d').length 
    : 0;

  return (
    <div className="relative bg-gray-100 rounded-lg overflow-hidden shadow-md">
      {/* Marker mode toggle */}
      <div className="absolute top-4 left-4 z-10 bg-white rounded-lg p-2 shadow-lg">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">Show:</span>
          <button
            onClick={() => setMarkerMode('price')}
            className={`flex items-center gap-1 px-3 py-1 rounded text-sm font-medium transition-colors ${
              markerMode === 'price' 
                ? 'bg-blue-500 text-white' 
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            Price
          </button>
          <button
            onClick={() => setMarkerMode('rating')}
            className={`flex items-center gap-1 px-3 py-1 rounded text-sm font-medium transition-colors ${
              markerMode === 'rating' 
                ? 'bg-orange-500 text-white' 
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Star className="w-4 h-4" />
            Rating
          </button>
        </div>
      </div>

      {/* Listings counter */}
      <div className="absolute top-4 right-4 z-10 bg-black text-white px-3 py-2 rounded-lg text-sm font-mono">
        <div className="flex items-center gap-2">
          <span className="text-blue-400">📍</span> Listings: {listings.length}
        </div>
      </div>

      {/* Map container */}
      <div 
        ref={mapContainerRef}
        className="w-full h-96"
        style={{ minHeight: '400px' }}
      >

        
        {mapInstanceRef.current && listings.length === 0 && !userLocation && (
          <div className="absolute inset-0 flex items-center justify-center z-20 bg-white bg-opacity-90">
            <div className="text-center">
              <div className="text-gray-400 text-4xl mb-4">🗺️</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Ready to explore</h3>
              <p className="text-gray-600 text-sm">
                Start a search to see listings on the 3D map
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer info */}
      <div className="absolute bottom-4 left-4 z-10 bg-white rounded-lg p-2 shadow-lg text-xs text-gray-600">
        Google Maps 3D • TravanaSpot
      </div>
    </div>
  );
};

export default MapView;