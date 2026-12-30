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

    /// <summary>Gets or sets how long the Slide transition takes, in milliseconds.</summary>
    public int SlideTime { get; set; } = 400;

    /// <summary>Gets or sets how long the Fade transition takes, in milliseconds.</summary>
    public int FadeTime { get; set; } = 1200;

    /// <summary>Gets or sets how long the slow zoom's fade takes, in milliseconds.</summary>
    public int ZoomTime { get; set; } = 1200;

    /// <summary>Gets or sets how long the transition through black, both halves together takes, in milliseconds.</summary>
    public int BlackTime { get; set; } = 1400;

    /// <summary>Gets or sets how long the Wipe transition takes, in milliseconds.</summary>
    public int WipeTime { get; set; } = 1000;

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

    /// <summary>Gets or sets how long the title takes to come in, and to leave, in milliseconds.</summary>
    public int TitleTime { get; set; } = 1000;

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

    /// <summary>Gets or sets a value indicating whether a clock takes the place of all pictures. The settings below are for it.</summary>
    public bool ClockOnly { get; set; }

    /// <summary>Gets or sets the clock's face: Digital, Stacked, Flip, Words, Analogue, Rings, Dots or Sun.</summary>
    public string ClockFace { get; set; } = "Digital";

    /// <summary>Gets or sets a value indicating whether the face is left to chance: another at every start and after every so many minutes.</summary>
    public bool ClockRandomFace { get; set; }

    /// <summary>Gets or sets the faces that never come up by chance.</summary>
    public string[] ClockFacesOut { get; set; } = [];

    /// <summary>Gets or sets the minutes between two faces that come up by chance. With 0 it only changes at every start.</summary>
    public int ClockFaceMinutes { get; set; } = 15;

    /// <summary>Gets or sets a value indicating whether the background is left to chance, in the same way.</summary>
    public bool ClockRandomBackground { get; set; }

    /// <summary>Gets or sets the backgrounds that never come up by chance.</summary>
    public string[] ClockBackgroundsOut { get; set; } = [];

    /// <summary>Gets or sets the minutes between two backgrounds that come up by chance. With 0 it only changes at every start.</summary>
    public int ClockBackgroundMinutes { get; set; } = 15;

    /// <summary>Gets or sets the font of the digital and stacked faces: Clean, Rounded, Narrow, Vintage, Elegant, Tech, Futuristic, Arcade, Typewriter or Handwritten.</summary>
    public string ClockFont { get; set; } = "Clean";

    /// <summary>Gets or sets what lies behind the clock: Black, Glow, Stars or Sky.</summary>
    public string ClockBackground { get; set; } = "Glow";

    /// <summary>Gets or sets the clock's colour: White, Ice, Blue, Green, Amber, Red, Pink or Changing.</summary>
    public string ClockColor { get; set; } = "Ice";

    /// <summary>Gets or sets the thickness of the face, from 1 (thin) to 5 (bold).</summary>
    public int ClockStroke { get; set; } = 2;

    /// <summary>Gets or sets the size of the face and its lines, in percent.</summary>
    public int ClockScale { get; set; } = 100;

    /// <summary>Gets or sets a value indicating whether the time is written with twelve hours, am and pm.</summary>
    public bool ClockTwelve { get; set; }

    /// <summary>Gets or sets a value indicating whether the seconds are shown.</summary>
    public bool ClockSeconds { get; set; }

    /// <summary>Gets or sets a value indicating whether the date is shown.</summary>
    public bool ClockDate { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether a greeting such as "Good evening" is shown.</summary>
    public bool ClockGreeting { get; set; }

    /// <summary>Gets or sets a value indicating whether the phase of the moon is shown.</summary>
    public bool ClockMoon { get; set; }

    /// <summary>Gets or sets a value indicating whether the number of the week is shown.</summary>
    public bool ClockWeek { get; set; }

    /// <summary>Gets or sets a value indicating whether the time in another place is shown.</summary>
    public bool ClockWorld { get; set; }

    /// <summary>Gets or sets that place, by its time zone's name, such as America/New_York.</summary>
    public string ClockZone { get; set; } = "America/New_York";

    /// <summary>Gets or sets a value indicating whether the days until the day below are shown.</summary>
    public bool ClockCountdown { get; set; }

    /// <summary>Gets or sets what is counted down to, such as Christmas.</summary>
    public string CountdownName { get; set; } = string.Empty;

    /// <summary>Gets or sets the day that is counted down to, as yyyy-MM-dd.</summary>
    public string CountdownDate { get; set; } = string.Empty;

    /// <summary>Gets or sets a value indicating whether the clock wanders slowly, which protects OLED screens.</summary>
    public bool ClockDrift { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the Sky background shows the weather where the server is, asked from outside services.</summary>
    public bool ClockWeather { get; set; }
}
