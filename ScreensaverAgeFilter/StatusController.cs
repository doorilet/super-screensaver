using System.Text.Json;
using Jellyfin.Plugin.ScreensaverAgeFilter.Configuration;
using MediaBrowser.Common.Api;
using MediaBrowser.Controller.Drawing;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.ScreensaverAgeFilter;

/// <summary>Serves the settings page and the browser script.</summary>
[ApiController]
[Route("ScreensaverAgeFilter")]
public class StatusController(ILibraryManager libraryManager, IImageProcessor imageProcessor, IHttpClientFactory clients) : ControllerBase
{
    private const int RecentLimit = 100; // pictures kept in the recently shown list

    private static readonly string[] _scripts = ["clocks.js", "browser.js"];
    private static readonly Lock _lock = new(); // several screens can call at the same moment
    private static List<ShownPicture>? _recent; // newest first; null until read from its file
    private static DateTime _recentSaved;
    private static readonly List<(Guid UserId, string Entry, DateTime Time)> _undo = []; // what each person blocked lately
    private static readonly TimeSpan _undoTime = TimeSpan.FromHours(12);
    private static readonly string[] _transitions = ["Slide", "Fade", "Zoom", "Black", "Wipe", "None"];
    private static readonly string[] _entrances = ["Left", "Bottom", "Fade", "None"];
    private static readonly string[] _faces = ["Digital", "Stacked", "Flip", "Words", "Analogue", "Rings", "Dots", "Sun"];
    private static readonly string[] _fonts = ["Clean", "Rounded", "Narrow", "Vintage", "Elegant", "Tech", "Futuristic", "Arcade", "Typewriter", "Handwritten"];
    private static readonly string[] _backgrounds = ["Black", "Glow", "Stars", "Sky"];
    private static readonly string[] _colors = ["White", "Ice", "Blue", "Green", "Amber", "Red", "Pink", "Changing"];

