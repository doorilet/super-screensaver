using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Jellyfin.Plugin.ScreensaverAgeFilter.Configuration;
using MediaBrowser.Model.Dto;

namespace Jellyfin.Plugin.ScreensaverAgeFilter;

/// <summary>Decides which titles may appear at a given time of day.</summary>
public class TitleRules
{
    private readonly int _maxAge; // negative: no limit
    private readonly HashSet<string> _genres;
    private readonly HashSet<Guid> _titles;
    private readonly HashSet<Guid> _libraries;
    private readonly HashSet<string> _pictures;

    /// <summary>Works out the rules that apply at a time of day, children's hours included.</summary>
    public TitleRules(PluginConfiguration settings, TimeOnly now)
    {
        _maxAge = settings.MaxAge;
        var kidsNow = settings.KidsHours && IsBetween(now, Time(settings.KidsStart, "07:00"), Time(settings.KidsEnd, "22:00"));
        if (kidsNow)
        {
            var kids = Math.Max(settings.KidsMaxAge, 0);
            _maxAge = _maxAge < 0 ? kids : Math.Min(_maxAge, kids);
        }

        _genres = new HashSet<string>(settings.HiddenGenres ?? [], StringComparer.OrdinalIgnoreCase);
        _titles = Ids(settings.HiddenTitles);
        _libraries = Ids(settings.HiddenLibraries);
        var blocking = kidsNow || !BlocksForKidsOnly(settings);
        _pictures = new HashSet<string>(blocking ? settings.BlockedPictures ?? [] : [], StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>Gets a short code that changes whenever a different set of titles is allowed.</summary>
    public string Key => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new object[]
    {
        _maxAge, _genres.Order(), _titles.Order(), _libraries.Order(), _pictures.Order()
    }))))[..12];

    /// <summary>Tells whether blocked pictures may appear outside children's hours. Without such hours they never may.</summary>
    public static bool BlocksForKidsOnly(PluginConfiguration settings)
        => settings.KidsHours && settings.BlockPicturesFor == "Kids";

    /// <summary>Gets the seconds until children's hours next start or end, or 0 when they are off.</summary>
    public static int SecondsToChange(PluginConfiguration settings, TimeOnly now)
        => settings.KidsHours
            ? (int)Math.Ceiling(Math.Min(
                (Time(settings.KidsStart, "07:00") - now).TotalSeconds,
                (Time(settings.KidsEnd, "22:00") - now).TotalSeconds)) + 1
            : 0;

    /// <summary>Reads a time written as HH:mm. Anything else becomes the fallback.</summary>
    public static TimeOnly Time(string? text, string fallback)
        => TimeOnly.TryParseExact(text, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var time)
            ? time
            : TimeOnly.ParseExact(fallback, "HH:mm", CultureInfo.InvariantCulture);

    /// <summary>Gets the name a picture has in the settings. The tag changes when the picture is replaced.</summary>
    public static string PictureId(Guid item, string tag) => $"{item:N}:{tag}";

    /// <summary>
    /// Takes blocked pictures off a title, and returns false when none is left. Screens ask for a picture by its
    /// position, so everything after a blocked one goes too: otherwise they could be given the blocked picture.
    /// </summary>
    public bool KeepPictures(BaseItemDto item)
    {
        if (_pictures.Count == 0)
        {
            return true;
        }

        item.BackdropImageTags = (item.BackdropImageTags ?? [])
            .TakeWhile(tag => !_pictures.Contains(PictureId(item.Id, tag)))
            .ToArray();
        return item.BackdropImageTags.Length > 0;
    }

    /// <summary>Checks a title. The libraries it belongs to are only looked up when one is left out.</summary>
    public bool Allows(BaseItemDto item, Func<Guid, IEnumerable<Guid>> librariesOf)
    {
        if (_maxAge >= 0)
        {
            var rating = string.IsNullOrWhiteSpace(item.CustomRating) ? item.OfficialRating : item.CustomRating;
            if (RatingAge.Parse(rating) is not { } age || age > _maxAge)
            {
                return false;
            }
        }

        if (_titles.Contains(item.Id) || (item.Genres ?? []).Any(_genres.Contains))
        {
            return false;
        }

        if (_libraries.Count == 0)
        {
            return true;
        }

        // A title whose library cannot be found stays hidden.
        var libraries = librariesOf(item.Id).ToArray();
        return libraries.Length > 0 && !libraries.Any(_libraries.Contains);
    }

    /// <summary>
    /// Tells whether a time lies between two others.
    /// Past midnight, as in 22:00 to 07:00, the start is the later of the two. The same time twice means all day.
    /// </summary>
    private static bool IsBetween(TimeOnly now, TimeOnly start, TimeOnly end)
        => start < end ? now >= start && now < end : now >= start || now < end;

    /// <summary>Reads IDs, skipping any that are not valid.</summary>
    private static HashSet<Guid> Ids(string[]? texts)
        => (texts ?? [])
            .Select(text => Guid.TryParse(text, out var id) ? id : Guid.Empty)
            .Where(id => id != Guid.Empty)
            .ToHashSet();
}
