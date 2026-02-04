from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
from apscheduler.schedulers.background import BackgroundScheduler
from datetime import datetime, timedelta
import sqlite3
import json
import requests
import os
from functools import lru_cache

app = Flask(__name__)
CORS(app)

DATABASE = 'flight_prices.db'

AMADEUS_API_KEY = os.environ.get('AMADEUS_API_KEY', 'UC8e351YCqoYUXoOV4Ax3ACX7970EuQp')
AMADEUS_API_SECRET = os.environ.get('AMADEUS_API_SECRET', 'CxfJiLrD7nNyxFtD')
AMADEUS_TOKEN = None
AMADEUS_TOKEN_EXPIRY = None

def get_db_connection():
    """Create database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def format_duration(duration_str):
    """Convert PT16H30M format to readable format"""
    if not duration_str or duration_str == 'N/A':
        return 'N/A'
    
    try:
        # Remove PT prefix
        duration_str = duration_str.replace('PT', '')
        
        hours = 0
        minutes = 0
        
        # Extract hours
        if 'H' in duration_str:
            hours = int(duration_str.split('H')[0])
            duration_str = duration_str.split('H')[1]
        
        # Extract minutes
        if 'M' in duration_str:
            minutes = int(duration_str.replace('M', ''))
        
        if hours > 0 and minutes > 0:
            return f"{hours}h {minutes}m"
        elif hours > 0:
            return f"{hours}h"
        elif minutes > 0:
            return f"{minutes}m"
        else:
            return 'N/A'
    except:
        return duration_str

def get_amadeus_token():
    """Get or refresh Amadeus API access token"""
    global AMADEUS_TOKEN, AMADEUS_TOKEN_EXPIRY
    
    if not AMADEUS_API_KEY or not AMADEUS_API_SECRET:
        return None
    
    # Check if token is still valid
    if AMADEUS_TOKEN and AMADEUS_TOKEN_EXPIRY and datetime.now() < AMADEUS_TOKEN_EXPIRY:
        return AMADEUS_TOKEN
    
    # Get new token
    try:
        url = 'https://test.api.amadeus.com/v1/security/oauth2/token'
        headers = {'Content-Type': 'application/x-www-form-urlencoded'}
        data = {
            'grant_type': 'client_credentials',
            'client_id': AMADEUS_API_KEY,
            'client_secret': AMADEUS_API_SECRET
        }
        
        response = requests.post(url, headers=headers, data=data)
        
        if response.status_code == 200:
            result = response.json()
            AMADEUS_TOKEN = result['access_token']
            # Token expires in seconds, set expiry time
            AMADEUS_TOKEN_EXPIRY = datetime.now() + timedelta(seconds=result['expires_in'] - 60)
            return AMADEUS_TOKEN
        else:
            print(f"Error getting Amadeus token: {response.status_code} - {response.text}")
            return None
    except Exception as e:
        print(f"Exception getting Amadeus token: {e}")
        return None

def search_flight_offers(origin, destination, departure_date, adults=1):
    """Search for flight offers using Amadeus API"""
    token = get_amadeus_token()
    
    if not token:
        return {'error': 'API credentials not configured. Set AMADEUS_API_KEY and AMADEUS_API_SECRET environment variables.'}
    
    try:
        url = 'https://test.api.amadeus.com/v2/shopping/flight-offers'
        headers = {'Authorization': f'Bearer {token}'}
        params = {
            'originLocationCode': origin,
            'destinationLocationCode': destination,
            'departureDate': departure_date,
            'adults': adults,
            'currencyCode': 'USD',
            'max': 10
        }
        
        response = requests.get(url, headers=headers, params=params)
        
        if response.status_code == 200:
            data = response.json()
            offers = []
            
            for offer in data.get('data', []):
                price = float(offer['price']['total'])
                currency = offer['price']['currency']
                
                # Process itineraries (outbound flights)
                itineraries_details = []
                airlines = set()
                
                for itinerary in offer.get('itineraries', []):
                    segments = itinerary.get('segments', [])
                    
                    if segments:
                        # Get first and last segment for departure/arrival info
                        first_segment = segments[0]
                        last_segment = segments[-1]
                        
                        # Extract airline info
                        for segment in segments:
                            airlines.add(segment.get('carrierCode', 'Unknown'))
                        
                        # Calculate total duration (in format PT16H30M)
                        duration = itinerary.get('duration', 'N/A')
                        duration_formatted = format_duration(duration)
                        
                        # Number of stops
                        num_stops = len(segments) - 1
                        
                        # Departure and arrival info
                        departure_airport = first_segment.get('departure', {}).get('iataCode', 'N/A')
                        departure_time = first_segment.get('departure', {}).get('at', 'N/A')
                        arrival_airport = last_segment.get('arrival', {}).get('iataCode', 'N/A')
                        arrival_time = last_segment.get('arrival', {}).get('at', 'N/A')
                        
                        # Segment details (for layovers)
                        segment_details = []
                        for seg in segments:
                            segment_details.append({
                                'departure': {
                                    'airport': seg.get('departure', {}).get('iataCode', 'N/A'),
                                    'time': seg.get('departure', {}).get('at', 'N/A')
                                },
                                'arrival': {
                                    'airport': seg.get('arrival', {}).get('iataCode', 'N/A'),
                                    'time': seg.get('arrival', {}).get('at', 'N/A')
                                },
                                'carrier': seg.get('carrierCode', 'N/A'),
                                'flightNumber': seg.get('number', 'N/A'),
                                'duration': format_duration(seg.get('duration', 'N/A'))
                            })
                        
                        itineraries_details.append({
                            'duration': duration_formatted,
                            'stops': num_stops,
                            'departure': {
                                'airport': departure_airport,
                                'time': departure_time
                            },
                            'arrival': {
                                'airport': arrival_airport,
                                'time': arrival_time
                            },
                            'segments': segment_details
                        })
                
                offers.append({
                    'price': price,
                    'currency': currency,
                    'airlines': list(airlines),
                    'itineraries': itineraries_details,
                    'numberOfBookableSeats': offer.get('numberOfBookableSeats', 0),
                    'validatingAirlineCodes': offer.get('validatingAirlineCodes', [])
                })
            
            return {'success': True, 'offers': offers}
        else:
            return {'error': f'API Error: {response.status_code} - {response.text}'}
    
    except Exception as e:
        return {'error': f'Exception: {str(e)}'}

def get_or_create_airline(airline_code):
    """Get airline from database or create if doesn't exist"""
    conn = get_db_connection()
    
    # Check if airline exists
    airline = conn.execute('SELECT * FROM airlines WHERE code = ?', (airline_code,)).fetchone()
    
    if airline:
        conn.close()
        return dict(airline)
    
    # Create new airline
    # You might want to use a mapping service for full airline names
    airline_names = {
        'AA': 'American Airlines',
        'DL': 'Delta Air Lines',
        'UA': 'United Airlines',
        'BA': 'British Airways',
        'LH': 'Lufthansa',
        'AF': 'Air France',
        'KL': 'KLM',
        'EK': 'Emirates',
        'QR': 'Qatar Airways',
        'SQ': 'Singapore Airlines'
    }
    
    airline_name = airline_names.get(airline_code, f'Airline {airline_code}')
    
    try:
        cursor = conn.execute(
            'INSERT INTO airlines (name, code) VALUES (?, ?)',
            (airline_name, airline_code)
        )
        conn.commit()
        airline_id = cursor.lastrowid
        conn.close()
        
        return {'id': airline_id, 'name': airline_name, 'code': airline_code}
    except sqlite3.IntegrityError:
        # Race condition - another thread created it
        airline = conn.execute('SELECT * FROM airlines WHERE code = ?', (airline_code,)).fetchone()
        conn.close()
        return dict(airline) if airline else None

