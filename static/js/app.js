const API_BASE_URL = 'http://localhost:5000/api';

let currentSearchData = null;
let allOffers = [];
let exchangeRates = {
    USD: 1,
    EUR: 0.92,
    GBP: 0.79,
    JPY: 149.50,
    AUD: 1.53,
    CAD: 1.36,
    CHF: 0.88,
    CNY: 7.24,
    INR: 83.12
};
let selectedCurrency = 'USD';
let favorites = JSON.parse(localStorage.getItem('flightFavorites') || '[]');

// LocalStorage utilities
function saveToLocalStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.error('Failed to save to localStorage:', e);
    }
}

function getFromLocalStorage(key, defaultValue = null) {
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
    } catch (e) {
        console.error('Failed to read from localStorage:', e);
        return defaultValue;
    }
}

// Favorites management
function toggleFavorite(offer) {
    const offerId = `${offer.price}-${offer.itineraries[0].segments[0].departure.iataCode}-${offer.itineraries[0].segments[offer.itineraries[0].segments.length-1].arrival.iataCode}`;
    const index = favorites.findIndex(f => f.id === offerId);
    
    if (index > -1) {
        favorites.splice(index, 1);
        showNotification('Removed from favorites', 'success');
    } else {
        favorites.push({ id: offerId, offer: offer, savedAt: new Date().toISOString() });
        showNotification('Added to favorites', 'success');
    }
    
    saveToLocalStorage('flightFavorites', favorites);
    displayOffers(allOffers);
}

function isFavorite(offer) {
    const offerId = `${offer.price}-${offer.itineraries[0].segments[0].departure.iataCode}-${offer.itineraries[0].segments[offer.itineraries[0].segments.length-1].arrival.iataCode}`;
    return favorites.some(f => f.id === offerId);
}

// Utility functions
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => notification.remove(), 4000);
}

function showLoading(show = true) {
    document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
}

function formatDateTime(dateTimeStr) {
    if (!dateTimeStr || dateTimeStr === 'N/A') return { time: 'N/A', date: 'N/A' };
    const date = new Date(dateTimeStr);
    return {
        time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    };
}

function convertPrice(priceUSD, toCurrency) {
    const rate = exchangeRates[toCurrency] || 1;
    return (priceUSD * rate).toFixed(2);
}

function getCurrencySymbol(currency) {
    const symbols = {
        USD: '$',
        EUR: '€',
        GBP: '£',
        JPY: '¥',
        AUD: 'A$',
        CAD: 'C$',
        CHF: 'Fr',
        CNY: '¥',
        INR: '₹'
    };
    return symbols[currency] || currency;
}

