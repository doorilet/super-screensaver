// Makes Jellyfin's web page use the screensaver settings chosen in the plugin.
// Jellyfin keeps these settings in each browser. They are answered from the plugin when read,
// so nothing stored in the browser is changed, and its own choices return if the plugin is removed.
// It also draws over the screensaver: transitions, title, clock, dimming and black screen, on this screen's own clock.
// Written for the older browsers built into televisions, so newer script and style features are avoided.
(function () {
    'use strict';

    // Draws the clock-only screensaver; see clocks.js, which is sent in front of this script.
    const clocks = window.ScreensaverAgeFilterClocks;

    // The plugin's addresses are worked out from this script's own, so a server with a base URL works too.
    const source = document.currentScript.src;
    const address = new URL('Display', source);

    // The three settings Jellyfin stores for each person: which screensaver, its idle time and its picture time.
    const setting = /^[0-9a-f]{32}-(screensaver|screensaverTime|backdropScreensaverInterval)$/i;
    const readStored = Storage.prototype.getItem;

    let values = null; // what to answer for those settings, or null to leave the browser's own
    let display = null; // the plugin's settings, as sent by the server
    let notBefore = 0; // no screensaver starts before this time, see followList
    let clockAsked = false; // the logo screensaver was asked for to put the clock over it

    // Answers Jellyfin's questions about the three settings, and passes every other one on.
    Storage.prototype.getItem = function (key) {
        const match = this === window.localStorage && setting.exec(key);
        // Jellyfin's own display settings page must still show the real idle time.
        if (match && !location.hash.includes('mypreferencesdisplay')) {
            if (match[1] === 'screensaverTime') {
                if (isUpright()) return '99999999'; // years, so it never starts
                if ((values && keyUsedRecently()) || Date.now() < notBefore) return '86400';
            }
            if (match[1] === 'screensaver') {
                // The clock covers Jellyfin's logo screensaver, which asks for no pictures at all.
                const own = values ? values.screensaver : readStored.call(this, key);
                clockAsked = !!display && display.ClockOnly && own === 'backdropscreensaver';
                return clockAsked ? 'logoscreensaver' : own;
            }
        }
        return match && values ? values[match[1]] : readStored.call(this, key);
    };

    // ---- Keys

    // Jellyfin does not count most key presses as activity, so a screensaver closed with a key came straight back.
    // After a key press, ask for a full day of idle time until the usual wait has passed.
    let lastKey = 0;
    window.addEventListener(
        'keydown',
        event => {
            if (screen && display.ArrowKeys && useKey(keyName(event))) {
                // Caught before Jellyfin sees it, so the screensaver stays open.
                event.preventDefault();
                event.stopImmediatePropagation();
                return;
            }

            lastKey = Date.now();
        },
        true
    );

    /** Remote controls name their buttons in different ways, or only by number. */
    function keyName(event) {
        const numbers = {
            13: 'Enter',
            27: 'Back',
            37: 'ArrowLeft',
            38: 'ArrowUp',
            39: 'ArrowRight',
            40: 'ArrowDown',
            461: 'Back',
            10009: 'Back'
        };
        const names = { Escape: 'Back', GoBack: 'Back', BrowserBack: 'Back', Backspace: 'Back' };
        return names[event.key] || numbers[event.keyCode] || event.key;
    }

    /** Tells whether a key was pressed within the usual idle time. */
    function keyUsedRecently() {
        return Date.now() - lastKey < display.StartAfterSeconds * 1000;
    }

    // ---- Upright screens

    /**
     * Tells whether the device is held upright, as phones mostly are. The screensaver never runs then.
     * It looks at the screen itself, so a tall browser window on a wide monitor does not count.
     */
    function isUpright() {
        const device = window.screen;
        if (!device.orientation || !device.orientation.type)
            return window.matchMedia('(orientation: portrait)').matches;
        // Checks the size too, in case a television reports the wrong way round.
        return device.orientation.type.indexOf('portrait') === 0 && device.width <= device.height;
    }

    let wasUpright = isUpright();

    /** Notices when the device is turned: upright closes the screensaver, sideways starts the usual wait afresh. */
    function followTurning() {
        const upright = isUpright();
        if (upright === wasUpright) return;
        wasUpright = upright;
        lastKey = Date.now();
        if (upright && document.body.classList.contains('screensaver-noScroll'))
            window.dispatchEvent(new MouseEvent('click')); // Jellyfin closes the screensaver itself
    }

    // ---- Styles and words

    const style = document.createElement('style');

    // Jellyfin 10.11 draws the same folder for every plugin in its side menu; this makes ours a monitor with an S.
    const icon =
        'M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z' +
        'M10.5 6.5H15v1.8h-4.2v1.8h2.7c.83 0 1.5.67 1.5 1.5V14c0 .83-.67 1.5-1.5 1.5H9v-1.8h4.2v-1.8h-2.7C9.67 11.9 9 11.23 9 10.4V8c0-.83.67-1.5 1.5-1.5z';

    /** Makes the clock's other fonts known to the page. A screen loads only the ones it shows. */
    function clockFonts() {
        const face = (name, file, weight) => `@font-face {
            font-family: "ssaf-${name}";
            src: url("${new URL('Font?name=' + file, source)}") format("woff2");
            font-weight: ${weight};
            unicode-range: U+30-3A;
        }`;
        return Object.keys(clocks.types)
            .slice(1)
            .map(name => {
                const type = clocks.types[name];
                // A font of one weight is given out for all, so that no browser thickens it by itself.
                if (type.lines) return face(name, name, '100 900');
                if (type.files) return type.weights.map(weight => face(name, name + weight, weight)).join('\n');
                return face(name, name, type.weights[0] + ' ' + type.weights[4]);
            })
            .join('\n');
    }

    // Every length is a multiple of --u, a hundredth of the screen's width, so everything scales with the screen.
    // Jellyfin gives the page the class "screensaver-noScroll" only while a screensaver runs, so ordinary photo
    // slideshows are not dimmed.
    style.textContent = `
        /* The side-menu icon. */
        a[href$="configurationpage?name=Super%20Screensaver"] .MuiListItemIcon-root path {
            d: path("${icon}");
        }
        @font-face {
            font-family: "ssaf-clock";
            src: url("${new URL('Clock.ttf', source)}");
            font-weight: 100 900;
            unicode-range: U+20-7E, U+A0-FF, U+2019;
        }
        ${clockFonts()}

        /*
         * No mouse pointer while a screensaver runs, as one that rests can burn into an OLED screen. It is hidden on
         * everything at once: a browser may not notice a new layer under a pointer that does not move. The class,
         * added a little later, changes the pointer once more, for a browser that missed the first time.
         */
        body.screensaver-noScroll,
        body.screensaver-noScroll * {
            cursor: none !important;
        }
        body.screensaver-noScroll.ssaf-still,
        body.screensaver-noScroll.ssaf-still * {
            cursor: url("data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"), none !important;
        }

        /* Dimming: a see-through black layer, which looks the same as a brightness filter and is far lighter to draw. */
        .ssaf-dim {
            background: #000;
            opacity: 0;
            transition: opacity 3s;
        }
        body.screensaver-noScroll .slideshowDialog .ssaf-dim,
        .logoScreenSaver .ssaf-dim {
            z-index: 2;
            opacity: calc(1 - var(--ssaf-brightness, 1));
        }

        /* The layers: the pictures, what is written on them, a shade behind the writing, and the black screen. */
        .ssaf-stage,
        .ssaf-over,
        .ssaf-shade,
        .ssaf-dim,
        .ssaf-black {
            position: absolute;
            top: 0;
            right: 0;
            bottom: 0;
            left: 0;
        }
        .ssaf-stage {
            z-index: 5;
            overflow: hidden;
            background: #000;
        }
        /* Jellyfin's own slideshow is not drawn while the stage covers it. */
        .ssaf-covered .slideshowSwiperContainer {
            visibility: hidden;
        }
        .ssaf-stage img {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            object-fit: contain;
        }
        .ssaf-over {
            z-index: 6;
            overflow: hidden;
            pointer-events: none;
            color: #fff;
            line-height: 1.2;
        }
        .ssaf-shade {
            background: linear-gradient(to top, rgba(0, 0, 0, 0.72), transparent 42%);
        }

        /* The title and the clock. */
        .ssaf-name,
        .ssaf-clock {
            position: absolute;
            bottom: calc(var(--u) * 5);
            transition: transform 20s linear;
            text-shadow: 0 0 calc(var(--u) * 0.8) rgba(0, 0, 0, 0.8);
        }
        .ssaf-name {
            left: calc(var(--u) * 5);
            max-width: 48%;
        }
        .ssaf-name .ssaf-logo {
            text-align: center;
        }
        .ssaf-name img,
        .ssaf-name canvas {
            display: block;
            margin: 0 auto;
            max-width: calc(var(--u) * 30 * var(--title));
            max-height: calc(var(--u) * 13 * var(--title));
            filter: drop-shadow(0 0 calc(var(--u) * 0.5) rgba(0, 0, 0, 0.7));
        }
        .ssaf-name b {
            display: block;
            font-size: calc(var(--u) * 4.2 * var(--title));
            line-height: 1.1;
            font-weight: 700;
        }
        .ssaf-name small {
            display: block;
            position: relative;
            margin-top: calc(var(--u) * 1);
            font-size: calc(var(--u) * 1.7);
            color: #dfe4ee;
        }
        .ssaf-clock {
            right: calc(var(--u) * 5);
            white-space: nowrap;
            font-family: "ssaf-clock", sans-serif;
            font-size: calc(var(--u) * 7 * var(--clock));
            line-height: 1;
        }

        /* Short messages at the top. */
        .ssaf-note {
            position: absolute;
            z-index: 1;
            top: calc(var(--u) * 5);
            left: 0;
            right: 0;
            text-align: center;
            font-size: calc(var(--u) * 2);
        }
        .ssaf-note span {
            padding: 0.5em 1em;
            border-radius: 0.5em;
            background: rgba(0, 0, 0, 0.8);
        }

        /* The tip at the start: what the arrow keys do. */
        .ssaf-hint {
            position: absolute;
            z-index: 1;
            top: calc(var(--u) * 5);
            left: 0;
            right: 0;
            text-align: center;
            font-size: calc(var(--u) * 0.95);
        }
        .ssaf-hint > span {
            display: inline-flex;
            align-items: center;
            padding: calc(var(--u) * 0.45) calc(var(--u) * 0.9) calc(var(--u) * 0.45) calc(var(--u) * 0.5);
            border: 1px solid rgba(255, 255, 255, 0.16);
            border-radius: calc(var(--u) * 0.7);
            background: rgba(10, 12, 16, 0.8);
            box-shadow: 0 calc(var(--u) * 0.4) calc(var(--u) * 1.5) rgba(0, 0, 0, 0.4);
        }
        .ssaf-hint i {
            display: flex;
            margin-right: calc(var(--u) * 0.3);
            padding: calc(var(--u) * 0.25);
            border: 1px solid rgba(255, 255, 255, 0.55);
            border-radius: calc(var(--u) * 0.35);
        }
        .ssaf-hint i svg {
            width: calc(var(--u) * 0.95);
            height: calc(var(--u) * 0.95);
            margin: 0;
            stroke-width: 3.5; /* rounds the corners of the triangles */
        }
        .ssaf-hint b {
            margin-left: calc(var(--u) * 0.25);
            font-weight: 600;
        }
        .ssaf-hint b + i {
            margin-left: calc(var(--u) * 1.6);
        }

        /* The menu. Browsers that cannot blur what lies behind it get a darker box. */
        .ssaf-menu {
            position: absolute;
            z-index: 1;
            left: 50%;
            bottom: calc(var(--u) * 5);
            width: calc(var(--u) * 36);
            margin-left: calc(var(--u) * -18);
            padding: calc(var(--u) * 1.4);
            box-sizing: border-box;
            border: calc(var(--u) * 0.1) solid rgba(255, 255, 255, 0.16);
            border-radius: calc(var(--u) * 1.8);
            background: rgba(10, 12, 16, 0.94);
            box-shadow: 0 calc(var(--u) * 1.6) calc(var(--u) * 5) rgba(0, 0, 0, 0.5);
            font-size: calc(var(--u) * 1.8);
            line-height: 1.2;
        }
        @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
            .ssaf-menu {
                background: rgba(12, 15, 21, 0.58);
                -webkit-backdrop-filter: blur(calc(var(--u) * 2.4)) saturate(1.5);
                backdrop-filter: blur(calc(var(--u) * 2.4)) saturate(1.5);
            }
        }
        /* Televisions have too little power to blur a moving picture. They get a small blurred copy of it instead. */
        .ssaf-light .ssaf-menu {
            overflow: hidden;
            background: #0c0f15;
            -webkit-backdrop-filter: none;
            backdrop-filter: none;
        }
        .ssaf-menu canvas {
            position: absolute;
            z-index: -1;
            left: calc(var(--u) * -32);
            bottom: calc(var(--u) * -5);
            width: calc(var(--u) * 100);
            height: var(--height);
            opacity: 0.42;
        }
        .ssaf-menu b {
            display: block;
            min-height: 1.2em;
            margin: calc(var(--u) * 0.3) calc(var(--u) * 1.2) calc(var(--u) * 1);
            font-size: calc(var(--u) * 2.1);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .ssaf-menu div {
            position: relative;
            display: flex;
            align-items: center;
            padding: calc(var(--u) * 0.85) calc(var(--u) * 1.2);
            transition: color 0.16s;
        }
        .ssaf-menu .chosen {
            color: #0b0e13;
            font-weight: 700;
        }
        .ssaf-menu i {
            position: absolute;
            top: 0;
            left: calc(var(--u) * 1.4);
            right: calc(var(--u) * 1.4);
            border-radius: calc(var(--u) * 1);
            background: var(--tint, #00a4dc);
            transition:
                transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1),
                background 0.5s;
        }
        .ssaf-menu small {
            display: block;
            margin: calc(var(--u) * 1) calc(var(--u) * 1.2) calc(var(--u) * 0.2);
            font-size: calc(var(--u) * 1.4);
            color: #c3cad8;
            text-align: center;
        }

        /* The icons. */
        .ssaf-over svg {
            flex: none;
            width: calc(var(--u) * 2.1);
            height: calc(var(--u) * 2.1);
            margin-right: calc(var(--u) * 1.1);
            fill: none;
            stroke: currentColor;
            stroke-width: 2;
            stroke-linecap: round;
            stroke-linejoin: round;
        }
        .ssaf-over svg.full {
            fill: currentColor;
        }

        /* The information screen. */
        .ssaf-reading .ssaf-name,
        .ssaf-reading .ssaf-clock {
            visibility: hidden;
        }
        .ssaf-info {
            position: absolute;
            z-index: 1;
            top: 0;
            right: 0;
            bottom: 0;
            left: 0;
            display: flex;
            align-items: center;
            padding: calc(var(--u) * 3) calc(var(--u) * 5);
            box-sizing: border-box;
            font-size: calc(var(--u) * 1.75);
            line-height: 1.45;
            background: linear-gradient(90deg, rgba(8, 10, 14, 0.9) 40%, rgba(8, 10, 14, 0.6));
            -webkit-backdrop-filter: blur(calc(var(--u) * 0.7));
            backdrop-filter: blur(calc(var(--u) * 0.7));
        }
        .ssaf-light .ssaf-info {
            background: linear-gradient(90deg, rgba(8, 10, 14, 0.94) 40%, rgba(8, 10, 14, 0.78));
            -webkit-backdrop-filter: none;
            backdrop-filter: none;
        }
        .ssaf-info img {
            flex: none;
            width: calc(var(--u) * 26);
            height: calc(var(--u) * 39);
            margin-right: calc(var(--u) * 4);
            border-radius: calc(var(--u) * 1);
            object-fit: contain;
        }
        .ssaf-info .about {
            flex: 1;
            min-width: 0;
        }
        .ssaf-info .about > b {
            display: block;
            font-size: calc(var(--u) * 4);
            line-height: 1.1;
        }
        .ssaf-info .facts {
            margin-top: calc(var(--u) * 1);
            color: #dfe4ee;
        }
        .ssaf-info .facts span {
            display: inline-block;
            margin-right: calc(var(--u) * 1.6);
        }
        .ssaf-info .facts .rated {
            padding: 0 calc(var(--u) * 0.7);
            border: calc(var(--u) * 0.14) solid #98a1b3;
            border-radius: calc(var(--u) * 0.5);
            font-weight: 700;
        }
        .ssaf-info .facts .star::before {
            content: "★";
            margin-right: 0.3em;
            color: #ffc94d;
        }
        .ssaf-info .kinds {
            margin-top: calc(var(--u) * 0.5);
            color: #7fd3f0;
        }
        .ssaf-info .story {
            margin-top: calc(var(--u) * 1.5);
            font-size: calc(var(--u) * 1.95);
            display: -webkit-box;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }
        .ssaf-info .people {
            display: flex;
        }
        .ssaf-info .people:first-of-type {
            margin-top: calc(var(--u) * 1.5);
        }
        .ssaf-info .people i {
            flex: none;
            width: calc(var(--u) * 8.5);
            font-style: normal;
            color: #98a1b3;
        }
        .ssaf-info .done {
            height: calc(var(--u) * 0.5);
            margin-top: calc(var(--u) * 1.5);
            border-radius: calc(var(--u) * 1);
            background: rgba(255, 255, 255, 0.2);
            overflow: hidden;
        }
        .ssaf-info .done div {
            height: 100%;
            background: var(--tint, #00a4dc);
        }
        .ssaf-info .acts {
            display: flex;
            flex-wrap: wrap;
            font-size: calc(var(--u) * 1.6);
            align-items: center;
            margin-top: calc(var(--u) * 1);
            white-space: nowrap;
            color: #b9c1d0;
        }
        .ssaf-info .acts > * {
            margin-top: calc(var(--u) * 0.8);
        }
        .ssaf-info .acts div {
            display: flex;
            align-items: center;
            margin-right: calc(var(--u) * 0.8);
            padding: calc(var(--u) * 0.9) calc(var(--u) * 1.3);
            border: calc(var(--u) * 0.14) solid rgba(255, 255, 255, 0.35);
            border-radius: calc(var(--u) * 0.8);
            background: rgba(20, 24, 31, 0.7);
            color: #fff;
            font-weight: 700;
        }
        .ssaf-info .acts .chosen {
            background: var(--tint, #00a4dc);
            border-color: transparent;
            color: #0b0e13;
        }
        .ssaf-black {
            background: #000;
            opacity: 0;
            transition: opacity 2s;
        }
    `;
    document.head.append(style);

    // Every word the arrow keys' menu, its notes and the information screen show, together so they can be translated.
    const TEXT = {
        watch: 'Watch this now',
        resume: 'Continue watching',
        open: 'Open this title',
        episodes: 'See the episodes',
        info: 'View info',
        love: 'Add to favourites',
        unlove: 'Remove from favourites',
        block: 'Block this picture',
        hide: 'Hide the whole title',
        unblock: 'Unblock the last picture',
        unhide: 'Show the hidden title again',
        change: 'Change picture',
        start: 'Open menu',
        close: 'Resume screensaver',
        back: 'Back',
        hint: 'Left and right change the picture',
        loved: 'Added to favourites.',
        unloved: 'Removed from favourites.',
        loveFailed: 'That did not work, so your favourites are unchanged.',
        blocked: 'Picture blocked.',
        blockedKids: "Picture blocked during children's hours.",
        hidden: 'Title hidden.',
        undoHere: 'To undo, press up or down.',
        undoSettings: 'You can undo this in the plugin settings.',
        blockFailed: 'That did not work, so nothing was blocked.',
        unblocked: 'Picture unblocked.',
        unhidden: 'Title shown again.',
        unblockFailed: 'That did not work. You can undo this in the plugin settings.',
        infoFailed: 'The information could not be loaded.',
        openFailed: 'This title could not be opened.',
        director: 'Director',
        starring: 'Starring',
        critics: 'Critics',
        ends: 'Ends at',
        left: 'left, ends at',
        toWatch: 'left to watch'
    };

    // ---- Time and brightness

    // The font weight for each clock thickness, from 1 (thin) to 5 (bold).
    const weights = [200, 300, 400, 600, 800];

    /** Writes a minute of the day as HH:mm. */
    const timeText = minute => [Math.floor(minute / 60), minute % 60].map(n => String(n).padStart(2, '0')).join(':');

    /** Gets the minute of the day on this screen's own clock. */
    function thisMinute() {
        const clock = new Date();
        return clock.getHours() * 60 + clock.getMinutes();
    }

    /** Tells whether a time lies between two others, all written as HH:mm. */
    function isBetween(now, start, end) {
        // Past midnight, as in 22:00 to 07:00, the start is the later of the two.
        return start < end ? now >= start && now < end : now >= start || now < end;
    }

    /** Gets the brightness, in percent, for a minute of the day. */
    function brightnessAt(look, minute) {
        return look.DimAtNight && isBetween(timeText(minute), look.NightStart, look.NightEnd)
            ? look.NightBrightness
            : look.Brightness;
    }

    /** Dims or brightens the running screensaver to suit the time. */
    function applyBrightness() {
        if (display)
            document.documentElement.style.setProperty('--ssaf-brightness', brightnessAt(display, thisMinute()) / 100);
    }

    // ---- Title and clock

    /**
     * Makes the layer over the pictures: shade, title, clock, black screen and dimming.
     * The settings page uses it too, for its preview.
     */
    function makeScreen(host) {
        const add = (parent, name) => {
            const node = document.createElement('div');
            node.className = 'ssaf-' + name;
            parent.append(node);
            return node;
        };
        const over = add(host, 'over');
        return {
            host: host,
            over: over,
            shade: add(over, 'shade'),
            name: add(over, 'name'),
            clock: add(over, 'clock'),
            black: add(over, 'black'),
            dim: add(over, 'dim'),
            title: null
        };
    }

    /**
     * Brings that layer up to date with the settings and the time. Called several times a second, so it only
     * changes what is different.
     */
    function paint(screen, look, minute) {
        const steps = look.MoveText ? Math.floor(Date.now() / 180000) : 0; // a new place every three minutes
        const move = steps
            ? 'translate(' +
              (Math.sin(steps * 2.4) * 1.5).toFixed(2) +
              '%, ' +
              (Math.cos(steps * 1.7) * 8).toFixed(2) +
              '%)'
            : 'none';
        const set = (name, value) => {
            if (screen.over.style.getPropertyValue(name) !== value) screen.over.style.setProperty(name, value);
        };
        set('--u', screen.host.clientWidth / 100 + 'px');
        screen.black.style.opacity =
            look.BlackScreen && isBetween(timeText(minute), look.BlackStart, look.BlackEnd) ? 1 : 0;
        if (look.ClockOnly) {
            const now = new Date();
            now.setHours(Math.floor(minute / 60), minute % 60);
            clocks.paint(screen, look, now);
            return;
        }
        clocks.clear(screen);
        set('--title', String(look.TitleSize / 100));
        set('--clock', String(look.ClockSize / 100));
        const text = look.ShowClock ? timeText(minute) : '';
        if (screen.clock.textContent !== text) screen.clock.textContent = text;
        screen.clock.style.fontWeight = weights[look.ClockWeight - 1];
        screen.name.style.transform = screen.clock.style.transform = move;
        screen.shade.style.opacity = look.ShowClock || look.ShowTitle ? 1 : 0;
        paintTitle(screen, look);
    }

    // The animation times are set in the plugin. When pictures change quickly they are cut short, in steps of 0.2
    // seconds like the sliders, so that everything still fits in the time each picture has.
    const longest = (look, share, limit) =>
        Math.min(limit, Math.max(200, Math.floor((look.PictureSeconds * share) / 200) * 200));

    /** Gets the longest times that fit, in milliseconds. The settings page limits its sliders to these. */
    const longestEffect = look => longest(look, 350, 4000);
    const longestTitle = look => longest(look, 200, 3000);

    /** Gets how long the chosen transition takes, in milliseconds. Each transition keeps its own time. */
    const effectTime = look => Math.min(look[look.Transition + 'Time'] || 0, longestEffect(look));

    /** Gets how long the title takes to come in or leave, in milliseconds. */
    const titleTime = look => (look.TitleEntrance === 'None' ? 1 : Math.min(look.TitleTime, longestTitle(look)));

    /** Gets how long the title waits after a picture has arrived: a second, or less when pictures change quickly. */
    const titleGap = look => Math.min(1000, look.PictureSeconds * 200);

    /** Gets how long before the picture goes the title starts to leave, so that it is gone in time. */
    const titleLead = look => Math.max(titleGap(look), titleTime(look) * 1.1);

    /** Sends a title back the way it came in. */
    function leave(box, duration) {
        if (box.ssafLeaving) return;
        box.ssafLeaving = true;
        const now = getComputedStyle(box); // it may still be on its way in
        box.animate(
            [
                { opacity: now.opacity, transform: now.transform },
                { opacity: 0, transform: box.ssafFrom || 'none' }
            ],
            { duration: box.ssafFrom ? duration : 1, easing: 'cubic-bezier(.8,0,.8,.2)', fill: 'both' }
        ).onfinish = () => box.remove();
    }

    /**
     * Shows the current title, or sends it away.
     *
     * screen.title is { Name, Year, Rating, LogoUrl }, or null while it is not known.
     * screen.titleGone is set shortly before the picture goes, so that the title leaves first.
     */
    function paintTitle(screen, look) {
        const title = look.ShowTitle && !screen.titleGone ? screen.title : null;
        const drawn = title ? look.TitleStyle + '|' + look.TitleEntrance + '|' + title.Name + '|' + title.LogoUrl : '';
        if (screen.drawn === drawn) return;
        screen.drawn = drawn;
        const old = Array.from(screen.name.children);
        old.forEach(box => leave(box, screen.titleGone ? titleTime(look) : 400));
        if (!title) return;
        old.forEach(box => {
            box.style.position = 'absolute';
            box.style.left = box.style.bottom = 0;
        }); // makes room for the new one
        const box = document.createElement('div');
        const enter = () => {
            if (box.ssafLeaving) return;
            const from = (box.ssafFrom = { Left: 'translateX(-130%)', Bottom: 'translateY(150%)', Fade: 'none' }[
                look.TitleEntrance
            ]);
            const pause = (screen.settled || 0) + titleGap(look) - Date.now();
            box.animate(
                [
                    { opacity: 0, transform: from || 'none' },
                    { opacity: 1, transform: 'none' }
                ],
                {
                    duration: titleTime(look),
                    delay: Math.max(old.length ? 350 : 0, pause),
                    easing: 'cubic-bezier(.2,.8,.2,1)',
                    fill: 'both'
                }
            );
            box.style.visibility = '';
        };
        const facts = document.createElement('small');
        box.style.visibility = 'hidden'; // until its logo has loaded
        screen.name.append(box);
        const words = document.createElement('b');
        words.textContent = title.Name;
        if (look.TitleStyle === 'Logo' && title.LogoUrl) {
            const logo = new Image();
            logo.alt = title.Name;
            box.className = 'ssaf-logo'; // the year and rating are centred under it
            const finish = () => {
                const { picture, aside } = trimmed(logo);
                const width = picture.naturalWidth || picture.width;
                const height = picture.naturalHeight || picture.height;
                // Some logos are saved far too small. Stretching one more than four times on a full HD screen only
                // gives a blur, so the title is written instead.
                if (Math.min(576 / width, 250 / height) > 4) {
                    logo.onerror();
                    return;
                }
                // The others all fill the same space, whatever size they were saved in.
                picture.style.width =
                    'calc(var(--u) * ' + Math.min(30, (13 * width) / height).toFixed(3) + ' * var(--title))';
                logo.replaceWith(picture);
                facts.style.left = aside + '%';
                enter();
            };
            // Reading a logo takes a television a moment, so it waits until the picture has arrived.
            logo.onload = () => setTimeout(finish, Math.max(0, (screen.settled || 0) - Date.now()));
            logo.onerror = () => {
                box.className = '';
                logo.replaceWith(words);
                enter();
            };
            logo.src = title.LogoUrl;
            box.append(logo);
        } else {
            box.append(words);
            enter();
        }

        facts.textContent = [title.Year, title.Rating].filter(Boolean).join('  ·  ');
        box.append(facts);
    }

    /**
     * Some logos have wide empty margins, more on one side than the other. Cutting them off lets the line below sit centred.
     * "aside" is how far the solid lettering is off that centre, in percent: Dune has a faint streak of light on one side.
     */
    function trimmed(logo) {
        try {
            const canvas = document.createElement('canvas');
            const width = (canvas.width = logo.naturalWidth),
                height = (canvas.height = logo.naturalHeight);
            const pen = canvas.getContext('2d', { willReadFrequently: true });
            pen.drawImage(logo, 0, 0);
            const pixels = pen.getImageData(0, 0, width, height).data;
            let left = width,
                right = -1,
                top = height,
                bottom = -1,
                solidLeft = width,
                solidRight = -1;
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    const strength = pixels[(y * width + x) * 4 + 3];
                    if (strength < 40) continue;
                    left = Math.min(left, x);
                    right = Math.max(right, x);
                    top = Math.min(top, y);
                    bottom = y;
                    if (strength < 200) continue;
                    solidLeft = Math.min(solidLeft, x);
                    solidRight = Math.max(solidRight, x);
                }
            }

            if (right < 0) return { picture: logo, aside: 0 };
            canvas.width = right - left + 1;
            canvas.height = bottom - top + 1;
            pen.drawImage(logo, -left, -top);
            const aside = solidRight < 0 ? 0 : ((solidLeft + solidRight - left - right) / 2 / canvas.width) * 100;
            return { picture: canvas, aside: aside };
        } catch (error) {
            return { picture: logo, aside: 0 }; // the browser would not let the picture be read
        }
    }

    // ---- Pictures

    let ready = []; // pictures loaded ahead of time: { url, image, done }

    /**
     * Loads a picture and unpacks it, so that showing it takes no work in the middle of an effect.
     * Returns the entry in the list above, which has a promise for when it is done.
     */
    function load(url) {
        const known = ready.find(entry => entry.url === url);
        if (known) return known;
        const image = new Image();
        const entry = { url: url, image: image };
        entry.done = new Promise((resolve, reject) => {
            image.onload = () => {
                // Some browsers cannot unpack ahead of time. The picture can be shown all the same.
                if (image.decode) image.decode().then(resolve, resolve);
                else resolve();
            };
            image.onerror = reject;
        });
        entry.done.catch(() => {
            ready = ready.filter(other => other !== entry); // so that it is tried again next time
        });
        image.src = url;
        ready.push(entry);
        return entry;
    }

    /** Gets the pictures around the one on screen ready: the next two, and the previous one. Lets go of all others. */
    function loadAround(url) {
        const swiper = slideshow();
        if (!swiper || !swiper.virtual) return;
        const slides = swiper.virtual.slides;
        const place = swiper.activeIndex;
        // Jellyfin's own code for a slide is the only place that has the exact address of its picture.
        const addressOf = i => {
            const code = slides[i] ? swiper.params.virtual.renderSlide(slides[i], i) : '';
            return (/data-original="([^"]+)"/.exec(code) || [])[1];
        };
        const wanted = [place + 1, place + 2, place - 1].map(addressOf).filter(Boolean);
        ready = ready.filter(entry => entry.url === url || wanted.includes(entry.url));
        wanted.forEach(load);
    }

    /**
     * Brings a picture onto a stage with the chosen effect, or at once. The settings page uses this too, for its preview.
     */
    function play(stage, url, look, atOnce, onShown) {
        const effect = atOnce ? 'None' : look.Transition;
        const entry = load(url);
        const next = entry.image;
        stage.ssafNext = next;
        const show = () => {
            ready = ready.filter(other => other !== entry);
            if (stage.ssafNext !== next) return; // a newer picture was asked for while this one loaded
            const old = Array.from(stage.children).filter(node => node !== next);
            const first = old.length === 0;
            // The first picture has none to push aside, so it fades in.
            const time = first && effect === 'Slide' ? 1200 : effectTime(look);
            const run = (node, frames, duration, delay) =>
                node.animate(frames, { duration: duration, delay: delay || 0, easing: 'ease-in-out', fill: 'both' });
            stage.append(next);
            // Tells how many milliseconds the picture takes to arrive.
            if (onShown) onShown(effect === 'None' ? 0 : time);

            let entrance = null;
            if (effect === 'Slide' && !first) {
                old.forEach(node => run(node, [{ transform: 'none' }, { transform: 'translateX(-100%)' }], time));
                entrance = run(next, [{ transform: 'translateX(100%)' }, { transform: 'none' }], time);
            } else if (effect === 'Black' && !first) {
                old.forEach(node => run(node, [{ opacity: 1 }, { opacity: 0 }], time / 2));
                entrance = run(next, [{ opacity: 0 }, { opacity: 1 }], time / 2, time / 2);
            } else if (effect === 'Wipe' && !first) {
                entrance = run(next, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], time);
            } else if (effect !== 'None') {
                entrance = run(next, [{ opacity: 0 }, { opacity: 1 }], time);
            }

            if (effect === 'Zoom') {
                next.style.transformOrigin = 20 + Math.random() * 60 + '% ' + (20 + Math.random() * 60) + '%';
                next.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }], {
                    duration: look.PictureSeconds * 1000 + time + 300, // until the next one covers it
                    fill: 'both'
                });
            }

            const clear = () => old.forEach(node => node.remove());
            if (entrance) entrance.onfinish = clear;
            else clear();
        };
        entry.done.then(show, () => {
            /* The picture could not be loaded, so the last one stays. */
        });
    }

    const tipTime = 4500; // how long the tip at the start stays, in milliseconds

    // For the settings page, which draws its preview with the same code.
    window.ScreensaverAgeFilter = {
        play: play,
        makeScreen: makeScreen,
        showTip: showTip,
        endTip: endTip,
        tipTime: tipTime,
        paint: paint,
        titleLead: titleLead,
        effectTime: effectTime,
        titleTime: titleTime,
        longestEffect: longestEffect,
        longestTitle: longestTitle,
        brightnessAt: brightnessAt
    };

    // ---- Following Jellyfin's slideshow

    // Jellyfin's slideshow keeps running underneath and decides which picture is next; the stage covers it.
    // "Slide" is Jellyfin's own effect, so only the title and clock are drawn over it.
    let screen = null; // the layer over the pictures, from makeScreen
    let stage = null; // holds the pictures, or null with the Slide effect
    let shown = null; // the slide on screen
    let instantly = false; // the next picture comes without an effect, after a key press
    let listKey = null; // identifies the list of titles this run started with
    let menu = null; // the open menu or information screen: { box, options, rows, chosen, ... }
    let goodbye = 0; // timer that sends the title off
    let resume = 0; // timer that carries on after a pause
    let forward = true; // the direction of the last step, to skip a blocked picture the same way
    let blocked = []; // pictures and titles blocked during this run
    let undo = []; // the same, for as long as this run can take them back: { slide, wholeTitle, place }

    /** Sends a request about a picture to the plugin. */
    const call = (path, slide, wholeTitle) =>
        window.ApiClient.ajax({
            type: 'POST',
            url: window.ApiClient.getUrl('ScreensaverAgeFilter/' + path, {
                itemId: slide.id,
                index: slide.index,
                wholeTitle: !!wholeTitle
            }),
            dataType: 'json'
        });

    let selected = null; // what was selected on the page behind
    let empty = null; // the empty link

    /**
     * Keeps the browser from showing a link's address on top of the pictures.
     *
     * The browser shows it in a corner when the link was selected, or lay under the mouse pointer, as the
     * screensaver started. A pointer that rests does not always make it go away. A selected link goes before the one
     * under the pointer, so this selects an empty link, which has no address to show. Afterwards the page gets back
     * what was selected.
     */
    function releaseLink(dialog) {
        const active = document.activeElement;
        const free = !active || active === document.body || active === empty;
        if (dialog) {
            if (active === empty && dialog.contains(empty)) return;
            if (!free && active.matches('input, textarea, select, iframe, [contenteditable]')) return;
            if (!free) selected = active;
            if (!empty) {
                empty = document.createElement('a');
                empty.setAttribute('href', 'http://:');
                empty.setAttribute('aria-hidden', 'true');
                empty.tabIndex = -1;
                empty.style.cssText =
                    'position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;outline:0;pointer-events:none';
                empty.addEventListener('click', event => event.preventDefault());
            }
            if (!dialog.contains(empty)) dialog.append(empty);
            empty.focus({ preventScroll: true, focusVisible: true });
        } else if (empty) {
            empty.remove();
            empty = null;
            if (free && selected && selected.isConnected) selected.focus({ preventScroll: true });
            selected = null;
        }
    }

    /** Runs five times a second: notices when a screensaver starts, changes its picture or ends, and draws to match. */
    function followSlideshow() {
        followTurning();
        const running = document.body.classList.contains('screensaver-noScroll');
        const plain = running && clockAsked ? document.querySelector('.logoScreenSaver') : null;
        const dialog = running ? document.querySelector('.slideshowDialog') || plain : null;
        releaseLink(dialog);
        if (!running) document.body.classList.remove('ssaf-still');
        if (!dialog || !display) {
            // While a screensaver fades out its dialog is still there, so leave the last picture on it.
            if (!running || !screen || !screen.host.isConnected) {
                clearTimeout(resume);
                screen = stage = shown = listKey = menu = null;
                blocked = [];
                undo = [];
                ready = [];
            }
            return;
        }

        if (!screen || screen.host !== dialog) {
            screen = makeScreen(dialog);
            setTimeout(() => document.body.classList.add('ssaf-still'), 2000);
            screen.over.classList.toggle('ssaf-light', television);
            stage = shown = null;
            listKey = display.ListKey;
            if (display.ClockOnly && display.ClockCountdown) askCountdown();
            if (showsWeather()) askWeather();
        }

        if (plain && !display.ClockOnly) return; // about to close, see followList
        paint(screen, display, thisMinute());
        if (display.ClockOnly) return;
        const native = display.Transition === 'Slide';
        if (native && stage) {
            stage.remove();
            stage = shown = null;
            dialog.classList.remove('ssaf-covered');
        } else if (!native && !stage) {
            stage = document.createElement('div');
            stage.className = 'ssaf-stage';
            dialog.append(stage);
            dialog.classList.add('ssaf-covered');
            shown = null;
        }

        if (native && slideshow()) slideshow().params.speed = effectTime(display);
        watchForLeaving();
        const node = dialog.querySelector('.swiper-slide-active');
        const url = node && node.getAttribute('data-original');
        if (!url || (shown && shown.url === url)) return;
        const slide = {
            url: url,
            id: node.getAttribute('data-itemid'),
            index: Number((/\/Backdrop\/(\d+)/.exec(url) || [0, 0])[1])
        };
        slide.key = slide.id + ':' + slide.index;
        shown = slide;
        if (menu && !menu.reading) describe();
        if (blocked.includes(slide.id) || blocked.includes(slide.key)) {
            const swiper = slideshow();
            step(forward || !swiper || swiper.isBeginning);
            return;
        }

        const here = screen;
        const showTitle = title => {
            slide.title = title;
            if (shown === slide && slide.visible) here.title = title;
        };
        const onShown = arrival => {
            here.settled = Date.now() + arrival;
            here.titleGone = false;
            slide.visible = true;
            here.title = slide.title || null;
            hint(here, arrival);
            // Not during the effect, which needs all the power there is.
            if (!native) setTimeout(() => screen === here && shown === slide && loadAround(url), arrival);
        };
        if (native) onShown(effectTime(display));
        else play(stage, url, display, instantly, onShown);
        instantly = false;
        call('Shown', slide)
            .then(title => {
                title.LogoUrl = title.LogoTag
                    ? window.ApiClient.getScaledImageUrl(slide.id, { type: 'Logo', maxWidth: 800, tag: title.LogoTag })
                    : null;
                showTitle(title);
                if (menu && !menu.reading && shown === slide) menu.refresh();
            })
            .catch(() => {
                /* The picture is shown without its title. */
            });
    }

    /** Jellyfin's slideshow counts down to its next picture; the title goes first. */
    function watchForLeaving() {
        const swiper = slideshow();
        const clock = swiper && swiper.autoplay;
        const wait = clock ? clock.timeLeft - titleLead(display) : NaN;
        if (!shown || !shown.visible || screen.titleGone || !clock.running || clock.paused || !(wait < 250)) return;
        if (!swiper.virtual || swiper.virtual.slides.length < 2) return; // the only picture stays
        const here = screen;
        const slide = shown;
        clearTimeout(goodbye);
        goodbye = setTimeout(
            () => {
                if (screen !== here || shown !== slide || !clock.running) return;
                here.titleGone = true;
                paint(here, display, thisMinute());
            },
            Math.max(0, wait)
        );
    }

    /** Shows a short message at the top for a few seconds. */
    function note(text) {
        const box = document.createElement('div');
        const words = document.createElement('span');
        box.className = 'ssaf-note';
        words.textContent = text;
        box.append(words);
        screen.over.append(box);
        setTimeout(() => box.remove(), 4000);
    }

    /** Gets the Swiper object behind Jellyfin's slideshow, if one is running. */
    const slideshow = () => {
        const container = screen && screen.host.querySelector('.slideshowSwiperContainer');
        return container && container.swiper;
    };

    // ---- Arrow keys

    /**
     * The arrow keys, which every remote control has: left and right step through the pictures, up and down open a
     * menu for the one on screen. The pictures wait meanwhile, so the wrong one is not blocked by pressing too late.
     * Returns false for keys that should close the screensaver as usual.
     */
    function useKey(key) {
        if (display.ClockOnly || Number(screen.black.style.opacity)) return false;
        if (menu && menu.reading) {
            pause();
            if (key === 'ArrowLeft' || key === 'ArrowRight') choose(menu.chosen + (key === 'ArrowRight' ? 1 : -1));
            else if (key === 'Enter') press();
            else if (key === 'Back') carryOn();
        } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
            pause();
            step(key === 'ArrowRight');
        } else if (menu) {
            pause();
            if (key === 'ArrowUp' || key === 'ArrowDown') choose(menu.chosen + (key === 'ArrowDown' ? 1 : -1));
            else if (key === 'Enter') press();
            else if (key === 'Back') carryOn();
        } else if ((key === 'ArrowUp' || key === 'ArrowDown') && shown) {
            pause();
            openMenu();
        } else {
            return false;
        }

        return true;
    }

    /** Carries out the chosen option. Most of them close the menu first. */
    function press() {
        const option = menu.options[menu.chosen];
        if (!option.stays) carryOn();
        option.run();
    }

    /** Holds the picture after a key press. The slideshow carries on by itself if no other key follows. */
    function pause() {
        screen.keyUsed = true;
        dropHint(screen);
        const swiper = slideshow();
        if (swiper && swiper.autoplay) swiper.autoplay.stop();
        clearTimeout(goodbye);
        screen.titleGone = false; // the picture stays, so its title comes back
        clearTimeout(resume);
        resume = setTimeout(carryOn, menu && menu.reading ? 60000 : 10000); // reading takes longer
    }

    /** Closes the menu or information screen and lets the slideshow go on. */
    function carryOn() {
        clearTimeout(resume);
        if (menu) {
            const box = menu.box;
            if (!calm)
                box.animate(
                    [
                        { opacity: 1, transform: 'none' },
                        { opacity: 0, transform: menu.reading ? 'none' : 'translateY(8%) scale(.98)' }
                    ],
                    { duration: 180, easing: 'ease-in', fill: 'both' }
                );
            setTimeout(() => box.remove(), calm ? 0 : 180);
        }

        if (screen) screen.over.classList.remove('ssaf-reading');
        menu = null;
        const swiper = slideshow();
        if (swiper && swiper.autoplay) swiper.autoplay.start();
    }

    /** Goes to the next or the previous picture. After the last one it starts again. */
    function step(onward) {
        const swiper = slideshow();
        if (!swiper) return;
        instantly = true;
        forward = onward;
        if (!onward && !swiper.isBeginning) swiper.slidePrev();
        else if (onward && !swiper.isEnd) swiper.slideNext();
        else if (onward) swiper.slideTo(0);
    }

    // ---- Drawing help

    // The person has asked their device for less movement.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /** Brings a box in with a short movement. */
    const arrive = (box, from) => {
        if (!calm)
            box.animate(
                [
                    { opacity: 0, transform: from },
                    { opacity: 1, transform: 'none' }
                ],
                { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }
            );
    };

    // The icons, drawn as lines on a 24 by 24 grid.
    const heart = 'M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 2.7c0 6.1-8.5 11.2-8.5 11.2z';
    const shapes = {
        play: 'M7 4.5v15l12-7.5z',
        list: 'M4 6h16M4 12h16M4 18h16',
        love: heart,
        loved: heart,
        info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5.5M12 7.5v.1',
        block: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.7 5.7l12.6 12.6',
        hide: 'M4 4l16 16M10 5.3A10 10 0 0 1 12 5c5.5 0 9 5 9.5 7a12 12 0 0 1-2.6 4M6.6 7A12.5 12.5 0 0 0 2.5 12c.5 2 4 7 9.5 7a10 10 0 0 0 4.6-1.1',
        undo: 'M8 5L3.5 9.5 8 14M4 9.5h10a5.5 5.5 0 0 1 0 11h-3',
        next: 'M5 12h14M13 6l6 6-6 6',
        left: 'M8.5 12l6-6.5v13z',
        right: 'M15.5 12l-6-6.5v13z',
        up: 'M12 8.5l6.5 6h-13z',
        down: 'M12 15.5l6.5-6h-13z',
        back: 'M19 12H5M11 6l-6 6 6 6'
    };

    const solid = ['play', 'loved', 'left', 'right', 'up', 'down']; // the ones that are filled in

    /** Makes one of the icons above. */
    function draw(shape) {
        const make = name => document.createElementNS('http://www.w3.org/2000/svg', name);
        const icon = make('svg');
        const path = make('path');
        icon.setAttribute('viewBox', '0 0 24 24');
        if (solid.includes(shape)) icon.setAttribute('class', 'full');
        path.setAttribute('d', shapes[shape]);
        icon.append(path);
        return icon;
    }

    /** Writes a choice: its icon and its words. */
    function label(row, text, shape) {
        row.textContent = '';
        row.append(draw(shape), text);
    }

    // Browsers built into televisions, which have far less power than a computer.
    const television = /Web0S|webOS|Tizen|SMART-TV|SmartTV|NetCast|BRAVIA|Android.*TV|CrKey|AFT[A-Z]/.test(
        navigator.userAgent
    );

    // Phones and tablets have no arrow keys.
    const handheld =
        window.matchMedia('(pointer: coarse)').matches && /Mobi|iPhone|iPad|Android(?!.*TV)/.test(navigator.userAgent);

    /** Draws the tip about the arrow keys on a layer, and returns it. */
    function showTip(over) {
        const box = document.createElement('div');
        const inside = document.createElement('span');
        const part = (keys, text) => {
            keys.forEach(shape => {
                const key = document.createElement('i');
                key.append(draw(shape));
                inside.append(key);
            });
            const words = document.createElement('b');
            words.textContent = text;
            inside.append(words);
        };
        box.className = 'ssaf-hint';
        part(['left', 'right'], TEXT.change);
        part(['up', 'down'], TEXT.start);
        box.append(inside);
        over.append(box);
        arrive(box, 'translateY(-40%)');
        return box;
    }

    /** Takes the tip away with a short movement. */
    function endTip(box) {
        if (!calm)
            box.animate(
                [
                    { opacity: 1, transform: 'none' },
                    { opacity: 0, transform: 'translateY(-40%)' }
                ],
                { duration: 400, easing: 'ease-in', fill: 'both' }
            );
        setTimeout(() => box.remove(), calm ? 0 : 400);
    }

    /** On the first picture of each run, tells for a moment what the arrow keys do. */
    function hint(here, arrival) {
        if (here.hinted) return;
        here.hinted = true;
        if (handheld || !display.ArrowKeys) return;
        setTimeout(() => {
            if (screen !== here || here.keyUsed || Number(here.black.style.opacity)) return;
            here.hint = showTip(here.over);
            setTimeout(() => dropHint(here), tipTime);
        }, arrival + 1000);
    }

    /** Takes that tip away, also as soon as a key is used. */
    function dropHint(here) {
        if (here.hint) endTip(here.hint);
        here.hint = null;
    }

    // ---- The menu

    /** Opens the menu. The picture can change while it is open, so each choice looks up the one on screen. */
    function openMenu() {
        const box = document.createElement('div');
        const add = (tag, text) => {
            const node = document.createElement(tag);
            node.textContent = text || '';
            box.append(node);
            return node;
        };
        const film = () => !shown.title || shown.title.IsMovie;
        const last = undo[undo.length - 1];
        const options = [
            { name: () => (film() ? [TEXT.watch, 'play'] : [TEXT.open, 'list']), run: () => watch(shown) },
            { name: () => [TEXT.info, 'info'], run: () => openInfo(shown) },
            { name: () => loveName(shown), run: () => love(shown) },
            { name: () => [TEXT.block, 'block'], run: () => block(false) },
            { name: () => [TEXT.hide, 'hide'], run: () => block(true) },
            last && { name: () => [last.wholeTitle ? TEXT.unhide : TEXT.unblock, 'undo'], run: () => unblock(last) },
            { name: () => [TEXT.close, 'next'], run: () => {} }
        ].filter(Boolean);
        box.className = 'ssaf-menu';
        const glow = add('i');
        const title = add('b');
        const rows = options.map(() => add('div'));
        add('small', TEXT.hint);
        screen.over.append(box);
        menu = { box: box, options: options, rows: rows, glow: glow, chosen: 0 };
        menu.refresh = () => {
            title.textContent = shown.title ? shown.title.Name : '';
            rows.forEach((row, i) => label(row, ...options[i].name()));
        };
        describe();
        choose(0);
        arrive(box, 'translateY(8%) scale(.98)');
    }

    /** Brings the open menu up to date with the picture on screen: its name, its colour, and whether it is a favourite. */
    function describe() {
        const slide = shown;
        const here = screen;
        const api = window.ApiClient;
        menu.refresh();
        colour(slide);
        if (slide.loved !== undefined) return;
        api.getItem(api.getCurrentUserId(), slide.id)
            .then(item => {
                if (slide.loved === undefined) slide.loved = !!(item.UserData || {}).IsFavorite;
                if (screen === here && shown === slide && menu && !menu.reading) menu.refresh();
            })
            .catch(() => {
                /* It then offers to add it, which does no harm to one that is a favourite already. */
            });
    }

    /** Gets the words and icon for the favourites choice. */
    const loveName = slide => (slide.loved ? [TEXT.unlove, 'loved'] : [TEXT.love, 'love']);

    /**
     * Adds a title to the favourites, or removes it. Favourites are Jellyfin's own, of the person signed in on this
     * screen. The change shows at once, and is taken back if the server refuses it.
     */
    function love(slide, changed) {
        const api = window.ApiClient;
        const before = slide.loved;
        slide.loved = !before;
        if (changed) changed();
        api.updateFavoriteStatus(api.getCurrentUserId(), slide.id, !before)
            .then(() => {
                if (screen) note(before ? TEXT.unloved : TEXT.loved);
            })
            .catch(() => {
                slide.loved = before;
                if (changed) changed();
                if (screen) note(TEXT.loveFailed);
            });
    }

    /** Puts a small copy of the picture behind the menu of a television. Stretching it that far blurs it by itself. */
    function frost(small) {
        if (!television || !menu || menu.reading) return;
        const glass = menu.glass || document.createElement('canvas');
        const pen = glass.getContext('2d');
        glass.width = 32;
        glass.height = 18;
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(small, 0, 0, 32, 18);
        if (menu.glass) return;
        menu.glass = glass;
        glass.style.setProperty('--height', screen.host.clientHeight + 'px');
        menu.box.prepend(glass);
    }

    /** Gives the highlight the picture's strongest colour. */
    function colour(slide) {
        const here = screen;
        const use = () => {
            if (screen !== here || shown !== slide) return;
            here.over.style.setProperty('--tint', slide.tint);
            frost(slide.small);
        };
        if (slide.tint) {
            use();
            return;
        }
        const small = new Image();
        small.crossOrigin = 'anonymous';
        small.onload = () => {
            try {
                slide.tint = strongest(small);
                slide.small = small;
            } catch (error) {
                return; // the last colour stays
            }
            use();
        };
        small.src = window.ApiClient.getScaledImageUrl(slide.id, {
            type: 'Backdrop',
            index: slide.index,
            maxWidth: 96
        });
    }

    /**
     * Finds a picture's strongest colour by weighing its colours in 24 groups, then lightens it until dark letters
     * read well on it.
     */
    function strongest(picture) {
        const canvas = document.createElement('canvas');
        canvas.width = 48;
        canvas.height = 27;
        const pen = canvas.getContext('2d');
        pen.drawImage(picture, 0, 0, 48, 27);
        const dots = pen.getImageData(0, 0, 48, 27).data;
        const groups = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
        let all = 0;
        for (let i = 0; i < dots.length; i += 4) {
            const [r, g, b] = [dots[i], dots[i + 1], dots[i + 2]];
            const top = Math.max(r, g, b);
            const range = top - Math.min(r, g, b);
            if (top < 40 || range < 24) continue; // nearly black or grey
            const hue = ((top === r ? (g - b) / range : top === g ? 2 + (b - r) / range : 4 + (r - g) / range) + 6) % 6;
            const weight = (range / top) * range;
            const group = groups[Math.floor(hue * 4) % 24];
            [weight, r * weight, g * weight, b * weight].forEach((value, n) => {
                group[n] += value;
            });
            all += weight;
        }

        if (all < 4000) return '#e4e8f0'; // hardly any colour in the picture
        const best = groups.reduce((a, b) => (b[0] > a[0] ? b : a));
        let rgb = best.slice(1);
        const top = Math.max(...rgb);
        rgb = rgb.map(value => (value * 235) / top);
        const light = () =>
            rgb
                .map(value => value / 255)
                .map(value => (value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)))
                .reduce((sum, value, n) => sum + value * [0.2126, 0.7152, 0.0722][n], 0);
        while (light() < 0.36) rgb = rgb.map(value => value + (255 - value) * 0.06);
        return 'rgb(' + rgb.map(Math.round).join(', ') + ')';
    }

    // ---- Information screen

    /** Opens the information screen: the poster, the write-up and a few facts, with a button to start watching. */
    async function openInfo(slide) {
        const here = screen;
        const api = window.ApiClient;
        let item = null;
        pause();
        try {
            item = await api.getItem(api.getCurrentUserId(), slide.id);
        } catch (error) {
            if (screen === here) {
                note(TEXT.infoFailed);
                carryOn();
            }
            return;
        }

        if (screen !== here || shown !== slide || menu) return; // something else was chosen meanwhile
        const make = (parent, className, text, tag) => {
            const node = document.createElement(tag || 'div');
            if (className) node.className = className;
            if (text) node.textContent = text;
            parent.append(node);
            return node;
        };
        const count = (number, name) => number + ' ' + name + (number === 1 ? '' : 's');
        const length = minutes =>
            [minutes >= 60 && Math.floor(minutes / 60) + ' h', minutes % 60 && (minutes % 60) + ' min']
                .filter(Boolean)
                .join(' ');
        const film = item.Type === 'Movie';
        const series = item.Type === 'Series';
        const seen = item.UserData || {};
        const minutes = film ? Math.round((item.RunTimeTicks || 0) / 6e8) : 0;
        const at = Math.min(minutes, Math.round((seen.PlaybackPositionTicks || 0) / 6e8));
        const box = make(screen.over, 'ssaf-info');
        if (item.ImageTags && item.ImageTags.Primary) {
            const poster = make(box, '', '', 'img');
            poster.onerror = () => poster.remove();
            poster.src = api.getScaledImageUrl(item.Id, {
                type: 'Primary',
                maxWidth: 700,
                tag: item.ImageTags.Primary
            });
        }

        const about = make(box, 'about');
        make(about, '', item.Name, 'b');
        const facts = make(about, 'facts');
        const fact = (text, className) => {
            if (text) make(facts, className, text, 'span');
        };
        const lastYear = item.Status === 'Ended' && item.EndDate ? new Date(item.EndDate).getFullYear() : 0;
        fact(
            item.ProductionYear &&
                (lastYear > item.ProductionYear ? item.ProductionYear + ' to ' + lastYear : String(item.ProductionYear))
        );
        if (minutes) fact(length(minutes));
        if (series)
            fact(
                [
                    item.ChildCount && count(item.ChildCount, 'season'),
                    item.RecursiveItemCount && count(item.RecursiveItemCount, 'episode')
                ]
                    .filter(Boolean)
                    .join(', ')
            );
        fact(item.CustomRating || item.OfficialRating, 'rated');
        if (item.CommunityRating) fact(item.CommunityRating.toFixed(1), 'star');
        if (item.CriticRating) fact(TEXT.critics + ' ' + Math.round(item.CriticRating) + '%');
        if ((item.Genres || []).length) make(about, 'kinds', item.Genres.slice(0, 5).join(', '));
        const words = new DOMParser()
            .parseFromString((item.Overview || '').replace(/<br\s*\/?>/gi, ' '), 'text/html')
            .body.textContent.trim();
        const story = words ? make(about, 'story', words) : null;
        const cast = make(about, '');
        const people = (type, name, most) => {
            const names = (item.People || [])
                .filter(person => person.Type === type)
                .slice(0, most)
                .map(person => person.Name);
            if (!names.length) return;
            const line = make(cast, 'people');
            make(line, '', name, 'i');
            make(line, '', names.join(', '), 'span');
        };
        people('Director', TEXT.director, 2);
        people('Actor', TEXT.starring, 4);
        if (at) make(make(about, 'done'), '').style.width = (at / minutes) * 100 + '%';
        const acts = make(about, 'acts');
        slide.loved = !!seen.IsFavorite;
        const options = [
            {
                name: () =>
                    film ? [at ? TEXT.resume : TEXT.watch, 'play'] : [series ? TEXT.episodes : TEXT.open, 'list'],
                run: () => watch(slide)
            },
            { name: () => loveName(slide), run: () => love(slide, write), stays: true },
            { name: () => [TEXT.back, 'back'], run: () => {} }
        ];
        const rows = options.map(() => make(acts));
        const write = () => rows.forEach((row, i) => label(row, ...options[i].name()));
        write();
        const left = minutes - at;
        if (left)
            make(
                acts,
                '',
                (at ? length(left) + ' ' + TEXT.left + ' ' : TEXT.ends + ' ') + timeText((thisMinute() + left) % 1440),
                'span'
            );
        else if (series && seen.UnplayedItemCount && seen.UnplayedItemCount < item.RecursiveItemCount)
            make(acts, '', count(seen.UnplayedItemCount, 'episode') + ' ' + TEXT.toWatch, 'span');
        // As much of a long write-up as there is room for.
        const room = box.clientHeight - 2 * parseFloat(getComputedStyle(box).paddingTop);
        for (let lines = 9; story && lines > 1; lines--) {
            story.style.webkitLineClamp = lines;
            if (about.offsetHeight <= room) break;
        }

        screen.over.classList.add('ssaf-reading');
        menu = { box: box, options: options, rows: rows, chosen: 0, reading: true };
        colour(slide);
        choose(0);
        arrive(box, 'none');
        pause();
    }

    /** Highlights a choice, and slides the coloured bar to it in the menu. */
    function choose(index) {
        menu.chosen = Math.max(0, Math.min(menu.rows.length - 1, index));
        menu.rows.forEach((row, i) => row.classList.toggle('chosen', i === menu.chosen));
        if (!menu.glow) return;
        const row = menu.rows[menu.chosen];
        menu.glow.style.height = row.offsetHeight + 'px';
        menu.glow.style.transform = 'translateY(' + row.offsetTop + 'px)';
    }

    // ---- Starting a film

    /**
     * Presses a play button of Jellyfin's own, made for the moment. It needs nothing but the page itself.
     * Returns false where Jellyfin has not loaded what brings such a button to life.
     */
    async function pressPlay(item, wait) {
        const box = document.createElement('div');
        const button = document.createElement('button');
        const facts = {
            action: 'resume',
            id: item.Id,
            serverid: item.ServerId,
            type: item.Type,
            mediatype: item.MediaType || 'Video',
            isfolder: 'false',
            positionticks: (item.UserData || {}).PlaybackPositionTicks || 0
        };
        box.setAttribute('is', 'emby-itemscontainer');
        box.setAttribute('data-multiselect', 'false');
        box.style.display = 'none';
        button.className = 'itemAction';
        Object.keys(facts).forEach(name => button.setAttribute('data-' + name, facts[name]));
        box.append(button);
        document.body.append(box);
        await wait(100); // older browsers bring it to life a moment later
        const alive = box.classList.contains('itemsContainer');
        if (alive) button.click();
        box.remove();
        return alive;
    }

    /**
     * Closes the screensaver and starts the film, from where it was left if it was partly watched.
     * A series opens its page, to choose an episode; so does a film that will not start.
     */
    async function watch(slide) {
        const api = window.ApiClient;
        const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
        const host = screen.host;
        let item = null;
        pause();
        try {
            item = await api.getItem(api.getCurrentUserId(), slide.id);
        } catch (error) {
            if (screen) note(TEXT.openFailed);
            return;
        }

        lastKey = Date.now(); // or it would come straight back
        window.dispatchEvent(new MouseEvent('click')); // Jellyfin closes the screensaver itself
        for (let i = 0; i < 30 && host.isConnected; i++) await wait(100);
        await wait(300);
        if (item.Type === 'Movie') {
            try {
                const started = async () => {
                    for (let i = 0; i < 150; i++) {
                        if (document.querySelector('.videoPlayerContainer')) return true;
                        await wait(100);
                    }
                    return false;
                };
                if (await pressPlay(item, wait)) {
                    if (await started()) return;
                    throw new Error('It did not start.');
                }

                // Otherwise asks the server to have this very screen play it, as the "play on" button of another device
                // would. That needs a live connection to the server, which a screen left on for long can lose.
                const sessions = await api.getJSON(api.getUrl('Sessions', { deviceId: api.deviceId() }));
                const own = sessions.find(
                    session => session.UserId === api.getCurrentUserId() && session.SupportsMediaControl
                );
                await api.ajax({
                    type: 'POST',
                    url: api.getUrl('Sessions/' + own.Id + '/Playing', {
                        playCommand: 'PlayNow',
                        itemIds: item.Id,
                        startPositionTicks: (item.UserData || {}).PlaybackPositionTicks || 0
                    })
                });
                if (await started()) return;
            } catch (error) {
                // Its page opens instead.
            }
        }

        window.location.hash = '#/details?id=' + item.Id + '&serverId=' + item.ServerId;
    }

    // ---- Blocking

    /** Blocks the picture on screen or hides its whole title, and moves on at once. */
    function block(wholeTitle) {
        const slide = shown;
        const swiper = slideshow();
        const place = swiper ? swiper.activeIndex : 0;
        const entry = wholeTitle ? slide.id : slide.key;
        blocked.push(entry);
        step(true);
        call('Block', slide, wholeTitle)
            .then(result => {
                // This screen has already dropped the picture, so it need not start again for the new list.
                display.ListKey = result.ListKey;
                if (!screen) return;
                listKey = result.ListKey;
                if (result.CanUndo) undo.push({ slide: slide, wholeTitle: wholeTitle, place: place });
                note(
                    (wholeTitle ? TEXT.hidden : result.KidsOnly ? TEXT.blockedKids : TEXT.blocked) +
                        ' ' +
                        (result.CanUndo ? TEXT.undoHere : TEXT.undoSettings)
                );
            })
            .catch(() => {
                blocked = blocked.filter(other => other !== entry);
                if (screen) note(TEXT.blockFailed);
            });
    }

    /** Takes back what was blocked last, and shows it again. */
    function unblock(last) {
        const here = screen;
        call('Unblock', last.slide, last.wholeTitle)
            .then(result => {
                display.ListKey = result.ListKey;
                if (screen !== here) return;
                listKey = result.ListKey;
                undo = undo.filter(other => other !== last);
                blocked = blocked.filter(other => other !== (last.wholeTitle ? last.slide.id : last.slide.key));
                const swiper = slideshow();
                instantly = true;
                if (swiper) swiper.slideTo(last.place);
                note(last.wholeTitle ? TEXT.unhidden : TEXT.unblocked);
            })
            .catch(() => {
                if (screen) note(TEXT.unblockFailed);
            });
    }

    // ---- Settings from the server

    /**
     * Closes a running screensaver when other titles become allowed, as it keeps the list it started with.
     * The same goes for a change between pictures and the clock.
     * Jellyfin starts it again within seconds, with the new list. Only Jellyfin's own closing code sees this click.
     */
    function followList() {
        const pictures = !!screen && screen.host.classList.contains('slideshowDialog');
        const old = pictures ? display.ClockOnly || display.ListKey !== listKey : !!display && !display.ClockOnly;
        if (screen && (!menu || menu.reading) && listKey && old) {
            listKey = null;
            // The clock takes a moment to fade out, and Jellyfin then says that no screensaver runs. One that had
            // started in that moment would run on without this script noticing it.
            notBefore = Date.now() + 1500;
            window.dispatchEvent(new MouseEvent('click'));
        }
    }

    /** Asks what the clock counts down to. Only for someone signed in, as it may be a birthday. */
    function askCountdown() {
        const api = window.ApiClient;
        if (!api || !api.getCurrentUserId()) return;
        api.getJSON(api.getUrl('ScreensaverAgeFilter/Countdown'))
            .then(day => {
                display.CountdownName = day.Name;
                display.CountdownDate = day.Date;
            })
            .catch(() => {
                /* The clock shows without it. */
            });
    }

    /** Tells whether the clock can come with a sky that follows the weather. */
    function showsWeather() {
        if (!display.ClockOnly || !display.ClockWeather) return false;
        return display.ClockRandomBackground
            ? !display.ClockBackgroundsOut.includes('Sky')
            : display.ClockBackground === 'Sky';
    }

    /** Asks for the weather, for the clock's sky. Without an answer the sky is the usual one. */
    function askWeather() {
        const api = window.ApiClient;
        const clocks = window.ScreensaverAgeFilterClocks;
        if (!api || !api.getCurrentUserId() || !clocks) return;
        api.fetch({ type: 'GET', url: api.getUrl('ScreensaverAgeFilter/Weather') })
            .then(response => (response.status === 200 ? response.json() : null))
            .then(weather => (clocks.weather = weather))
            .catch(() => {
                /* The last weather stays. */
            });
    }

    let nextChange = 0; // timer for the next start or end of children's hours

    /** Asks the server for the plugin's settings. Keeps the last known ones if it does not answer. */
    async function refresh() {
        try {
            const response = await fetch(address, { cache: 'no-store' });
            if (!response.ok) return;
            const last = display;
            display = await response.json();
            document.documentElement.classList.toggle('ssaf-clocks', display.ClockOnly);
            if (last) Object.assign(display, { CountdownName: last.CountdownName, CountdownDate: last.CountdownDate });
            if (display.ClockOnly && display.ClockCountdown) askCountdown();
            if (showsWeather()) askWeather();
            values = display.ManageBrowsers
                ? {
                      screensaver: 'backdropscreensaver',
                      screensaverTime: String(display.StartAfterSeconds),
                      backdropScreensaverInterval: String(display.PictureSeconds)
                  }
                : null;
            applyBrightness();
            followList();
            clearTimeout(nextChange);
            // Children's hours start and end on time, not at the next regular check.
            if (display.ListChangesIn > 0 && display.ListChangesIn < 60)
                nextChange = setTimeout(refresh, display.ListChangesIn * 1000);
        } catch (error) {
            // The server is restarting or out of reach: keep the last known settings.
        }
    }

    refresh();

    // Screens left open pick up a change within a minute.
    setInterval(refresh, 60000);
    // Works from the last known settings, so dimming starts on time even if the server is out of reach.
    setInterval(applyBrightness, 10000);
    setInterval(followSlideshow, 200);
})();
