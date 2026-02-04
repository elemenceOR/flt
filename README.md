# ✈️ Flight Ticket Price Tracker

A modern web application to search, track, and compare airplane ticket prices from multiple airlines automatically. Get real-time flight prices and monitor price trends to find the best time to book.

## Features

- 🔍 **Live Flight Search** - Search real flight prices from multiple airlines using Amadeus API
- 📊 **Interactive Price Charts** - Visualize price changes over time with beautiful, interactive charts
- 📍 **Route Tracking** - Save and track specific routes for automatic daily price updates
- 💰 **Price Statistics** - View lowest, highest, and average prices for any route
- 🔄 **Automated Daily Updates** - Prices are automatically fetched and updated every 24 hours
- 🎨 **Modern UI** - Clean, responsive design that works on desktop and mobile
- 📈 **Price History** - Track historical prices to identify trends and booking opportunities

## Technology Stack

- **Backend**: Python Flask 3.0.0
- **Database**: SQLite
- **Frontend**: HTML5, CSS3, JavaScript
- **Charts**: Chart.js
- **Scheduler**: APScheduler 3.10.4
- **HTTP Client**: requests 2.31.0
- **Flight Data API**: Amadeus API (free tier available)

## Project Structure

```
flt/
├── app.py                  # Main Flask application
├── requirements.txt        # Python dependencies
├── flight_prices.db        # SQLite database (created automatically)
├── templates/
│   └── index.html         # Main HTML template
└── static/
    ├── css/
    │   └── style.css      # Stylesheet
    └── js/
        └── app.js         # Frontend JavaScript
```

## Installation

1. **Clone or navigate to the project directory**:
   ```bash
   cd c:\Users\sadee\Desktop\flt
   ```

2. **Activate the virtual environment** (already configured):
   ```bash
   .venv\Scripts\activate
   ```

3. **Verify dependencies are installed**:
   ```bash
   pip list
   ```
   You should see Flask, Flask-CORS, APScheduler, and requests listed.

4. **Set up Amadeus API credentials** (for online price fetching):
   - Go to https://developers.amadeus.com/
   - Create a free account
   - Create a new app to get your API Key and API Secret
   - Set environment variables:
     ```bash
     # Windows PowerShell
     $env:AMADEUS_API_KEY="your_api_key_here"
     $env:AMADEUS_API_SECRET="your_api_secret_here"
     
     # Windows CMD
     set AMADEUS_API_KEY=your_api_key_here
     set AMADEUS_API_SECRET=your_api_secret_here
     ```
   - Or copy `.env.example` to `.env` and fill in your credentials

## Usage

1. **Start the Flask server**:
   ```bash
   C:/Users/sadee/Desktop/flt/.venv/Scripts/python.exe app.py
   ```
   Or use the convenient startup script:
   ```bash
   .\start.ps1
   ```

2. **Open your browser** and navigate to:
   ```
   http://localhost:5000
   ```

3. **Search for flights**:
   - Enter origin airport code (e.g., JFK for New York)
   - Enter destination airport code (e.g., LHR for London)
   - Select your departure date
   - Choose number of passengers
   - Click "Search & Compare Prices"

4. **Save and track routes**:
   - After searching, click "Save & Track This Route"
   - The route will be saved and prices automatically updated daily

5. **View price history**:
   - Select a tracked route from your list
   - Click "View History" or use the dropdown in the Price History section
   - See price trends over time with interactive charts

6. **Check recent updates**:
   - Scroll to "Recent Price Updates" to see the latest recorded prices
   - All data is automatically refreshed every 24 hours

## API Endpoints

### Destinations
- `GET /api/destinations` - Get all destinations
- `POST /api/destinations` - Add new destination
  ```json
  {
    "origin": "New York (JFK)",
    "destination": "London (LHR)"
  }
  ```

### Airlines
- `GET /api/airlines` - Get all airlines
- `POST /api/airlines` - Add new airline
  ```json
  {
    "name": "Delta Airlines",
    "code": "DL"
  }
  ```

### Prices
- `GET /api/prices` - Get all prices
- `GET /api/prices?destination_id=1` - Get prices for specific destination
- `POST /api/prices` - Add new price
  ```json
  {
    "destination_id": 1,
    "airline_id": 1,
    "price": 599.99,
    "currency": "USD",
    "flight_date": "2026-03-15"
  }
  ```

### Price History
- `GET /api/prices/history/<destination_id>` - Get price history for destination

