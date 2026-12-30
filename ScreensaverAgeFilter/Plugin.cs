using System.Text.Json;
using Jellyfin.Plugin.ScreensaverAgeFilter.Configuration;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.ScreensaverAgeFilter;

/// <summary>
/// Controls the Backdrop Screensaver's artwork, timing and look.
/// The internal names keep the plugin's first name, Screensaver Age Filter, so saved settings carry over.
/// </summary>
public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    /// <summary>Starts the plugin. Jellyfin does this once, as the server starts.</summary>
    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;
        RetireOlderVersions(applicationPaths.PluginsPath);
        ConfigurationChanged += (_, saved) => StatusController.ForgetUndo((PluginConfiguration)saved);
    }

    /// <summary>Gets the running plugin, for the parts of it that Jellyfin starts separately.</summary>
    public static Plugin? Instance { get; private set; }

    /// <inheritdoc />
    public override string Name => "Super Screensaver";

    /// <inheritdoc />
    public override string Description => "Choose the artwork, timing and look of the Backdrop Screensaver for every browser.";

    /// <inheritdoc />
    public override Guid Id => Guid.Parse("3b1c8f52-6d0e-4a57-9c41-7e2a5d90b6f3");

    /// <summary>
    /// Marks every older version as deleted, which keeps it off until Jellyfin manages to remove it.
    /// Jellyfin's Restart button keeps the files of old versions locked. A folder it cannot delete loses only its
    /// meta.json, so a later start would load that old version again, beside or instead of this one.
    /// </summary>
    private void RetireOlderVersions(string pluginsPath)
    {
        var own = GetType().Assembly.GetName().Version;
        foreach (var name in new[] { "Screensaver Age Filter", Name })
        {
            foreach (var folder in Directory.EnumerateDirectories(pluginsPath, name + "_*"))
            {
                if (!Version.TryParse(Path.GetFileName(folder)[(name.Length + 1)..], out var version) || version >= own)
                {
                    continue;
                }

                try
                {
                    File.WriteAllText(Path.Combine(folder, "meta.json"), JsonSerializer.Serialize(new
                    {
                        guid = Id,
                        name,
                        version = version.ToString(),
                        targetAbi = "10.11.0.0",
                        status = "Deleted",
                        autoUpdate = false,
                        assemblies = Array.Empty<string>()
                    }));
                }
                catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
                {
                    // Not essential: this version works either way until the next start.
                }
            }
        }
    }

    /// <summary>Gets the settings page, with its place in the side menu.</summary>
    public IEnumerable<PluginPageInfo> GetPages() =>
    [
        new PluginPageInfo
        {
            Name = Name,
            EnableInMainMenu = true,
            MenuIcon = "monitor", // for later Jellyfin versions; browser.js draws the icon in 10.11
            EmbeddedResourcePath = $"{GetType().Namespace}.Configuration.configPage.html"
        }
    ];
}

/// <summary>Adds the artwork filter to Jellyfin's web API, and the browser script to its web page.</summary>
public class ServiceRegistrator : IPluginServiceRegistrator
{
    /// <summary>Adds both to the server as it starts.</summary>
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.Configure<MvcOptions>(options => options.Filters.Add<ScreensaverFilter>());
        serviceCollection.AddSingleton<IStartupFilter, WebPageScript>();
    }
}
