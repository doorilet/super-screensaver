using System.Text.Json;
using Jellyfin.Data.Enums;
using Jellyfin.Database.Implementations.Enums;
using Jellyfin.Plugin.ScreensaverAgeFilter.Configuration;
using MediaBrowser.Controller.Library;
using MediaBrowser.Model.Dto;
using MediaBrowser.Model.Entities;
using MediaBrowser.Model.Querying;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.ScreensaverAgeFilter;

/// <summary>Filters the list of titles the Backdrop Screensaver asks for. Every other request is left alone.</summary>
public class ScreensaverFilter(ILibraryManager libraryManager, ILogger<ScreensaverFilter> logger) : IActionFilter
{
    private const int FetchLimit = 1000; // random titles to look at, before filtering
    private const int ShowLimit = 200; // the screensaver's own limit

    // Sent by the settings page with the choices on screen, to preview them before they are saved.
    private const string PreviewKey = "ssafPreview";

    // Marks a request as the screensaver's, and carries its rules from the question to the answer.
    private static readonly object _marker = new();

    /// <summary>Gets the outcome of the most recent screensaver request.</summary>
    public static LastRun? Last { get; private set; }

    /// <summary>Before Jellyfin looks for titles: asks for more of them, with the details the rules need.</summary>
    public void OnActionExecuting(ActionExecutingContext context)
    {
        if (!IsScreensaver(context))
        {
            return;
        }

        // Use the same rules for the whole request, even if the settings are saved part-way through.
        context.HttpContext.Items[_marker] = GetRules(context.HttpContext.Request);

        context.ActionArguments["limit"] = FetchLimit;
        context.ActionArguments["fields"] = Get<ItemFields[]>(context, "fields") is { } fields
            ? fields.Union([ItemFields.CustomRating, ItemFields.Genres]).ToArray()
            : [ItemFields.CustomRating, ItemFields.Genres];
    }

    /// <summary>Before the answer goes out: keeps only the titles that are allowed.</summary>
    public void OnActionExecuted(ActionExecutedContext context)
    {
        if (context.HttpContext.Items[_marker] is not TitleRules rules || context.Exception is not null)
        {
            return;
        }

        if (context.Result is not ObjectResult { Value: QueryResult<BaseItemDto> found } result)
        {
            // Errors such as "not signed in" carry no titles. Anything else is replaced, never passed on unfiltered.
            if (context.Result is ObjectResult { StatusCode: null or < 400 })
            {
                logger.LogError("Unexpected screensaver reply, so no artwork is shown");
                context.Result = new OkObjectResult(new QueryResult<BaseItemDto>([]));
            }

            return;
        }

        var allowed = found.Items.Where(item => rules.Allows(item, LibrariesOf) && rules.KeepPictures(item)).ToArray();
        result.Value = new QueryResult<BaseItemDto>(0, allowed.Length, allowed.Take(ShowLimit).ToArray());
        if (context.HttpContext.Request.Query.ContainsKey(PreviewKey))
        {
            return;
        }

        Last = new LastRun(DateTime.UtcNow, found.Items.Count, allowed.Length);
        logger.LogInformation("Screensaver: {Allowed} of {Checked} titles allowed", allowed.Length, found.Items.Count);
    }

    /// <summary>Gets the rules for this moment, or those of a preview on the settings page.</summary>
    private static TitleRules GetRules(HttpRequest request)
    {
        if (request.Query.TryGetValue(PreviewKey, out var text))
        {
            try
            {
                if (JsonSerializer.Deserialize<PreviewSettings>(text.ToString()) is { } preview)
                {
                    return new TitleRules(preview, TimeOnly.MinValue.AddMinutes(preview.Minute));
                }
            }
            catch (JsonException)
            {
                // Not readable: use the saved settings.
            }
        }

        return new TitleRules(Plugin.Instance?.Configuration ?? new PluginConfiguration(), TimeOnly.FromDateTime(DateTime.Now));
    }

    /// <summary>Gets the libraries a title belongs to.</summary>
    private IEnumerable<Guid> LibrariesOf(Guid id)
        => libraryManager.GetItemById(id) is { } item ? libraryManager.GetCollectionFolders(item).Select(folder => folder.Id) : [];

    /// <summary>
    /// Recognises the screensaver's request: only the screensaver asks for backdrops from the whole library in purely
    /// random order.
    /// </summary>
    private static bool IsScreensaver(ActionExecutingContext context)
        => context.ActionDescriptor is ControllerActionDescriptor
            {
                ControllerName: "Items",
                ActionName: "GetItems" or "GetItemsByUserIdLegacy"
            }
            && Get<ItemSortBy[]>(context, "sortBy") is [ItemSortBy.Random]
            && Get<ImageType[]>(context, "imageTypes") is [ImageType.Backdrop]
            && Get<bool?>(context, "recursive") == true
            && Get<Guid?>(context, "parentId") is null;

    /// <summary>Gets a value the request came with, or nothing when it is missing.</summary>
    private static T? Get<T>(ActionExecutingContext context, string name)
        => context.ActionArguments.TryGetValue(name, out var value) && value is T typed ? typed : default;
}

/// <summary>Settings that are not saved yet, and the minute of the day to preview.</summary>
public class PreviewSettings : PluginConfiguration
{
    /// <summary>Gets or sets the minute of the day, from 0 to 1439.</summary>
    public int Minute { get; set; }
}

/// <summary>The outcome of a screensaver request.</summary>
public record LastRun(DateTime Time, int Checked, int Allowed);
