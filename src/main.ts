const API_URL = 'http://localhost:3333';
const endpoints = ['destinations', 'weathers', 'airports'] as const;

type DashboardData = {
  readonly city: string | null,
  readonly country: string | null,
  readonly temperature: number | null,
  readonly weather: string | null,
  readonly airport: string | null
}

type DestinationResponse = {
  readonly name: string,
  readonly country: string
}

type WeatherResponse = {
  readonly temperature: number,
  readonly weather_description: string
}

type AirportResponse = {
  readonly name: string
}

type ApiResponse =
  | { type: 'destination', data: DestinationResponse }
  | { type: 'weather', data: WeatherResponse }
  | { type: 'airport', data: AirportResponse }
  | { type: 'invalid', data: null }

async function fetchJson<T>(url: string): Promise<T> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Errore HTTP! Stato: ${res.status}`);
    }
    return await res.json();
  } catch (error) {
    throw new Error(`Errore nel recupero dei dati da ${url}: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`);
  }
}

function isDestinationResponse(data: unknown): data is DestinationResponse {
  return (
    data !== null &&
    typeof data === 'object' &&
    'name' in data && typeof data.name === 'string' &&
    'country' in data && typeof data.country === 'string'
  );
}

function isWeatherResponse(data: unknown): data is WeatherResponse {
  return (
    data !== null &&
    typeof data === 'object' &&
    'temperature' in data && typeof data.temperature === 'number' &&
    'weather_description' in data && typeof data.weather_description === 'string'
  );
}

function isAirportResponse(data: unknown): data is AirportResponse {
  return (
    data !== null &&
    typeof data === 'object' &&
    'name' in data && typeof data.name === 'string' &&
    !('country' in data)
  );
}

function parseApiResponse(arr: unknown): ApiResponse {
  if (!Array.isArray(arr) || arr.length === 0) {
    return { type: 'invalid', data: null };
  }

  const data = arr[0];

  if (isDestinationResponse(data)) {
    return { type: 'destination', data };
  }

  if (isWeatherResponse(data)) {
    return { type: 'weather', data };
  }

  if (isAirportResponse(data)) {
    return { type: 'airport', data };
  }

  return { type: 'invalid', data: null };
}

function createDashboard(results: unknown[]): DashboardData {
  const initialData: DashboardData = {
    city: null,
    country: null,
    temperature: null,
    weather: null,
    airport: null
  };

  return results.reduce((acc: DashboardData, result: unknown): DashboardData => {
    const parsedResponse = parseApiResponse(result);

    switch (parsedResponse.type) {
      case 'destination':
        return {
          ...acc,
          city: parsedResponse.data.name,
          country: parsedResponse.data.country
        };
      case 'weather':
        return {
          ...acc,
          temperature: parsedResponse.data.temperature,
          weather: parsedResponse.data.weather_description
        };
      case 'airport':
        return {
          ...acc,
          airport: parsedResponse.data.name
        };
      case 'invalid':
      default:
        return acc;
    }
  }, initialData);
}

async function getDashboardData(query: string): Promise<DashboardData> {
  try {
    const results = await Promise.allSettled(
      endpoints.map(endpoint =>
        fetchJson(`${API_URL}/${endpoint}?search=${encodeURIComponent(query)}`)
      )
    );

    const successfulResults = results
      .filter((result): result is PromiseFulfilledResult<unknown> => result.status === 'fulfilled')
      .map(result => result.value);

    if (successfulResults.length === 0) {
      throw new Error('Tutte le chiamate sono fallite!');
    }

    return createDashboard(successfulResults);
  } catch (error) {
    throw new Error(`Errore nel recupero dati della dashboard: ${error instanceof Error ? error.message : 'Errore sconosciuto'}`);
  }
}

getDashboardData('vienna')
  .then(data => console.log(data))
  .catch(e => console.error(e))
