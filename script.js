// Your OpenWeatherMap API key (replace with your actual key)
const API_KEY = '7488e0572226c4d8292bf27d32dd937c';
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

// DOM elements
const cityInput = document.getElementById('cityInput');
const loading = document.getElementById('loading');
const error = document.getElementById('error');
const weatherCard = document.getElementById('weatherCard');
const apiNotice = document.getElementById('apiNotice');

// Initialize the app
document.addEventListener('DOMContentLoaded', function() {
    // Add enter key functionality to search input
    cityInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchWeather();
        }
    });

    // Check if API key is configured
    if (API_KEY === 'YOUR_API_KEY_HERE') {
        showApiNotice();
    } else {
        // Try to get user's location on page load only if API key is set
        getCurrentLocation();
    }
});

async function searchWeather() {
    const city = cityInput.value.trim();
    if (!city) {
        showError('Please enter a city name');
        return;
    }

    if (API_KEY === 'YOUR_API_KEY_HERE') {
        showError('Please configure your OpenWeatherMap API key first');
        return;
    }

    try {
        showLoading();
        hideApiNotice();
        const weatherData = await fetchWeatherData(`q=${encodeURIComponent(city)}`);
        const forecastData = await fetchForecastData(`q=${encodeURIComponent(city)}`);
        displayWeatherData(weatherData, forecastData);
        cityInput.value = ''; // Clear input after successful search
    } catch (err) {
        console.error('Weather fetch error:', err);
        showError('City not found. Please check the spelling and try again.');
    }
}

async function getCurrentLocation() {
    if (API_KEY === 'YOUR_API_KEY_HERE') {
        showApiNotice();
        return;
    }

    if (!navigator.geolocation) {
        showError('Geolocation is not supported by this browser');
        return;
    }

    showLoading();
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude, longitude } = position.coords;
            try {
                hideApiNotice();
                const weatherData = await fetchWeatherData(`lat=${latitude}&lon=${longitude}`);
                const forecastData = await fetchForecastData(`lat=${latitude}&lon=${longitude}`);
                displayWeatherData(weatherData, forecastData);
            } catch (err) {
                console.error('Location weather fetch error:', err);
                showError('Unable to fetch weather data for your location');
            }
        },
        (err) => {
            console.error('Geolocation error:', err);
            showError('Unable to retrieve your location. Please search manually.');
        },
        {
            timeout: 10000,
            enableHighAccuracy: true
        }
    );
}

async function fetchWeatherData(query) {
    const url = `${BASE_URL}/weather?${query}&appid=${API_KEY}&units=metric`;
    const response = await fetch(url);
    
    if (!response.ok) {
        if (response.status === 401) {
            throw new Error('Invalid API key');
        } else if (response.status === 404) {
            throw new Error('City not found');
        } else {
            throw new Error('Weather data not available');
        }
    }
    return await response.json();
}

async function fetchForecastData(query) {
    const url = `${BASE_URL}/forecast?${query}&appid=${API_KEY}&units=metric`;
    const response = await fetch(url);
    
    if (!response.ok) {
        if (response.status === 401) {
            throw new Error('Invalid API key');
        } else if (response.status === 404) {
            throw new Error('City not found');
        } else {
            throw new Error('Forecast data not available');
        }
    }
    return await response.json();
}

function displayWeatherData(weatherData, forecastData) {
    hideLoading();
    hideError();
    hideApiNotice();

    // Update current weather
    document.getElementById('cityName').textContent = `${weatherData.name}, ${weatherData.sys.country}`;
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    document.getElementById('temperature').textContent = `${Math.round(weatherData.main.temp)}°C`;
    document.getElementById('description').textContent = capitalizeWords(weatherData.weather[0].description);
    document.getElementById('feelsLike').textContent = `Feels like: ${Math.round(weatherData.main.feels_like)}°C`;
    document.getElementById('weatherIcon').src = `https://openweathermap.org/img/wn/${weatherData.weather[0].icon}@4x.png`;

    // Update weather details
    document.getElementById('humidity').textContent = `${weatherData.main.humidity}%`;
    document.getElementById('windSpeed').textContent = `${Math.round(weatherData.wind.speed * 3.6)} km/h`;
    document.getElementById('pressure').textContent = `${weatherData.main.pressure} hPa`;
    document.getElementById('visibility').textContent = `${(weatherData.visibility / 1000).toFixed(1)} km`;
    document.getElementById('sunrise').textContent = formatTime(weatherData.sys.sunrise, weatherData.timezone);
    document.getElementById('sunset').textContent = formatTime(weatherData.sys.sunset, weatherData.timezone);

    // UV Index (not available in current weather API, showing placeholder)
    document.getElementById('uvIndex').textContent = 'N/A';

    // Display forecast
    displayForecast(forecastData);

    // Show weather card
    weatherCard.classList.add('show');
}