    /// <summary>Tells the settings page when a screensaver last ran. Administrators only.</summary>
    [HttpGet("LastRun")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult<LastRun> GetLastRun() => ScreensaverFilter.Last is { } last ? last : NoContent();

    /// <summary>The screensaver's on switch, times and look. Open to signed-out pages, as it holds nothing private.</summary>
    [HttpGet("Display")]
    [AllowAnonymous]
    [ResponseCache(NoStore = true)]
    public ActionResult<DisplaySettings> GetDisplay()
    {
        var settings = Plugin.Instance?.Configuration ?? new PluginConfiguration();
        var now = TimeOnly.FromDateTime(DateTime.Now);
        return new DisplaySettings(
            settings.ManageBrowsers,
            Math.Clamp(settings.StartAfterSeconds, 5, 86400),
            Math.Clamp(settings.PictureSeconds, 1, 3600),
            _transitions.Contains(settings.Transition) ? settings.Transition : "Zoom",
            Math.Clamp(settings.SlideTime, 200, 4000),
            Math.Clamp(settings.FadeTime, 200, 4000),
            Math.Clamp(settings.ZoomTime, 200, 4000),
            Math.Clamp(settings.BlackTime, 200, 4000),
            Math.Clamp(settings.WipeTime, 200, 4000),
            Math.Clamp(settings.Brightness, 5, 100),
            settings.DimAtNight,
            TimeOrDefault(settings.NightStart, "22:00"),
            TimeOrDefault(settings.NightEnd, "07:00"),
            Math.Clamp(settings.NightBrightness, 5, 100),
            settings.BlackScreen,
            TimeOrDefault(settings.BlackStart, "04:00"),
            TimeOrDefault(settings.BlackEnd, "08:00"),
            settings.ShowTitle,
            settings.TitleStyle == "Text" ? "Text" : "Logo",
            _entrances.Contains(settings.TitleEntrance) ? settings.TitleEntrance : "Fade",
            Math.Clamp(settings.TitleTime, 200, 3000),
            Math.Clamp(settings.TitleSize, 50, 150),
            settings.ShowClock,
            Math.Clamp(settings.ClockWeight, 1, 5),
            Math.Clamp(settings.ClockSize, 50, 200),
            settings.MoveText,
            settings.ArrowKeys,
            settings.ClockOnly,
            _faces.Contains(settings.ClockFace) ? settings.ClockFace : "Digital",
            _fonts.Contains(settings.ClockFont) ? settings.ClockFont : "Clean",
            _backgrounds.Contains(settings.ClockBackground) ? settings.ClockBackground : "Black",
            _colors.Contains(settings.ClockColor) ? settings.ClockColor : "White",
            Math.Clamp(settings.ClockStroke, 1, 5),
            Math.Clamp(settings.ClockScale, 50, 150),
            settings.ClockTwelve,
            settings.ClockSeconds,
            settings.ClockDate,
            settings.ClockGreeting,
            settings.ClockMoon,
            settings.ClockWeek,
            settings.ClockWorld,
            settings.ClockZone ?? string.Empty,
            settings.ClockCountdown,
            settings.ClockDrift,
            settings.ClockWeather,
            settings.ClockRandomFace,
            _faces.Intersect(settings.ClockFacesOut ?? []).ToArray(),
            Math.Clamp(settings.ClockFaceMinutes, 0, 1440),
            settings.ClockRandomBackground,
            _backgrounds.Intersect(settings.ClockBackgroundsOut ?? []).ToArray(),
            Math.Clamp(settings.ClockBackgroundMinutes, 0, 1440),
            new TitleRules(settings, now).Key,
            TitleRules.SecondsToChange(settings, now));
    }

    /// <summary>What the clock counts down to. Only for someone signed in, as it may be a birthday.</summary>
    [HttpGet("Countdown")]
    [Authorize]
    [ResponseCache(NoStore = true)]
    public ActionResult<CountdownDay> GetCountdown()
        => new CountdownDay(Plugin.Instance?.Configuration.CountdownName ?? string.Empty, Plugin.Instance?.Configuration.CountdownDate ?? string.Empty);

    /// <summary>
    /// The weather where the server is, for the clock's sky. Only for someone signed in, as it hints at the place.
    /// An administrator can try it on the settings page before the switch is saved.
    /// </summary>
    [HttpGet("Weather")]
    [Authorize]
    [ResponseCache(NoStore = true)]
    public async Task<ActionResult<SkyWeather>> GetWeather([FromQuery] bool attempt = false)
    {
        var administrator = User.IsInRole("Administrator");
        if (Plugin.Instance?.Configuration.ClockWeather != true && !(attempt && administrator))
        {
            return NoContent();
        }

        return await LocalWeather.Get(clients).ConfigureAwait(false) is { } weather
            ? weather with { Place = administrator ? weather.Place : null }
            : NoContent();
    }

    /// <summary>Notes a picture that a screensaver is showing, and returns what to write on it.</summary>
    [HttpPost("Shown")]
    [Authorize]
    public ActionResult<ShownPicture> PostShown([FromQuery] Guid itemId, [FromQuery] int index)
    {
        if (Find(itemId, index) is not { } picture)
        {
            return NotFound();
        }

        lock (_lock)
        {
            var recent = Recent();
            recent.RemoveAll(other => other.Id == picture.Id);
            recent.Insert(0, picture);
            if (recent.Count > RecentLimit)
            {
                recent.RemoveRange(RecentLimit, recent.Count - RecentLimit);
            }

            SaveRecent(recent);
        }

        return picture;
    }

    /// <summary>Lists the pictures shown lately, without those that left the library. Administrators only.</summary>
    [HttpGet("Recent")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public ActionResult<ShownPicture[]> GetRecent()
    {
        lock (_lock)
        {
            return Recent().Where(picture => libraryManager.GetItemById(picture.ItemId) is not null).ToArray();
        }
    }

    /// <summary>
    /// Blocks a picture, or hides its title. Anyone signed in may do this, as it only makes the filter stricter.
    /// They can take back their own; an administrator can undo any on the settings page.
    /// </summary>
    [HttpPost("Block")]
    [Authorize]
    public ActionResult PostBlock([FromQuery] Guid itemId, [FromQuery] int index, [FromQuery] bool wholeTitle)
    {
        if (Plugin.Instance is not { } plugin || !plugin.Configuration.ArrowKeys || Find(itemId, index) is not { } picture)
        {
            return NotFound();
        }

        lock (_lock)
        {
            var settings = plugin.Configuration;
            var entry = wholeTitle ? itemId.ToString("N") : picture.Id;
            var before = (wholeTitle ? settings.HiddenTitles : settings.BlockedPictures) ?? [];
            // Something blocked earlier, perhaps by an administrator, is not this person's to take back.
            var canUndo = !before.Contains(entry, StringComparer.OrdinalIgnoreCase);
            if (canUndo)
            {
                Save(plugin, wholeTitle, [.. before, entry]);
                _undo.RemoveAll(other => other.Entry == entry || DateTime.UtcNow - other.Time > _undoTime);
                _undo.Add((CurrentUserId, entry, DateTime.UtcNow));
            }

            return Ok(new
            {
                ListKey = new TitleRules(settings, TimeOnly.FromDateTime(DateTime.Now)).Key,
                KidsOnly = !wholeTitle && TitleRules.BlocksForKidsOnly(settings),
                CanUndo = canUndo
            });
        }
    }

    /// <summary>
    /// Takes back a picture or title that the same person blocked from a screensaver in the last hours.
    /// Nothing else can be unblocked here.
    /// </summary>
    [HttpPost("Unblock")]
    [Authorize]
    public ActionResult PostUnblock([FromQuery] Guid itemId, [FromQuery] int index, [FromQuery] bool wholeTitle)
    {
        if (Plugin.Instance is not { } plugin || !plugin.Configuration.ArrowKeys || Find(itemId, index) is not { } picture)
        {
            return NotFound();
        }

        lock (_lock)
        {
            var settings = plugin.Configuration;
            var entry = wholeTitle ? itemId.ToString("N") : picture.Id;
            var taken = _undo.RemoveAll(other => other.UserId == CurrentUserId
                && other.Entry == entry
                && DateTime.UtcNow - other.Time <= _undoTime);
            if (taken == 0)
            {
                return NotFound();
            }

            var before = (wholeTitle ? settings.HiddenTitles : settings.BlockedPictures) ?? [];
            var after = before.Where(other => !string.Equals(other, entry, StringComparison.OrdinalIgnoreCase)).ToArray();
            Save(plugin, wholeTitle, after);
            return Ok(new { ListKey = new TitleRules(settings, TimeOnly.FromDateTime(DateTime.Now)).Key });
        }
    }

    /// <summary>The script that WebPageScript adds to Jellyfin's web page: the clocks first, as the rest uses them.</summary>
    [HttpGet("Browser.js")]
    [AllowAnonymous]
    [ResponseCache(NoStore = true)]
    public ActionResult GetBrowserScript()
        => Content(string.Join('\n', _scripts.Select(ReadResource)), "text/javascript", System.Text.Encoding.UTF8);

    /// <summary>The clock's letters and digits, in every thickness. Screens bring too few of their own.</summary>
    [HttpGet("Clock.ttf")]
    [AllowAnonymous]
    [ResponseCache(Duration = 86400)]
    public ActionResult GetClockFont()
        => File(GetType().Assembly.GetManifestResourceStream($"{typeof(Plugin).Namespace}.Web.clock.ttf")!, "font/ttf");

    /// <summary>The digits of one of the other fonts for the clock. Each file is only a few kilobytes.</summary>
    [HttpGet("Font")]
    [AllowAnonymous]
    [ResponseCache(Duration = 86400)]
    public ActionResult GetFont([FromQuery] string name)
        => name is { Length: < 20 } && name.All(char.IsAsciiLetterOrDigit)
            && GetType().Assembly.GetManifestResourceStream($"{typeof(Plugin).Namespace}.Web.fonts.{name.ToLowerInvariant()}.woff2") is { } file
            ? File(file, "font/woff2")
            : NotFound();

    /// <summary>The picture of a character that visits the clock's Stars background.</summary>
    [HttpGet("Visitor")]
    [AllowAnonymous]
    [ResponseCache(Duration = 86400)]
    public ActionResult GetVisitor([FromQuery] string name)
        => name is { Length: < 20 } && name.All(char.IsAsciiLetterOrDigit)
            && GetType().Assembly.GetManifestResourceStream($"{typeof(Plugin).Namespace}.Web.visitors.{name.ToLowerInvariant()}.webp") is { } file
            ? File(file, "image/webp")
            : NotFound();

    /// <summary>
    /// Called after the settings page is saved: what is no longer blocked cannot be taken back,
    /// so blocking it there again is final.
    /// </summary>
    internal static void ForgetUndo(PluginConfiguration settings)
    {
        lock (_lock)
        {
            var entries = (settings.HiddenTitles ?? []).Concat(settings.BlockedPictures ?? []).ToHashSet(StringComparer.OrdinalIgnoreCase);
            _undo.RemoveAll(other => !entries.Contains(other.Entry));
        }
    }

    /// <summary>Reads one of the text files built into the plugin.</summary>
    private static string ReadResource(string name)
    {
        using var reader = new StreamReader(typeof(Plugin).Assembly.GetManifestResourceStream($"{typeof(Plugin).Namespace}.Web.{name}")!);
        return reader.ReadToEnd();
    }

    /// <summary>Saves the hidden titles or the blocked pictures.</summary>
    private static void Save(Plugin plugin, bool wholeTitle, string[] entries)
    {
        if (wholeTitle)
        {
            plugin.Configuration.HiddenTitles = entries;
        }
        else
        {
            plugin.Configuration.BlockedPictures = entries;
        }

        plugin.SaveConfiguration();
    }

    /// <summary>Gets the person who sent the request, or an empty ID for a key that belongs to nobody.</summary>
    private Guid CurrentUserId => Guid.TryParse(User.FindFirst("Jellyfin-UserId")?.Value, out var id) ? id : Guid.Empty;

    /// <summary>
    /// Gets the file with the recently shown pictures. It lies beside the settings, so a restart does not lose the
    /// picture someone wants to block.
    /// </summary>
    private static string? RecentPath
        => Plugin.Instance is { } plugin ? Path.ChangeExtension(plugin.ConfigurationFilePath, ".recent.json") : null;

    /// <summary>Gets the recently shown pictures, from their file the first time.</summary>
    private static List<ShownPicture> Recent()
    {
        if (_recent is null)
        {
            try
            {
                _recent = RecentPath is { } path && System.IO.File.Exists(path)
                    ? JsonSerializer.Deserialize<List<ShownPicture>>(System.IO.File.ReadAllText(path))
                    : null;
            }
            catch (Exception exception) when (exception is IOException or UnauthorizedAccessException or JsonException)
            {
                // Only a convenience, so start again with an empty list.
            }

            _recent ??= [];
        }

        return _recent;
    }

    /// <summary>Writes the recently shown pictures to their file, at most every 20 seconds.</summary>
    private static void SaveRecent(List<ShownPicture> recent)
    {
        // Pictures can change every second, on several screens; losing the last few is fine.
        if (RecentPath is not { } path || DateTime.UtcNow - _recentSaved < TimeSpan.FromSeconds(20))
        {
            return;
        }

        _recentSaved = DateTime.UtcNow;
        try
        {
            System.IO.File.WriteAllText(path, JsonSerializer.Serialize(recent));
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
        {
            // The list still works until the next restart.
        }
    }

    /// <summary>Finds a picture and what to write on it. Only finds titles the signed-in person may see.</summary>
    private ShownPicture? Find(Guid itemId, int index)
    {
        if (CurrentUserId == Guid.Empty
            || libraryManager.GetItemById<BaseItem>(itemId, CurrentUserId) is not { } item
            || index < 0
            || item.GetImages(ImageType.Backdrop).ElementAtOrDefault(index) is not { } image
            || imageProcessor.GetImageCacheTag(item, image) is not { } tag)
        {
            return null;
        }

        return new ShownPicture(
            TitleRules.PictureId(item.Id, tag),
            item.Id,
            index,
            item.Name,
            item.ProductionYear,
            string.IsNullOrWhiteSpace(item.CustomRating) ? item.OfficialRating : item.CustomRating,
            item.GetImageInfo(ImageType.Logo, 0) is { } logo ? imageProcessor.GetImageCacheTag(item, logo) : null,
            DateTime.UtcNow,
            item is MediaBrowser.Controller.Entities.Movies.Movie);
    }

    /// <summary>Gets a time as HH:mm, or the fallback when the saved one cannot be read.</summary>
    private static string TimeOrDefault(string? time, string fallback)
        => TitleRules.Time(time, fallback).ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture);
}

/// <summary>A picture on a screensaver, with what is written on it.</summary>
public record ShownPicture(
    string Id,
    Guid ItemId,
    int Index,
    string Name,
    int? Year,
    string? Rating,
    string? LogoTag,
    DateTime Time,
    bool IsMovie = false);

/// <summary>What the clock counts down to.</summary>
public record CountdownDay(string Name, string Date);

/// <summary>What the browser script needs to know.</summary>
public record DisplaySettings(
    bool ManageBrowsers,
    int StartAfterSeconds,
    int PictureSeconds,
    string Transition,
    int SlideTime,
    int FadeTime,
    int ZoomTime,
    int BlackTime,
    int WipeTime,
    int Brightness,
    bool DimAtNight,
    string NightStart,
    string NightEnd,
    int NightBrightness,
    bool BlackScreen,
    string BlackStart,
    string BlackEnd,
    bool ShowTitle,
    string TitleStyle,
    string TitleEntrance,
    int TitleTime,
    int TitleSize,
    bool ShowClock,
    int ClockWeight,
    int ClockSize,
    bool MoveText,
    bool ArrowKeys,
    bool ClockOnly,
    string ClockFace,
    string ClockFont,
    string ClockBackground,
    string ClockColor,
    int ClockStroke,
    int ClockScale,
    bool ClockTwelve,
    bool ClockSeconds,
    bool ClockDate,
    bool ClockGreeting,
    bool ClockMoon,
    bool ClockWeek,
    bool ClockWorld,
    string ClockZone,
    bool ClockCountdown,
    bool ClockDrift,
    bool ClockWeather,
    bool ClockRandomFace,
    string[] ClockFacesOut,
    int ClockFaceMinutes,
    bool ClockRandomBackground,
    string[] ClockBackgroundsOut,
    int ClockBackgroundMinutes,
    string ListKey,
    int ListChangesIn);
