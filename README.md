# Super Screensaver

A free plugin for [Jellyfin](https://jellyfin.org) that turns the web page's Backdrop Screensaver into something you can leave on in the living room: the right artwork for whoever is watching, a proper title and clock, and a menu to start the film you just spotted.

![A picture on the screensaver, with its title and a clock](pictures/picture.jpg)

*The films in these pictures are invented, and so is their artwork.*

## What it does

- **Age limit.** Choose the highest rating whose artwork may appear, with a stricter limit during children's hours. Unrated titles stay out unless you choose No limit.
- **Your choice of artwork.** Leave out libraries, genres, single titles or single pictures.
- **A menu on the screensaver.** Left and right change the picture. Up or down opens a menu: watch it now, view info, add it to your favourites, or block it.
- **Title and clock.** The film's own logo or plain text, with adjustable size, thickness and entrance.
- **Six transitions,** from a plain slide to a slow zoom.
- **Night time.** Dim the pictures, or show plain black, between the hours you choose.
- **One setup for every browser.** Set the start time and picture time once, instead of in each browser. It never comes on while a phone or tablet is held upright.
- **A live preview** of any time of day on the settings page.

![The menu](pictures/menu.jpg)

![The settings page](pictures/settings.jpg)

## Install

You need Jellyfin **10.11**.

1. In Jellyfin, open **Dashboard**, then **Plugins**, and open the list of **repositories**.
2. Add a repository named `Super Screensaver` with this address:

   ```
   https://raw.githubusercontent.com/doorilet/super-screensaver/main/manifest.json
   ```

3. Find **Super Screensaver** in the plugin catalogue and install it.
4. Restart Jellyfin, then reload its page once in each browser.
5. Open **Super Screensaver** in the Dashboard's side menu to choose your settings.

A new install starts with these settings: artwork up to PG-13, no Horror, a start after two minutes, and a new picture every eight seconds.

## Good to know

- It works where Jellyfin shows its web page. Apps with their own screens, such as those for Android TV, are most likely not affected.
- Tested in Microsoft Edge on Windows, with Jellyfin 10.11.11. It also works on an LG TV with webOS. Reports are welcome.
- The age limit covers the screensaver's artwork only. It does not replace Jellyfin's parental controls for the library itself.
- Anyone signed in can block a picture or hide a title from the screensaver. If you share your server widely, switch off **Arrow keys during the screensaver**.
- The plugin recognises the screensaver by the way it asks for pictures. After a Jellyfin update, check on the settings page that "Last ran" still changes.
- It sends nothing to anyone. Jellyfin's files are not changed: the script is added to the page as it is sent, and removing the plugin removes everything it did.

## Build it yourself

With the .NET 9 SDK:

```
dotnet build ScreensaverAgeFilter -c Release
```

The folder and file names keep the plugin's first name, Screensaver Age Filter, so that saved settings carry over.

## Licence

[GNU General Public License, version 3](LICENSE). The clock's digits come from Noto Sans, under the [SIL Open Font License](OFL.txt).

Super Screensaver is not made or endorsed by the Jellyfin project.

Made by [Doorilet](https://doorilet.com).
