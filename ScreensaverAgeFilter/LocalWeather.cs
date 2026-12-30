using System.Globalization;
using System.Text.Json;
using MediaBrowser.Common.Net;

namespace Jellyfin.Plugin.ScreensaverAgeFilter;

/// <summary>
/// Finds the weather where the server is. GeoJS estimates the town from the server's internet address, and Open-Meteo
/// tells the weather there. Neither is ever asked unless the "Real weather" switch is on.
/// </summary>
public static class LocalWeather
{
    private const string PlaceAddress = "https://get.geojs.io/v1/ip/geo.json";
    private const string WeatherAddress = "https://api.open-meteo.com/v1/forecast?latitude={0:0.0}&longitude={1:0.0}"
        + "&current=weather_code,cloud_cover,wind_speed_10m,visibility&daily=sunrise,sunset&forecast_days=1&timezone=auto";

    private static readonly TimeSpan _placeTime = TimeSpan.FromDays(1);
    private static readonly TimeSpan _weatherTime = TimeSpan.FromMinutes(30);
    private static readonly TimeSpan _retryTime = TimeSpan.FromMinutes(5); // after a failure
    private static readonly TimeSpan _tooOld = TimeSpan.FromHours(3); // then no weather is better than the wrong one
    private static readonly SemaphoreSlim _turn = new(1, 1); // several screens can ask at the same moment

    private static Place? _place;
    private static DateTime _placeFound;
    private static SkyWeather? _weather;
    private static DateTime _weatherFound;
    private static DateTime _nextTry;

    /// <summary>Gets the weather, at most half an hour old when the services answer, or nothing.</summary>
    /// <param name="clients">Makes the connection.</param>
    /// <returns>The weather, or null when it is not known.</returns>
    public static async Task<SkyWeather?> Get(IHttpClientFactory clients)
    {
        // Not tied to one screen's request: when that screen closes, the others still want the answer.
        await _turn.WaitAsync().ConfigureAwait(false);
        try
        {
            if (DateTime.UtcNow >= _nextTry)
            {
                _nextTry = DateTime.UtcNow + _retryTime;
                try
                {
                    await Ask(clients.CreateClient(NamedClient.Default)).ConfigureAwait(false);
                    _nextTry = DateTime.UtcNow + _weatherTime;
                }
                catch (Exception error) when (error is HttpRequestException or OperationCanceledException or JsonException
                    or InvalidOperationException or KeyNotFoundException or FormatException or IndexOutOfRangeException)
                {
                    // No internet, or an answer that cannot be read: the last weather stays until it is too old.
                }
            }

            return DateTime.UtcNow - _weatherFound < _tooOld ? _weather : null;
        }
        finally
        {
            _turn.Release();
        }
    }

    /// <summary>Turns the World Meteorological Organization's code into the names the browser script knows.</summary>
    /// <param name="code">The code, from 0 to 99.</param>
    /// <param name="visibility">How far one can see, in metres, if known.</param>
    /// <returns>The kind of weather, and its strength from 1 to 3.</returns>
    internal static (string Kind, int Strength) Name(int code, double? visibility) => code switch
    {
        45 or 48 => ("Fog", 1),
        51 or 53 or 55 or 61 or 80 => ("Rain", 1),
        63 or 81 => ("Rain", 2),
        65 or 82 => ("Rain", 3),
        56 or 66 => ("Sleet", 1),
        57 or 67 => ("Sleet", 2),
        71 or 77 or 85 => ("Snow", 1),
        73 => ("Snow", 2),
        75 or 86 => ("Snow", 3),
        95 => ("Thunder", 2),
        96 => ("Hail", 2),
        99 => ("Hail", 3),
        _ when visibility < 1000 => ("Fog", 1),
        _ when visibility < 5000 => ("Haze", 1),
        3 => ("Overcast", 1),
        2 => ("Cloudy", 1),
        _ => ("Clear", 1),
    };

    /// <summary>Asks both services. The place is kept for a day.</summary>
    private static async Task Ask(HttpClient client)
    {
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        if (_place is null || DateTime.UtcNow - _placeFound > _placeTime)
        {
            using var found = JsonDocument.Parse(await client.GetStringAsync(PlaceAddress, limit.Token).ConfigureAwait(false));
            var root = found.RootElement;
            _place = new Place(Number(root, "latitude"), Number(root, "longitude"), Text(root, "city") ?? Text(root, "country"));
            _placeFound = DateTime.UtcNow;
        }

        // One decimal is about ten kilometres: enough for the weather, and no more than the service needs to know.
        var address = string.Format(CultureInfo.InvariantCulture, WeatherAddress, _place.Latitude, _place.Longitude);
        using var answer = JsonDocument.Parse(await client.GetStringAsync(address, limit.Token).ConfigureAwait(false));
        var now = answer.RootElement.GetProperty("current");
        var day = answer.RootElement.GetProperty("daily");
        double? visibility = now.TryGetProperty("visibility", out var far) && far.ValueKind == JsonValueKind.Number ? far.GetDouble() : null;
        var (kind, strength) = Name((int)now.GetProperty("weather_code").GetDouble(), visibility);
        _weather = new SkyWeather(
            kind,
            strength,
            (int)Math.Clamp(now.GetProperty("cloud_cover").GetDouble(), 0, 100),
            (int)Math.Clamp(now.GetProperty("wind_speed_10m").GetDouble(), 0, 300),
            Clock(day, "sunrise"),
            Clock(day, "sunset"),
            _place.Name);
        _weatherFound = DateTime.UtcNow;
    }

    /// <summary>Reads a number, which GeoJS writes as text.</summary>
    private static double Number(JsonElement parent, string name)
        => double.Parse(parent.GetProperty(name).ToString(), NumberStyles.Float, CultureInfo.InvariantCulture);

    /// <summary>Reads a text, or nothing when it is missing or empty.</summary>
    private static string? Text(JsonElement parent, string name)
        => parent.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String && value.GetString() is { Length: > 0 } text ? text : null;

    /// <summary>Gets the time from the first day in a list, such as 08:43 from 2026-12-30T08:43.</summary>
    private static string Clock(JsonElement day, string name)
        => day.GetProperty(name)[0].GetString() is { Length: >= 16 } text ? text.Substring(11, 5) : string.Empty;

    private sealed record Place(double Latitude, double Longitude, string? Name);
}

/// <summary>The weather for the clock's sky. The place is only told to administrators.</summary>
public record SkyWeather(string Kind, int Strength, int Clouds, int Wind, string Sunrise, string Sunset, string? Place);