function displayForecast(forecastData) {
    const forecastGrid = document.getElementById('forecastGrid');
    forecastGrid.innerHTML = '';

    // Group forecasts by date and take one per day
    const dailyForecasts = [];
    const processedDates = new Set();
    
    forecastData.list.forEach(forecast => {
        const date = new Date(forecast.dt * 1000);
        const dateKey = date.toDateString();
        
        // Skip if we already have this date or if we have enough forecasts
        if (!processedDates.has(dateKey) && dailyForecasts.length < 5) {
            processedDates.add(dateKey);
            dailyForecasts.push(forecast);
        }
    });

    // If we don't have 5 days, take every 8th item as fallback
    if (dailyForecasts.length < 5) {
        dailyForecasts.length = 0; // Clear array
        for (let i = 0; i < Math.min(40, forecastData.list.length) && dailyForecasts.length < 5; i += 8) {
            dailyForecasts.push(forecastData.list[i]);
        }
    }

    dailyForecasts.forEach((forecast, index) => {
        const forecastItem = document.createElement('div');
        forecastItem.className = 'forecast-item';
        
        const date = new Date(forecast.dt * 1000);
        let dayName;
        
        if (index === 0) {
            dayName = 'Today';
        } else if (index === 1) {
            dayName = 'Tomorrow';
        } else {
            dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        }
        
        forecastItem.innerHTML = `
            <h4>${dayName}</h4>
            <img src="https://openweathermap.org/img/wn/${forecast.weather[0].icon}@2x.png" alt="${forecast.weather[0].description}">
            <div class="forecast-temp">${Math.round(forecast.main.temp)}°C</div>
            <p class="forecast-desc">${capitalizeWords(forecast.weather[0].description)}</p>
        `;
        
        forecastGrid.appendChild(forecastItem);
    });
}

function showLoading() {
    loading.classList.add('show');
    hideError();
    hideApiNotice();
    weatherCard.classList.remove('show');
}

function hideLoading() {
    loading.classList.remove('show');
}

function showError(message) {
    document.getElementById('errorMessage').textContent = message;
    error.classList.add('show');
    hideLoading();
    hideApiNotice();
    weatherCard.classList.remove('show');
}

function hideError() {
    error.classList.remove('show');
}

function showApiNotice() {
    apiNotice.classList.add('show');
    hideError();
    hideLoading();
    weatherCard.classList.remove('show');
}

function hideApiNotice() {
    apiNotice.classList.remove('show');
}

function capitalizeWords(str) {
    return str.split(' ').map(word => 
        word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
}

function formatTime(timestamp, timezone) {
    const date = new Date((timestamp + timezone) * 1000);
    const utcTime = date.getTime() + (date.getTimezoneOffset() * 60000);
    const localTime = new Date(utcTime + (timezone * 1000));
    
    return localTime.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
    });
}

// Add some interactive effects
document.addEventListener('mousemove', function(e) {
    const cards = document.querySelectorAll('.detail-item, .forecast-item');
    cards.forEach(card => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        if (x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
            const xPercent = (x / rect.width) * 100;
            const yPercent = (y / rect.height) * 100;
            
            card.style.background = `radial-gradient(circle at ${xPercent}% ${yPercent}%, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.1))`;
        } else {
            card.style.background = '';
        }
    });
});