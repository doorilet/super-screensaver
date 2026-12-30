using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Microsoft.Net.Http.Headers;

namespace Jellyfin.Plugin.ScreensaverAgeFilter;

/// <summary>
/// Adds the browser script to Jellyfin's web page as it is sent. The file on disk is not changed.
/// </summary>
public class WebPageScript(ILogger<WebPageScript> logger) : IStartupFilter
{
    // Relative to /web/, so it also works when Jellyfin has a base URL.
    private const string Tag = "<script src=\"../ScreensaverAgeFilter/Browser.js\"></script>";

    /// <inheritdoc />
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(AddScript);
        next(app);
    };

    /// <summary>Tells whether a request is for Jellyfin's web page itself, not for one of its files.</summary>
    private static bool IsWebPage(HttpRequest request)
        => HttpMethods.IsGet(request.Method)
            && request.Path.Value is { } path
            && (path.EndsWith("/web/", StringComparison.OrdinalIgnoreCase)
                || path.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase));

    /// <summary>Lets Jellyfin answer first, then adds the script to the page before it goes out.</summary>
    private async Task AddScript(HttpContext context, RequestDelegate next)
    {
        if (!IsWebPage(context.Request))
        {
            await next(context);
            return;
        }

        // Ask for the whole page, uncompressed, so there is text to add to.
        string[] unwanted = [HeaderNames.AcceptEncoding, HeaderNames.IfNoneMatch, HeaderNames.IfModifiedSince, HeaderNames.Range];
        foreach (var header in unwanted)
        {
            context.Request.Headers.Remove(header);
        }

        var response = context.Response;
        var original = response.Body;
        using var buffer = new MemoryStream();
        response.Body = buffer;
        try
        {
            await next(context);
        }
        finally
        {
            response.Body = original;
        }

        var page = buffer.ToArray();
        if (response.StatusCode == StatusCodes.Status200OK
            && response.ContentType?.StartsWith("text/html", StringComparison.OrdinalIgnoreCase) == true)
        {
            var html = Encoding.UTF8.GetString(page);
            var head = html.IndexOf("<head>", StringComparison.OrdinalIgnoreCase);
            if (head >= 0)
            {
                page = Encoding.UTF8.GetBytes(html.Insert(head + "<head>".Length, Tag));

                // The page is no longer the file on disk, so what was said about that file no longer holds.
                response.ContentLength = page.Length;
                response.Headers.Remove(HeaderNames.ETag);
                response.Headers.Remove(HeaderNames.LastModified);
                response.Headers.Remove(HeaderNames.AcceptRanges);
            }
            else
            {
                logger.LogWarning("Could not add the screensaver settings to the web page");
            }
        }

        if (page.Length > 0)
        {
            await original.WriteAsync(page, context.RequestAborted);
        }
    }
}
