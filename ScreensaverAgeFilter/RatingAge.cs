using System.Globalization;
using System.Text.RegularExpressions;

namespace Jellyfin.Plugin.ScreensaverAgeFilter;

/// <summary>
/// Turns a rating label into an age. Labels are read the same way whichever country the
/// server is set to, so the choices on the settings page always mean what they say.
/// </summary>
public static partial class RatingAge
{
    // The youngest age each label is meant for.
    private static readonly Dictionary<string, int> _labels = new(StringComparer.Ordinal)
    {
        ["G"] = 0, ["U"] = 0, ["E"] = 0, ["C"] = 0, ["ALL"] = 0, ["APPROVED"] = 0, ["TV-G"] = 0, ["TV-Y"] = 0,
        ["TV-Y7"] = 7, ["TV-Y7-FV"] = 7,
        ["PG"] = 10, ["TV-PG"] = 10,
        ["PG-13"] = 13, ["T"] = 13, ["TEEN"] = 13,
        ["TV-14"] = 14, ["M"] = 15,
        ["R"] = 17, ["TV-MA"] = 17,
        ["NC-17"] = 18, ["MA"] = 18, ["A"] = 18, ["X"] = 18, ["XXX"] = 18, ["AO"] = 18, ["RC"] = 18,
        ["TV-X"] = 18, ["TV-AO"] = 18, ["MATURE"] = 18, ["ADULT"] = 18
    };

    /// <summary>Gets the age for a rating, or null when it is missing or not recognised.</summary>
    public static int? Parse(string? rating)
    {
        if (string.IsNullOrWhiteSpace(rating))
        {
            return null;
        }

        // Some sources list several ratings, as in "SE:15 / SE:15+". Use the strictest.
        var strictest = 0;
        foreach (var part in rating.Split('/'))
        {
            if (ParseSingle(part) is not { } age)
            {
                return null;
            }

            strictest = Math.Max(strictest, age);
        }

        return strictest;
    }

    /// <summary>Gets the age for one label, first as it is, then without a country in front.</summary>
    private static int? ParseSingle(string text)
    {
        var label = RatedPrefix().Replace(text.Trim().ToUpperInvariant(), string.Empty);
        for (var pass = 0; pass < 2; pass++)
        {
            if (_labels.TryGetValue(label, out var age))
            {
                return age;
            }

            var tv = TvContentLetters().Match(label);
            if (tv.Success)
            {
                return _labels[tv.Groups[1].Value];
            }

            var number = NumericRating().Match(label);
            if (number.Success)
            {
                return int.Parse(number.Groups[1].Value, CultureInfo.InvariantCulture);
            }

            label = CountryPrefix().Replace(label, string.Empty);
        }

        return null;
    }

    [GeneratedRegex(@"^RATED\s*:?\s*")]
    private static partial Regex RatedPrefix();

    // TV-14-DLSV, TV-MA-L and similar: the last letters only describe the content.
    [GeneratedRegex(@"^(TV-(?:PG|14|MA))-[DLSV]+$")]
    private static partial Regex TvContentLetters();

    // 15, 18+, 12A, R18+, FSK-16, MA 15+ and similar.
    [GeneratedRegex(@"^(?:[A-Z]{1,4}[\s:-]*){0,2}([0-9]{1,2})\s*(?:\+|A|PG)?$")]
    private static partial Regex NumericRating();

    // The country in "GB-PG" or "Germany: 16".
    [GeneratedRegex(@"^(?:[A-Z]{2}-|[A-Z ]+:)\s*")]
    private static partial Regex CountryPrefix();
}
