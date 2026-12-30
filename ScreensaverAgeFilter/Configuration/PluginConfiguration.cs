using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.ScreensaverAgeFilter.Configuration;

/// <summary>Settings chosen on the plugin's Dashboard page. A new install starts with these values.</summary>
public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>Gets or sets the highest age shown; a negative number means no limit.</summary>
    public int MaxAge { get; set; } = 13;

    /// <summary>Gets or sets a value indicating whether a stricter limit applies between the two times below.</summary>
    public bool KidsHours { get; set; } = true;

    /// <summary>Gets or sets when children's hours start, as HH:mm on the server's clock.</summary>
    public string KidsStart { get; set; } = "07:00";

    /// <summary>Gets or sets when children's hours end, as HH:mm on the server's clock.</summary>
    public string KidsEnd { get; set; } = "22:00";

    /// <summary>Gets or sets the highest age shown during children's hours. It never loosens the usual limit.</summary>
    public int KidsMaxAge { get; set; } = 13;

    /// <summary>Gets or sets the IDs of the libraries left out.</summary>
    public string[] HiddenLibraries { get; set; } = [];

    /// <summary>Gets or sets the names of the genres left out.</summary>
    public string[] HiddenGenres { get; set; } = ["Horror"];

    /// <summary>Gets or sets the IDs of the titles left out.</summary>
    public string[] HiddenTitles { get; set; } = [];

    /// <summary>Gets or sets the blocked pictures, each as "title ID:picture tag". A replaced picture gets a new tag.</summary>
    public string[] BlockedPictures { get; set; } = [];

    /// <summary>Gets or sets when blocked pictures stay out: Kids for children's hours only, anything else for always.</summary>
    public string BlockPicturesFor { get; set; } = "Everyone";

    /// <summary>Gets or sets a value indicating whether the arrow keys step through and block pictures during the screensaver.</summary>
    public bool ArrowKeys { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether every browser uses the Backdrop Screensaver with the times below.</summary>
    public bool ManageBrowsers { get; set; } = true;

    /// <summary>Gets or sets the idle time before the screensaver starts, in seconds.</summary>
    public int StartAfterSeconds { get; set; } = 120;

    /// <summary>Gets or sets how long each picture stays up, in seconds.</summary>
    public int PictureSeconds { get; set; } = 8;

    /// <summary>Gets or sets how one picture changes to the next: Slide, Fade, Zoom, Black, Wipe or None.</summary>
    public string Transition { get; set; } = "Zoom";

    /// <summary>Gets or sets the screensaver's usual brightness, in percent.</summary>
    public int Brightness { get; set; } = 100;

    /// <summary>Gets or sets a value indicating whether the screensaver is dimmed between the two times below.</summary>
    public bool DimAtNight { get; set; } = true;

    /// <summary>Gets or sets when dimming starts, as HH:mm on each screen's own clock.</summary>
    public string NightStart { get; set; } = "22:00";

    /// <summary>Gets or sets when dimming ends, as HH:mm on each screen's own clock.</summary>
    public string NightEnd { get; set; } = "07:00";

    /// <summary>Gets or sets the brightness while dimmed, in percent.</summary>
    public int NightBrightness { get; set; } = 50;

    /// <summary>Gets or sets a value indicating whether plain black replaces the pictures between the two times below.</summary>
    public bool BlackScreen { get; set; }

    /// <summary>Gets or sets when the black screen starts, as HH:mm on each screen's own clock.</summary>
    public string BlackStart { get; set; } = "04:00";

    /// <summary>Gets or sets when the black screen ends, as HH:mm on each screen's own clock.</summary>
    public string BlackEnd { get; set; } = "08:00";

    /// <summary>Gets or sets a value indicating whether the title, year and rating are shown.</summary>
    public bool ShowTitle { get; set; } = true;

    /// <summary>Gets or sets how the title is shown: Logo or Text.</summary>
    public string TitleStyle { get; set; } = "Logo";

    /// <summary>Gets or sets how the title comes in: Left, Bottom, Fade or None.</summary>
    public string TitleEntrance { get; set; } = "Fade";

    /// <summary>Gets or sets the title's size, in percent.</summary>
    public int TitleSize { get; set; } = 80;

    /// <summary>Gets or sets a value indicating whether the clock is shown.</summary>
    public bool ShowClock { get; set; } = true;

    /// <summary>Gets or sets the clock's thickness, from 1 (thin) to 5 (bold).</summary>
    public int ClockWeight { get; set; } = 3;

    /// <summary>Gets or sets the clock's size, in percent.</summary>
    public int ClockSize { get; set; } = 100;

    /// <summary>Gets or sets a value indicating whether the title and clock shift slightly every few minutes.</summary>
    public bool MoveText { get; set; }
}