def init_db():
    """Initialize database tables"""
    conn = get_db_connection()
    conn.execute('''
        CREATE TABLE IF NOT EXISTS destinations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            origin TEXT NOT NULL,
            destination TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.execute('''
        CREATE TABLE IF NOT EXISTS airlines (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            code TEXT NOT NULL UNIQUE
        )
    ''')
    conn.execute('''
        CREATE TABLE IF NOT EXISTS prices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            destination_id INTEGER NOT NULL,
            airline_id INTEGER NOT NULL,
            price REAL NOT NULL,
            currency TEXT DEFAULT 'USD',
            flight_date DATE NOT NULL,
            recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (destination_id) REFERENCES destinations (id),
            FOREIGN KEY (airline_id) REFERENCES airlines (id)
        )
    ''')
    conn.commit()
    conn.close()

@app.route('/')
def index():
    """Render main page"""
    return render_template('index.html')

@app.route('/api/destinations', methods=['GET', 'POST'])
def destinations():
    """Get all destinations or add a new destination"""
    conn = get_db_connection()
    
    if request.method == 'POST':
        data = request.json
        origin = data.get('origin')
        destination = data.get('destination')
        
        cursor = conn.execute(
            'INSERT INTO destinations (origin, destination) VALUES (?, ?)',
            (origin, destination)
        )
        conn.commit()
        dest_id = cursor.lastrowid
        conn.close()
        
        return jsonify({'id': dest_id, 'origin': origin, 'destination': destination}), 201
    
    destinations = conn.execute('SELECT * FROM destinations ORDER BY id DESC').fetchall()
    conn.close()
    
    return jsonify([dict(row) for row in destinations])

@app.route('/api/airlines', methods=['GET', 'POST'])
def airlines():
    """Get all airlines or add a new airline"""
    conn = get_db_connection()
    
    if request.method == 'POST':
        data = request.json
        name = data.get('name')
        code = data.get('code')
        
        try:
            cursor = conn.execute(
                'INSERT INTO airlines (name, code) VALUES (?, ?)',
                (name, code)
            )
            conn.commit()
            airline_id = cursor.lastrowid
            conn.close()
            
            return jsonify({'id': airline_id, 'name': name, 'code': code}), 201
        except sqlite3.IntegrityError:
            conn.close()
            return jsonify({'error': 'Airline already exists'}), 400
    
    airlines = conn.execute('SELECT * FROM airlines ORDER BY name').fetchall()
    conn.close()
    
    return jsonify([dict(row) for row in airlines])

@app.route('/api/prices', methods=['GET', 'POST'])
def prices():
    """Get all prices or add a new price"""
    conn = get_db_connection()
    
    if request.method == 'POST':
        data = request.json
        destination_id = data.get('destination_id')
        airline_id = data.get('airline_id')
        price = data.get('price')
        currency = data.get('currency', 'USD')
        flight_date = data.get('flight_date')
        
        cursor = conn.execute(
            'INSERT INTO prices (destination_id, airline_id, price, currency, flight_date) VALUES (?, ?, ?, ?, ?)',
            (destination_id, airline_id, price, currency, flight_date)
        )
        conn.commit()
        price_id = cursor.lastrowid
        conn.close()
        
        return jsonify({
            'id': price_id,
            'destination_id': destination_id,
            'airline_id': airline_id,
            'price': price,
            'currency': currency,
            'flight_date': flight_date
        }), 201
    
    destination_id = request.args.get('destination_id')
    
    query = '''
        SELECT p.*, a.name as airline_name, a.code as airline_code,
               d.origin, d.destination
        FROM prices p
        JOIN airlines a ON p.airline_id = a.id
        JOIN destinations d ON p.destination_id = d.id
    '''
    
    if destination_id:
        query += ' WHERE p.destination_id = ?'
        prices = conn.execute(query + ' ORDER BY p.recorded_at DESC', (destination_id,)).fetchall()
    else:
        prices = conn.execute(query + ' ORDER BY p.recorded_at DESC').fetchall()
    
    conn.close()
    
    return jsonify([dict(row) for row in prices])

@app.route('/api/prices/history/<int:destination_id>')
def price_history(destination_id):
    """Get price history for a destination grouped by airline"""
    conn = get_db_connection()
    
    prices = conn.execute('''
        SELECT p.*, a.name as airline_name, a.code as airline_code
        FROM prices p
        JOIN airlines a ON p.airline_id = a.id
        WHERE p.destination_id = ?
        ORDER BY p.recorded_at ASC
    ''', (destination_id,)).fetchall()
    
    conn.close()
    
    # Group by airline
    history = {}
    for price in prices:
        airline_name = price['airline_name']
        if airline_name not in history:
            history[airline_name] = []
        history[airline_name].append({
            'price': price['price'],
            'currency': price['currency'],
            'flight_date': price['flight_date'],
            'recorded_at': price['recorded_at']
        })
    
    return jsonify(history)

@app.route('/api/search-flights', methods=['POST'])
def search_flights():
    """Search for flight offers from online sources"""
    data = request.json
    origin = data.get('origin')
    destination = data.get('destination')
    departure_date = data.get('departure_date')
    adults = data.get('adults', 1)
    
    if not all([origin, destination, departure_date]):
        return jsonify({'error': 'Missing required parameters'}), 400
    
    result = search_flight_offers(origin, destination, departure_date, adults)
    return jsonify(result)

@app.route('/api/fetch-and-save-prices', methods=['POST'])
def fetch_and_save_prices():
    """Fetch prices from API and save to database"""
    data = request.json
    destination_id = data.get('destination_id')
    origin_code = data.get('origin_code')
    destination_code = data.get('destination_code')
    departure_date = data.get('departure_date')
    
    if not all([destination_id, origin_code, destination_code, departure_date]):
        return jsonify({'error': 'Missing required parameters'}), 400
    
    # Search for flights
    result = search_flight_offers(origin_code, destination_code, departure_date)
    
    if 'error' in result:
        return jsonify(result), 400
    
    # Save prices to database
    conn = get_db_connection()
    saved_count = 0
    
    for offer in result.get('offers', []):
        for airline_code in offer['airlines']:
            # Get or create airline
            airline = get_or_create_airline(airline_code)
            
            if airline:
                # Save price
                conn.execute(
                    'INSERT INTO prices (destination_id, airline_id, price, currency, flight_date) VALUES (?, ?, ?, ?, ?)',
                    (destination_id, airline['id'], offer['price'], offer['currency'], departure_date)
                )
                saved_count += 1
    
    conn.commit()
    conn.close()
    
    return jsonify({
        'success': True,
        'message': f'Saved {saved_count} prices from {len(result.get("offers", []))} offers'
    })

def daily_price_check():
    """Function to be called daily to check prices"""
    print(f"Running daily price check at {datetime.now()}")
    
    # Get all destinations from database
    conn = get_db_connection()
    destinations = conn.execute('SELECT * FROM destinations').fetchall()
    conn.close()
    
    if not destinations:
        print("No destinations to check")
        return
    
    # For each destination, fetch current prices
    for dest in destinations:
        # Extract airport codes from origin/destination strings
        # Assuming format like "New York (JFK)"
        import re
        
        origin_match = re.search(r'\(([A-Z]{3})\)', dest['origin'])
        dest_match = re.search(r'\(([A-Z]{3})\)', dest['destination'])
        
        if not origin_match or not dest_match:
            print(f"Could not extract airport codes from: {dest['origin']} -> {dest['destination']}")
            continue
        
        origin_code = origin_match.group(1)
        dest_code = dest_match.group(1)
        
        # Check prices for next 7 days
        for days_ahead in range(7, 14):  # Days 7-14 from now
            departure_date = (datetime.now() + timedelta(days=days_ahead)).strftime('%Y-%m-%d')
            
            print(f"Checking prices: {origin_code} -> {dest_code} on {departure_date}")
            
            result = search_flight_offers(origin_code, dest_code, departure_date)
            
            if 'error' in result:
                print(f"Error: {result['error']}")
                continue
            
            # Save prices
            conn = get_db_connection()
            for offer in result.get('offers', []):
                for airline_code in offer['airlines']:
                    airline = get_or_create_airline(airline_code)
                    
                    if airline:
                        conn.execute(
                            'INSERT INTO prices (destination_id, airline_id, price, currency, flight_date) VALUES (?, ?, ?, ?, ?)',
                            (dest['id'], airline['id'], offer['price'], offer['currency'], departure_date)
                        )
            
            conn.commit()
            conn.close()
            
            print(f"Saved prices for {origin_code} -> {dest_code} on {departure_date}")

if __name__ == '__main__':
    init_db()
    
    # Initialize scheduler for daily price checks
    scheduler = BackgroundScheduler()
    scheduler.add_job(func=daily_price_check, trigger="interval", hours=24)
    scheduler.start()
    
    try:
        app.run(debug=True, host='0.0.0.0', port=5000)
    except (KeyboardInterrupt, SystemExit):
        scheduler.shutdown()
