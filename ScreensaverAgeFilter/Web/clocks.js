// Draws the clock-only screensaver: eight faces, four backgrounds, and the lines around them.
// Sent to the browser in front of browser.js, which decides when it shows. The settings page uses it for its
// preview and for the small pictures on its buttons.
// Written for the older browsers built into televisions, so newer script and style features are avoided.
(function () {
    'use strict';

    const source = document.currentScript.src; // the plugin's address, for the pictures

    // Every word on the clock, together so they can be translated.
    const TEXT = {
        mornings: ['Good night', 'Good morning', 'Good afternoon', 'Good evening'],
        exactly: 'It is',
        after: 'It is just after',
        nearly: 'It is nearly',
        past: ' past',
        to: ' to',
        oclock: "o'clock",
        noon: 'noon',
        midnight: 'midnight',
        hours: 'twelve one two three four five six seven eight nine ten eleven'.split(' '),
        fives: ['', 'five', 'ten', 'quarter', 'twenty', 'twenty-five', 'half'],
        moons: [
            'New moon',
            'Waxing crescent',
            'First quarter',
            'Waxing gibbous',
            'Full moon',
            'Waning gibbous',
            'Last quarter',
            'Waning crescent'
        ],
        week: 'Week ',
        until: (days, name) => days + ' days until ' + name,
        tomorrow: name => name + ' is tomorrow',
        today: name => name + ' is today'
    };

    const colors = {
        White: '#f4f6fb',
        Ice: '#9fe0ff',
        Blue: '#5aa2ff',
        Green: '#4be08a',
        Amber: '#ffb84d',
        Red: '#ff5a52',
        Pink: '#ff8ad0'
    };

    // For each thickness, from 1 (thin) to 5 (bold): the letters' weight, and the lines' width on a dial of 100.
    const weights = [200, 300, 400, 600, 800];

    // The fonts for the digital and stacked faces. All but the first are small files with only digits. "size" makes their
    // digits about as tall as the others', and the weights go from the thinnest they have to the boldest. The ones
    // that come in one weight have "lines" instead: how wide a line is drawn around the digits to make them bolder.
    // "files" says that each weight is a file of its own.
    const types = {
        Clean: { size: 1, weights: weights },
        Rounded: { size: 1.02, weights: [300, 400, 500, 600, 700] },
        Narrow: { size: 0.9, weights: [200, 300, 400, 550, 700] },
        Vintage: { size: 1.07, weights: [100, 250, 400, 550, 700] },
        Elegant: { size: 0.96, weights: [400, 500, 600, 750, 900] },
        Tech: { size: 1.06, weights: [300, 400, 500, 600, 700], files: true },
        Futuristic: { size: 0.98, weights: [400, 500, 600, 750, 900] },
        Arcade: { size: 0.7, weights: [400, 400, 400, 400, 400], lines: [0, 0.01, 0.02, 0.035, 0.05] },
        Typewriter: { size: 1.04, weights: [400, 400, 400, 400, 400], lines: [0, 0.006, 0.012, 0.022, 0.032] },
        Handwritten: { size: 1.3, weights: [400, 475, 550, 625, 700] }
    };

    /**
     * Sets a box in the chosen font and thickness. Its height stays the same, whatever the font, and all digits stand
     * on the same line: that is 0.4 below the middle of the box.
     */
    function setType(box, look) {
        const type = types[look.ClockFont] || types.Clean;
        if (type !== types.Clean) box.style.fontFamily = '"ssaf-' + look.ClockFont + '", "ssaf-clock", sans-serif';
        box.style.fontWeight = type.weights[look.ClockStroke - 1];
        if (type.lines) box.style.webkitTextStroke = type.lines[look.ClockStroke - 1] + 'em';
        box.style.fontSize = type.size + 'em';
        box.style.lineHeight = 0.76 / type.size;
        box.style.position = 'relative';
        box.style.top = 0.4 / type.size - 0.4 + 'em';
        return box;
    }
    const lines = [1.2, 1.8, 2.6, 3.8, 5.4];

    // Which lights are on for each digit of the "Dots" face, in five columns and seven rows.
    const dots = {
        0: '01110100011000110001100011000101110',
        1: '00100011000010000100001000010001110',
        2: '01110100010000100010001000100011111',
        3: '11111000100010000010000011000101110',
        4: '00010001100101010010111110001000010',
        5: '11111100001111000001000011000101110',
        6: '00110010001000011110100011000101110',
        7: '11111000010001000100010000100001000',
        8: '01110100011000101110100011000101110',
        9: '01110100011000101111000010001001100',
        ':': '0010100',
        ' ': '00000000000000000000000000000000000'
    };

    // The sky's colours, top and bottom, at some hours of the day. The hours between are mixed from their neighbours.
    const skies = [
        [0, [4, 6, 14], [10, 15, 36]],
        [5, [10, 15, 38], [40, 36, 74]],
        [6.5, [30, 54, 100], [184, 104, 70]],
        [8.5, [38, 88, 138], [92, 136, 166]],
        [13, [26, 82, 140], [76, 132, 172]],
        [17, [34, 78, 128], [168, 128, 84]],
        [19, [34, 42, 88], [180, 86, 62]],
        [20.5, [15, 24, 50], [58, 40, 78]],
        [22, [5, 7, 18], [12, 18, 42]],
        [24, [4, 6, 14], [10, 15, 36]]
    ];

    // How much each kind of weather greys the sky, from 0 to 1. The server sends these names.
    const glooms = {
        Clear: 0,
        Cloudy: 0.12,
        Overcast: 0.6,
        Haze: 0.3,
        Fog: 0.6,
        Rain: 0.6,
        Sleet: 0.65,
        Snow: 0.5,
        Hail: 0.75,
        Thunder: 0.8
    };

    // What falls from the sky: how many in a tile for each strength, and the seconds a near and a far one take to
    // cross it.
    const falls = {
        Rain: { counts: [30, 70, 130], times: [0.62, 0.9] },
        Thunder: { counts: [70, 110, 150], times: [0.55, 0.8] },
        Sleet: { counts: [40, 70, 110], times: [0.9, 1.4] },
        Snow: { counts: [35, 75, 130], times: [9, 14] },
        Hail: { counts: [25, 45, 70], times: [0.6, 0.85] }
    };

    // Every length is a multiple of --u, a hundredth of the screen's width, or of --f, which is --u at the chosen size.
    const style = document.createElement('style');
    style.textContent = `
        .ssaf-only,
        .ssaf-only .behind,
        .ssaf-only .behind div {
            position: absolute;
            top: 0;
            right: 0;
            bottom: 0;
            left: 0;
        }
        .ssaf-only {
            --f: calc(var(--u) * var(--size, 1));
            overflow: hidden;
            background: #000;
            color: var(--ink);
            font-family: "ssaf-clock", "Noto Sans", sans-serif;
            line-height: 1;
            transition: opacity 0.6s;
        }
        /* Jellyfin's logo screensaver runs underneath and is not seen. */
        .ssaf-clocks .logoScreenSaver {
            background: #000;
        }
        .ssaf-clocks .logoScreenSaverImage {
            display: none;
        }

        /* The middle of the screen, which holds everything. It wanders a little to protect the screen. */
        .ssaf-only .middle {
            position: absolute;
            top: 0;
            right: 0;
            bottom: 0;
            left: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 20s ease-in-out;
        }
        .ssaf-only .content {
            flex: none;
            text-align: center;
            white-space: nowrap;
        }
        /* Named twice, to win from the rule for the menu's icons in browser.js, which lie in the same layer. */
        .ssaf-only.ssaf-only svg {
            display: block;
            overflow: visible;
            margin: 0 auto;
            fill: none;
            stroke: none;
            stroke-linecap: butt;
            stroke-linejoin: miter;
        }

        /* The lines above and below the clock. */
        .ssaf-only .greeting,
        .ssaf-only .date {
            font-size: calc(var(--f) * 3);
            font-weight: 300;
            color: rgba(255, 255, 255, 0.82);
        }
        .ssaf-only .greeting {
            margin-bottom: calc(var(--f) * 2.6);
        }
        .ssaf-only .date {
            margin-top: calc(var(--f) * 2.8);
        }
        .ssaf-only .more {
            display: flex;
            justify-content: center;
            margin-top: calc(var(--f) * 2.4);
            font-size: calc(var(--f) * 1.9);
            color: rgba(255, 255, 255, 0.62);
        }
        .ssaf-only .more span {
            display: flex;
            align-items: center;
            margin: 0 calc(var(--f) * 1.6);
        }
        .ssaf-only .more b {
            margin-left: 0.45em;
            font-weight: 600;
            color: rgba(255, 255, 255, 0.9);
        }
        .ssaf-only.ssaf-only .more svg {
            width: 1.3em;
            height: 1.3em;
            margin: 0 0.55em 0 0;
        }

        /* The digits of these three reach the bottom of their box, so they get some room. */
        .ssaf-only .digital,
        .ssaf-only .stacked,
        .ssaf-only .path + div {
            padding-bottom: calc(var(--f) * 1.3);
        }

        /* Digital */
        .ssaf-only .digital {
            display: flex;
            align-items: flex-end;
            justify-content: center;
            font-size: calc(var(--f) * 19);
            line-height: 0.76;
        }
        .ssaf-only .digital span {
            margin-left: 0.45em;
            font-size: 0.32em;
            line-height: 0.76;
            opacity: 0.6;
        }

        /* Stacked */
        .ssaf-only .stacked {
            font-size: calc(var(--f) * 19);
            line-height: 0.76;
        }
        .ssaf-only .stacked > div + div {
            margin-top: 0.14em;
            opacity: 0.5;
        }

        /* Flip */
        .ssaf-only .flip {
            display: flex;
            justify-content: center;
            font-size: calc(var(--f) * 15);
        }
        .ssaf-only .flip .leaf {
            position: relative;
            width: 1.4em;
            height: 1.2em;
            margin: 0 0.06em;
            perspective: 5em;
        }
        .ssaf-only .flip .half {
            position: absolute;
            left: 0;
            right: 0;
            height: 50%;
            overflow: hidden;
            background: #1b1e25;
        }
        .ssaf-only .flip .half span {
            position: absolute;
            left: 0;
            right: 0;
            height: 200%;
            line-height: 1.2em;
        }
        .ssaf-only .flip .upper {
            top: 0;
            border-radius: 0.12em 0.12em 0 0;
            transform-origin: 50% 100%;
        }
        .ssaf-only .flip .upper span {
            top: 0;
        }
        .ssaf-only .flip .lower {
            bottom: 0;
            border-radius: 0 0 0.12em 0.12em;
            background: #15171d;
            transform-origin: 50% 0;
        }
        .ssaf-only .flip .lower span {
            bottom: 0;
        }
        .ssaf-only .flip .leaf::after {
            content: "";
            position: absolute;
            z-index: 1;
            top: 50%;
            left: 0;
            right: 0;
            height: 0.024em;
            margin-top: -0.012em;
            background: #000;
        }
        .ssaf-only .flip small {
            align-self: flex-end;
            margin: 0 0 0.3em 0.5em;
            font-size: 0.26em;
            opacity: 0.6;
        }

        /* In words */
        .ssaf-only .words {
            font-size: calc(var(--f) * 10);
            line-height: 1.12;
        }
        .ssaf-only .words small {
            display: block;
            margin-bottom: 0.5em;
            font-size: 0.34em;
            font-weight: 300;
            color: rgba(255, 255, 255, 0.62);
        }
        .ssaf-only .words div {
            color: #fff;
        }
        .ssaf-only .words div + div {
            color: var(--ink);
        }

        /* The faces that are drawings. */
        .ssaf-only .dial {
            width: calc(var(--f) * 34);
            height: calc(var(--f) * 34);
        }
        .ssaf-only .dots circle {
            fill: currentColor;
            opacity: 0.09;
        }
        .ssaf-only .dots .on {
            opacity: 1;
        }
        .ssaf-only .path {
            width: calc(var(--f) * 62);
            height: calc(var(--f) * 24);
        }
        .ssaf-only .path + div {
            margin-top: calc(var(--f) * 2.4);
            font-size: calc(var(--f) * 8.5);
            line-height: 0.76;
        }

        /* The backgrounds. Only see-through and place change, which costs a television next to nothing. */
        .ssaf-only .glow div {
            top: -30%;
            right: auto;
            bottom: auto;
            left: -20%;
            width: 90%;
            height: 130%;
            opacity: 0.34;
            background: radial-gradient(closest-side, var(--ink), transparent);
            will-change: transform;
            animation: ssaf-wander 48s ease-in-out infinite alternate;
        }
        .ssaf-only .glow div + div {
            top: 10%;
            left: 40%;
            opacity: 0.22;
            background: radial-gradient(closest-side, var(--ink2), transparent);
            animation-duration: 67s;
            animation-direction: alternate-reverse;
        }
        @keyframes ssaf-wander {
            from {
                transform: translate(-12%, 14%);
            }
            to {
                transform: translate(26%, -10%);
            }
        }
        .ssaf-only .stars div {
            right: auto;
            bottom: auto;
            width: calc(var(--u) * 0.13);
            height: calc(var(--u) * 0.13);
            border-radius: 50%;
        }
        .ssaf-only .stars div + div {
            width: calc(var(--u) * 0.24);
            height: calc(var(--u) * 0.24);
            animation: ssaf-twinkle 7s ease-in-out infinite alternate;
        }
        .ssaf-only .stars div + div + div {
            animation-duration: 11s;
            animation-direction: alternate-reverse;
        }
        /* On the Stars background the stars glide on without end, the bright ones faster, so none stays in one place. Each
           layer holds the same stars twice, side by side, and starts again after exactly one of them. */
        .ssaf-only .gliding div {
            will-change: transform;
            animation: ssaf-glide 840s linear infinite;
        }
        .ssaf-only .gliding div + div {
            animation:
                ssaf-glide 560s linear infinite,
                ssaf-twinkle 7s ease-in-out infinite alternate;
        }
        .ssaf-only .gliding div + div + div {
            animation:
                ssaf-glide 400s linear infinite,
                ssaf-twinkle 11s ease-in-out infinite alternate-reverse;
        }
        @keyframes ssaf-glide {
            from {
                transform: translateX(calc(var(--u) * -103));
            }
            to {
                transform: none;
            }
        }
        /* The sky: what moves in it only slides, as drawings that are made once. */
        .ssaf-only .behind .sun,
        .ssaf-only .behind .halo,
        .ssaf-only .behind .moon {
            right: auto;
            bottom: auto;
            width: calc(var(--u) * 5.2);
            height: calc(var(--u) * 5.2);
            margin: calc(var(--u) * -2.6) 0 0 calc(var(--u) * -2.6);
            border-radius: 50%;
        }
        .ssaf-only .behind .halo {
            width: calc(var(--u) * 46);
            height: calc(var(--u) * 46);
            margin: calc(var(--u) * -23) 0 0 calc(var(--u) * -23);
            background: radial-gradient(closest-side, currentColor, transparent);
        }
        .ssaf-only .behind .moon {
            background: radial-gradient(closest-side, rgba(200, 216, 255, 0.2), transparent);
            width: calc(var(--u) * 16);
            height: calc(var(--u) * 16);
            margin: calc(var(--u) * -8) 0 0 calc(var(--u) * -8);
        }
        .ssaf-only.ssaf-only .moon svg {
            width: 28%;
            height: 28%;
            margin: 36%;
        }
        /* A band of clouds is as wide as the screen and a little more, twice in a row, so that it has no end. */
        .ssaf-only .behind .clouds {
            top: 1%;
            right: auto;
            bottom: auto;
            width: calc(var(--u) * 240);
            height: calc(var(--u) * 30);
            white-space: nowrap;
            font-size: 0;
            will-change: transform;
            animation: ssaf-drift 420s linear infinite;
        }
        .ssaf-only .behind .far {
            top: 7%;
            animation-duration: 900s;
        }
        .ssaf-only .clouds canvas {
            width: 50%;
            height: 100%;
        }
        @keyframes ssaf-drift {
            from {
                transform: translateX(-50%);
            }
            to {
                transform: none;
            }
        }
        /* The view goes from left to right in a minute and back in the next. What is near passes faster than what is
           far, and nothing stays in the same place, which protects OLED screens. */
        .ssaf-only.ssaf-only .hills {
            position: absolute;
            left: 0;
            bottom: -1px;
            height: calc(var(--u) * 18.67);
        }
        .ssaf-only .behind .night,
        .ssaf-only.ssaf-only .hills {
            will-change: transform;
            animation: ssaf-pan 60s cubic-bezier(0.3, 0, 0.7, 1) infinite alternate;
        }
        @keyframes ssaf-pan {
            from {
                transform: none;
            }
            to {
                transform: translateX(calc(var(--u) * var(--pan)));
            }
        }
        .ssaf-only .behind .mist {
            top: auto;
            bottom: 0;
            animation-duration: 260s;
        }
        /* Rain and the like: one large picture that slides down by exactly one tile, so that it has no end. */
        .ssaf-only .behind .fall {
            top: -30%;
            right: auto;
            bottom: auto;
            left: calc(var(--u) * -20);
            width: calc(var(--u) * 140);
            height: 160%;
        }
        .ssaf-only .fall canvas,
        .ssaf-only .gust {
            position: absolute;
            left: 0;
            will-change: transform;
            animation: ssaf-down 1s linear infinite;
        }
        .ssaf-only .fall canvas {
            top: calc(var(--u) * -32);
        }
        .ssaf-only .fall canvas + canvas {
            top: calc(var(--u) * -20);
            opacity: 0.6;
            animation-name: ssaf-down-far;
        }
        @keyframes ssaf-down {
            to {
                transform: translateY(calc(var(--u) * 32));
            }
        }
        @keyframes ssaf-down-far {
            to {
                transform: translateY(calc(var(--u) * 20));
            }
        }
        /* Televisions draw one layer less. */
        .ssaf-light .ssaf-only .fall canvas + canvas {
            display: none;
        }
        .ssaf-only .gust {
            top: 26%;
            left: calc(var(--u) * -90);
            animation-name: ssaf-gust;
        }
        @keyframes ssaf-gust {
            to {
                transform: translateX(calc(var(--u) * 90));
            }
        }
        /* Birds and planes cross the screen once. The way is given in --u, so it stays right when the size changes. */
        .ssaf-only .behind .guest {
            right: auto;
            bottom: auto;
            will-change: transform;
            animation: ssaf-cross 30s linear forwards;
        }
        @keyframes ssaf-cross {
            from {
                transform: translate(calc(var(--u) * var(--x1)), calc(var(--u) * var(--y1))) scaleX(var(--turn));
            }
            to {
                transform: translate(calc(var(--u) * var(--x2)), calc(var(--u) * var(--y2))) scaleX(var(--turn));
            }
        }
        .ssaf-only.ssaf-only .guest svg,
        .ssaf-only .guest canvas {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            height: 100%;
        }
        .ssaf-only.ssaf-only .guest .blink {
            animation: ssaf-turns 1.3s steps(1) infinite;
        }
        @keyframes ssaf-turns {
            0% {
                opacity: 1;
            }
            50% {
                opacity: 0;
            }
        }
        /* Lightning: two soft flashes, never more in a second, as faster ones can harm some people. */
        .ssaf-only .behind .flash {
            background: rgba(214, 224, 255, 0.4);
        }
        .ssaf-only .behind .flash,
        .ssaf-only.ssaf-only .bolt {
            opacity: 0;
            animation: ssaf-flash 23s linear 3s infinite;
        }
        .ssaf-only.ssaf-only .bolt {
            position: absolute;
            top: 0;
            left: 0;
            width: calc(var(--u) * 100);
            height: calc(var(--u) * 50);
        }
        .ssaf-only.ssaf-only .bolt + .bolt {
            animation-duration: 37s;
            animation-delay: 14s;
        }
        @keyframes ssaf-flash {
            0% {
                opacity: 0;
            }
            0.6% {
                opacity: 0.9;
            }
            1.8% {
                opacity: 0.15;
            }
            2.8% {
                opacity: 0.7;
            }
            5% {
                opacity: 0;
            }
        }
        .ssaf-only .behind .falling {
            top: 14%;
            right: auto;
            bottom: auto;
            left: 70%;
            width: calc(var(--u) * 11);
            height: calc(var(--u) * 0.16);
            border-radius: 1em;
            background: linear-gradient(90deg, #fff, transparent);
            opacity: 0;
            animation: ssaf-fall 47s linear 9s infinite;
        }
        @keyframes ssaf-fall {
            0% {
                opacity: 0;
                transform: rotate(-24deg) translateX(0);
            }
            0.5% {
                opacity: 0.9;
            }
            2.2% {
                opacity: 0;
                transform: rotate(-24deg) translateX(calc(var(--u) * -38));
            }
            100% {
                opacity: 0;
                transform: rotate(-24deg) translateX(calc(var(--u) * -38));
            }
        }
        /* On a bright sky the writing needs a soft shadow, and the small lines more strength. */
        .ssaf-only.sky .content {
            text-shadow: 0 0 calc(var(--u) * 0.9) rgba(4, 14, 34, 0.55);
        }
        .ssaf-only.sky .date,
        .ssaf-only.sky .greeting,
        .ssaf-only.sky .words small,
        .ssaf-only.sky .more {
            color: rgba(255, 255, 255, 0.94);
        }
        @keyframes ssaf-twinkle {
            from {
                opacity: 0.25;
            }
            to {
                opacity: 1;
            }
        }
        /* The small pictures on the settings page stand still, and so does everything for who asked for less movement. */
        .ssaf-only.still,
        .ssaf-only.still * {
            animation: none !important;
            transition: none !important;
        }
        @media (prefers-reduced-motion: reduce) {
            .ssaf-only .behind * {
                animation: none !important;
            }
            .ssaf-only .behind .fall,
            .ssaf-only .behind .gust {
                display: none;
            }
        }
    `;
    document.head.append(style);

    // ---- Drawing help

    /** Makes an element inside another. */
    function add(parent, tag, className) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        parent.append(node);
        return node;
    }

    /** Makes a shape inside a drawing, or the drawing itself. */
    function shape(parent, tag, values) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        Object.keys(values).forEach(name => node.setAttribute(name, values[name]));
        parent.append(node);
        return node;
    }

    /** Changes a text only when it is different, as this runs several times a second. */
    function write(node, text) {
        if (node.textContent !== text) node.textContent = text;
    }

    const two = number => String(number).padStart(2, '0');

    // ---- The faces

    // Each one builds itself in a box and returns a function that sets the time. That time is { h, m, s } with the
    // hour from 0 to 23, "hour" and "minute" as written, "half" (am or pm, or nothing) and "live", which is false the first time.
    const faces = {
        /** Large digits, with small seconds. */
        Digital: (box, look) => {
            const face = add(box, 'div', 'digital');
            const time = setType(add(add(face, 'div'), 'div'), look);
            const small = look.ClockSeconds || look.ClockTwelve ? add(face, 'span') : null;
            return now => {
                write(time, now.hour + ':' + now.minute);
                if (small) write(small, [look.ClockSeconds && two(now.s), now.half].filter(Boolean).join(' '));
            };
        },

        /** The hours above the minutes. */
        Stacked: (box, look) => {
            const face = add(box, 'div', 'stacked');
            const hour = setType(add(add(face, 'div'), 'div'), look);
            const minute = setType(add(add(face, 'div'), 'div'), look);
            return now => {
                write(hour, now.hour.length < 2 ? '0' + now.hour : now.hour);
                write(minute, now.minute);
            };
        },

        /** Leaves that fall, as on an old station clock. */
        Flip: (box, look) => {
            const face = add(box, 'div', 'flip');
            const leaf = () => {
                const node = add(face, 'div', 'leaf');
                const half = place => add(add(node, 'div', 'half ' + place), 'span');
                const upper = half('upper');
                const lower = half('lower');
                let old = null;
                return (text, live) => {
                    if (old === text) return;
                    const before = old;
                    old = text;
                    upper.textContent = text;
                    if (!live || before === null) {
                        lower.textContent = text;
                        return;
                    }
                    // The upper half falls with the old number on it, then the lower half lands with the new one.
                    const falling = half('upper');
                    const landing = half('lower');
                    falling.textContent = before;
                    landing.textContent = text;
                    falling.parentNode.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], {
                        duration: 260,
                        easing: 'ease-in',
                        fill: 'both'
                    });
                    landing.parentNode.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], {
                        duration: 260,
                        delay: 260,
                        easing: 'ease-out',
                        fill: 'both'
                    }).onfinish = () => {
                        lower.textContent = text;
                        falling.parentNode.remove();
                        landing.parentNode.remove();
                    };
                };
            };
            const hour = leaf();
            const minute = leaf();
            const second = look.ClockSeconds ? leaf() : null;
            const half = look.ClockTwelve ? add(face, 'small') : null;
            return now => {
                hour(now.hour, now.live);
                minute(now.minute, now.live);
                if (second) second(two(now.s), now.live);
                if (half) write(half, now.half);
            };
        },

        /** The time as people say it, to the nearest five minutes. */
        Words: box => {
            const face = add(box, 'div', 'words');
            const lead = add(face, 'small');
            const first = add(face, 'div');
            const second = add(face, 'div');
            return now => {
                const over = now.m % 5;
                const five = (over < 3 ? now.m - over : now.m + 5 - over) / 5; // 12 is the next full hour
                const hour = (now.h + (five > 6 ? 1 : 0)) % 24;
                const name = TEXT.hours[hour % 12];
                write(lead, over === 0 ? TEXT.exactly : over < 3 ? TEXT.after : TEXT.nearly);
                if (five % 12) {
                    write(first, five > 6 ? TEXT.fives[12 - five] + TEXT.to : TEXT.fives[five] + TEXT.past);
                    write(second, name);
                } else {
                    write(first, hour % 12 ? name : '');
                    write(second, hour % 12 ? TEXT.oclock : hour ? TEXT.noon : TEXT.midnight);
                }
            };
        },

        /** Hands on a dial. */
        Analogue: (box, look) => {
            const face = shape(box, 'svg', { viewBox: '0 0 100 100', class: 'dial' });
            const line = lines[look.ClockStroke - 1];
            for (let i = 0; i < 60; i++) {
                const hour = i % 5 === 0;
                shape(face, 'line', {
                    x1: 50,
                    x2: 50,
                    y1: 2,
                    y2: hour ? 8 : 4.5,
                    stroke: '#fff',
                    'stroke-width': hour ? 1.1 : 0.5,
                    'stroke-linecap': 'round',
                    opacity: hour ? 0.75 : 0.35,
                    transform: 'rotate(' + i * 6 + ' 50 50)'
                });
            }
            const hand = (end, width, color, start) =>
                shape(face, 'line', {
                    x1: 50,
                    x2: 50,
                    y1: start || 50,
                    y2: end,
                    stroke: color || 'currentColor',
                    'stroke-width': width,
                    'stroke-linecap': 'round'
                });
            const hour = hand(26, line * 1.5);
            const minute = hand(12, line);
            const accent = look.ClockColor === 'Red' ? '#fff' : '#ff5a52';
            const second = look.ClockSeconds ? hand(10, 0.7, accent, 58) : null;
            shape(face, 'circle', { cx: 50, cy: 50, r: line * 0.9 + 0.8, fill: second ? accent : 'currentColor' });
            const turn = (node, degrees) => node.setAttribute('transform', 'rotate(' + degrees + ' 50 50)');
            return now => {
                turn(hour, (now.h % 12) * 30 + now.m / 2);
                turn(minute, now.m * 6 + (second ? now.s / 10 : 0));
                if (second) turn(second, now.s * 6);
            };
        },

        /** Rings that fill up: the hours outside, then the minutes and the seconds. */
        Rings: (box, look) => {
            const face = shape(box, 'svg', { viewBox: '0 0 100 100', class: 'dial' });
            const width = lines[look.ClockStroke - 1] * 1.1;
            const ring = (place, strength) => {
                const r = 49 - width / 2 - place * (width + 2.2);
                const round = 2 * Math.PI * r;
                const values = { cx: 50, cy: 50, r: r, stroke: 'currentColor', 'stroke-width': width };
                shape(face, 'circle', values).setAttribute('opacity', 0.14);
                const arc = shape(face, 'circle', values);
                arc.setAttribute('opacity', strength);
                arc.setAttribute('stroke-linecap', 'round');
                arc.setAttribute('transform', 'rotate(-90 50 50)');
                return share => arc.setAttribute('stroke-dasharray', (round * share).toFixed(2) + ' ' + round);
            };
            const hour = ring(0, 1);
            const minute = ring(1, 0.75);
            const second = look.ClockSeconds ? ring(2, 0.5) : null;
            const time = shape(face, 'text', {
                x: 50,
                y: 56.4,
                'text-anchor': 'middle',
                'font-size': 18,
                fill: '#fff'
            });
            return now => {
                hour(((now.h % 12) + now.m / 60) / 12);
                minute((now.m + now.s / 60) / 60);
                if (second) second(now.s / 60);
                write(time, now.hour + ':' + now.minute);
            };
        },

        /** A board of small lights. */
        Dots: (box, look) => {
            const length = look.ClockSeconds ? 8 : 5;
            const face = shape(box, 'svg', { class: 'dots' });
            const radius = [0.24, 0.3, 0.36, 0.42, 0.48][look.ClockStroke - 1];
            const places = [];
            let left = 0;
            for (let i = 0; i < length; i++) {
                const wide = i % 3 === 2 ? 1 : 5; // every third sign is a colon
                const lights = [];
                for (let n = 0; n < wide * 7; n++)
                    lights.push(
                        shape(face, 'circle', {
                            cx: left + (n % wide) + 0.5,
                            cy: Math.floor(n / wide) + 0.5,
                            r: radius
                        })
                    );
                places.push(lights);
                left += wide + 1;
            }
            face.setAttribute('viewBox', '0 0 ' + (left - 1) + ' 7');
            // Both sizes are given, as browsers do not always work out the width of a drawing from its height.
            const height = look.ClockSeconds ? 11.5 : 15;
            face.style.height = 'calc(var(--f) * ' + height + ')';
            face.style.width = 'calc(var(--f) * ' + ((height * (left - 1)) / 7).toFixed(2) + ')';
            let old = '';
            return now => {
                const text = now.hour.padStart(2, ' ') + ':' + now.minute + (look.ClockSeconds ? ':' + two(now.s) : '');
                if (text === old) return;
                places.forEach((lights, i) => {
                    if (text[i] === old[i]) return;
                    lights.forEach((light, n) => light.setAttribute('class', dots[text[i]][n] === '1' ? 'on' : ''));
                });
                old = text;
            };
        },

        /** The sun on its way over the horizon, highest at noon. */
        Sun: (box, look) => {
            const face = shape(box, 'svg', { viewBox: '0 0 100 38', class: 'path' });
            const height = hour => 19 + 15 * Math.cos((hour / 12) * Math.PI);
            const line = lines[look.ClockStroke - 1] * 0.3;
            const way = (from, to) => {
                const points = [];
                for (let hour = from; hour < to; hour += 0.25)
                    points.push(((hour / 24) * 100).toFixed(2) + ',' + height(hour).toFixed(2));
                points.push(((to / 24) * 100).toFixed(2) + ',' + height(to).toFixed(2));
                return points.join(' ');
            };
            shape(face, 'line', { x1: 0, x2: 100, y1: 19, y2: 19, stroke: '#fff', 'stroke-width': 0.2, opacity: 0.4 });
            shape(face, 'polyline', { points: way(0, 24), stroke: '#fff', 'stroke-width': line, opacity: 0.2 });
            const done = shape(face, 'polyline', {
                stroke: 'currentColor',
                'stroke-width': line,
                'stroke-linecap': 'round'
            });
            const halo = shape(face, 'circle', { r: 5, fill: 'currentColor' });
            const sun = shape(face, 'circle', { r: 2.4, stroke: 'currentColor', 'stroke-width': 0.6 });
            const time = add(box, 'div');
            return now => {
                const hour = now.h + now.m / 60;
                const up = hour >= 6 && hour < 18;
                done.setAttribute('points', way(0, hour));
                [halo, sun].forEach(node => {
                    node.setAttribute('cx', (hour / 24) * 100);
                    node.setAttribute('cy', height(hour));
                });
                sun.setAttribute('fill', up ? 'currentColor' : '#000');
                halo.setAttribute('opacity', up ? 0.22 : 0);
                write(
                    time,
                    now.hour +
                        ':' +
                        now.minute +
                        (look.ClockSeconds ? ':' + two(now.s) : '') +
                        (now.half && ' ' + now.half)
                );
            };
        }
    };

    // ---- The sky

    /** Gives the same row of numbers from 0 to 1 every time it starts with the same seed. */
    function dice(seed) {
        let last = seed;
        return () => (last = (last * 16807) % 2147483647) / 2147483647;
    }

    /** Mixes two colours, each given as three numbers. */
    const blend = (a, b, share) => a.map((value, i) => Math.round(value + (b[i] - value) * share));

    const rgb = color => 'rgb(' + color.join() + ')';

    /**
     * Paints a band of clouds, each made of many soft puffs on a flat base, darker underneath.
     */
    function drawClouds(canvas, clouds, light, shade) {
        const pen = canvas.getContext('2d');
        canvas.width = 960; // a band is 120 hundredths of the screen wide, so this is 8 dots for each
        canvas.height = 240;
        clouds.forEach(cloud => {
            const chance = dice(cloud.seed);
            const wide = cloud.size;
            for (let i = 0; i < 30; i++) {
                const aside = (chance() + chance() + chance()) / 1.5 - 1; // mostly near the middle
                const radius = wide * (0.09 + chance() * 0.13) * (1 - Math.abs(aside) * 0.55);
                // What leaves at one edge comes in at the other, so the band can follow itself.
                const x = cloud.x + aside * wide * 0.72;
                const y = cloud.y - radius * 0.7 - chance() * wide * 0.15 * (1 - Math.abs(aside));
                [x - 960, x, x + 960].forEach(at => {
                    if (at + radius < 0 || at - radius > 960) return;
                    const puff = pen.createRadialGradient(at, y, 0, at, y, radius);
                    const low = Math.max(0, Math.min(1, (y - cloud.y + wide * 0.22) / (wide * 0.2)));
                    const color = blend(light, shade, low * 0.7).join();
                    puff.addColorStop(0, 'rgba(' + color + ', 0.5)');
                    puff.addColorStop(0.55, 'rgba(' + color + ', 0.26)');
                    puff.addColorStop(1, 'rgba(' + color + ', 0)');
                    pen.fillStyle = puff;
                    pen.fillRect(at - radius, y - radius, radius * 2, radius * 2);
                });
            }
        });
    }

    /** Writes the outline of a row of hills, on a drawing 20 high. */
    function ridge(height, wide) {
        const points = [];
        for (let x = 0; x <= wide + 1.5; x += 1.5) points.push(x + ' ' + height(x).toFixed(2));
        return 'M0 20L' + points.join('L') + 'V22H0z';
    }

    /**
     * Makes a picture of repeated tiles. It is kept coarse and stretched, which suits what moves this fast and is light
     * for a television. All sizes are in hundredths of the screen's width; "draw" gets a tile with 15 dots for each.
     */
    function tiled(parent, wide, high, tileWide, tileHigh, zoom, draw) {
        const dots = 9;
        const tile = document.createElement('canvas');
        tile.width = tileWide * dots;
        tile.height = tileHigh * dots;
        const pen = tile.getContext('2d');
        pen.scale((dots / 15) * zoom, (dots / 15) * zoom);
        draw(pen, (tileWide * 15) / zoom, (tileHigh * 15) / zoom);
        const whole = add(parent, 'canvas');
        whole.width = wide * dots;
        whole.height = Math.ceil(high) * dots;
        whole.style.width = 'calc(var(--u) * ' + wide + ')';
        whole.style.height = 'calc(var(--u) * ' + Math.ceil(high) + ')';
        const brush = whole.getContext('2d');
        brush.fillStyle = brush.createPattern(tile, 'repeat');
        brush.fillRect(0, 0, whole.width, whole.height);
        return whole;
    }

    /** Paints what falls: streaks of rain, flakes, hailstones, or rain and flakes together. */
    function drawFall(pen, wide, high, kind, count) {
        const chance = dice(23);
        for (let i = 0; i < count; i++) {
            const x = 8 + chance() * (wide - 16);
            const y = chance() * high;
            const size = chance();
            const wet = kind === 'Rain' || kind === 'Thunder' || (kind === 'Sleet' && i % 3);
            // Twice, so that one on the edge goes on at the other side.
            [y, y - high].forEach(top => {
                if (wet) {
                    const long = 26 + size * 34;
                    const streak = pen.createLinearGradient(0, top, 0, top + long);
                    streak.addColorStop(0, 'rgba(206, 222, 240, 0)');
                    streak.addColorStop(1, 'rgba(206, 222, 240, ' + (0.3 + size * 0.35).toFixed(2) + ')');
                    pen.fillStyle = streak;
                    pen.fillRect(x, top, 1 + size, long);
                    return;
                }
                const radius = kind === 'Hail' ? 2 + size * 2 : 1.4 + size * 2.8;
                if (kind === 'Hail') {
                    pen.fillStyle = 'rgba(226, 236, 248, 0.16)';
                    pen.fillRect(x - radius * 0.6, top - 24, radius * 1.2, 24);
                }
                pen.fillStyle = 'rgba(244, 248, 255, ' + (0.5 + size * 0.45).toFixed(2) + ')';
                pen.beginPath();
                pen.arc(x, top, radius, 0, 7);
                pen.fill();
            });
        }
    }

    /** Paints a gust: thin curved lines, and leaves unless snow lies. */
    function drawGust(pen, wide, high, leaves) {
        const chance = dice(41);
        pen.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
            const x = 40 + chance() * (wide - 460);
            const y = high * (0.08 + chance() * 0.7);
            const long = 180 + chance() * 200;
            pen.strokeStyle = 'rgba(255, 255, 255, ' + (0.07 + chance() * 0.1).toFixed(2) + ')';
            pen.lineWidth = 1.5;
            pen.beginPath();
            pen.moveTo(x, y);
            pen.bezierCurveTo(x + long * 0.4, y - 22, x + long * 0.6, y + 20, x + long, y - 6);
            pen.stroke();
        }
        for (let i = 0; leaves && i < 11; i++) {
            pen.save();
            pen.translate(30 + chance() * (wide - 60), high * (0.15 + chance() * 0.78));
            pen.rotate(chance() * 6);
            pen.fillStyle = ['#a8752f', '#8a5a2b', '#7d8a3c', '#b5542c'][i % 4];
            pen.beginPath();
            pen.moveTo(-9, 0);
            pen.quadraticCurveTo(0, -6 - chance() * 3, 9, 0);
            pen.quadraticCurveTo(0, 5, -9, 0);
            pen.fill();
            pen.restore();
        }
    }

    /** Draws a flash of lightning, from the clouds to the hills. */
    function drawBolt(box, seed) {
        const chance = dice(seed);
        const bolt = shape(box, 'svg', { viewBox: '0 0 100 50', class: 'bolt' });
        let x = 12 + chance() * 76;
        let path = 'M' + x.toFixed(1) + ' 5';
        for (let y = 5; y < 44;) {
            y += 2 + chance() * 4;
            x += (chance() - 0.5) * 6;
            path += 'L' + x.toFixed(1) + ' ' + y.toFixed(1);
        }
        [
            ['rgba(170, 190, 255, 0.35)', 1.1],
            ['#f4f6ff', 0.28]
        ].forEach(([color, wide]) => {
            const line = shape(bolt, 'path', { d: path });
            line.style.stroke = color;
            line.style.strokeWidth = wide;
        });
    }

    /** Lets something cross the sky once, from either side. Sizes are in hundredths of the screen's width. */
    function cross(parent, wide, high, top, climb, seconds) {
        const guest = add(parent, 'div', 'guest');
        const back = Math.random() < 0.5;
        const [start, end] = [-wide - 2, 102];
        guest.style.cssText =
            'width:calc(var(--u) * ' + wide + ');height:calc(var(--u) * ' + high + ');top:' + top + '%';
        const way = { x1: back ? end : start, y1: 0, x2: back ? start : end, y2: -climb, turn: back ? -1 : 1 };
        Object.keys(way).forEach(name => guest.style.setProperty('--' + name, way[name]));
        guest.style.animationDuration = seconds + 's';
        guest.addEventListener('animationend', event => {
            if (event.target === guest) guest.remove();
        });
        return guest;
    }

    /**
     * Draws one bird that flies to the right, seen from below and aside. "beat" is where its wings are in their
     * stroke, and "power" is 1 while it flaps and 0 while it glides. The hand follows the arm a little later, and the
     * wing folds on its way up, as real ones do.
     */
    function drawBird(pen, x, y, size, beat, power) {
        const arm = 0.14 + (0.6 * Math.sin(beat) + 0.02) * power;
        const hand = arm - 0.14 + 0.62 * Math.sin(beat - 1.15) * power;
        const fold = 1 - 0.24 * Math.max(0, Math.cos(beat)) * power;
        const elbow = [0.44 * Math.cos(arm), 0.44 * Math.sin(arm)];
        const tip = [elbow[0] + 0.6 * fold * Math.cos(hand), elbow[1] + 0.6 * fold * Math.sin(hand)];
        const rise = -0.05 * Math.sin(beat - 0.6) * power; // the body bobs against the wings
        // From along the bird, out along the wing and up, to a place on the drawing.
        const at = (along, [out, up], side) => [
            x + size * (along - side * 0.2 * out - 0.12 * out * out),
            y + size * (rise - side * 0.56 * out - 0.62 * up)
        ];
        [-1, 1].forEach(side => {
            const root = [0.03, 0];
            pen.beginPath();
            pen.moveTo(...at(0.2, root, side));
            pen.quadraticCurveTo(...at(0.27, [elbow[0] * 0.6, elbow[1] * 0.75], side), ...at(0.23, elbow, side));
            pen.quadraticCurveTo(
                ...at(0.16, [(elbow[0] + tip[0]) / 2, (elbow[1] + tip[1]) / 2], side),
                ...at(-0.1, tip, side)
            );
            pen.quadraticCurveTo(
                ...at(-0.1, [(elbow[0] + tip[0]) / 2, (elbow[1] + tip[1]) / 2], side),
                ...at(-0.07, elbow, side)
            );
            pen.quadraticCurveTo(...at(-0.13, [elbow[0] * 0.5, elbow[1] * 0.5], side), ...at(-0.16, root, side));
            pen.fill();
            if (side > 0) return;
            // The body between the wings: beak, neck, belly and a narrow tail.
            const body = (along, up) => [x + size * along, y + size * (rise - up)];
            pen.beginPath();
            pen.moveTo(...body(0.66, 0.02));
            pen.quadraticCurveTo(...body(0.5, 0.1), ...body(0.3, 0.06));
            pen.quadraticCurveTo(...body(0, 0.12), ...body(-0.32, 0.015));
            pen.lineTo(...body(-0.52, 0.055));
            pen.lineTo(...body(-0.54, -0.045));
            pen.quadraticCurveTo(...body(-0.2, -0.05), ...body(-0.05, -0.09));
            pen.quadraticCurveTo(...body(0.25, -0.1), ...body(0.46, -0.03));
            pen.fill();
        });
    }

    // How far birds can be: their wings' length, the seconds to cross the screen, how pale they are, and how many can
    // fly together. Far ones are small, slow and pale.
    const distances = [
        { size: [0.95, 1.25], seconds: [28, 38], pale: 0.2, most: 7 },
        { size: [0.45, 0.7], seconds: [42, 60], pale: 0.36, most: 13 },
        { size: [0.18, 0.3], seconds: [68, 95], pale: 0.52, most: 24 }
    ];

    /** Sends a bird or a flock across: far away more often than near, and in a V, a slanted line or a loose group. */
    function sendBirds(near, far, color, sky) {
        const between = (low, high) => low + Math.random() * (high - low);
        const luck = Math.random();
        const kind = distances[luck < 0.18 ? 0 : luck < 0.58 ? 1 : 2];
        const size = between(...kind.size);
        const count = Math.random() < 0.3 ? 1 + Math.floor(Math.random() * 2) : Math.floor(between(4, kind.most + 1));
        const shapeLuck = Math.random();
        const pace = between(10.5, 14) * (count < 3 ? 0.85 : 1); // how fast the wings go, in radians a second
        const birds = [];
        for (let i = 0; i < count; i++) {
            const row = Math.ceil(i / 2);
            let place = [-row * 1.75, (i % 2 ? -1 : 1) * row * 0.95]; // a V
            if (shapeLuck > 0.7)
                place = [-between(0, 1.3) * Math.sqrt(count) * 1.5, between(-0.7, 0.7) * Math.sqrt(count) * 1.5];
            else if (shapeLuck > 0.45) place = i % 4 ? [-i * 1.35, i * 0.62] : [-i * 1.35, i * 0.62 - 0.3];
            birds.push({
                x: (place[0] + between(-0.3, 0.3)) * size,
                y: (place[1] + between(-0.25, 0.25)) * size,
                size: size * between(0.9, 1.08),
                pace: pace * between(0.95, 1.05),
                // Each beats a little after the one in front, and none quite like another.
                beat: -row * 0.9 + between(-0.7, 0.7),
                sway: between(0, 6),
                rest: between(0, 6),
                spell: between(0.5, 0.95) // how often it changes between flapping and gliding
            });
        }
        const edge = size * 1.7;
        const [left, top] = [Math.min(...birds.map(b => b.x)) - edge, Math.min(...birds.map(b => b.y)) - edge];
        const wide = Math.max(...birds.map(b => b.x)) + edge - left;
        const high = Math.max(...birds.map(b => b.y)) + edge - top;

        const parent = kind === distances[0] ? near : far;
        const guest = cross(parent, wide, high, between(6, 46), between(-3, 7), between(...kind.seconds));
        const canvas = add(guest, 'canvas');
        const dots = Math.max(20, Math.min(40, (parent.clientWidth / 100) * (window.devicePixelRatio || 1)));
        canvas.width = Math.ceil(wide * dots);
        canvas.height = Math.ceil(high * dots);
        const pen = canvas.getContext('2d');
        pen.fillStyle = rgb(blend(color, sky, kind.pale));
        const wait = parent.closest('.ssaf-light') ? 48 : 30; // milliseconds between two drawings
        let last = 0;
        const fly = now => {
            if (!guest.isConnected) return;
            requestAnimationFrame(fly);
            if (now - last < wait) return;
            const passed = last ? Math.min(0.1, (now - last) / 1000) : 0;
            last = now;
            const time = now / 1000;
            pen.setTransform(1, 0, 0, 1, 0, 0);
            pen.clearRect(0, 0, canvas.width, canvas.height);
            pen.setTransform(dots, 0, 0, dots, -left * dots, -top * dots);
            birds.forEach(bird => {
                // Between spells of flapping a bird glides for a few seconds, a lone one more often.
                const effort = Math.sin(time * bird.spell + bird.rest) + (count < 3 ? 0.25 : 0.6);
                const power = Math.max(0, Math.min(1, effort * 3));
                bird.beat += bird.pace * passed * (0.35 + 0.65 * power);
                const x = bird.x + Math.sin(time * 0.31 + bird.sway) * bird.size * 0.22;
                const y = bird.y + Math.sin(time * 0.47 + bird.sway * 2) * bird.size * 0.16;
                drawBird(pen, x, y, bird.size, bird.beat, power);
            });
        };
        requestAnimationFrame(fly);
    }

    /** Sends a plane across: by day with a white trail, by night little more than its lights. */
    function sendPlane(parent, color, dark) {
        const size = 0.35 + Math.random() * 0.65; // some fly much higher than others
        const guest = cross(parent, 26 * size, 2.6 * size, 4 + Math.random() * 16, 3, 44 + (1 - size) * 40);
        const make = name => shape(guest, 'svg', { viewBox: '0 0 100 10', class: name });
        const plane = make('plane');
        if (!dark) {
            [4.4, 5.6].forEach(y =>
                [0, 1, 2, 3, 4, 5].forEach(i =>
                    shape(plane, 'rect', {
                        x: i * 14,
                        y: y,
                        width: 14,
                        height: 0.5,
                        fill: '#fff',
                        opacity: 0.06 + i * 0.09
                    })
                )
            );
        }
        shape(plane, 'path', {
            fill: color,
            d: 'M85 4.6L97 4.5Q99.6 4.8 99.6 5.2Q99 5.8 97 5.8L86 5.7zM85 4.8L83.4 2L85 2L88 4.7zM93 5.2L87.6 8.4L89.4 8.4L95.4 5.3z'
        });
        shape(make('blink'), 'circle', { cx: 88.6, cy: 8, r: dark ? 0.7 : 0.45, fill: '#ff5a4a' });
        if (dark) shape(plane, 'circle', { cx: 99, cy: 5.2, r: 0.5, fill: '#fff' });
    }

    /**
     * Turns the time into the hour of a day on which the sun rises at 6 and sets at 19:30, which the colours and the
     * paths in the sky are made for. Without the weather every day is such a day.
     */
    function sceneHour(hour, weather) {
        const read = text => {
            const parts = /^(\d\d):(\d\d)$/.exec(text || '');
            return parts ? Number(parts[1]) + parts[2] / 60 : NaN;
        };
        const rise = weather ? read(weather.Sunrise) : NaN;
        const set = weather ? read(weather.Sunset) : NaN;
        // Near the poles the sun can stay up or down for weeks: then the usual day is shown.
        if (!(rise > 0.5 && set < 23.5 && set - rise > 2)) return hour;
        if (hour < rise) return (hour / rise) * 6;
        if (hour < set) return 6 + ((hour - rise) / (set - rise)) * 13.5;
        return 19.5 + ((hour - set) / (24 - set)) * 4.5;
    }

    /**
     * A landscape under a sky that follows the hour. The sun crosses it by day and the moon, as it is lit tonight, by
     * night. Clouds drift by and now and then a star falls. In the evening someone in the cottage has the light on.
     * With the weather it also rains, snows, hails, blows and thunders here when it does outside.
     */
    function landscape(box) {
        const night = add(box, 'div', 'night');
        const still =
            box.parentNode.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
        night.style.setProperty('--pan', -3);
        sky(night);
        const star = add(night, 'div', 'falling');
        const halo = add(box, 'div', 'halo');
        const sun = add(box, 'div', 'sun');
        const moonBox = add(box, 'div', 'moon');
        const makeBand = name => {
            const band = add(box, 'div', 'clouds ' + name);
            return { box: band, first: add(band, 'canvas'), second: add(band, 'canvas'), clouds: [] };
        };
        const planes = add(box, 'div'); // behind the clouds
        const bands = [makeBand('far'), makeBand('near')];
        const birds = add(box, 'div');
        const storm = add(box, 'div');

        // The rows of hills, from far to near: how far each passes by, its height, and its waves. The view passes most of
        // a screen of the nearest row. The numbers are chosen so that every spot, from the lowest line up to the hilltops,
        // changes on the way: a crest and a valley of some row pass each one.
        const front = [
            [-33, 8.55, [2.82, 5.38, 4.62], [0.72, 2.75, 2.27], [0.35, 1.9, 1]],
            [-57, 13.45, [2.83, 8.2, 3.4], [1.05, 4.06, 6.1]],
            [-80, 17.4, [3.3, 9, 3.92], [0.9, 4.3, 0.5]]
        ].map(([pan, base, ...waves], row) => {
            const wide = Math.ceil((100 - pan) / 0.9333);
            const hills = shape(box, 'svg', { viewBox: '0 0 ' + wide + ' 20', class: 'hills' });
            hills.style.width = 'calc(var(--u) * ' + (wide * 0.9333).toFixed(2) + ')';
            hills.style.setProperty('--pan', pan);
            const ground = x => base - waves.reduce((sum, [h, l, p]) => sum + h * Math.sin(x / l + p), 0);
            const parts = { land: shape(hills, 'path', { d: ridge(ground, wide) }) };
            if (row < 2) return parts;

            const chance = dice(11);
            const home = 92; // the cottage, on top of a hill: it starts at the right and goes all the way to the left
            parts.trees = shape(hills, 'g', {});
            for (let x = 2; x < wide; x += chance() < 0.6 ? 1.4 + chance() * 1.6 : 6 + chance() * 9) {
                if (ground(x) > 18.6 || Math.abs(x - home) < 1.9) continue;
                const tall = 2.3 + chance() * 2.1; // all taller than the cottage
                const foot = ground(x) + 0.35;
                // A pine of three steps.
                const steps = [0, 1, 2].map(n => {
                    const top = foot - tall + (tall * n) / 4;
                    const side = tall * (0.16 + n * 0.07);
                    return 'M' + x + ' ' + top + 'l' + side + ' ' + tall * 0.44 + 'h' + -2 * side + 'z';
                });
                shape(parts.trees, 'path', { d: steps.join('') + 'M' + (x - 0.1) + ' ' + foot + 'v-1h.2v1z' });
            }
            const y = ground(home) + 0.25;
            shape(parts.trees, 'path', {
                d:
                    'M' +
                    (home - 0.95) +
                    ' ' +
                    y +
                    'v-0.95h-.15l1.1-.8 1.1.8h-.15v.95zM' +
                    (home + 0.45) +
                    ' ' +
                    (y - 1.2) +
                    'v-.5h.22v.6z'
            });
            parts.lamps = [home - 0.6, home + 0.25].map(x =>
                shape(hills, 'rect', { x: x, y: y - 0.75, width: 0.36, height: 0.36, fill: '#ffcf6b' })
            );
            return parts;
        });

        const mist = makeBand('mist');
        for (let i = 0; i < 9; i++)
            mist.clouds.push({ seed: 31 + i, size: 230, x: 60 + i * 105, y: 150 + (i % 3) * 38 });
        const veil = add(box, 'div');
        const close = add(box, 'div'); // what falls or blows in front of everything

        let planned = null; // the clouds belong to this day and this cover
        let tint = null; // and have these colours
        let falling = null; // what falls and blows now
        let visited = 0; // when a bird or plane could last have come
        let missed = 0; // how many times in a row no birds came
        return (now, date, weather) => {
            const kind = weather && weather.Kind in glooms ? weather.Kind : null;
            const strength = kind ? Math.max(1, Math.min(3, weather.Strength || 1)) : 1;
            const wind = kind ? Math.max(0, Math.min(80, weather.Wind || 0)) : 0;
            const gloom = kind ? Math.min(0.9, glooms[kind] + (kind in falls ? strength * 0.05 : 0)) : 0;
            const cover = kind ? Math.max(0, Math.min(5, Math.round((weather.Clouds || 0) / 20))) : -1;

            const hour = sceneHour(now.h + now.m / 60, weather);
            const next = skies.findIndex(entry => entry[0] > hour);
            const [a, b] = [skies[next - 1], skies[next]];
            const share = (hour - a[0]) / (b[0] - a[0]);
            // How bright the day is, from 0 at night to 1.
            const bright = Math.max(0, Math.min(1, (hour - 5) / 2.5, (20.5 - hour) / 2.5));
            const greyer = (color, dark, light) => blend(color, blend(dark, light, bright), gloom);
            const top = greyer(blend(a[1], b[1], share), [9, 12, 20], [66, 78, 94]);
            const low = greyer(blend(a[2], b[2], share), [20, 25, 36], [118, 130, 142]);
            box.style.background =
                'linear-gradient(' +
                rgb(top) +
                ', ' +
                rgb(low) +
                ' 82%, ' +
                rgb(blend(low, [255, 214, 170], 0.12 * (1 - gloom))) +
                ')';

            const clear = Math.max(0, 1 - gloom * 1.7);
            night.style.opacity = (1 - Math.min(1, bright * 1.6)) * clear;
            night.style.display = bright * 1.6 < 1 && clear ? '' : 'none';
            star.style.display = cover > 3 ? 'none' : '';

            const place = (node, way) => {
                const up = way >= -0.03 && way <= 1.03 && clear > 0.05;
                node.style.display = up ? '' : 'none';
                node.style.opacity = clear;
                node.style.left = 8 + way * 84 + '%';
                node.style.top = 84 - Math.sin(Math.max(0, Math.min(1, way)) * Math.PI) * 71 + '%';
            };
            // The sun is warmer the nearer it is to the horizon.
            const sunWay = (hour - 6) / 13.5;
            const climb = Math.sin(Math.max(0, Math.min(1, sunWay)) * Math.PI) * 1.7;
            const warm = 1 - Math.min(1, Math.max(0, climb));
            place(sun, sunWay);
            place(halo, sunWay);
            sun.style.background = rgb(blend([255, 246, 214], [255, 168, 92], warm));
            halo.style.color = 'rgba(' + blend([255, 240, 200], [255, 138, 70], warm) + ', 0.55)';
            place(moonBox, ((hour - 19.5 + 24) % 24) / 10.5);

            const today = date.getFullYear() * 400 + date.getMonth() * 31 + date.getDate();
            let light = blend(blend([62, 74, 108], [226, 235, 246], bright), [255, 186, 150], bright * warm * 0.6);
            light = greyer(light, [44, 50, 66], [158, 168, 180]);
            const shade = blend(low, [40, 50, 80], 0.25 + gloom * 0.3);
            if (planned !== today + '|' + cover) {
                planned = today + '|' + cover;
                moonBox.textContent = '';
                drawMoon(moonBox, moon(date));
                const chance = dice(today);
                bands.forEach((band, near) => {
                    // Without the weather some days have more clouds than others.
                    const count = cover < 0 ? 2 + Math.floor(chance() * 3) : [0, 1, 2, 3, 5, 7][cover];
                    const grown = cover > 3 ? 1.35 : 1;
                    band.clouds = [];
                    for (let i = 0; i < count; i++) {
                        const size = ((near ? 120 : 75) + chance() * (near ? 75 : 45)) * grown;
                        const room = 960 / count;
                        const x = room * i + room / 2 + (chance() - 0.5) * Math.max(0, room - size * 1.8);
                        band.clouds.push({
                            seed: 1 + Math.floor(chance() * 1e6),
                            size: size,
                            x: x,
                            y: size * 0.5 + 6 + chance() * (near ? 60 : 125)
                        });
                    }
                });
            }
            // Painting clouds is work, so it is done again only when their colours have clearly changed.
            const foggy = kind === 'Fog';
            const colors = [light, shade].map(value => value.map(n => Math.round(n / 14))).join('|');
            if (tint !== planned + colors + foggy) {
                tint = planned + colors + foggy;
                (foggy ? bands.concat(mist) : bands).forEach(band => {
                    drawClouds(band.first, band.clouds, light, band === mist ? light : shade);
                    band.second.width = band.first.width;
                    band.second.height = band.first.height;
                    band.second.getContext('2d').drawImage(band.first, 0, 0);
                });
            }
            bands.forEach((band, near) => {
                band.box.style.display = band.clouds.length ? '' : 'none';
                band.box.style.opacity = Math.min(0.95, 0.35 + bright * 0.4 + gloom * 0.35) * (near ? 1 : 0.8);
                // Clouds hurry in the wind.
                band.box.style.animationDuration = (near ? 420 : 900) / (wind < 20 ? 1 : wind < 40 ? 2 : 4) + 's';
            });
            mist.box.style.display = foggy ? '' : 'none';
            const haze = blend([34, 38, 48], kind === 'Haze' ? [186, 164, 132] : [136, 147, 158], bright).join();
            veil.style.background = foggy
                ? 'linear-gradient(rgba(' + haze + ', 0.1), rgba(' + haze + ', 0.62) 75%)'
                : kind === 'Haze'
                  ? 'linear-gradient(rgba(' + haze + ', 0.18), rgba(' + haze + ', 0.5) 78%)'
                  : '';

            const dark = blend([6, 9, 18], [18, 46, 58], bright);
            const white = blend([64, 76, 104], [206, 217, 230], bright);
            front.forEach((parts, i) => {
                const land = blend(low, dark, 0.42 + i * 0.22);
                parts.land.setAttribute('fill', rgb(kind === 'Snow' ? blend(land, white, 0.35 + i * 0.2) : land));
                if (parts.trees) parts.trees.setAttribute('fill', rgb(land));
            });
            // Someone is at home: each window goes on and off by itself, every few minutes, and less often late at night.
            const late = now.h < 5 || now.h > 22;
            const often = hour > 18.5 || hour < 6 ? (late ? 0.18 : 0.7) : gloom > 0.7 ? 0.5 : 0;
            front[2].lamps.forEach((lamp, i) => {
                const chance = dice(today * 7 + (i + 1) * 5003 + Math.floor((now.h * 60 + now.m + i * 3) / 6) * 131);
                chance();
                chance();
                lamp.setAttribute('opacity', chance() < often ? 1 : 0);
            });

            // Birds come at random, about every minute and a half and never more than three minutes apart, the first soon
            // after the start. Not at night or in bad weather.
            const calm = !(kind in falls) && kind !== 'Fog' && wind < 50;
            if (!still && Date.now() - visited > 50000) {
                const due = !visited || missed > 1;
                visited = Date.now();
                const luck = Math.random();
                const come = calm && bright > 0.25 && (due || luck < 0.6);
                missed = come ? 0 : missed + 1;
                if (come) sendBirds(birds, planes, blend(top, [10, 16, 26], 0.85), low);
                else if (calm && luck > 0.88) sendPlane(planes, bright > 0.3 ? '#dfe7f0' : '#1c2436', bright <= 0.3);
            }

            const lean = Math.round(-Math.min(22, wind * 0.4 + (kind === 'Snow' ? 5 : 0)));
            const windy = wind >= 35;
            const tall = Math.min(80, (box.clientHeight / box.clientWidth) * 100 || 57);
            const plan = [kind in falls && kind, strength, lean, windy, Math.round(tall)].join();
            if (falling === plan) return;
            falling = plan;
            close.textContent = '';
            storm.textContent = '';
            if (kind in falls) {
                const fall = add(close, 'div', 'fall');
                fall.style.transform = 'rotate(' + lean + 'deg)';
                const count = falls[kind].counts[strength - 1];
                falls[kind].times.forEach((time, far) => {
                    const [wide, high, zoom] = far ? [35, 20, 0.625] : [56, 32, 1];
                    tiled(fall, 140, tall * 1.6 + high, wide, high, zoom, (pen, w, h) =>
                        drawFall(pen, w, h, kind, count)
                    ).style.animationDuration = time + 's';
                });
            }
            if (windy) {
                const gust = tiled(close, 190, 40, 90, 40, 1, (pen, w, h) => drawGust(pen, w, h, kind !== 'Snow'));
                gust.className = 'gust';
                gust.style.animationDuration = Math.round(400 / wind) + 's';
            }
            if (kind === 'Thunder') {
                add(storm, 'div', 'flash');
                drawBolt(storm, 5);
                drawBolt(storm, 77);
            }
        };
    }

    /**
     * Sends a comet slowly across the stars. As with real ones, its head is a small bright core in a pale green haze, and
     * it has two tails: a wide one of dust, yellowish and gently bent, and a thin, straight one of gas, which is blue.
     */
    function sendComet(parent) {
        const between = (low, high) => low + Math.random() * (high - low);
        const long = between(30, 46);
        const [wide, high] = [long + 3, 15];
        const climb = between(-16, 16);
        const guest = cross(parent, wide, high, between(4, 38) + Math.max(0, climb) * 0.7, climb, between(60, 85));
        guest.style.animationDelay = '8s';
        guest.style.animationFillMode = 'both';
        const canvas = add(guest, 'canvas');
        const dots = Math.max(6, Math.min(16, (parent.clientWidth / 100) * (window.devicePixelRatio || 1)));
        canvas.width = Math.ceil(wide * dots);
        canvas.height = Math.ceil(high * dots);
        // It points where it goes.
        canvas.style.transformOrigin = ((long + 1) / wide) * 100 + '% 50%';
        canvas.style.transform = 'rotate(' + -Math.atan2(climb, 104 + wide) + 'rad)';

        // Its light is worked out dot by dot, as faint wide tails drawn with a pen would show lines.
        const pen = canvas.getContext('2d');
        const picture = pen.createImageData(canvas.width, canvas.height);
        const bend = Math.random() < 0.5 ? -1 : 1;
        const phase = between(0, 6);
        const bell = (distance, width) => Math.exp(-((distance / width) * (distance / width)));
        let row = 0;
        const drawRow = () => {
            let at = row * canvas.width * 4;
            for (let column = 0; column < canvas.width; column++, at += 4) {
                const behind = long + 1 - column / dots;
                const aside = (row / dots - high / 2) * bend;
                const part = behind / long; // from 0 at the head to 1 at the end of the tail
                const near = Math.sqrt(behind * behind + aside * aside);
                let dust = 0;
                let gas = 0;
                if (part > 0 && part < 1 && Math.abs(aside) < 1 + 11 * part) {
                    const start = Math.min(1, behind / 0.25);
                    const off = aside - 3.4 * Math.pow(part, 1.35);
                    const width = 0.2 + 2.5 * Math.pow(part, 0.8);
                    const rays = 1 + 0.13 * Math.sin((off / width) * 9 + phase) * Math.min(1, part * 4);
                    dust = (start * 0.62 * Math.pow(1 - part, 1.7) * rays * bell(off, width)) / (1 + 2.2 * part);
                    const knots = 1 + 0.22 * Math.sin(part * 24 + aside * 2 + phase);
                    gas =
                        start * 0.36 * Math.pow(1 - part, 1.15) * knots * bell(aside + 1.5 * part, 0.12 + 0.55 * part);
                }
                const haze = 0.3 * Math.exp(-near / 0.55) * Math.max(0, 1 - near / 3);
                const core = bell(near, 0.2);
                const light = [
                    dust * 1 + gas * 0.4 + haze * 0.62 + core,
                    dust * 0.91 + gas * 0.66 + haze + core,
                    dust * 0.76 + gas + haze * 0.86 + core * 0.95
                ];
                const most = Math.max(light[0], light[1], light[2]);
                if (most < 0.002) continue;
                for (let i = 0; i < 3; i++) picture.data[at + i] = (light[i] / most) * 255;
                picture.data[at + 3] = Math.min(1, most) * 255 + Math.random() - 0.5; // the chance hides steps
            }
            row++;
        };
        // A few rows at a time, so that a slow television does not falter. It is ready before the comet comes in view.
        const drawSome = () => {
            if (!guest.isConnected) return;
            const start = performance.now();
            while (row < canvas.height && performance.now() - start < 6) drawRow();
            if (row < canvas.height) setTimeout(drawSome, 16);
            else pen.putImageData(picture, 0, 0);
        };
        drawSome();
    }

    // ---- Visitors on the Stars background

    // An astronaut and an alien in nine moods each, cut into parts by tools/cut-visitors.mjs. Each part is its kind, its place and size in
    // the picture, and its place from the middle of the body. A "swing" part also has the point it hangs on.
    const cast = {};
    cast.astronaut = {
        curious: [
            ['body', 389, 224, 196, 197, -98, -98],
            ['slip', 620, 442, 47, 46, 72, 83]
        ],
        wave: [
            ['body', 327, 0, 190, 218, -95, -109],
            ['float', 518, 442, 51, 55, 67, 1]
        ],
        photo: [
            ['body', 519, 0, 184, 218, -92, -109],
            ['swing', 571, 442, 47, 47, 54, 44, 34, 2]
        ],
        nap: [
            ['body', 587, 224, 180, 195, -90, -97],
            ['rise', 279, 613, 14, 13, 33, -73],
            ['rise', 260, 613, 17, 16, 48, -94],
            ['rise', 220, 613, 20, 20, 69, -115]
        ],
        balloons: [
            ['body', 0, 442, 144, 169, -72, -84],
            ['swing', 146, 442, 116, 140, -122, -165, 71, 142],
            ['swing', 264, 442, 97, 137, 28, -161, 36, 139]
        ],
        book: [
            ['body', 167, 0, 158, 220, -79, -110],
            ['float', 0, 613, 74, 42, -128, -53],
            ['float', 744, 442, 35, 43, -108, 11]
        ],
        snack: [
            ['body', 0, 224, 184, 216, -92, -108],
            ['float', 76, 613, 39, 39, 85, -112],
            ['float', 363, 442, 61, 72, 63, -40],
            ['float', 242, 613, 16, 19, 110, -52],
            ['float', 194, 613, 24, 21, 94, 84],
            ['float', 117, 613, 27, 28, 40, -59]
        ],
        music: [
            ['body', 0, 0, 165, 222, -82, -111],
            ['hum', 426, 442, 90, 67, 34, -106],
            ['rise', 146, 613, 18, 28, -109, -16],
            ['rise', 166, 613, 26, 26, 69, -1],
            ['hum', 669, 442, 73, 44, -132, 34]
        ],
        wonder: [['body', 186, 224, 201, 207, -100, -103]]
    };

    cast.alien = {
        repair: [
            ['body', 0, 554, 228, 235, -114, -117],
            ['glint', 315, 791, 30, 30, 9, 102]
        ],
        saucer: [['body', 0, 0, 276, 291, -138, -145]],
        dance: [
            ['body', 478, 0, 192, 261, -96, -130],
            ['glint', 193, 791, 58, 32, -83, 37],
            ['glint', 153, 791, 38, 36, 62, 3]
        ],
        hug: [
            ['body', 548, 293, 175, 251, -87, -125],
            ['squish', 0, 791, 79, 66, 4, -58, 33, 66]
        ],
        calm: [
            ['body', 0, 293, 196, 259, -98, -129],
            ['glint', 288, 791, 25, 31, -88, -51],
            ['glint', 347, 791, 28, 27, 52, -95],
            ['glint', 377, 791, 20, 19, -75, -21],
            ['glint', 418, 791, 12, 11, -75, -67],
            ['glint', 432, 791, 12, 11, 69, -67],
            ['glint', 446, 791, 12, 11, 57, -18]
        ],
        catch: [
            ['body', 371, 293, 175, 255, -87, -127],
            ['swing', 509, 554, 78, 89, -152, -83, 73, 76],
            ['dart', 655, 554, 80, 70, 51, -110]
        ],
        selfie: [
            ['body', 278, 0, 198, 268, -99, -134],
            ['glint', 253, 791, 33, 32, -76, -122],
            ['swing', 408, 554, 99, 111, -138, -125, 56, 113]
        ],
        tumble: [
            ['body', 230, 554, 176, 229, -88, -114],
            ['glint', 589, 554, 64, 78, -117, 5]
        ],
        garden: [
            ['body', 198, 293, 171, 256, -85, -128],
            ['pour', 81, 791, 70, 61, -115, -87],
            ['drip', 399, 791, 17, 18, -47, -47]
        ]
    };

    const pictures = {}; // the picture with all parts of each visitor, loaded when the first one comes
    const moods = {}; // for each visitor, the moods that have not had their turn yet
    let latest = Math.random() < 0.5 ? 'alien' : 'astronaut';

    /** Tells where the clock is, in hundredths of the screen's width. Without a clock it is a dot in the middle. */
    function clockPlace(box) {
        const unit = box.clientWidth / 100;
        const outer = box.getBoundingClientRect();
        const content = box.parentNode.querySelector('.content');
        const clock = content && content.getBoundingClientRect();
        if (!clock || !clock.width) return { left: 50, right: 50, top: 0, bottom: 0 };
        return {
            left: (clock.left - outer.left) / unit,
            right: (clock.right - outer.left) / unit,
            top: (clock.top - outer.top) / unit,
            bottom: (clock.bottom - outer.top) / unit
        };
    }

    /**
     * Finds a place beside the clock and beside the visitors that are there already ("others"), or else low on the
     * screen, in hundredths of the screen's width. With others and no room there is no place.
     */
    function freePlace(box, wide, high, others) {
        const between = (low, top) => low + Math.random() * (top - low);
        const tall = (box.clientHeight / box.clientWidth) * 100;
        const clock = clockPlace(box);
        let sides = [
            [1, clock.left - 1],
            [clock.right + 1, 99]
        ];
        others.forEach(other => {
            const parts = [];
            sides.forEach(side => {
                if (other.x < side[0] || other.x > side[1]) return parts.push(side);
                parts.push([side[0], other.x - other.wide / 2 - 2], [other.x + other.wide / 2 + 2, side[1]]);
            });
            sides = parts;
        });
        sides = sides.filter(side => side[1] - side[0] >= wide);
        if (sides.length) {
            const side = sides[Math.floor(Math.random() * sides.length)];
            return {
                x: between(side[0] + wide / 2, side[1] - wide / 2),
                y: between(Math.min(tall * 0.36, tall - high / 2 - 1), tall - high / 2 - 1)
            };
        }
        if (others.length) return null;
        // No room beside the clock: below it, and if there is little room there too, it only peeps in.
        const x = Math.random() < 0.5 ? between(wide / 2 + 1, 22) : between(78, 99 - wide / 2);
        return { x: x, y: Math.min(tall - high * 0.1, Math.max(tall - high / 2 - 1, clock.bottom + high / 2 + 1)) };
    }

    /**
     * Lets a visitor step aside when the clock comes to stand where it hovers, as after a change of size or face.
     * "stand" is the layer around the visitor, and "place" is where it is now.
     */
    function keepClear(box, stand, place) {
        const from = [place.x, place.y];
        let last = '';
        const timer = setInterval(() => {
            if (!stand.isConnected) return clearInterval(timer);
            const clock = clockPlace(box);
            const now = [clock.left, clock.right, clock.bottom].map(Math.round).join();
            if (now === last) return;
            last = now;
            const covered =
                clock.right > place.x - place.wide / 2 + 1 &&
                clock.left < place.x + place.wide / 2 - 1 &&
                clock.bottom > place.y - place.high / 2 + 1 &&
                clock.top < place.y + place.high / 2 - 1;
            if (!covered) return;
            const others = box.guests.filter(guest => guest !== place);
            const free = freePlace(box, place.wide, place.high, others) || freePlace(box, place.wide, place.high, []);
            place.x = free.x;
            place.y = free.y;
            stand.style.transform = `translate(${(place.x - from[0]).toFixed(2)}em, ${(place.y - from[1]).toFixed(2)}em)`;
        }, 500);
    }

    /** How the dancer spins: milliseconds for each of its four pictures, pictures in a row, and the rest facing us. */
    const spin = { each: 120, count: 12, rest: 1200 };

    /** Shows the dancer spinning: its front, side, back and other side take turns, three times around. */
    function turnAround(canvas, picture) {
        const [wide, high] = [324, 437];
        canvas.width = wide;
        canvas.height = high;
        const pen = canvas.getContext('2d');
        let step = 0;
        const next = () => {
            pen.clearRect(0, 0, wide, high);
            pen.drawImage(picture, (step % 4) * wide, 0, wide, high, 0, 0, wide, high);
            const facing = step === spin.count;
            step = facing ? 1 : step + 1;
            setTimeout(() => canvas.isConnected && next(), facing ? spin.rest : spin.each);
        };
        next();
    }

    /**
     * Lets a visitor float in from below, hover for a few seconds and float out again. Loose things come after, each
     * with a drift of its own. Everything is in em, which is a hundredth of the screen's width here. Gives how long
     * the visit lasts, or 0 when there is no room beside another visitor.
     */
    function sendVisitor(box, who) {
        const between = (low, high) => low + Math.random() * (high - low);
        const either = () => (Math.random() < 0.5 ? -1 : 1);
        if (!moods[who] || !moods[who].length) moods[who] = Object.keys(cast[who]).sort(() => Math.random() - 0.5);
        const mood = moods[who][moods[who].length - 1];
        const parts = cast[who][mood];
        const scale = between(0.056, 0.068); // how large a dot of the picture is
        // The room it needs to both sides of its middle, with some to spare for its movements.
        const reach = side =>
            2 * Math.max(...parts.map(part => Math.max(-part[5 + side], part[5 + side] + part[3 + side])));
        const [wide, high] = [(reach(0) + 16) * scale, (reach(1) + 10) * scale];
        box.guests = box.guests || [];
        const place = freePlace(box, wide, high, box.guests);
        if (!place) return 0;
        place.wide = wide;
        place.high = high;
        box.guests.push(place);
        moods[who].pop();
        const tall = (box.clientHeight / box.clientWidth) * 100;
        const flies = mood === 'saucer';
        const [come, stay, leave] = flies
            ? [between(4500, 5500), between(9000, 12000), between(2600, 3200)]
            : [between(6500, 8000), between(9000, 13000), between(6500, 8000)];
        const whole = come + stay + leave;
        const [here, gone] = [come / whole, (come + stay) / whole];
        const arrive = 'cubic-bezier(0.15, 0.6, 0.35, 1)';
        const depart = flies ? 'cubic-bezier(0.7, -0.15, 0.9, 0.5)' : 'cubic-bezier(0.6, 0, 0.85, 0.5)';

        /** Moves something in, a little further while it hovers, and out. */
        const travel = (node, steps) =>
            node.animate(
                [
                    { transform: steps[0], offset: 0, easing: arrive },
                    { transform: steps[1], offset: here, easing: 'ease-in-out' },
                    { transform: steps[2], offset: gone, easing: depart },
                    { transform: steps[3], offset: 1 }
                ],
                { duration: whole, fill: 'both' }
            );
        /** Repeats a small movement to and fro. */
        const sway = (node, from, to, seconds) =>
            node.animate([{ transform: from }, { transform: to }], {
                duration: seconds * 1000,
                delay: -between(0, seconds * 2000),
                iterations: Infinity,
                direction: 'alternate',
                easing: 'ease-in-out'
            });
        /** Repeats a movement in one direction, from its start. */
        const repeat = (node, steps, seconds, late) =>
            node.animate(steps, {
                duration: seconds * 1000,
                delay: (late || 0) * 1000,
                iterations: Infinity,
                fill: 'both'
            });
        const layer = parent => {
            const node = add(parent, 'div');
            node.style.cssText = 'right:auto;bottom:auto;width:0;height:0;will-change:transform';
            return node;
        };
        /** Draws one part of the picture where it belongs. */
        const draw = (parent, part) => {
            const [, left, top, wide, high, x, y] = part;
            const canvas = add(parent, 'canvas');
            canvas.width = wide;
            canvas.height = high;
            canvas.getContext('2d').drawImage(pictures[who], left, top, wide, high, 0, 0, wide, high);
            canvas.style.cssText = `position:absolute;left:${x * scale}em;top:${y * scale}em;width:${wide * scale}em;height:${high * scale}em`;
            if (part.length > 7) canvas.style.transformOrigin = `${part[7] * scale}em ${part[8] * scale}em`;
            return canvas;
        };
        /** Makes a round soft light around a spot of the picture. */
        const light = (parent, x, y, size, colors) => {
            const node = add(parent, 'div');
            node.style.cssText = `right:auto;bottom:auto;width:${size}em;height:${size}em;left:${x * scale - size / 2}em;top:${y * scale - size / 2}em;background:radial-gradient(closest-side, ${colors}, transparent)`;
            return node;
        };

        const stand = layer(box);
        stand.className = 'visitor ' + who;
        stand.style.fontSize = 'var(--u)';
        stand.style.transition = 'transform 2.5s ease-in-out';
        const visitor = layer(stand);
        const at = (x, y) => `translate(${x.toFixed(2)}em, ${y.toFixed(2)}em)`;
        // It comes from the outer side and leaves there, so that it does not pass behind the clock.
        const clock = clockPlace(box);
        const outward = place.x < (clock.left + clock.right) / 2 ? -1 : 1;
        const slant = mood === 'calm' ? 0 : outward * between(2, 8);
        const under = tall + 270 * scale;
        const side = place.x < 50 ? -1 : 1; // the nearer side of the screen
        const outside = 50 + side * (50 + 160 * scale);
        const up = mood === 'balloons'; // the balloons carry it off over the top
        const hover = at(place.x + either() * between(0.5, 1.5), place.y - between(0.4, 1.2));
        travel(
            visitor,
            flies
                ? // The flying saucer comes from the side and shoots away over the top.
                  [at(outside, place.y - 8), at(place.x, place.y), hover, at(outside, -170 * scale)]
                : [
                      at(place.x + slant, under),
                      at(place.x, place.y),
                      hover,
                      at(place.x + slant * 0.8, up ? -260 * scale : under)
                  ]
        ).onfinish = () => {
            stand.remove();
            box.guests.splice(box.guests.indexOf(place), 1);
        };
        keepClear(box, stand, place);

        // The body turns slowly on its way. What it holds on a string swings along with it.
        const tilt = mood === 'calm' ? 0 : flies ? -side * 14 : either() * between(8, 20);
        const body = layer(visitor);
        travel(body, [
            `rotate(${tilt}deg)`,
            'rotate(0deg)',
            `rotate(${-tilt * 0.15}deg)`,
            `rotate(${up ? 0 : -tilt}deg)`
        ]);
        const breath = layer(body);
        // How far it rocks to and fro, and how long that takes.
        const [rock, pace] = { music: [2.5, 1.5], dance: [3, 1.35], calm: [0, 4], saucer: [2, 2.4] }[mood] || [
            3,
            between(3.6, 5)
        ];
        if (mood === 'tumble') repeat(breath, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], 9);
        else sway(breath, `translateY(-0.35em) rotate(${-rock}deg)`, `translateY(0.35em) rotate(${rock}deg)`, pace);

        if (mood === 'calm') {
            // The light around its head breathes slowly.
            const halo = light(breath, 0, -60, 220 * scale, 'rgba(255,240,170,0.3), rgba(255,236,160,0.12) 60%');
            halo.animate([{ opacity: 0.1 }, { opacity: 1 }], {
                duration: 3600,
                iterations: Infinity,
                direction: 'alternate',
                easing: 'ease-in-out'
            });
        }
        let hanging = null; // the last thing that hangs on it, such as the phone on its stick
        parts.forEach(part => {
            if (part[0] !== 'swing') return;
            hanging = layer(breath);
            hanging.style.transformOrigin = `${(part[5] + part[7]) * scale}em ${(part[6] + part[8]) * scale}em`;
            draw(hanging, part);
            sway(hanging, 'rotate(-5deg)', 'rotate(6deg)', between(2.2, 3.4));
        });
        const figure = draw(breath, parts[0]);
        if (mood === 'dance' && pictures.alienturn) {
            // The dancer spins on its toes. These pictures have more room around them.
            figure.style.left = -107 * scale + 'em';
            figure.style.top = -135.6 * scale + 'em';
            figure.style.width = 202 * scale + 'em';
            figure.style.height = 272.5 * scale + 'em';
            turnAround(figure, pictures.alienturn);
        }
        if (flies)
            // Its three engines flicker, each in its own time.
            [-78, 0, 78].forEach(x =>
                light(
                    breath,
                    x,
                    x ? 100 : 112,
                    70 * scale,
                    'rgba(255,214,120,0.75), rgba(255,200,90,0.25) 50%'
                ).animate([{ opacity: 0.15 }, { opacity: 0.9 }], {
                    duration: between(420, 760),
                    iterations: Infinity,
                    direction: 'alternate',
                    easing: 'ease-in-out'
                })
            );

        let turn = 0;
        parts.slice(1).forEach(part => {
            const kind = part[0];
            if (kind === 'swing') return;
            if (kind === 'squish') {
                // The little friend in its arms stretches with joy. It only grows, so that no gap shows below it.
                sway(draw(breath, part), 'scale(1)', 'scale(1.02, 1.07)', 0.7);
                return;
            }
            if (kind === 'glint' && mood === 'dance') {
                // The lines of movement only show while it spins.
                const turns = spin.each * spin.count,
                    round = turns + spin.rest;
                repeat(
                    draw(breath, part),
                    [
                        { opacity: 0 },
                        { opacity: 1, offset: 200 / round },
                        { opacity: 1, offset: turns / round },
                        { opacity: 0, offset: (turns + 200) / round },
                        { opacity: 0 }
                    ],
                    round / 1000
                );
                return;
            }
            if (kind === 'glint') {
                // Sparkles, signals and lines of movement light up in their place, one after the other.
                repeat(
                    draw(breath, part),
                    [
                        { opacity: 0, transform: 'scale(0.6)' },
                        { opacity: 1, transform: 'scale(1)', offset: 0.25 },
                        { opacity: 1, transform: 'scale(1)', offset: 0.6 },
                        { opacity: 0, transform: 'scale(0.9)' }
                    ],
                    2.6,
                    turn++ * 0.7
                );
                return;
            }
            const loose = layer(visitor);
            const off = () => at(either() * between(1, 5), between(3, 9));
            const calm = kind === 'pour' || kind === 'drip'; // these two stay above the plant together
            travel(
                loose,
                calm
                    ? [at(-3, 6), at(0, 0), at(0, 0), at(-3, 6)]
                    : [off(), at(0, 0), at(either() * between(0.2, 0.9), either() * between(0.2, 0.7)), off()]
            );
            const canvas = draw(loose, part);
            if (kind === 'rise')
                // Notes and the letters of sleep go up and fade, one after the other.
                repeat(
                    canvas,
                    [
                        { transform: at(-0.3, 0.8), opacity: 0 },
                        { transform: at(0.2, -0.2), opacity: 1, offset: 0.3 },
                        { transform: at(-0.1, -1), opacity: 1, offset: 0.6 },
                        { transform: at(0.5, -2.2), opacity: 0 }
                    ],
                    4.2,
                    turn++ * 0.9
                );
            else if (kind === 'hum') sway(canvas, at(-0.2, 0.35), at(0.25, -0.35) + ' rotate(3deg)', between(1.7, 2.4));
            else if (kind === 'slip')
                // The biscuit gets away each time the hand comes near.
                sway(canvas, 'rotate(-12deg)', at(1.7, 0.6) + ' rotate(38deg)', 3.2);
            else if (kind === 'dart')
                // The shooting star comes down to the hand, waits a moment and is off again.
                repeat(
                    canvas,
                    [
                        { transform: at(9, -5), opacity: 0, easing: 'ease-out' },
                        { transform: at(0, 0), opacity: 1, offset: 0.3, easing: 'ease-in-out' },
                        { transform: at(0.5, -0.4), opacity: 1, offset: 0.7, easing: 'ease-in' },
                        { transform: at(7, 3), opacity: 0, offset: 0.85 },
                        { transform: at(7, 3), opacity: 0 }
                    ],
                    5
                );
            else if (kind === 'pour')
                // The watering can tips over, and its drops fall while it does.
                repeat(
                    canvas,
                    [
                        { transform: 'rotate(-12deg)', easing: 'ease-in-out' },
                        { transform: 'rotate(8deg)', offset: 0.3 },
                        { transform: 'rotate(8deg)', offset: 0.7, easing: 'ease-in-out' },
                        { transform: 'rotate(-12deg)' }
                    ],
                    5
                );
            else if (kind === 'drip')
                repeat(
                    canvas,
                    [0, 0.28, 0.34, 0.42, 0.43, 0.5, 0.58, 0.59, 0.66, 0.74, 1].map((offset, i) => ({
                        offset: offset,
                        opacity: i % 3 === 2 && i < 10 ? 1 : 0,
                        transform: at(0, i > 0 && i < 10 && i % 3 === 0 ? 0.9 : i % 3 === 2 && i < 10 ? 0.4 : 0)
                    })),
                    5
                );
            else {
                const lean = either() * between(7, 15);
                sway(
                    canvas,
                    at(-between(0.2, 0.6), between(0.3, 0.8)) + ` rotate(${-lean}deg)`,
                    at(between(0.2, 0.6), -between(0.3, 0.8)) + ` rotate(${lean}deg)`,
                    between(2.6, 5.5)
                );
            }
        });

        // Where the camera's flash is: above the lens, not in it.
        const flash = { photo: [-25, -52], selfie: [-90, -93] }[mood];
        if (flash)
            // It goes off once, softly. The phone's flash swings along with the phone.
            light(
                mood === 'selfie' ? hanging : breath,
                flash[0],
                flash[1],
                10,
                'rgba(255,255,255,0.95), rgba(235,242,255,0.35) 30%'
            ).animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { opacity: 0 }], {
                duration: 700,
                delay: come + stay * 0.45,
                fill: 'both'
            });
        return whole;
    }

    /**
     * Lets the astronaut and the alien come by in turns: first after about a minute, then every three to seven minutes.
     * One time in four they meet, if there is room for both.
     */
    function expectVisitors(box) {
        // On the settings page sooner, to see them.
        const quick = box.parentNode.classList.contains('quick');
        const visit = () => {
            if (!box.isConnected) return;
            // A clock that is on its way to another place gets there first.
            const middle = box.parentNode.querySelector('.middle');
            if (middle && middle.arrives > Date.now()) return setTimeout(visit, 1000);
            let lasts = 0;
            if (!document.hidden) {
                const friend = latest;
                latest = latest === 'alien' ? 'astronaut' : 'alien';
                lasts = sendVisitor(box, latest);
                if (Math.random() < 0.25) {
                    setTimeout(() => box.isConnected && sendVisitor(box, friend), 2500);
                    lasts += 5000;
                }
            }
            setTimeout(visit, lasts + (quick ? 8000 : (3 + Math.random() * 4) * 60000));
        };
        const load = () => {
            const missing = Object.keys(cast)
                .concat('alienturn')
                .filter(who => !pictures[who]);
            if (!missing.length) return visit();
            let left = missing.length;
            missing.forEach(who => {
                const picture = new Image();
                picture.onload = () => {
                    pictures[who] = picture;
                    if (!--left) visit();
                };
                // Without these pictures the dancer only sways.
                if (who === 'alienturn') picture.onerror = () => --left || visit();
                // The number makes browsers fetch a changed picture again: raise it with every change.
                picture.src = String(new URL('Visitor?v=2&name=' + who, source));
            });
        };
        setTimeout(load, quick ? 2500 : 40000 + Math.random() * 50000);
    }

    // ---- The backgrounds

    /** Makes stars as the shadows of one small dot, always in the same places. Gliding ones need everything twice. */
    function sky(box, gliding) {
        const chance = dice(7);
        const stars = add(box, 'div', gliding ? 'stars gliding' : 'stars');
        [110, 26, 26].forEach(count => {
            const shadows = [];
            for (let i = 0; i < count; i++) {
                const x = chance() * 103;
                const y = (chance() * 75).toFixed(1);
                const light = (0.25 + chance() * 0.65).toFixed(2);
                (gliding ? [x, x + 103] : [x]).forEach(left =>
                    shadows.push(
                        `calc(var(--u) * ${left.toFixed(1)}) calc(var(--u) * ${y}) rgba(255, 255, 255, ${light})`
                    )
                );
            }
            add(stars, 'div').style.boxShadow = shadows.join(', ');
        });
        return stars;
    }

    // As with the faces: each builds itself and returns a function that sets the time.
    const backgrounds = {
        Black: () => () => {},
        Glow: box => {
            const glow = add(box, 'div', 'glow');
            add(glow, 'div');
            add(glow, 'div');
            return () => {};
        },
        Stars: box => {
            sky(box, true);
            const still =
                box.parentNode.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!still) expectVisitors(box);
            let next = 0; // when the next comet comes: the first soon after the start, then every four to nine minutes
            return () => {
                if (still || Date.now() < next) return;
                sendComet(box);
                next = Date.now() + (4 + Math.random() * 5) * 60000;
            };
        },
        Sky: landscape
    };

    // ---- The lines around the clock

    /** Gets the week's number as most of the world counts it: week 1 has the year's first Thursday. */
    function week(date) {
        const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
        day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
        return Math.ceil(((day - Date.UTC(day.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
    }

    /** Gets how far the moon is, from 0 (new) by way of 0.5 (full) to 1 (new again). */
    function moon(date) {
        const month = 29.530588853;
        const days = (date - Date.UTC(2000, 0, 6, 18, 14)) / 864e5;
        return (((days % month) + month) % month) / month;
    }

    /** Draws the moon as it is lit. */
    function drawMoon(parent, phase) {
        const icon = shape(parent, 'svg', { viewBox: '-10 -10 20 20' });
        const waxing = phase < 0.5;
        const crescent = phase < 0.25 || phase > 0.75;
        const wide = (9 * Math.abs(Math.cos(phase * 2 * Math.PI))).toFixed(2);
        shape(icon, 'circle', { r: 9, fill: '#fff', opacity: 0.18 });
        shape(icon, 'path', {
            fill: '#fff',
            d: `M0-9A9 9 0 0 ${waxing ? 1 : 0} 0 9A${wide} 9 0 0 ${waxing === crescent ? 0 : 1} 0-9`
        });
    }

    /** Tells how many days remain until the chosen day, or nothing once it has passed. */
    function countdown(look, date) {
        const parts = /^(\d{4})-(\d\d)-(\d\d)$/.exec(look.CountdownDate || '');
        if (!look.ClockCountdown || !parts || !look.CountdownName) return '';
        const days = Math.round(
            (Date.UTC(parts[1], parts[2] - 1, parts[3]) -
                Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())) /
                864e5
        );
        if (days < 0) return '';
        if (days > 1) return TEXT.until(days, look.CountdownName);
        return days ? TEXT.tomorrow(look.CountdownName) : TEXT.today(look.CountdownName);
    }

    /** Gets the place and its time for the second clock: "New York" and "05:12". */
    function elsewhere(look, date) {
        const place = look.ClockZone.split('/').pop().replace(/_/g, ' ');
        const form = { timeZone: look.ClockZone, hour: look.ClockTwelve ? 'numeric' : '2-digit', minute: '2-digit' };
        form.hourCycle = look.ClockTwelve ? 'h12' : 'h23';
        try {
            return [place, new Intl.DateTimeFormat('en-GB', form).format(date)];
        } catch (error) {
            return null; // an old browser that does not know this place
        }
    }

    // ---- The whole screen

    /**
     * Builds everything for a set of choices. The background of the last time stays when it is still the chosen one, so
     * that the scenery and what flies there go on undisturbed.
     */
    function build(only, look, last) {
        const same = last && last.background === look.ClockBackground;
        if (same) last.middle.remove();
        else only.textContent = '';
        only.classList.toggle('sky', look.ClockBackground === 'Sky');
        const behind = same ? last.behind : add(only, 'div', 'behind');
        const back = same ? last.back : (backgrounds[look.ClockBackground] || backgrounds.Black)(behind);
        const middle = add(only, 'div', 'middle');
        const content = add(middle, 'div', 'content');
        content.style.fontWeight = weights[look.ClockStroke - 1];
        const greeting = look.ClockGreeting ? add(content, 'div', 'greeting') : null;
        const face =
            look.ClockFace === 'Blank' ? () => {} : (faces[look.ClockFace] || faces.Digital)(add(content, 'div'), look);
        const day = look.ClockDate ? add(content, 'div', 'date') : null;
        const more = add(content, 'div', 'more');
        return {
            background: look.ClockBackground,
            back: back,
            behind: behind,
            middle: middle,
            content: content,
            greeting: greeting,
            face: face,
            day: day,
            more: more
        };
    }

    /** Writes the lines around the clock. Called when the minute changes. */
    function writeLines(parts, look, date) {
        const hour = date.getHours();
        if (parts.greeting) write(parts.greeting, TEXT.mornings[hour < 5 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : 3]);
        if (parts.day)
            write(parts.day, date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }));
        const more = parts.more;
        more.textContent = '';
        if (look.ClockMoon) {
            const phase = moon(date);
            const line = add(more, 'span');
            drawMoon(line, phase);
            line.append(TEXT.moons[Math.round(phase * 8) % 8]);
        }
        if (look.ClockWeek) add(more, 'span').textContent = TEXT.week + week(date);
        const other = look.ClockWorld && elsewhere(look, date);
        if (other) {
            const line = add(more, 'span');
            line.append(other[0]);
            add(line, 'b').textContent = other[1];
        }
        const days = countdown(look, date);
        if (days) add(more, 'span').textContent = days;
        more.style.display = more.childNodes.length ? '' : 'none';
    }

    const choices = [
        'ClockFace',
        'ClockFont',
        'ClockBackground',
        'ClockColor',
        'ClockStroke',
        'ClockTwelve',
        'ClockSeconds',
        'ClockDate',
        'ClockGreeting',
        'ClockMoon',
        'ClockWeek',
        'ClockWorld',
        'ClockZone',
        'ClockCountdown',
        'CountdownName',
        'CountdownDate'
    ];

    // What browser.js and the settings page can reach.
    const shared = { paint: paint, clear: clear, colors: colors, types: types, setType: setType, weather: null };

    // Counts the fonts that arrive, as the clock then has to be measured again.
    let fonts = 0;
    if (document.fonts && document.fonts.addEventListener)
        document.fonts.addEventListener('loadingdone', () => fonts++);

    // What can be left to chance: the switch, the setting it takes the place of, the setting with what is left out,
    // all there is, and the setting with the minutes in between.
    const chances = [
        ['ClockRandomFace', 'ClockFace', 'ClockFacesOut', faces, 'ClockFaceMinutes'],
        ['ClockRandomBackground', 'ClockBackground', 'ClockBackgroundsOut', backgrounds, 'ClockBackgroundMinutes']
    ];
    const lastPicks = {}; // so that the next screensaver starts with something else

    /** Draws lots for the face and the background, as far as they are left to chance. */
    function pickAny(look, picks) {
        const next = {};
        chances.forEach(([chance, name, out, all]) => {
            if (!look[chance]) return;
            const left = Object.keys(all).filter(x => !(look[out] || []).includes(x));
            const old = (picks && picks[name]) || lastPicks[name];
            const others = left.filter(x => x !== old);
            const from = others.length ? others : left.length ? left : [look[name]];
            next[name] = from[Math.floor(Math.random() * from.length)];
        });
        return next;
    }

    /** Tells whether what was picked still fits the choices, which can change on the settings page. */
    function picksFit(look, picks) {
        return chances.every(([chance, name, out]) =>
            look[chance] ? picks[name] && !(look[out] || []).includes(picks[name]) : !picks[name]
        );
    }

    /**
     * Fills in what is left to chance: something new at every start, and then after the minutes chosen for each, unless 0
     * (or after holder.onlyPace). Then what changes fades out first, and the new one fades in.
     */
    function withChance(holder, look) {
        const now = Date.now();
        const stop = () => {
            (holder.onlyFades || []).forEach(fade => fade.cancel());
            holder.onlyFades = holder.onlyNext = null;
        };
        if (!look.ClockRandomFace && !look.ClockRandomBackground) {
            stop();
            holder.onlyPicks = null;
            return look;
        }
        // "changed" are the settings whose time starts again.
        const use = (picks, changed) => {
            stop();
            holder.onlyPicks = picks;
            holder.onlyPicked = holder.onlyPicked || {};
            changed.forEach(name => (holder.onlyPicked[name] = now));
            Object.assign(lastPicks, picks);
        };
        if (!holder.onlyPicks || !picksFit(look, holder.onlyPicks)) {
            // Only what no longer fits is picked again.
            const old = holder.onlyPicks || {};
            const picks = pickAny(look, holder.onlyPicks);
            chances.forEach(([, name, out]) => {
                if (picks[name] && old[name] && !(look[out] || []).includes(old[name])) picks[name] = old[name];
            });
            use(
                picks,
                Object.keys(picks).filter(name => picks[name] !== old[name])
            );
            return Object.assign({}, look, picks);
        }
        if (holder.onlyNext) {
            if (now - holder.onlyLeft > 900) {
                const old = holder.onlyPicks;
                use(holder.onlyNext, holder.onlyDue);
                holder.onlyArrives = chances.map(x => x[1]).filter(name => old[name] !== holder.onlyPicks[name]);
            }
            return Object.assign({}, look, holder.onlyPicks);
        }
        const due = chances
            .filter(
                ([chance, name, , , minutes]) =>
                    look[chance] &&
                    look[minutes] && // at 0 what came up at the start stays
                    now - holder.onlyPicked[name] > (holder.onlyPace || look[minutes] * 60000)
            )
            .map(x => x[1]);
        if (due.length) {
            const picks = pickAny(look, holder.onlyPicks);
            const next = (holder.onlyNext = Object.assign({}, holder.onlyPicks));
            due.forEach(name => (next[name] = picks[name]));
            holder.onlyDue = due;
            const parts = holder.onlyParts;
            holder.onlyLeft = now;
            holder.onlyFades = [];
            const leave = node =>
                holder.onlyFades.push(node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 800, fill: 'both' }));
            if (next.ClockFace !== holder.onlyPicks.ClockFace) leave(parts.middle);
            if (next.ClockBackground !== holder.onlyPicks.ClockBackground) leave(parts.behind);
        }
        return Object.assign({}, look, holder.onlyPicks);
    }

    /**
     * Draws the clock over everything in a layer, or brings it up to date. Called several times a second.
     *
     * holder is { over, black }: the layer, and what has to stay on top of the clock, if anything. The rest is kept in it.
     * "still" is for the small pictures on the settings page.
     */
    function paint(holder, look, date, still) {
        const size = holder.over.clientWidth;
        if (!size) return;
        let only = holder.only;
        const fresh = !only;
        if (fresh) {
            only = holder.only = document.createElement('div');
            only.className = 'ssaf-only' + (still ? ' still' : holder.onlyPace ? ' quick' : '');
            holder.over.insertBefore(only, holder.black || null);
            holder.onlySince = Date.now();
            holder.onlySide = Math.random() < 0.5 ? -1 : 1;
            holder.onlyKey = null;
            holder.onlyPicks = holder.onlyNext = holder.onlyFades = holder.onlyArrives = null;
            if (!still) only.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
        }

        if (!still) look = withChance(holder, look);
        const key = JSON.stringify(choices.map(name => look[name]));
        const rebuilt = holder.onlyKey !== key;
        if (rebuilt) {
            holder.onlyKey = key;
            holder.onlyParts = build(only, look, fresh ? null : holder.onlyParts);
            holder.onlyMinute = null;
        }

        const parts = holder.onlyParts;
        (holder.onlyArrives || []).forEach(name =>
            parts[name === 'ClockFace' ? 'middle' : 'behind'].animate([{ opacity: 0 }, { opacity: 1 }], {
                duration: 1200
            })
        );
        holder.onlyArrives = null;
        const now = { h: date.getHours(), m: date.getMinutes(), s: date.getSeconds(), live: !rebuilt && !still };
        now.hour = look.ClockTwelve ? String(now.h % 12 || 12) : two(now.h);
        now.minute = two(now.m);
        now.half = look.ClockTwelve ? (now.h < 12 ? 'am' : 'pm') : '';
        parts.face(now);

        const height = holder.over.clientHeight;
        // The settings page can show another weather than the real one.
        const weather = (!still && look.ClockWeather && (holder.weather || shared.weather)) || null;
        const minute = [
            date.toDateString(),
            now.h,
            now.m,
            size,
            height,
            look.ClockScale,
            fonts,
            JSON.stringify(weather)
        ].join();
        if (holder.onlyMinute !== minute) {
            holder.onlyMinute = minute;
            // "Changing" goes once around all colours in an hour.
            const changing = look.ClockColor === 'Changing';
            only.style.setProperty(
                '--ink',
                changing ? `hsl(${now.m * 6}, 90%, 72%)` : colors[look.ClockColor] || colors.White
            );
            only.style.setProperty('--ink2', changing ? `hsl(${now.m * 6 + 70}, 80%, 60%)` : '#6a5cff');
            parts.back(now, date, weather);
            writeLines(parts, look, date);
            // Large faces with many lines around them are made smaller until they fit.
            only.style.setProperty('--size', look.ClockScale / 100);
            const content = parts.content;
            const fit = Math.min(1, (size * 0.92) / content.offsetWidth, (height * 0.88) / content.offsetHeight);
            only.style.setProperty('--size', (look.ClockScale / 100) * fit);
            const beside = (size - content.offsetWidth) / 2;
            holder.onlyReach = tall.includes(look.ClockFace) ? beside - size * 0.03 : 0;
            holder.onlyRoom = [
                Math.min(size * 0.14, beside - size * 0.02),
                Math.min(height * 0.14, (height - content.offsetHeight) / 2 - height * 0.02)
            ];
        }

        moveClock(holder, look.ClockDrift && !still);
    }

    // The faces that are taller than they are wide.
    const tall = ['Stacked', 'Analogue', 'Rings'];

    /**
     * Gives the clock another place every minute. A wide clock stays around the middle. A tall one stays at one side of
     * the screen; every 20 minutes (or sooner on the settings page) it fades out there and in again at the other side.
     */
    function moveClock(holder, drifts) {
        const parts = holder.onlyParts;
        const time = drifts ? Date.now() - holder.onlySince : 0;
        const steps = Math.floor(time / 60000);
        const [room, height] = holder.onlyRoom;
        const sides = drifts && holder.onlyReach > room;
        const side = sides ? holder.onlySide * (Math.floor(time / (holder.onlyPace ? 30000 : 12e5)) % 2 ? -1 : 1) : 0;
        // Two waves together stay near the middle most of the time and only now and then go further out.
        const x = sides
            ? side * holder.onlyReach * (0.9 + 0.1 * Math.sin(steps * 2.4))
            : Math.sin(steps * 2.4) * Math.cos(steps * 0.9) * room * 0.8;
        const y = steps ? Math.cos(steps * 1.7) * height : 0;
        const move = steps || sides ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : 'none';
        if (parts.move === move) return;
        const size = holder.over.clientWidth;
        // It is in its place at once at the start and when the size changes.
        const jumps = parts.size !== size;
        // While someone visits, the clock waits, so that it does not cover them, unless it has become larger itself.
        const reach = [holder.onlyReach, room, height].map(Math.round).join();
        if (!jumps && !parts.leaving && parts.reach === reach && parts.behind.querySelector('.visitor')) return;
        const crosses = !jumps && side !== parts.side;
        if (crosses) {
            if (!parts.leaving) {
                parts.leaving = Date.now();
                parts.middle.arrives = parts.leaving + 5000; // no new visitors until it is at the other side
                parts.fade = parts.middle.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 2000, fill: 'both' });
            }
            if (Date.now() - parts.leaving < 2300) return;
            parts.middle.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 2500 });
        }
        if (parts.fade) parts.fade.cancel();
        parts.fade = parts.leaving = null;
        parts.middle.style.transitionDuration = jumps || crosses ? '0s' : '';
        parts.size = size;
        parts.reach = reach;
        parts.side = side;
        parts.middle.style.transform = parts.move = move;
        parts.middle.arrives = Date.now() + (jumps ? 0 : crosses ? 2600 : 20500);
    }

    /** Takes the clock away again, for the settings page, where pictures can be chosen instead. */
    function clear(holder) {
        const only = holder.only;
        if (!only) return;
        holder.only = null;
        only.style.opacity = 0;
        setTimeout(() => only.remove(), 600);
    }

    // "weather" is the server's last answer: { Kind, Strength, Clouds, Wind, Sunrise, Sunset }, or nothing.
    window.ScreensaverAgeFilterClocks = shared;
})();