function smoothScrollTo(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// Copy to clipboard
function copyFlightDetails(offer) {
    const firstSeg = offer.itineraries[0].segments[0];
    const lastSeg = offer.itineraries[0].segments[offer.itineraries[0].segments.length - 1];
    const text = `Flight: ${firstSeg.departure.iataCode} → ${lastSeg.arrival.iataCode}\nPrice: ${getCurrencySymbol(selectedCurrency)}${convertPrice(offer.price, selectedCurrency)}\nDeparture: ${firstSeg.departure.at}\nArrival: ${lastSeg.arrival.at}\nStops: ${offer.itineraries[0].stops}`;
    
    navigator.clipboard.writeText(text).then(() => {
        showNotification('Flight details copied!', 'success');
    }).catch(() => {
        showNotification('Failed to copy', 'error');
    });
}

// Share flight
function shareFlight(offer) {
    const firstSeg = offer.itineraries[0].segments[0];
    const lastSeg = offer.itineraries[0].segments[offer.itineraries[0].segments.length - 1];
    const text = `Check out this flight: ${firstSeg.departure.iataCode} → ${lastSeg.arrival.iataCode} for ${getCurrencySymbol(selectedCurrency)}${convertPrice(offer.price, selectedCurrency)}`;
    
    if (navigator.share) {
        navigator.share({
            title: 'Flight Deal',
            text: text,
            url: window.location.href
        }).catch(() => {});
    } else {
        copyFlightDetails(offer);
    }
}

// Display offers with sorting/filtering
function displayOffers(offers) {
    const sortBy = document.getElementById('sortBy').value;
    const filterStops = document.getElementById('filterStops').value;
    
    // Filter
    let filteredOffers = offers;
    if (filterStops !== 'all') {
        const maxStops = parseInt(filterStops);
        filteredOffers = offers.filter(offer => {
            return offer.itineraries && offer.itineraries.some(itin => itin.stops <= maxStops);
        });
    }
    
    // Sort
    filteredOffers.sort((a, b) => {
        if (sortBy === 'price') return a.price - b.price;
        if (sortBy === 'duration') {
            const aDur = a.itineraries?.[0]?.duration || 'ZZZ';
            const bDur = b.itineraries?.[0]?.duration || 'ZZZ';
            return aDur.localeCompare(bDur);
        }
        if (sortBy === 'stops') {
            const aStops = a.itineraries?.[0]?.stops || 999;
            const bStops = b.itineraries?.[0]?.stops || 999;
            return aStops - bStops;
        }
        return 0;
    });
    
    // Find min/max prices for badges
    const prices = filteredOffers.map(o => o.price);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    
    const searchResults = document.getElementById('searchResults');
    
    searchResults.innerHTML = `
        <h3>Found ${filteredOffers.length} Flight Options</h3>
        <p style="color: #999; margin-bottom: 20px;">
            ${currentSearchData.origin} → ${currentSearchData.destination} | 
            ${new Date(currentSearchData.departure_date).toLocaleDateString()}
        </p>
        ${filteredOffers.map((offer, index) => renderFlightOffer(offer, index, offer.price === minPrice ? 'cheapest' : null)).join('')}
    `;
    
    // Smooth scroll to results
    setTimeout(() => smoothScrollTo('searchResults'), 100);
    
    // Add click handlers for expandable cards
    document.querySelectorAll('.offer-summary').forEach((summary, idx) => {
        summary.addEventListener('click', () => {
            const card = summary.closest('.offer-card');
            const details = card.querySelector('.offer-details');
            const isExpanded = card.classList.contains('expanded');
            
            // Collapse all other cards
            document.querySelectorAll('.offer-card').forEach(c => {
                c.classList.remove('expanded');
                c.querySelector('.offer-details').style.display = 'none';
            });
            
            // Toggle current card
            if (!isExpanded) {
                card.classList.add('expanded');
                details.style.display = 'block';
            }
        });
    });
}

// Render flight offer
function renderFlightOffer(offer, index, badge = null) {
    const itin = offer.itineraries?.[0];
    if (!itin) return '<p>No itinerary details available</p>';
    
    const departure = formatDateTime(itin.departure.time);
    const arrival = formatDateTime(itin.arrival.time);
    const convertedPrice = convertPrice(offer.price, selectedCurrency);
    const currencySymbol = getCurrencySymbol(selectedCurrency);
    const isFav = isFavorite(offer);
    
    return `
        <div class="offer-card">
            <div class="offer-summary">
                <div class="offer-summary-left">
                    ${badge === 'cheapest' ? '<div class="offer-badge">🏆 Best Price</div>' : ''}
                    <div class="offer-route">
                        <span class="route-code">${itin.departure.airport}</span>
                        <span class="route-arrow">→</span>
                        <span class="route-code">${itin.arrival.airport}</span>
                    </div>
                    <div class="offer-time">
                        ${departure.time} - ${arrival.time}
                    </div>
                </div>
                <div class="offer-summary-right">
                    <div class="offer-price">${currencySymbol}${convertedPrice}</div>
                    <div class="offer-meta">
                        ${itin.duration} · ${itin.stops === 0 ? 'Direct' : `${itin.stops} stop(s)`}
                        <button class="icon-btn favorite-btn" onclick="event.stopPropagation(); toggleFavorite(allOffers[${index}])" title="${isFav ? 'Remove from favorites' : 'Add to favorites'}">
                            ${isFav ? '★' : '☆'}
                        </button>
                        <button class="icon-btn copy-btn" onclick="event.stopPropagation(); copyFlightDetails(allOffers[${index}])" title="Copy flight details">
                            📋
                        </button>
                        <button class="icon-btn share-btn" onclick="event.stopPropagation(); shareFlight(allOffers[${index}])" title="Share flight">
                            🔗
                        </button>
                        <span class="expand-icon">▼</span>
                    </div>
                </div>
            </div>
            
            <div class="offer-details" style="display: none;">
                ${offer.itineraries && offer.itineraries.length > 0 ? 
                    offer.itineraries.map((it, idx) => renderItinerary(it, idx, offer.itineraries.length)).join('') 
                    : '<p>No itinerary details available</p>'
                }
                
                <div class="flight-info-grid">
                    <div class="info-item">
                        <div class="info-label">Airlines</div>
                        <div class="info-value">
                            ${offer.airlines.map(code => `<span class="airline-badge">${code}</span>`).join(' ')}
                        </div>
                    </div>
                    
                    ${offer.numberOfBookableSeats ? `
                    <div class="info-item">
                        <div class="info-label">Available Seats</div>
                        <div class="info-value">${offer.numberOfBookableSeats}</div>
                    </div>
                    ` : ''}
                </div>
            </div>
        </div>
    `;
}

// Render itinerary
function renderItinerary(itinerary, index, total) {
    const departure = formatDateTime(itinerary.departure.time);
    const arrival = formatDateTime(itinerary.arrival.time);
    const isMultiCity = total > 1;
    
    return `
        <div class="flight-details">
            ${isMultiCity ? `<h4>${index === 0 ? 'Outbound' : 'Return'}</h4>` : ''}
            
            <div class="flight-route">
                <div class="route-point">
                    <div class="route-time">${departure.time}</div>
                    <div class="route-airport">${itinerary.departure.airport}</div>
                    <div class="route-date">${departure.date}</div>
                </div>
                
                <div class="route-arrow">
                    <div class="arrow-line">→</div>
                    <div class="flight-duration">${itinerary.duration}</div>
                    <div class="stops-info">
                        ${itinerary.stops === 0 ? 
                            '<span class="direct-badge">Direct</span>' : 
                            `<span class="stop-badge">${itinerary.stops} Stop${itinerary.stops > 1 ? 's' : ''}</span>`
                        }
                    </div>
                </div>
                
                <div class="route-point">
                    <div class="route-time">${arrival.time}</div>
                    <div class="route-airport">${itinerary.arrival.airport}</div>
                    <div class="route-date">${arrival.date}</div>
                </div>
            </div>
            
            ${itinerary.stops > 0 && itinerary.segments ? renderLayoverDetails(itinerary.segments) : ''}
        </div>
    `;
}

// Render layover details
function renderLayoverDetails(segments) {
    if (!segments || segments.length <= 1) return '';
    
    return `
        <div class="layover-details">
            <h4>Connection Details</h4>
            ${segments.map((segment, idx) => {
                const dep = formatDateTime(segment.departure.time);
                const arr = formatDateTime(segment.arrival.time);
                
                return `
                    <div class="segment">
                        <div class="segment-number">${idx + 1}</div>
                        <div class="segment-details">
                            <strong>${segment.carrier} ${segment.flightNumber}</strong> | 
                            ${segment.departure.airport} (${dep.time}) → 
                            ${segment.arrival.airport} (${arr.time}) | 
                            ${segment.duration}
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// Search flights function
async function searchFlights(data = null) {
    if (!data) {
        data = {
            origin: document.getElementById('searchOrigin').value.toUpperCase(),
            destination: document.getElementById('searchDestination').value.toUpperCase(),
            departure_date: document.getElementById('searchDate').value,
            adults: parseInt(document.getElementById('searchAdults').value)
        };
    }
    
    currentSearchData = data;
    const searchResults = document.getElementById('searchResults');
    
    // Save form data to localStorage
    saveToLocalStorage('lastSearch', data);
    
    showLoading(true);
    
    try {
        const response = await fetch(`${API_BASE_URL}/search-flights`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        if (result.error) {
            showLoading(false);
            searchResults.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">❌</div>
                    <p>${result.error}</p>
                    <p style="font-size: 14px; margin-top: 10px;">
                        Make sure you're using valid 3-letter airport codes.<br>
                        Example: JFK, LAX, LHR, CDG, DXB
                    </p>
                    <button class="retry-btn" onclick="searchFlights(currentSearchData)">Try Again</button>
                </div>
            `;
            showNotification(result.error, 'error');
            document.getElementById('sortFilterOptions').style.display = 'none';
            return;
        }
        
        if (result.success && result.offers) {
            allOffers = result.offers;
        }
        
        showLoading(false);
        
        if (allOffers.length === 0) {
            searchResults.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🔍</div>
                    <p>No flights found for this route and date.</p>
                    <p style="font-size: 14px; margin-top: 10px;">
                        Try a different date or check the airport codes.
                    </p>
                </div>
            `;
            document.getElementById('sortFilterOptions').style.display = 'none';
        } else {
            document.getElementById('sortFilterOptions').style.display = 'flex';
            displayOffers(allOffers);
            showNotification(`Found ${allOffers.length} flight options!`);
        }
    } catch (error) {
        showLoading(false);
        console.error('Error:', error);
        searchResults.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⚠️</div>
                <p>Network error. Please check your connection and try again.</p>
                <button class="retry-btn" onclick="searchFlights(currentSearchData)">Retry</button>
            </div>
        `;
        showNotification('Error searching for flights', 'error');
        document.getElementById('sortFilterOptions').style.display = 'none';
    }
}

// Search form handler
document.getElementById('searchFlightsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await searchFlights();
});

// Sort/Filter handlers
document.getElementById('sortBy').addEventListener('change', (e) => {
    saveToLocalStorage('preferredSort', e.target.value);
    if (allOffers.length > 0) displayOffers(allOffers);
});

document.getElementById('filterStops').addEventListener('change', (e) => {
    saveToLocalStorage('preferredFilter', e.target.value);
    if (allOffers.length > 0) displayOffers(allOffers);
});

document.getElementById('currencySelect').addEventListener('change', (e) => {
    selectedCurrency = e.target.value;
    saveToLocalStorage('preferredCurrency', e.target.value);
    if (allOffers.length > 0) displayOffers(allOffers);
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Set minimum and default dates
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('searchDate').min = today;
    
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    document.getElementById('searchDate').value = futureDate.toISOString().split('T')[0];
    
    // Restore saved preferences
    const savedSort = getFromLocalStorage('preferredSort');
    const savedFilter = getFromLocalStorage('preferredFilter');
    const savedCurrency = getFromLocalStorage('preferredCurrency');
    const lastSearch = getFromLocalStorage('lastSearch');
    
    if (savedSort) document.getElementById('sortBy').value = savedSort;
    if (savedFilter) document.getElementById('filterStops').value = savedFilter;
    if (savedCurrency) {
        selectedCurrency = savedCurrency;
        document.getElementById('currencySelect').value = savedCurrency;
    }
    
    // Restore last search values
    if (lastSearch) {
        if (lastSearch.origin) document.getElementById('searchOrigin').value = lastSearch.origin;
        if (lastSearch.destination) document.getElementById('searchDestination').value = lastSearch.destination;
        if (lastSearch.departure_date) document.getElementById('searchDate').value = lastSearch.departure_date;
        if (lastSearch.adults) document.getElementById('searchAdults').value = lastSearch.adults;
    }
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // ESC to close expanded cards
        if (e.key === 'Escape') {
            document.querySelectorAll('.offer-card.expanded').forEach(card => {
                card.classList.remove('expanded');
                const details = card.querySelector('.offer-details');
                if (details) details.style.display = 'none';
            });
        }
        
        // Ctrl/Cmd + K to focus search
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            document.getElementById('searchOrigin').focus();
        }
    });
    
    // Auto-uppercase airport codes as user types
    ['searchOrigin', 'searchDestination'].forEach(id => {
        document.getElementById(id).addEventListener('input', (e) => {
            e.target.value = e.target.value.toUpperCase();
        });
    });
});

// Swap origin and destination
function swapAirports() {
    const origin = document.getElementById('searchOrigin');
    const destination = document.getElementById('searchDestination');
    const temp = origin.value;
    origin.value = destination.value;
    destination.value = temp;
    
    // Add animation feedback
    origin.style.transform = 'scale(1.05)';
    destination.style.transform = 'scale(1.05)';
    setTimeout(() => {
        origin.style.transform = 'scale(1)';
        destination.style.transform = 'scale(1)';
    }, 200);
}

// Clear form
function clearForm() {
    document.getElementById('searchOrigin').value = '';
    document.getElementById('searchDestination').value = '';
    document.getElementById('searchAdults').value = '1';
    
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    document.getElementById('searchDate').value = futureDate.toISOString().split('T')[0];
    
    document.getElementById('searchOrigin').focus();
}

// Swap origin and destination
function swapAirports() {
    const origin = document.getElementById('searchOrigin');
    const destination = document.getElementById('searchDestination');
    const temp = origin.value;
    origin.value = destination.value;
    destination.value = temp;
}