### Flight Search (Online)
- `POST /api/search-flights` - Search for flight offers from Amadeus API
  ```json
  {
    "origin": "JFK",
    "destination": "LHR",
    "departure_date": "2026-03-15",
    "adults": 1
  }
  ```

- `POST /api/fetch-and-save-prices` - Fetch prices from API and save to database
  ```json
  {
    "destination_id": 1,
    "origin_code": "JFK",
    "destination_code": "LHR",
    "departure_date": "2026-03-15"
  }
  ```

## Database Schema

### destinations
- `id` - Primary key
- `origin` - Origin city/airport
- `destination` - Destination city/airport
- `created_at` - Timestamp

### airlines
- `id` - Primary key
- `name` - Airline name
- `code` - Airline code (e.g., "DL", "AA")

### prices
- `id` - Primary key
- `destination_id` - Foreign key to destinations
- `airline_id` - Foreign key to airlines
- `price` - Ticket price
- `currency` - Currency code (default: USD)
- `flight_date` - Date of flight
- `recorded_at` - Timestamp when price was recorded

## Daily Price Monitoring

The application includes a background scheduler that runs every 24 hours to automatically check prices. The scheduler:

1. Retrieves all tracked destinations from the database
2. Extracts airport codes from the destination format
3. Checks flight prices for the next 7-14 days
4. Uses the Amadeus API to get current market prices
5. Automatically saves prices to the database
6. Creates airline records if they don't exist

**Note**: You must set up Amadeus API credentials for this feature to work.

### Amadeus API Setup

1. **Sign up**: Go to https://developers.amadeus.com/register
2. **Create an app**: After login, go to "My Self-Service Workspace" and create a new app
3. **Get credentials**: Copy your API Key and API Secret
4. **Set environment variables** before starting the app:
   ```powershell
   # Windows PowerShell
   $env:AMADEUS_API_KEY="your_api_key_here"
   $env:AMADEUS_API_SECRET="your_api_secret_here"
   ```

The free tier includes:
- 2,000 API calls per month
- Access to flight search, pricing, and booking APIs
- Test environment with real data

## Customization

### Change Port
Edit `app.py`:
```python
app.run(debug=True, host='0.0.0.0', port=YOUR_PORT)
```

### Modify Scheduler Frequency
Edit `app.py`:
```python
scheduler.add_job(func=daily_price_check, trigger="interval", hours=YOUR_HOURS)
```

### Style Customization
Edit `static/css/style.css` to change colors, fonts, and layout.

## Common Airport Codes

To help you get started, here are some popular airport codes:

**United States:**
- JFK - New York (John F. Kennedy)
- LAX - Los Angeles
- ORD - Chicago (O'Hare)
- MIA - Miami
- SFO - San Francisco
- ATL - Atlanta
- DEN - Denver
- LAS - Las Vegas

**Europe:**
- LHR - London (Heathrow)
- CDG - Paris (Charles de Gaulle)
- FRA - Frankfurt
- AMS - Amsterdam
- MAD - Madrid
- FCO - Rome (Fiumicino)

**Asia & Middle East:**
- DXB - Dubai
- HKG - Hong Kong
- NRT - Tokyo (Narita)
- SIN - Singapore
- DEL - New Delhi

**Find more codes:** https://www.iata.org/en/publications/directories/code-search/

## Future Enhancements

- 🔔 Email/SMS notifications for price drops
- 🌐 Support for multiple flight APIs (Skyscanner, Kiwi, etc.)
- 📊 Advanced analytics and price predictions with ML
- 👤 User authentication and personalized tracking
- 📧 Export data to CSV/Excel
- 🔍 Search and filter capabilities
- 📅 Flexible date search (±3 days)
- 💰 Price drop alerts and thresholds

## Troubleshooting

**Database not created?**
- The database is automatically created when you first run the app

**Port already in use?**
- Change the port in `app.py` or stop other applications using port 5000

**Dependencies missing?**
- Run: `pip install -r requirements.txt`

**"API credentials not configured" error?**
- Make sure you've set the AMADEUS_API_KEY and AMADEUS_API_SECRET environment variables
- Verify your credentials at https://developers.amadeus.com/

**"Invalid airport code" or "No flights found"?**
- Use valid 3-letter IATA airport codes (e.g., JFK, LAX, LHR)
- Check that flights exist for your selected route and date
- Some routes may not be available in the test API

## License

This project is open source and available for personal and commercial use.

## Support

For issues or questions, please check the project documentation or create an issue in the repository.

---

Built with ❤️ using Flask and Chart.js
