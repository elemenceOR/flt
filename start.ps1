# Setup script for Flight Price Tracker
# Run this script to set up your environment

Write-Host "==================================" -ForegroundColor Cyan
Write-Host "Flight Price Tracker - Setup" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

# Check if Amadeus API credentials are set
if (-not $env:AMADEUS_API_KEY -or -not $env:AMADEUS_API_SECRET) {
    Write-Host "Amadeus API credentials not found!" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "To use online flight price fetching, you need to:" -ForegroundColor White
    Write-Host "1. Go to https://developers.amadeus.com/register" -ForegroundColor White
    Write-Host "2. Create a free account and create a new app" -ForegroundColor White
    Write-Host "3. Copy your API Key and API Secret" -ForegroundColor White
    Write-Host ""
    
    $response = Read-Host "Do you want to set up API credentials now? (y/n)"
    
    if ($response -eq 'y' -or $response -eq 'Y') {
        $apiKey = Read-Host "Enter your Amadeus API Key"
        $apiSecret = Read-Host "Enter your Amadeus API Secret"
        
        if ($apiKey -and $apiSecret) {
            $env:AMADEUS_API_KEY = $apiKey
            $env:AMADEUS_API_SECRET = $apiSecret
            
            Write-Host ""
            Write-Host "✓ API credentials set for this session!" -ForegroundColor Green
            Write-Host ""
            Write-Host "Note: To make these permanent, add them to your system environment variables" -ForegroundColor Yellow
            Write-Host "or run these commands in your PowerShell profile:" -ForegroundColor Yellow
            Write-Host "`$env:AMADEUS_API_KEY='$apiKey'" -ForegroundColor Gray
            Write-Host "`$env:AMADEUS_API_SECRET='$apiSecret'" -ForegroundColor Gray
        }
    }
} else {
    Write-Host "✓ Amadeus API credentials found!" -ForegroundColor Green
}

Write-Host ""
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "Starting Flask application..." -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

# Start the Flask app
& "C:/Users/sadee/Desktop/flt/.venv/Scripts/python.exe" app.py
