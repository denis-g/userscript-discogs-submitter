// ==UserScript==
// @name         Discogs Submitter
// @namespace    discogs-submitter
// @version      3.8.0
// @author       Denis G. <https://github.com/denis-g>
// @description  Parse release data from Bandcamp, Qobuz, Juno Download, Beatport, 7digital, Amazon Music, Bleep, HDtracks, Boomkat and submit releases to Discogs.
// @license      MIT
// @icon         https://raw.githubusercontent.com/denis-g/userscript-discogs-submitter/master/src/assets/icons/logo.svg
// @homepage     https://github.com/denis-g/userscript-discogs-submitter
// @homepageURL  https://github.com/denis-g/userscript-discogs-submitter
// @source       https://github.com/denis-g/userscript-discogs-submitter.git
// @supportURL   https://github.com/denis-g/userscript-discogs-submitter/issues
// @downloadURL  https://raw.githubusercontent.com/denis-g/userscript-discogs-submitter/master/discogs-submitter.user.js
// @updateURL    https://raw.githubusercontent.com/denis-g/userscript-discogs-submitter/master/discogs-submitter.user.js
// @match        https://*.bandcamp.com/album/*
// @match        https://*.bandcamp.com/track/*
// @match        https://web.archive.org/web/*/*.bandcamp.com*
// @match        https://*.qobuz.com/*
// @match        https://web.archive.org/web/*/*qobuz.com*/album/*
// @match        https://web.archive.org/web/*/*junodownload.com*/*
// @match        https://*.beatport.com/*
// @match        https://web.archive.org/web/*/*beatport.com*/release/*
// @match        https://*.7digital.com/artist/*/release/*
// @match        https://web.archive.org/web/*/*7digital.com*/artist/*/release/*
// @match        https://bleep.com/*
// @match        https://web.archive.org/web/*/bleep.com*/*
// @match        https://*.hdtracks.com/*
// @match        https://web.archive.org/web/*/*hdtracks.com*/*
// @match        https://boomkat.com/*
// @match        https://web.archive.org/web/*/*boomkat.com*/artists/*
// @match        https://web.archive.org/web/*/*amazon.*/albums/*
// @match        https://*.amazon.co.jp/*
// @match        https://*.amazon.com/*
// @match        https://*.amazon.ae/*
// @match        https://*.amazon.co.uk/*
// @match        https://*.amazon.it/*
// @match        https://*.amazon.in/*
// @match        https://*.amazon.eg/*
// @match        https://*.amazon.com.au/*
// @match        https://*.amazon.nl/*
// @match        https://*.amazon.ca/*
// @match        https://*.amazon.sa/*
// @match        https://*.amazon.sg/*
// @match        https://*.amazon.se/*
// @match        https://*.amazon.es/*
// @match        https://*.amazon.de/*
// @match        https://*.amazon.com.tr/*
// @match        https://*.amazon.com.br/*
// @match        https://*.amazon.fr/*
// @match        https://*.amazon.com.be/*
// @match        https://*.amazon.pl/*
// @match        https://*.amazon.com.mx/*
// @match        https://*.amazon.cn/*
// @connect      discogs.com
// @connect      bandcamp.com
// @connect      bcbits.com
// @connect      qobuz.com
// @connect      static.qobuz.com
// @connect      web.archive.org
// @connect      beatport.com
// @connect      api.beatport.com
// @connect      geo-media.beatport.com
// @connect      7digital.com
// @connect      api.7digital.com
// @connect      artwork-cdn.7static.com
// @connect      m.media-amazon.com
// @connect      cloudfront.net
// @connect      cdn.hdtracks.com
// @connect      images.boomkat.com
// @grant        GM_getValue
// @grant        GM_info
// @grant        GM_openInTab
// @grant        GM_setClipboard
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @run-at       document-end
// ==/UserScript==

(function() {
    "use strict";
    var UPPERCASE_WORDS = new Set([
        "FM",
        "VHS",
        "VIP",
        "UFO",
        "WTF",
        "WWII",
        "WWIII",
        "LSD",
        "TNT",
        "DNA",
        "BBQ",
        "MK",
        "TV",
        "NYC",
        "XXL",
        "MSG",
        "OMG",
        "FTG",
        "RPM",
        "FKA",
        "CPU",
        "FDD",
        "HDD",
        "USB",
        "FTP",
        "IRC",
        "IRQ",
        "I",
        "II",
        "III",
        "IV",
        "V",
        "VI",
        "VII",
        "VIII",
        "IX",
        "X",
        "XI",
        "XII",
        "XIII",
        "XIV",
        "XV",
        "XVI",
        "XVII",
        "XVIII",
        "XIX",
        "MMC",
        "BPM",
        "DJ",
        "MC",
        "EP",
        "LP",
        "EDM",
        "MPC",
        "LTJ",
        "RMC",
        "XCX",
        "YSR",
        "BWV",
        "HWV",
        "RV",
        "VB",
        "CD",
        "DVD",
        "HD",
        "MP3",
        "DAT",
        "BBC",
        "NASA",
        "FBI",
        "CIA",
        "KGB",
        "MI6",
        "UK",
        "USA",
        "USSR",
        "GDR",
        "DDR"
    ]);
    var AMBIGUOUS_UPPERCASE_WORDS = new Set([
        "EST",
        "OG",
        "VA"
    ]);
    var COUNTRY_CODES = new Set("AD AE AL AM AR AT AU AZ BA BE BG BO BR BY CA CH CL CN CO CR CU CY CZ DE DK DO DZ EC EE EG ES FI FR GB GE GR GT HK HN HR HU ID IE IL IN IQ IR IS IT JM JP KE KR KZ LB LT LU LV MA MD ME MK MT MX MY NG NI NL NO NZ PA PE PH PK PL PR PT PY RO RS RU SA SE SG SI SK SN SV TH TN TR TW UA US UY UZ VE VN ZA".split(" "));
    var WORK_NUMBER_PATTERN = /^(?:BWV|HWV|RV|VB)\d+$/;
    var ROMAN_NUMERAL_PATTERN = /^(?!(?:MIX|DIX|LIV|DIV|MMM)$)(?=X.|.{3})M{0,3}(?:C[MD]|D?C{0,3})(?:X[CL]|L?X{0,3})(?:I[XV]|V?I{0,3})$/;
    var SPACE_PATTERN = /\s+/g;
    var WORD_END_PATTERN = /\w$/;
    var PLACEHOLDER_PATTERN = /\{\{p\}\}/g;
    var PLACEHOLDER_BOUNDARY_PATTERN = /\{\{p\}\}\\b/g;
    var SPECIAL_CHARACTERS_PATTERN = /[.*+?^${}()|[\]\\]/g;
    function buildCreditRegexes(phrases, templates) {
        return phrases.flatMap((phrase) => {
            const creditPhrase = phrase.replace(SPACE_PATTERN, "\\s+");
            return templates.map((template) => {
                let finalTemplate = template;
                if (!WORD_END_PATTERN.test(phrase)) finalTemplate = finalTemplate.replace(PLACEHOLDER_BOUNDARY_PATTERN, "{{p}}");
                return new RegExp(finalTemplate.replace(PLACEHOLDER_PATTERN, creditPhrase), "gi");
            });
        });
    }
    function escapeRegExp(text) {
        return text.replace(SPECIAL_CHARACTERS_PATTERN, "\\$&");
    }
    function buildJoinerPattern(joiners) {
        const escapedJoiners = joiners.map((joiner) => escapeRegExp(joiner));
        const strongJoiners = escapedJoiners.filter((joiner) => joiner.toLowerCase() !== "x");
        const xJoiner = escapedJoiners.find((joiner) => joiner.toLowerCase() === "x");
        const strongPattern = `(?:\\s+(?:${strongJoiners.join("|")})(?=\\s+)|\\s*,\\s*)`;
        if (xJoiner) {
            const xPattern = `\\s+${xJoiner}(?=\\s+(?!(?:${strongJoiners.join("|")})\\s|,))`;
            return new RegExp(`((?:${strongPattern})+|${xPattern})`, "i");
        }
        return new RegExp(`((?:${strongPattern})+)`, "i");
    }
    function buildOxfordPattern(joiners) {
        const nonCommaJoiners = joiners.filter((joiner) => joiner !== ",").map((joiner) => escapeRegExp(joiner));
        return new RegExp(`,\\s*(${nonCommaJoiners.join("|")})(?:\\s+|$)`, "gi");
    }
    var BPM = "\\d{2,3}\\s*bpm\\b(?!\\s+(?:mix|remix|rmx|re-mix|edit|version|rework|dub)\\b)";
    var TERM_TEMPLATES = [
        "\\(\\s*{{p}}\\s*\\)",
        "\\[\\s*{{p}}\\s*\\]",
        "-\\s*{{p}}\\b$"
    ];
    var BONUS_TRACK_PATTERNS = [...buildCreditRegexes([
        "digital bonus track",
        "digital bonus",
        "bonus track",
        "bonus"
    ], TERM_TEMPLATES), /^\s*(?:digital\s+)?bonus(?:(?:\s+track)?\s*:|\s+track\s+[-–—])\s*(?=\S)/gi];
    var REMOVE_FROM_TITLE = [
        ...buildCreditRegexes([
            "original mix",
            "original",
            "remaster",
            "remastered",
            "explicit"
        ], TERM_TEMPLATES),
        ...BONUS_TRACK_PATTERNS,
        ...buildCreditRegexes([
            "24bit",
            "24 bit",
            "16bit",
            "16 bit"
        ], TERM_TEMPLATES),
        ...buildCreditRegexes(["explicit"], ["\\s+{{p}}\\s*$"]),
        /[([]\s*\d{2,3}\s*bpm\s*(?:[)\]]|$)/gi,
        new RegExp(`(?<=^\\s*|[([]\\s*)${BPM}\\s*(?:[-–—,/|]\\s*)?`, "gi"),
        new RegExp(`\\s*(?:[-–—,/|]\\s*)?\\b${BPM}`, "gi")
    ];
    var DEFAULT_COUNTRY = "Worldwide";
    var ALLOWED_COUNTRIES = [
        DEFAULT_COUNTRY,
        "Australia",
        "Belgium",
        "Brazil",
        "Canada",
        "China",
        "Cuba",
        "France",
        "Germany",
        "Italy",
        "Ireland",
        "India",
        "Jamaica",
        "Japan",
        "Mexico",
        "Netherlands",
        "New Zealand",
        "Spain",
        "Sweden",
        "Switzerland",
        "UK",
        "US",
        "Africa",
        "Asia",
        "Australia & New Zealand",
        "Benelux",
        "Australasia",
        "Central America",
        "Czech Republic & Slovakia",
        "Czech And Slovak Federative Republic",
        "Europe",
        "Gulf Cooperation Council",
        "Germany, Austria, & Switzerland",
        "Germany & Switzerland",
        "France & Benelux",
        "Middle East",
        "North America (inc Mexico)",
        "North & South America",
        "South America",
        "Scandinavia",
        "South East Asia",
        "UK & Ireland",
        "UK, Europe & US",
        "UK & Europe",
        "UK & US",
        "UK & France",
        "UK, Europe & Japan",
        "UK, Europe & Israel",
        "UK & Germany",
        "USA & Canada",
        "USA, Canada & UK",
        "USA, Canada & Europe",
        "USA & Europe",
        "Afghanistan",
        "Abkhazia",
        "Albania",
        "Algeria",
        "American Samoa",
        "Andorra",
        "Angola",
        "Anguilla",
        "Antarctica",
        "Antigua & Barbuda",
        "Argentina",
        "Armenia",
        "Aruba",
        "Austria",
        "Austria-Hungary",
        "Azerbaijan",
        "Bahamas, The",
        "Bahrain",
        "Bangladesh",
        "Barbados",
        "Belarus",
        "Belize",
        "Belgian Congo",
        "Benin",
        "Bermuda",
        "Bhutan",
        "Bolivia",
        "Bohemia",
        "Bosnia & Herzegovina",
        "Botswana",
        "British Indian Ocean Territory",
        "British Virgin Islands",
        "Brunei",
        "Bulgaria",
        "Burkina Faso",
        "Burma",
        "Burundi",
        "Cambodia",
        "Cameroon",
        "Cape Verde",
        "Cayman Islands",
        "Central African Republic",
        "Chad",
        "Chile",
        "Christmas Island",
        "Cocos (Keeling) Islands",
        "Colombia",
        "Comoros",
        "Congo, Democratic Republic of the",
        "Congo, Republic of the",
        "Cook Islands",
        "Costa Rica",
        "Croatia",
        "Curaçao",
        "Cyprus",
        "Czech Republic",
        "Czechoslovakia",
        "Denmark",
        "Dahomey",
        "Djibouti",
        "Dominica",
        "Dominican Republic",
        "Dutch East Indies",
        "East Timor",
        "Ecuador",
        "Egypt",
        "El Salvador",
        "Equatorial Guinea",
        "Eritrea",
        "Estonia",
        "Ethiopia",
        "Falkland Islands",
        "Faroe Islands",
        "Fiji",
        "Finland",
        "French Guiana",
        "French Polynesia",
        "French Southern & Antarctic Lands",
        "Gabon",
        "Gambia, The",
        "Gaza Strip",
        "Georgia",
        "German Democratic Republic (GDR)",
        "Ghana",
        "Gibraltar",
        "Greece",
        "Greenland",
        "Grenada",
        "Guadeloupe",
        "Guam",
        "Guatemala",
        "Guernsey",
        "Guinea",
        "Guinea-Bissau",
        "Guyana",
        "Haiti",
        "Honduras",
        "Hong Kong",
        "Hong Kong & Thailand",
        "Hungary",
        "Iceland",
        "Indochina",
        "Indonesia",
        "Iran",
        "Iraq",
        "Israel",
        "Ivory Coast",
        "Isle Of Man",
        "Italian East Africa",
        "Jersey",
        "Jordan",
        "Kazakhstan",
        "Kenya",
        "Kiribati",
        "Korea (pre-1945)",
        "Kuwait",
        "Kosovo",
        "Kyrgyzstan",
        "Laos",
        "Latvia",
        "Lebanon",
        "Lesotho",
        "Liberia",
        "Libya",
        "Liechtenstein",
        "Lithuania",
        "Luxembourg",
        "Macau",
        "Macedonia",
        "Madagascar",
        "Malawi",
        "Malaysia",
        "Maldives",
        "Mali",
        "Malta",
        "Marshall Islands",
        "Martinique",
        "Mauritania",
        "Mauritius",
        "Mayotte",
        "Micronesia, Federated States of",
        "Moldova, Republic of",
        "Monaco",
        "Mongolia",
        "Montserrat",
        "Montenegro",
        "Morocco",
        "Mozambique",
        "Namibia",
        "Nauru",
        "Nepal",
        "Netherlands Antilles",
        "New Caledonia",
        "Nicaragua",
        "Niger",
        "Nigeria",
        "Niue",
        "Norfolk Island",
        "Northern Mariana Islands",
        "North Korea",
        "Norway",
        "Oman",
        "Ottoman Empire",
        "Pakistan",
        "Palau",
        "Palestine",
        "Panama",
        "Papua New Guinea",
        "Paraguay",
        "Peru",
        "Philippines",
        "Pitcairn Islands",
        "Poland",
        "Portugal",
        "Protectorate of Bohemia and Moravia",
        "Puerto Rico",
        "Qatar",
        "Reunion",
        "Romania",
        "Rhodesia",
        "Russia",
        "Russia & CIS",
        "Rwanda",
        "Saint Helena",
        "Saar",
        "Saint Kitts and Nevis",
        "Saint Lucia",
        "Saint Pierre and Miquelon",
        "Saint Vincent and the Grenadines",
        "Samoa",
        "San Marino",
        "Sao Tome and Principe",
        "Saudi Arabia",
        "Senegal",
        "Serbia and Montenegro",
        "Serbia",
        "Seychelles",
        "Sierra Leone",
        "Singapore",
        "Sint Maarten",
        "Singapore, Malaysia & Hong Kong",
        "Singapore & Malaysia",
        "Singapore, Malaysia, Hong Kong & Thailand",
        "Slovakia",
        "Slovenia",
        "Solomon Islands",
        "Somalia",
        "Southern Rhodesia",
        "South Africa",
        "South Georgia and the South Sandwich Islands",
        "South Korea",
        "South Vietnam",
        "South Pacific",
        "South West Africa",
        "Southern Sudan",
        "Sri Lanka",
        "Sudan",
        "Suriname",
        "Swaziland",
        "Syria",
        "Taiwan",
        "Tajikistan",
        "Tanzania",
        "Thailand",
        "Togo",
        "Tibet",
        "Tokelau",
        "Tonga",
        "Trinidad & Tobago",
        "Tunisia",
        "Turkey",
        "Turkmenistan",
        "Turks and Caicos Islands",
        "Tuvalu",
        "Uganda",
        "Ukraine",
        "United Arab Emirates",
        "Upper Volta",
        "Uruguay",
        "USSR",
        "Uzbekistan",
        "Vanuatu",
        "Vatican City",
        "Venezuela",
        "Vietnam",
        "Virgin Islands",
        "Wake Island",
        "Wallis and Futuna",
        "West Bank",
        "Western Sahara",
        "Yemen",
        "Yugoslavia",
        "Zambia",
        "Zaire",
        "Zanzibar",
        "Zimbabwe"
    ];
    var NOT_TAPE = "(?<!(?<!re-)\\bmix(?=(?:\\s+|-)tape\\b))";
    var REMIX_KIND = "(?:vip|extended|instrumental|club|radio|single|dub|dnb|short|bonus|\\d{2,3}\\s*bpm)";
    var REMIX_KEYWORDS = [
        "remix",
        "rmx",
        "remixed",
        "mix",
        "mixed",
        "re-mix",
        "re-mixed",
        "version",
        "edit",
        "edited",
        "re-edit",
        "re-edited",
        "rework",
        "reworked",
        "rebuild",
        "rebuilt"
    ];
    var createBracketedCredit = (afterRole = "") => `(?:\\(|\\[)\\s*{{p}}\\b${afterRole}${NOT_TAPE}\\s*(?:by)?\\s*[:\\s-]*([^()[\\]]+)(?:\\)|\\])`;
    var COMBINED_ROLE = "(?:compiled|selected|curated|performed|written|produced|master(?:ed|ing)?|artwork|cover|design(?:ed)?|layout|(?:re-?)?mix(?:ed)?|(?:re-)?edit(?:ed)?|reworked|rebuilt)";
    var NAMED_ROLE = `(?!(?:re-?)?(?:mix|edit)\\b)${COMBINED_ROLE}`;
    var ROLE_SEPARATOR = "(?:\\s*[,/&]\\s*(?:(?:&|and)\\s+)?|\\s+and\\s+)";
    var ROLES_END = "(?:\\s+by\\b|\\s*:)";
    var COMBINED_ROLES = `(${COMBINED_ROLE}(?:${ROLE_SEPARATOR}${COMBINED_ROLE})+)${ROLES_END}`;
    var NEXT_CREDIT = `${COMBINED_ROLE}(?:${ROLE_SEPARATOR}${COMBINED_ROLE})*${ROLES_END}`;
    var VERSION_NUMBER = "(?:(?:no|nr|number|part|pt|vol|volume)\\b\\.?\\s*)?(?:#\\s*)?(?:v?\\d+(?:\\.\\d+)*(?:st|nd|rd|th|[a-z])?|[ivxl]+|[a-hjkm-uwyz]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b";
    var VERSION_NUMBERS = `(?:\\s+|\\s*-\\s*)${VERSION_NUMBER}(?:\\s*(?:[,/&+-]|(?:and|of)\\b)\\s*(?:(?:mix|version|edit)\\s+)?${VERSION_NUMBER})*`;
    var NOT_VERSION_NUMBER = `(?:${VERSION_NUMBERS}(?=\\s+by\\b)|(?!${VERSION_NUMBERS}${`(?:\\s+(?:${REMIX_KIND}|remaster(?:ed)?|remix|mix|version|edit))*`}\\s*(?:[()[\\]]|$|[,;/]\\s*\\w+\\s+by\\b)))`;
    var OPEN_COMBINED_ROLES = `((?:(?!(?:cover|master)\\b)${NAMED_ROLE}${ROLE_SEPARATOR})+${COMBINED_ROLE})${ROLES_END}`;
    var CREDIT_NAMES = "((?:[^()[\\]]|\\([^()]*\\)|\\[[^[\\]]*\\]|[([])+?)";
    var GLOBAL_CREDIT_REGEX = [
        createBracketedCredit(),
        `(?:\\s+|^)(?:\\w+\\s+(?:and|&)\\s+)?{{p}}(?:\\s+(?:and|&)\\s+\\w+)?\\s+by\\b\\s*[:\\s-]*${CREDIT_NAMES}(?=\\s*(?:[)\\]]|\\/|;|\\b[A-Z][a-z]+:(?=\\s*\\S)|,|$))`,
        `(?:\\s+|^)(?:\\w+\\s+(?:and|&)\\s+)?{{p}}(?:\\s+(?:and|&)\\s+\\w+)?\\b${NOT_TAPE}\\s*[:-]\\s*${CREDIT_NAMES}(?=\\s*(?:[)\\]]|\\/|;|\\b[A-Z][a-z]+:(?=\\s*\\S)|,|$))`,
        `(?:\\s+|^){{p}}(?:\\s+\\w+)*\\s+by\\b\\s*[:\\s-]*${CREDIT_NAMES}(?=\\s*(?:[)\\]]|\\/|;|,|$))`
    ];
    var COMBINED_ROLE_PATTERN = new RegExp(`\\b${COMBINED_ROLE}\\b`, "gi");
    var NEXT_CREDIT_PATTERN = new RegExp(`(?:(?<!\\b${NAMED_ROLE}\\s*)\\s*[,/;]\\s*(?:(?:&|and)\\s+)?|(?<!(?:[,/;]|\\b${NAMED_ROLE}|^\\s*${COMBINED_ROLE})\\s*)\\s+(?:&|and)\\s+)(?=${NEXT_CREDIT})`, "gi");
    var COMBINED_CREDIT_PATTERN = new RegExp(`([([])\\s*${COMBINED_ROLES}([^()[\\]]+)([)\\]])`, "gi");
    var OPEN_COMBINED_CREDIT_PATTERN = new RegExp(`(?<!\\S)${OPEN_COMBINED_ROLES}([^()[\\]\\n/;,:]+?)(?=[/;,([\\n]|\\s${NEXT_CREDIT}|$)`, "gi");
    var CREDIT_PATTERN = new RegExp(`\\b${NEXT_CREDIT}`, "i");
    var VERSION_END_PATTERN = /\S\s+(?:(?:re-?)?mix|(?:re-)?edit)$/i;
    var STUDIO_ROLE_PATTERN = /^(?:mix|edit)(?:ed)?$/i;
    var SHORT_FEAT_PATTERN = /(?<=\S\s+|[([]\s*)f\.\s*(?=[\p{Lu}\p{N}])/gu;
    var REMIX_ROLE_PATTERN = /^(?:(?:re-?)?mix(?:ed)?|(?:re-)?edit(?:ed)?|reworked|rebuilt)$/i;
    var TEXT_CREDIT_ROLES = {
        "Engineer": /^(?:\w+\s+)?engineer(?:s|ed|ing)?$/i,
        "Mixed By": /^mix(?:ed|ing)?$/i,
        "Recorded By": /^record(?:ed|ing)$/i,
        "Photography By": /^photo(?:s|graph(?:s|y|ed)?)?$/i,
        "Music By": /^music$/i,
        "Lyrics By": /^lyrics$/i,
        "Words By": /^words$/i,
        "Arranged By": /^arrange(?:d|ments?)$/i
    };
    var TEXT_ROLE = "(?:(?:(?:recording|mix(?:ing)?|sound|audio)\\s+)?engineer(?:s|ed|ing)?|mix(?:ed|ing)?|record(?:ed|ing)|photo(?:s|graph(?:s|y|ed)?)?|music|lyrics|words|arrange(?:d|ments?)|written|composed|produced|master(?:ed|ing)?|compiled|performed|played|edited|curated|selected|design(?:ed)?|artwork|layout)\\b";
    var TEXT_ROLES = `${TEXT_ROLE}(?:\\s*(?:[,/&+]|\\band\\b)\\s*(?:(?:&|and)\\s+)?${TEXT_ROLE})*`;
    var TEXT_CREDIT_PATTERN = new RegExp(`(?:^|[,;/|(&+]\\s*|\\.\\s+|\\b(?:and|with)\\s+)(?:(?:all|original|additional|cover)\\s+){0,2}(${TEXT_ROLES})(?:(?:(?<=ed)(?:\\s+\\w+){1,6}?)?\\s+by\\b|(?<!recorded)(?:\\s*:|\\s+[-–—](?=\\s)))[\\s:]*([^\\s:()[\\]/;,](?:[^()[\\]/;,]|\\([^()]*\\))*?)(?=[)[\\]/;,]|$|\\s(?:and|&|with)\\s+(?:\\w+\\s+)?(?:${TEXT_ROLES}|\\w+)\\s+by\\b)`, "gi");
    var TEXT_CREDIT_SEPARATOR_PATTERN = new RegExp(`\\s+[|•·–—-]\\s+(?=(?:\\w+\\s+){0,2}(?:${TEXT_ROLES}|art)(?:\\s+by\\b|\\s*:))`, "i");
    var TEXT_ROLE_PATTERN = new RegExp(`\\b${TEXT_ROLE}`, "gi");
    var TRACK_CREDIT_PATTERN = new RegExp(`^([^:]+):\\s*(?:\\w+\\s+)?${TEXT_ROLES}\\s+by\\b`, "i");
    var DJ_MIX_TITLE_PATTERN = /([([])\s*(?:(compiled|selected|curated)\s*(?:[,&+]|and\b)\s*)?mix(?:ed)?(?:\s*(?:[,&+]|and\b)\s*(compiled|selected|curated))?\s+by\b[\s:]*([^\s:()[\]](?:[^()[\]]|\([^()]*\))*)([)\]])/gi;
    var ARTIST_CREDIT_ROLES = {
        "Featuring": buildCreditRegexes([
            "featuring",
            "feat",
            "ft",
            "f/"
        ], ["(?:\\(|\\[)\\s*{{p}}\\b\\.?\\s*([^()[\\]]+)(?:\\)|\\])", "(?:,?\\s+(?:[-–—]\\s*)?|^){{p}}\\b\\.?\\s*(.+?)(?=\\s+(?:[-–—]\\s*)?\\b(?:feat|ft|prod|remix|vs|with)\\b|\\s*[()[\\]]|$)"]),
        "Remix": [
            ...buildCreditRegexes(REMIX_KEYWORDS, [createBracketedCredit(`(?!\\s*(?:&|and\\b))${NOT_VERSION_NUMBER}`), `(?:\\s+|^)-\\s*{{p}}\\b${NOT_VERSION_NUMBER}${NOT_TAPE}\\s*(?:by)?\\s*[:\\s-]*(.+?)(?=\\s*[\\[\\(]|$)`]),
            ...buildCreditRegexes([
                "remix",
                "rmx",
                "re-mix"
            ], [`(?:\\(|\\[)(?!\\s*(?:${REMIX_KIND}\\s+)+{{p}}\\b)(?![^()[\\]]+'s\\s)\\s*([^()[\\]]+?)(?<!\\bthe)\\s+(?:${REMIX_KIND}\\s+)*{{p}}\\b\\s*(?:\\)|\\])`]),
            ...buildCreditRegexes(REMIX_KEYWORDS, ["(?:\\(|\\[)\\s*([^()[\\]]+)'s(?:\\s+.*?)?\\s+{{p}}\\b\\s*(?:\\)|\\])"])
        ],
        "DJ Mix": buildCreditRegexes(["dj mix", "dj-mix"], [createBracketedCredit(NOT_VERSION_NUMBER), ...GLOBAL_CREDIT_REGEX.slice(1)]),
        "Compiled By": buildCreditRegexes(["compiled", "selected"], GLOBAL_CREDIT_REGEX),
        "Artwork": buildCreditRegexes([
            "artwork",
            "art work",
            "art",
            "design",
            "designed",
            "cover",
            "cover art",
            "layout"
        ], GLOBAL_CREDIT_REGEX),
        "Producer": buildCreditRegexes([
            "produced",
            "producer",
            "prod\\b\\.?"
        ], GLOBAL_CREDIT_REGEX),
        "Written-By": buildCreditRegexes([
            "written",
            "written-by",
            "writing"
        ], GLOBAL_CREDIT_REGEX),
        "Written-By, Producer": buildCreditRegexes([
            "w&p",
            "w & p",
            "written & produced",
            "written and produced",
            "produced & written",
            "produced and written"
        ], GLOBAL_CREDIT_REGEX),
        "Mastered By": buildCreditRegexes([
            "mastered",
            "mastering",
            "master",
            "mastering engineer"
        ], GLOBAL_CREDIT_REGEX),
        "Curated By": buildCreditRegexes([
            "curated",
            "curated by",
            "curation",
            "curator"
        ], GLOBAL_CREDIT_REGEX),
        "Performer": buildCreditRegexes([
            "performer",
            "performed",
            "performing"
        ], GLOBAL_CREDIT_REGEX)
    };
    var DISTRIBUTORS = ["DistroKid", "SoundCloud Direct"];
    var DISTRIBUTOR_LABEL_PATTERN = /^\d+ records dk$/i;
    var TITLE_FORMAT = {
        "Album": ["remix album", "rmx album"],
        "Mini-Album": [],
        "EP": [
            "EP",
            "E.P",
            "E-P",
            "Extended Play"
        ],
        "Maxi-Single": ["maxi single", "maxi-single"],
        "Single": /(?:[([,]|\s[-–—])\s*single\s*(?:[()[\],]|$)|(?<!\bmaxi)\s+single\s*(?:[)\]]|$)/i,
        "Compilation": /\bcompilation\b|\bcompiled(?:\s*(?:[,&+]|and\b)\s*mix(?:ed)?)?\s+by\b/i,
        "Deluxe Edition": [
            "deluxe edition",
            "deluxe version",
            "deluxe",
            "dlx"
        ],
        "Limited Edition": [
            "limited edition",
            "limited version",
            "ltd. edition",
            "ltd. version",
            "ltd edition",
            "ltd version"
        ],
        "Mixed": /\bdj[\s-]mix(?:ed)?\b|(?<!\bre-)\bmix(?:ed)?(?:\s*(?:[,&+]|and\b)\s*(?:compiled|selected|curated))?\s+by\b/i,
        "Mixtape": [
            "mixtape",
            "mix tape",
            "mix-tape"
        ],
        "Reissue": ["reissue", "re-issue"],
        "Remastered": ["remaster", "remastered"],
        "Sampler": ["sampler"],
        "Unofficial Release": [
            "unofficial",
            "non official",
            "unofficial release"
        ]
    };
    var RELEASE_TYPES = Object.keys(TITLE_FORMAT);
    var ARTIST_JOINERS = [
        ",",
        "/",
        "|",
        "And",
        "&",
        "+",
        "X",
        "×",
        "With",
        "w/",
        "Vs",
        "Vs.",
        "Versus",
        "Present",
        "Presents",
        "Pres",
        "Pres.",
        "Aka",
        "A.k.a.",
        "Meets"
    ];
    var PRESENTER_JOINER_PATTERN = /^pres(?:ents?|\.)?$/i;
    var ALIAS_JOINER_PATTERN = /^a(?:ka|\.k\.a\.)$/i;
    var BRACKETED_ALIAS_PATTERN = /\s*[([]\s*(?:aka|a\.k\.a\.?)\s[^()[\]]+[)\]]/gi;
    var joinerPattern = buildJoinerPattern(ARTIST_JOINERS);
    var oxfordPattern = buildOxfordPattern(ARTIST_JOINERS);
    var NOT_ON_LABEL = "Not On Label";
    var LABEL_NAME_PATTERN = /\b(?:records|recordings|label)\b/i;
    var CREDIT_ROLES = [
        "A&R",
        "Abridged By",
        "Accompanied By",
        "Adapted By",
        "Adapted By (Text)",
        "Administrator",
        "Advisor",
        "Animation",
        "Arranged By",
        "Art Direction",
        "Artificial Intelligence (AI)",
        "Artwork",
        "Artwork By",
        "Assemblage",
        "Author",
        "Authoring",
        "Backing Band",
        "Band",
        "Booking",
        "Booklet Editor",
        "Brass Band",
        "Calligraphy",
        "Camera Operator",
        "CGI Artist",
        "Choreography",
        "Chorus Master",
        "Cinematographer",
        "Co-producer",
        "Collected By",
        "Commissioned By",
        "Compilation Producer",
        "Compiled By",
        "Composed By",
        "Concept By",
        "Concert Band",
        "Concertmaster",
        "Concertmistress",
        "Conductor",
        "Consultant",
        "Contractor",
        "Coordinator",
        "Copyist",
        "Costume Designer",
        "Cover",
        "Created By",
        "Creative Director",
        "Crew",
        "Curated By",
        "Design",
        "Design Concept",
        "Desk-top Publishing",
        "Direct Metal Mastering By",
        "Directed By",
        "Director Of Photography",
        "DJ Mix",
        "Dramaturge",
        "Drawing",
        "Edited By",
        "Editor",
        "Engineer",
        "Ensemble",
        "Equipment",
        "Executive Producer",
        "Executive-Producer",
        "Featuring",
        "Field Recording",
        "Film Director",
        "Film Editor",
        "Film Producer",
        "Film Technician",
        "Filmed By",
        "Flamenco Dance",
        "Footage By",
        "Gaffer",
        "Graphic Design",
        "Graphics",
        "Grip",
        "Guest",
        "Hair",
        "Hosted By",
        "Illustration",
        "Image Editor",
        "Instrument Builder",
        "Instrumentation By",
        "Lacquer Cut By",
        "Lathe Cut By",
        "Lathe Designer",
        "Layout",
        "Leader",
        "Legal",
        "Lettering",
        "Libretto By",
        "Lighting",
        "Lighting Director",
        "Liner Notes",
        "Lithography",
        "Logo",
        "Luthier",
        "Lyrics By",
        "Make-Up",
        "Management",
        "Marketing",
        "Mastered By",
        "Merchandising",
        "Mixed By",
        "Model",
        "Music By",
        "Music Consultant",
        "Music Director",
        "Music Librarian",
        "Musical Assistance",
        "Musician",
        "Orchestra",
        "Orchestrated By",
        "Other",
        "Overdubbed By",
        "Painting",
        "Performer",
        "Photography",
        "Photography By",
        "Plated By",
        "Post Production",
        "Presenter",
        "Producer",
        "Product Manager",
        "Production Manager",
        "Programmed By",
        "Project Manager",
        "Promotion",
        "Proofreader",
        "Public Relations",
        "Realization",
        "Recorded By",
        "Recording Supervisor",
        "Reissue Producer",
        "Remastered By",
        "Remix",
        "Repetiteur",
        "Research",
        "Restoration",
        "Scenographer",
        "Score",
        "Score Editor",
        "Screen Printing",
        "Screenwriter",
        "Script By",
        "Sequenced By",
        "Set Designer",
        "Sleeve",
        "Sleeve Notes",
        "Soloist",
        "Songwriter",
        "Sound Designer",
        "Stage Manager",
        "Stylist",
        "Supervised By",
        "Tap Dance",
        "Tape Op",
        "Technician",
        "Text By",
        "Tour Manager",
        "Tracking By",
        "Transcription By",
        "Transferred By",
        "Translated By",
        "Tuner",
        "Typography",
        "Video Director",
        "Video Editor",
        "Video Producer",
        "Video Technician",
        "Videography",
        "VJ",
        "Vocal Coach",
        "Words By",
        "Written By",
        "Written-By"
    ];
    var bugs = { "url": "https://github.com/denis-g/userscript-discogs-submitter/issues" };
    var info = typeof GM_info !== "undefined" ? GM_info : null;
    var LOG_PREFIX = "[Discogs Submitter]";
    var USERSCRIPT = {
        ID: info?.script?.namespace || "discogs-submitter",
        NAME: info?.script?.name || "discogs-submitter",
        VERSION: info?.script?.version || "3.8.0",
        HOMEPAGE: info?.script?.homepage || "https://github.com/denis-g/userscript-discogs-submitter",
        SUPPORT_URL: info?.script?.supportURL || bugs?.url,
        FUNDING_URL: "https://buymeacoffee.com/denis_g"
    };
    var VARIOUS_ARTIST_NAME = "Various";
    var VARIOUS_ARTISTS = buildCreditRegexes([
        "VA",
        "V.A",
        "V.A.",
        "V. A",
        "V. A.",
        "V A",
        "V\\/A",
        "Various",
        "Various Artists",
        "Varios",
        "Varios Artistas",
        "Různí",
        "Různí interpreti"
    ], ["^{{p}}$"]);
    var styles_default$10 = ".discogs-submitter__textarea::placeholder,.discogs-submitter__select__search::placeholder{color:rgba(var(--ds-palette-secondary-color), var(--placeholder-opacity,.62))!important}";
    var styles_default$9 = ".discogs-submitter__header__cover__image{opacity:1}.discogs-submitter__textarea{margin-bottom:unset;width:unset}";
    var INVISIBLE_CHARACTERS_PATTERN = /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g;
    var ELLIPSIS_PATTERN = /[\u2026\u22EF]/g;
    var DASH_PATTERN = /[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g;
    function cleanString(text, collapseWhitespace = true) {
        if (typeof text !== "string") return null;
        let cleaned = text.replace(/&nbsp;/gi, " ").replace(INVISIBLE_CHARACTERS_PATTERN, "").replace(/\u00A0/g, " ").replace(ELLIPSIS_PATTERN, "...").replace(DASH_PATTERN, "-");
        if (collapseWhitespace) cleaned = cleaned.replace(/\s+/g, " ");
        return cleaned.trim() || null;
    }
    function capitalizeString(text) {
        if (!text) return "";
        return text.trim().replace(/[‘’‛ʼ`´]/g, "'").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").split(/(\s+|(?=\/)|(?<=\/))/).map((word, index, words) => {
            if (!word || /\s+/.test(word) || word === "/") return word;
            if (/\$\p{L}/u.test(word)) return word;
            const match = word.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}](?:.*?[\p{L}\p{N}])?)([^\p{L}\p{N}]*)$/iu);
            if (!match) return word;
            const prefix = match[1];
            const core = match[2];
            const suffix = match[3];
            if (/^[A-Z](?:\.[A-Z])+$/i.test(core)) return prefix + core.toUpperCase() + suffix;
            const upperCoreNoDots = core.toUpperCase().replace(/\./g, "");
            const isWordAMorPM = upperCoreNoDots === "AM" || upperCoreNoDots === "PM";
            const isFusedTime = /^\d+(?::\d+)?(?:AM|PM)$/.test(upperCoreNoDots);
            if (isWordAMorPM || isFusedTime) {
                let isTimeContext = isFusedTime;
                if (!isTimeContext) {
                    const previousWord = words.slice(0, index).reverse().find((previous) => /\S/.test(previous));
                    isTimeContext = !!(previousWord && /\d/.test(previousWord));
                }
                if (isTimeContext) return prefix + upperCoreNoDots + suffix;
            }
            if (upperCoreNoDots.split(/[-–—]/).every((part) => UPPERCASE_WORDS.has(part) || ROMAN_NUMERAL_PATTERN.test(part) || WORK_NUMBER_PATTERN.test(part))) return prefix + upperCoreNoDots + suffix;
            if ((COUNTRY_CODES.has(core) && prefix.endsWith("(") && suffix.startsWith(")") || AMBIGUOUS_UPPERCASE_WORDS.has(core)) && (words.length === 1 || /\p{Ll}/u.test(text))) return word;
            const hasUppercaseAfterFirst = /[^\p{L}\p{N}]*[\p{L}\p{N}].*\p{Lu}/u.test(core);
            const hasLowercase = /\p{Ll}/u.test(core);
            if (hasUppercaseAfterFirst && hasLowercase) return prefix + core + suffix;
            return prefix + core.charAt(0).toUpperCase() + core.slice(1).toLowerCase() + suffix;
        }).join("");
    }
    function capitalizeName(name) {
        const country = name?.match(/\(([A-Z]{2})\)\s*$/)?.[1];
        const capitalizedName = capitalizeString(name);
        return country && COUNTRY_CODES.has(country) ? capitalizedName.replace(/\([a-z]{2}\)$/i, `(${country})`) : capitalizedName;
    }
    function extractBpm(text) {
        if (!text) return;
        const match = text.match(/\b(\d{2,3})\s*bpm\b/i);
        return match ? Number.parseInt(match[1], 10) : void 0;
    }
    var HTML_ESCAPE_MAP = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    };
    function escapeHtml(text) {
        if (!text) return "";
        return text.replace(/[&<>"']/g, (character) => HTML_ESCAPE_MAP[character]);
    }
    var MAX_CREDIT_LENGTH = 150;
    var MAX_NAME_WORDS = 5;
    var MEMBER_OF_BAND_PATTERN = /^(?!(?:the|an?)\s)\S+(?:\s+\S+){1,2}\s+of\s+\S+(?:\s+\S+){0,4}$/i;
    var MAX_RELEASE_ARTISTS = 5;
    var PROMO_BLACKLIST_PATTERN = /\b(?:tracks?|music|album|exclusive|material|songs?|ep|lp|release|available|digital|vinyl|download|stream|out\s+now|listen|debut|compilation|collection)\b/i;
    var NAME_PREFIXES = new Set([
        "mr",
        "mrs",
        "dr",
        "st",
        "vs",
        "feat",
        "ft",
        "prof",
        "bros",
        "inc",
        "ltd",
        "vol"
    ]);
    function isValidCreditPhrase(text, canNameBand = false) {
        if (!text || text.length > MAX_CREDIT_LENGTH) return false;
        if (PROMO_BLACKLIST_PATTERN.test(text)) return false;
        return !text.split(joinerPattern).filter(Boolean).some((block) => {
            const cleanBlock = block.trim().replace(/[.,;!"'()[\]{}<>:]/g, "");
            if (canNameBand && MEMBER_OF_BAND_PATTERN.test(cleanBlock)) return false;
            return cleanBlock.split(/\s+/).filter(Boolean).length > MAX_NAME_WORDS;
        });
    }
    function isStudioCredit(credit) {
        const roles = credit.match(CREDIT_PATTERN)?.[0].match(COMBINED_ROLE_PATTERN) ?? [];
        return roles.length > 0 && roles.every((role) => STUDIO_ROLE_PATTERN.test(role));
    }
    function splitCredits(text) {
        const parts = [];
        let start = 0;
        for (const separator of text.matchAll(NEXT_CREDIT_PATTERN)) {
            const front = text.slice(start, separator.index);
            const nextStart = separator.index + separator[0].length;
            const isAfterVersion = VERSION_END_PATTERN.test(` ${front}`) && !isStudioCredit(text.slice(nextStart));
            if (CREDIT_PATTERN.test(front) || isAfterVersion) {
                parts.push(front);
                start = nextStart;
            }
        }
        return [...parts, text.slice(start)];
    }
    function getCombinedRoles(roles) {
        const creditRoles = (roles.match(COMBINED_ROLE_PATTERN) ?? []).filter((role) => !STUDIO_ROLE_PATTERN.test(role));
        const remixRole = creditRoles.find((role) => REMIX_ROLE_PATTERN.test(role));
        return creditRoles.filter((role) => role === remixRole || !REMIX_ROLE_PATTERN.test(role));
    }
    function separateCombinedRoles(text, cleanNames) {
        return splitCredits(text.replace(/([([])([^()[\]]+)([)\]])/g, (_group, opening, content, closing) => {
            const [firstPart, ...credits] = splitCredits(content);
            return [firstPart, ...credits.filter((credit) => !isStudioCredit(credit))].map((part) => `${opening}${part}${closing}`).join(" ");
        })).join(", ").replace(COMBINED_CREDIT_PATTERN, (credit, opening, roles, names, closing) => {
            const creditRoles = getCombinedRoles(roles);
            const isSubtitle = credit.includes(`${roles}:`) && creditRoles.every((role) => REMIX_ROLE_PATTERN.test(role));
            if (creditRoles.length === 0 || isSubtitle || !isValidCreditPhrase(names)) return credit;
            return creditRoles.map((role) => `${opening}${role} By${names}${closing}`).join(" ");
        }).replace(OPEN_COMBINED_CREDIT_PATTERN, (credit, roles, rawNames) => {
            const creditRoles = getCombinedRoles(roles);
            const names = cleanNames(rawNames);
            if (creditRoles.every((role) => REMIX_ROLE_PATTERN.test(role)) || !isValidCreditPhrase(names)) return credit;
            return creditRoles.map((role) => `(${role} By ${names.trim()})`).join(" ");
        });
    }
    function removeAliases(parts) {
        const isAlias = (index) => index % 2 === 0 && ALIAS_JOINER_PATTERN.test(parts[index - 1]?.trim() ?? "");
        return parts.filter((_part, index) => !isAlias(index) && !isAlias(index + 1));
    }
    function parseArtists(artistString, extraArtists = null) {
        if (!artistString) return [];
        let processedString = artistString.replace(SHORT_FEAT_PATTERN, "feat. ").replace(BRACKETED_ALIAS_PATTERN, "").replace(oxfordPattern, " $1 ");
        if (extraArtists) processedString = extractExtraArtists(processedString, extraArtists);
        const parts = removeAliases(processedString.split(joinerPattern));
        const artists = [];
        for (let index = 0; index < parts.length; index += 2) {
            const rawName = parts[index].trim();
            const join = parts[index + 1] || null;
            if (rawName) {
                const name = normalizeArtistName(rawName, extraArtists);
                if (name) {
                    const originalJoin = join && ARTIST_JOINERS.find((joiner) => joiner.toLowerCase() === join.trim().toLowerCase());
                    artists.push({
                        name,
                        join: originalJoin || join || ","
                    });
                    if (extraArtists && join && PRESENTER_JOINER_PATTERN.test(join.trim())) {
                        const presenters = artists.filter((artist) => !extraArtists.some((existing) => existing.name === artist.name && existing.role === "Presenter"));
                        extraArtists.push(...presenters.map((presenter) => ({
                            name: presenter.name,
                            role: "Presenter"
                        })));
                    }
                }
            }
        }
        return artists;
    }
    function extractExtraArtists(text, extraArtists, preserveRoles = [], cleanNames = (names) => names) {
        if (!text) return "";
        let processedText = separateCombinedRoles(text, cleanNames);
        for (const [role, patterns] of Object.entries(ARTIST_CREDIT_ROLES)) {for (const pattern of patterns) {processedText = processedText.replace(pattern, (fullMatch, capturedName) => {
            if (typeof capturedName !== "string") return fullMatch;
            let cleanCapture = capturedName.replace(/[:,;\s]+$/, "").replace(/(?<!\b[a-z])\.\s*$/i, "").trim();
            const chunks = cleanCapture.split(/\.\s+/);
            if (chunks.length > 1) {
                let validName = chunks[0];
                for (let chunkIndex = 1; chunkIndex < chunks.length; chunkIndex++) {
                    const lastWord = chunks[chunkIndex - 1].split(/\s+/).at(-1)?.toLowerCase() || "";
                    if (lastWord.length === 1 || NAME_PREFIXES.has(lastWord)) validName += `. ${chunks[chunkIndex]}`;
                    else break;
                }
                cleanCapture = validName;
            }
            cleanCapture = cleanNames(cleanCapture);
            if (isValidCreditPhrase(cleanCapture, role === "Featuring" && /^[([]/.test(fullMatch))) {
                parseArtists(cleanCapture, extraArtists).forEach((artist) => {
                    if (artist.name && !extraArtists.some((existing) => existing.name === artist.name && existing.role === role)) {extraArtists.push({
                        name: artist.name,
                        role
                    });}
                });
                return preserveRoles.includes(role) ? fullMatch : "";
            }
            return fullMatch;
        });}}
        if (processedText !== text) processedText = processedText.replace(/[\s,/;]+(?=[)\]]|$)/g, "").replace(/\s+(?=[,;])/g, "");
        return processedText.replace(/\s{2,}/g, " ").trim();
    }
    function normalizeArtistName(rawName, extraArtists) {
        let name = cleanString(rawName) ?? "";
        if (extraArtists) name = extractExtraArtists(name, extraArtists);
        return capitalizeName(name);
    }
    function normalizeArtists(artists, extraArtists = null) {
        if (!artists) {return [{
            name: "",
            join: ","
        }];}
        return parseArtists(Array.isArray(artists) ? artists.filter(Boolean).join(", ") : artists, extraArtists);
    }
    function createNameRegex(name) {
        return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?![\\p{L}\\p{N}])`, "iu");
    }
    function hasName(text, name) {
        return createNameRegex(name).test(text);
    }
    function creditListedRemixers(artists, title, extraArtists) {
        const versions = title.match(/[([][^()[\]]*\b(?:remix|rmx|mix|edit|rework|version|dub)\b[^()[\]]*[)\]]/gi) ?? [];
        const remixers = artists.slice(1).filter(({ name }) => name && versions.some((version) => hasName(version, name)));
        if (remixers.length === 0) return artists;
        const otherNames = remixers.reduce((text, { name }) => text.replace(createNameRegex(name), ""), versions.join(" "));
        const isListed = (name) => remixers.some((remixer) => hasName(name, remixer.name) || hasName(remixer.name, name) && !hasName(otherNames, name));
        const otherCredits = extraArtists.filter(({ name, role }) => role !== "Remix" || !isListed(name));
        extraArtists.splice(0, extraArtists.length, ...otherCredits, ...remixers.map(({ name }) => ({
            name,
            role: "Remix"
        })));
        return closeArtistList(artists.filter((artist) => !remixers.includes(artist)));
    }
    function removeReleaseGuests(artists, tracks) {
        const performers = new Set(tracks.flatMap((track) => track.artists.map(({ name }) => name.toLowerCase())));
        const guests = new Set(tracks.flatMap((track) => track.extraartists.filter(({ role }) => role === "Remix" || role === "Featuring").map(({ name }) => name.toLowerCase())));
        const others = artists.filter(({ name }) => performers.has(name.toLowerCase()) || !guests.has(name.toLowerCase()));
        return others.length > 0 ? closeArtistList(others) : artists;
    }
    function toNameKey(name) {
        return name.trim().normalize("NFC").toLowerCase();
    }
    function removeRepeatedGuests(release) {
        const getGuests = (credits) => new Set(credits.filter(({ role }) => role === "Featuring").map(({ name }) => toNameKey(name)));
        const tracks = release.tracks.map((track) => {
            const guests = getGuests(track.extraartists);
            const others = track.artists.filter(({ name }) => !guests.has(toNameKey(name)));
            if (others.length === track.artists.length) return track;
            if (others.length > 0) {return {
                ...track,
                artists: closeArtistList(others)
            };}
            const performers = new Set(track.artists.map(({ name }) => toNameKey(name)));
            return {
                ...track,
                extraartists: track.extraartists.filter(({ name, role }) => role !== "Featuring" || !performers.has(toNameKey(name)))
            };
        });
        const trackNames = new Set(tracks.flatMap((track) => [...getGuests(track.extraartists), ...track.artists.map(({ name }) => toNameKey(name))]));
        return {
            ...release,
            tracks,
            extraartists: release.extraartists.filter(({ name, role }) => role !== "Featuring" || !trackNames.has(toNameKey(name)))
        };
    }
    function getInitials(name) {
        const words = toNameKey(name).split(/\s+/).filter((word) => word !== "the");
        return words.length > 2 ? words.map((word) => word[0]).join("") : "";
    }
    function replaceCompilationArtist(artists, tracks) {
        const releaseNames = new Set(artists.flatMap(({ name }) => [toNameKey(name), getInitials(name)]));
        const performers = new Set(tracks.map((track) => toNameKey(track.artists[0]?.name ?? "")).filter(Boolean));
        const isOwnTrack = (track) => {
            const versions = track.title.match(/[([][^()[\]]*[)\]]/g) ?? [];
            return track.artists.some(({ name }) => releaseNames.has(toNameKey(name))) || versions.some((version) => artists.some(({ name }) => hasName(version, name)));
        };
        if (performers.size < 4 || tracks.some(isOwnTrack)) return artists;
        return [{
            name: VARIOUS_ARTIST_NAME,
            join: ","
        }];
    }
    function closeArtistList(artists) {
        return artists.map((artist, index) => index === artists.length - 1 ? {
            ...artist,
            join: ","
        } : artist);
    }
    function normalizeMainArtists(rawArtists, extraArtists = null) {
        const normalized = normalizeArtists(rawArtists, extraArtists);
        if (Array.isArray(extraArtists)) {
            const compilers = extraArtists.filter((artist) => artist.role === "Compiled By");
            if (compilers.length > 0) {
                const compilerMap = new Map();
                compilers.forEach((compiler) => {
                    const normalizedName = compiler.name.toLowerCase();
                    let found = false;
                    for (const [existingName] of compilerMap.entries()) {if (existingName.includes(normalizedName) || normalizedName.includes(existingName)) {
                        if (normalizedName.length > existingName.length) {
                            compilerMap.delete(existingName);
                            compilerMap.set(normalizedName, compiler.name);
                        }
                        found = true;
                        break;
                    }}
                    if (!found) compilerMap.set(normalizedName, compiler.name);
                });
                return Array.from(compilerMap.values()).map((name) => ({
                    name,
                    join: ","
                }));
            }
        }
        return normalized.length > MAX_RELEASE_ARTISTS || normalized.some((artist) => VARIOUS_ARTISTS.some((pattern) => artist.name.search(pattern) !== -1)) ? [{
            name: VARIOUS_ARTIST_NAME,
            join: ","
        }] : normalized;
    }
    function splitRoles(role) {
        return (role ?? "").split(",").map((name) => name.trim()).filter(Boolean);
    }
    function groupExtraArtists(artists) {
        if (!Array.isArray(artists) || !artists.length) return [];
        const nameKeys = new Map();
        const roleGroups = new Map();
        artists.forEach((artist) => {
            if (!artist.name || !artist.role) return;
            const trimmedName = artist.name.trim();
            const normalizedName = trimmedName.toLowerCase();
            if (!nameKeys.has(normalizedName)) {
                nameKeys.set(normalizedName, trimmedName);
                roleGroups.set(normalizedName, new Set());
            }
            splitRoles(artist.role).forEach((role) => roleGroups.get(normalizedName).add(role));
        });
        return Array.from(nameKeys.entries()).map(([key, name]) => {
            return {
                name,
                role: Array.from(roleGroups.get(key)).sort((roleA, roleB) => roleA.localeCompare(roleB)).join(", ")
            };
        });
    }
    var MONTHS = [
        "jan",
        "feb",
        "mar",
        "apr",
        "may",
        "jun",
        "jul",
        "aug",
        "sep",
        "oct",
        "nov",
        "dec"
    ];
    var DATE_PATTERNS = [
        /(?:(?<day>\d{1,2})\s+)?(?<month>[a-z]{3,})\s+(?<year>\d{4})/i,
        /(?<day>\d{1,2})[/.-](?<month>\d{1,2})[/.-](?<year>\d{4})/,
        /(?<day>\d{1,2})\s+(?<month>[a-z]{3,}),?\s+(?<year>\d{4})/i,
        /(?<month>[a-z]{3,})\s+(?<day>\d{1,2}),?\s+(?<year>\d{4})/i,
        /^(?:Released )?(?<year>\d{4})[-/](?<month>\d{2})[-/](?<day>\d{2})/,
        /(?<![\d-])\b(?<year>(?:19|20)\d{2})\b(?![\d-])/
    ];
    function parseMonth(month) {
        if (/^\d/.test(month)) return month.padStart(2, "0");
        const index = MONTHS.indexOf(month.substring(0, 3).toLowerCase());
        return index === -1 ? null : String(index + 1).padStart(2, "0");
    }
    function normalizeReleaseDate(date) {
        if (!date) return null;
        const plainDate = date.replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/gi, "$1");
        for (const pattern of DATE_PATTERNS) {
            const groups = plainDate.match(pattern)?.groups;
            if (!groups) continue;
            if (!groups.month) return groups.year;
            const month = parseMonth(groups.month);
            if (month) return `${groups.year}-${month}-${(groups.day ?? "").padStart(2, "0")}`;
        }
        return null;
    }
    function normalizeDuration(rawDuration) {
        if (!rawDuration) return "";
        const trimmed = String(rawDuration).trim();
        const isoMatch = trimmed.match(/^PT?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
        if (isoMatch && (isoMatch[1] || isoMatch[2] || isoMatch[3])) {
            const hours = Number.parseInt(isoMatch[1] || "0", 10);
            const minutes = Number.parseInt(isoMatch[2] || "0", 10);
            const seconds = Math.round(Number.parseFloat(isoMatch[3] || "0"));
            return normalizeDuration(hours * 3600 + minutes * 60 + seconds);
        }
        if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
            const totalSeconds = Math.round(Number.parseFloat(trimmed));
            const hours = Math.floor(totalSeconds / 3600);
            const timeParts = [Math.floor(totalSeconds % 3600 / 60), totalSeconds % 60].map((value) => String(value).padStart(2, "0"));
            if (hours > 0) timeParts.unshift(String(hours));
            else timeParts[0] = Number.parseInt(timeParts[0], 10).toString();
            return timeParts.join(":");
        }
        if (/^(?:\d+:)?\d{1,2}:\d{2}$/.test(trimmed)) {
            const parts = trimmed.split(":").map((part) => part.padStart(2, "0"));
            if (parts.length === 3 && Number.parseInt(parts[0], 10) === 0) parts.shift();
            parts[0] = Number.parseInt(parts[0], 10).toString();
            return parts.join(":");
        }
        return trimmed;
    }
    var MP3_FORMAT_TEXT = "320 kbps";
    var HIGH_BIT_DEPTH_TEXT = "24-bit";
    function is24BitText(text) {
        return /\b24[\s-]?bits?\b/i.test(text ?? "");
    }
    function get24BitFormats(release, supports = { formats: [] }) {
        return release?.is24Bit ? supports.formats24Bit ?? supports.formats : [];
    }
    function getDefaultFormatText(format, formats24Bit) {
        if (format === "MP3") return MP3_FORMAT_TEXT;
        return formats24Bit.includes(format) ? HIGH_BIT_DEPTH_TEXT : "";
    }
    function resolveFormatText(format, formatText = "") {
        if (format === "MP3") return formatText || MP3_FORMAT_TEXT;
        return formatText === MP3_FORMAT_TEXT ? "" : formatText;
    }
    function extractFormatFromTitle(title) {
        if (!title) return [];
        const detectedFormats = new Set();
        for (const [description, keywords] of Object.entries(TITLE_FORMAT)) {
            if (Array.isArray(keywords) && keywords.length === 0) continue;
            if ((Array.isArray(keywords) ? new RegExp(`\\b(?:${keywords.map((keyword) => escapeRegExp(keyword)).join("|")})\\b`, "i") : keywords).test(title)) detectedFormats.add(description);
        }
        return Array.from(detectedFormats);
    }
    var FEAT_WITH_VERSION_PATTERN = /([([]\s*(?:(?:featuring|feat|ft)\b|f\/)[^()[\]]*[^()[\]\s])\s+[-–—]\s+((?=\S)[^()[\]]*\b(?:mix|remix|rmx|edit|version|rework|dub)\s*[)\]])/gi;
    var TECHNICAL_PART_PATTERN = /^(?:intro|outro|skit|reprise|interlude)$/i;
    var NUMBERED_PART_PATTERN = /^(?:volume|vol|part|pt|chapter|act|episode)(?:\.?\s*\d+|(?:\.\s*|\s+)[ivx]+)$/i;
    function separateVersionFromFeat(title) {
        return title.replace(SHORT_FEAT_PATTERN, "feat. ").replace(FEAT_WITH_VERSION_PATTERN, "$1) ($2");
    }
    function removeTitleTerms(title) {
        return REMOVE_FROM_TITLE.reduce((text, pattern) => text.replace(pattern, "").trim(), title).replace(/\s+(?=[)\],])/g, "");
    }
    function isBonusTrack(rawTitle) {
        let title = rawTitle ?? "";
        return REMOVE_FROM_TITLE.some((pattern) => {
            const cleanedTitle = title.replace(pattern, "").trim();
            const isMark = BONUS_TRACK_PATTERNS.includes(pattern) && cleanedTitle !== title.trim();
            title = cleanedTitle;
            return isMark;
        });
    }
    function normalizeTitle(rawTitle, extraArtists = null) {
        if (!rawTitle) return "";
        let title = removeTitleTerms(capitalizeString(separateVersionFromFeat(rawTitle).replace(/([^\s([])([[(])(?!(?:[a-z]|e[drs])\))/g, "$1 $2")));
        if (extraArtists) title = extractExtraArtists(title, extraArtists, ["Remix"]);
        return cleanString(title) || "";
    }
    function separateDjMix(title) {
        return title.replace(DJ_MIX_TITLE_PATTERN, (_credit, opening, roleBefore, roleAfter, names, closing) => {
            const compilerRole = roleBefore || roleAfter;
            return `${compilerRole ? `${opening}${compilerRole} by ${names}${closing} ` : ""}${opening}DJ Mix by ${names}${closing}`;
        });
    }
    function normalizeAlbumTitle(rawTitle, extraArtists) {
        const titleCredits = [];
        const title = normalizeTitle(separateDjMix(rawTitle ?? ""), titleCredits);
        const djs = new Set(titleCredits.filter(({ role }) => role === "DJ Mix").map(({ name }) => name));
        const otherCredits = extraArtists.filter(({ name, role }) => role !== "Mixed By" || !djs.has(name));
        extraArtists.splice(0, extraArtists.length, ...otherCredits);
        extraArtists.push(...titleCredits.filter(({ name, role }) => role !== "Remix" && !extraArtists.some((existing) => existing.name === name && existing.role === role)));
        return title;
    }
    function splitArtistTitle(rawTitle, defaultArtists, extraArtists) {
        const cleanTitleForSplit = removeTitleTerms(separateVersionFromFeat(rawTitle || "")).replace(/\s+[-–—]\s*(?=(?:(?:featuring|feat|ft)\b|f\/)\.?\s*[^\s.-])/i, " ");
        const splitMatch = cleanTitleForSplit.match(/^(\S(?:.*?\S)?)\s+[-–—]\s*(\S.*)$/) || cleanTitleForSplit.match(/^(\S(?:.*?\S)?)[-–—]\s+(\S.*)$/);
        if (splitMatch) {
            const artistPart = splitMatch[1].trim();
            const titlePart = splitMatch[2].trim();
            if (!(NUMBERED_PART_PATTERN.test(artistPart) || TECHNICAL_PART_PATTERN.test(artistPart) || TECHNICAL_PART_PATTERN.test(titlePart))) {return {
                artists: normalizeArtists(artistPart, extraArtists),
                title: normalizeTitle(titlePart, extraArtists),
                bpm: extractBpm(rawTitle),
                isBonus: isBonusTrack(rawTitle)
            };}
        }
        return {
            artists: defaultArtists,
            title: normalizeTitle(rawTitle || "", extraArtists),
            bpm: extractBpm(rawTitle),
            isBonus: isBonusTrack(rawTitle)
        };
    }
    var DEFAULT_RETRIES = 2;
    var DEFAULT_TIMEOUT_MS = 15e3;
    function networkRequest(options, retries = DEFAULT_RETRIES, timeout = DEFAULT_TIMEOUT_MS) {
        const attempt = (currentTry) => new Promise((resolve, reject) => {
            const config = {
                method: "GET",
                timeout,
                anonymous: false,
                fetch: false,
                cookiePartition: { topLevelSite: unsafeWindow.location.origin },
                ...options,
                onload: (response) => {
                    if (response.status >= 200 && response.status < 300) resolve(!config.responseType || config.responseType === "text" ? response.responseText : response.response);
                    else reject(new Error(`HTTP Error: ${response.status} ${response.statusText || ""}`.trim()));
                },
                onerror: (response) => {
                    reject(new Error(`Network Error: ${response.status} ${response.statusText || ""}`.trim()));
                },
                ontimeout: () => reject(new Error("Request timed out"))
            };
            if (!config.cookiePartition) delete config.cookiePartition;
            GM_xmlhttpRequest(config);
        }).catch((error) => {
            if (currentTry < retries) {
                console.warn(`${LOG_PREFIX} Request failed (${error.message}). Retrying... (${currentTry + 1}/${retries})`);
                return attempt(currentTry + 1);
            }
            throw error;
        });
        return attempt(0);
    }
    function getManyTextFromTags(target, parent = null, keepNewlines = false) {
        return Array.from((parent || document).querySelectorAll(target)).map((element) => {
            if (keepNewlines) {
                const clone = element.cloneNode(true);
                clone.querySelectorAll("br").forEach((breakElement) => {
                    breakElement.replaceWith("\n");
                });
                return cleanString(clone.textContent, false);
            }
            return cleanString(element.textContent);
        }).filter((text) => Boolean(text));
    }
    function getTextFromTag(target, parent = null, attribute = "", visible = false) {
        const element = (parent || document).querySelector(target);
        if (!element) return null;
        if (attribute) return cleanString(element.getAttribute(attribute));
        return cleanString(visible ? getVisibleText(element) : element.textContent);
    }
    function getVisibleText(element) {
        if (element && element.childNodes.length > 0) return Array.from(element.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent || "").join("");
        return null;
    }
    function injectStyle(id, css) {
        if (document.getElementById(id)) return;
        const style = document.createElement("style");
        style.id = id;
        style.textContent = css;
        document.head.appendChild(style);
    }
    function getRequiredElement(parent, selector) {
        const element = parent.querySelector(selector);
        if (!element) throw new Error(`Missing template element: ${selector}`);
        return element;
    }
    function bindActivation(element, handler) {
        element.addEventListener("click", handler);
        element.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (!event.repeat) handler();
            }
        });
    }
    function matchUrls(...patterns) {
        const regexes = patterns.map((pattern) => new RegExp(`^${escapeRegExp(pattern).replace(/\\\*/g, ".*")}$`, "i"));
        return (url) => regexes.some((regex) => regex.test(url));
    }
    function isWebarchive() {
        try {
            const url = new URL(unsafeWindow.location.href);
            return url.hostname === "web.archive.org" && url.pathname.startsWith("/web/");
        } catch {}
        return false;
    }
    function isHttpUrl(value) {
        if (!value) return false;
        try {
            const { protocol } = new URL(value);
            return protocol === "http:" || protocol === "https:";
        } catch {
            return false;
        }
    }
    var COVER_SIZE = 800;
    var THUMB_SIZE$1 = 350;
    var PAGE_TRACK_SELECTOR = ".release-track, .tracklist tr[itemprop=\"tracks\"]";
    async function getData$2() {
        const releaseId = getTextFromTag(".release-info", null, "data-releaseid");
        if (!releaseId) throw new Error("Release ID not found on the page.");
        const { tracks } = await networkRequest({
            url: `https://api.7digital.com/1.2/release/tracks?releaseid=${releaseId}&imagesize=${COVER_SIZE}&usageTypes=download&oauth_consumer_key=7digital.com`,
            headers: { Accept: "application/json" },
            responseType: "json"
        });
        const audioTracks = tracks?.filter(({ type }) => !type || type === "audio");
        if (!audioTracks?.length) throw new Error("No tracks found for this release.");
        return audioTracks;
    }
    function getPageData() {
        const artistName = getTextFromTag(".release-info-artist a, #release-artist") ?? "";
        const image = getTextFromTag(".release-packshot-image img, img[itemprop=\"image\"]", null, "src") ?? "";
        const release = {
            title: getTextFromTag(".release-info-title, #release-title") ?? "",
            artist: { name: artistName },
            label: { name: getTextFromTag(".release-label-info .release-data-info, .release-details .recordlabel") ?? "" },
            image: image.replace(/^\/\//, "https://")
        };
        const tracks = Array.from(document.querySelectorAll(PAGE_TRACK_SELECTOR), (row) => ({
            release,
            artist: { name: getTextFromTag("[data-artist]", row, "data-artist") ?? getTextFromTag(".release-track-list-additional a", row) ?? artistName },
            title: getManyTextFromTags(".release-track-name p:not(.release-track-list-additional), .trackname a, .trackadditional", row).join(" "),
            duration: getTextFromTag(".release-track-time, .tracktime", row) ?? ""
        }));
        if (tracks.length === 0) throw new Error("No tracks found for this release.");
        return tracks;
    }
    function getFullTitle(track) {
        const { title } = track;
        const version = track.version?.replace(/\s*\[explicit\]$/i, "");
        return !version || [`(${version})`, `[${version}]`].some((part) => title.toLowerCase().includes(part.toLowerCase())) ? title : `${title} (${version})`;
    }
    function getReleaseDate() {
        const date = getTextFromTag(".release-data-label + .release-data-info") ?? getTextFromTag(".release-details li:has(.recordlabel)");
        return /\/us\.7digital\.com/.test(location.href) ? date?.replace(/(\d+)\/(\d+)\/(?=\d{4})/, "$2/$1/") ?? null : date;
    }
    var sevendigital = {
        id: "7digital",
        test: matchUrls("https://*.7digital.com/artist/*/release/*", "https://web.archive.org/web/*/*7digital.com*/artist/*/release/*"),
        hasRelease: () => !isWebarchive() || document.querySelector(PAGE_TRACK_SELECTOR) !== null,
        supports: { formats: ["FLAC", "MP3"] },
        parse: async () => {
            const data = isWebarchive() ? getPageData() : await getData$2();
            const smallCover = data[0].release.image?.replace(`_${COVER_SIZE}`, `_${THUMB_SIZE$1}`);
            const albumCover = data[0].release.image;
            const albumExtraArtists = [];
            const albumArtists = normalizeMainArtists([data[0].release.artist.name], albumExtraArtists);
            const rawAlbumTitle = data[0].release.title;
            const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
            const albumLabel = data[0].release.label.name;
            const albumReleased = normalizeReleaseDate(getReleaseDate());
            const albumTracks = data.map((track, index) => {
                const trackPosition = `${index + 1}`;
                const trackExtraArtists = [];
                const trackArtists = normalizeArtists(track.artist.name, trackExtraArtists);
                const rawTrackTitle = getFullTitle(track);
                return {
                    pos: trackPosition,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: normalizeTitle(rawTrackTitle, trackExtraArtists),
                    duration: normalizeDuration(track.duration),
                    isBonus: isBonusTrack(rawTrackTitle)
                };
            });
            return {
                thumb: smallCover,
                cover: albumCover,
                extraartists: albumExtraArtists,
                artists: albumArtists,
                title: albumTitle,
                rawTitle: rawAlbumTitle,
                label: albumLabel,
                released: albumReleased,
                is24Bit: getManyTextFromTags(".release-info .release-format-label, .release-info .package-info-type").some(is24BitText),
                tracks: albumTracks
            };
        }
    };
    var HEADER_SELECTOR = "music-detail-header[headline]";
    var TRACK_SELECTOR = "[data-testid=\"ListItem,album-descriptive-row-item\"]";
    var PREVIOUS_TRACK_SELECTOR = "music-text-row";
    var OLDEST_TRACK_SELECTOR = "tr.albumDetailsListItem";
    var COPYRIGHT_PATTERN = /^\s*(?:[℗©]|\([CP]\)\s*\d{4}\b)/i;
    function stripCopyright(copyright) {
        return copyright?.replace(/\([CP]\)(?=\s*\d{4}\b)/gi, "©").replace(/^(?:[℗©\s]+(?:\d{4}\b[\s:]*)?)+/, "").replace(/[℗©].*|,?\s+under\s+(?:an?\s+)?(?:exclusive\s+)?licen[cs]e\b.*/is, "").trim() ?? null;
    }
    function parseCurrentLayout() {
        const albumThumb = getTextFromTag("[data-testid=\"Tile_ImageBackground\"] img", null, "src");
        const albumExtraArtists = [];
        const albumArtists = normalizeMainArtists(getTextFromTag("[data-testid=\"PageHeaderMetadata_Primary\"]"), albumExtraArtists);
        const rawAlbumTitle = getTextFromTag("[data-testid=\"PageHeaderMetadata_Headline\"]");
        const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
        const copyright = Array.from(document.querySelectorAll("div")).find((element) => element.children.length === 0 && COPYRIGHT_PATTERN.test(element.textContent));
        const albumTracks = Array.from(document.querySelectorAll(TRACK_SELECTOR)).map((track, index) => {
            const trackExtraArtists = [];
            const trackArtistNames = getManyTextFromTags("a[href*=\"/artists/\"]", track);
            const trackArtists = normalizeArtists(trackArtistNames.length > 0 ? trackArtistNames : albumArtists.map((artist) => artist.name), trackExtraArtists);
            const rawTrackTitle = track.getAttribute("aria-label");
            const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
            const trackDuration = Array.from(track.querySelectorAll("[aria-label]"), (element) => element.getAttribute("aria-label") || "").findLast((label) => /^\d+(?::\d{2})+$/.test(label));
            return {
                pos: `${index + 1}`,
                extraartists: trackExtraArtists,
                artists: trackArtists,
                title: trackTitle,
                duration: normalizeDuration(trackDuration),
                isBonus: isBonusTrack(rawTrackTitle)
            };
        });
        return {
            thumb: albumThumb,
            cover: albumThumb?.replace(/\._[^/]*_(?=\.\w+$)/, "") ?? null,
            extraartists: albumExtraArtists,
            artists: albumArtists,
            title: albumTitle,
            rawTitle: rawAlbumTitle,
            label: stripCopyright(copyright?.textContent ?? null),
            released: normalizeReleaseDate(getTextFromTag("[data-testid=\"PageHeaderMetadata_TertiaryBox_ReleaseDate\"]")),
            tracks: albumTracks
        };
    }
    function parsePreviousLayout() {
        const context = document.querySelector("#main_content") ?? document;
        const albumCover = getTextFromTag(HEADER_SELECTOR, context, "image-src");
        const albumExtraArtists = [];
        const albumArtists = normalizeMainArtists(getTextFromTag(HEADER_SELECTOR, context, "primary-text"), albumExtraArtists);
        const rawAlbumTitle = getTextFromTag(HEADER_SELECTOR, context, "headline");
        const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
        const albumLabel = stripCopyright(getManyTextFromTags(".music-tertiary-text", context).find((text) => COPYRIGHT_PATTERN.test(text)) ?? null);
        let albumReleased = getTextFromTag(HEADER_SELECTOR, context, "tertiary-text");
        if (albumReleased) {
            const dateParts = albumReleased.split("•");
            albumReleased = normalizeReleaseDate(dateParts[dateParts.length - 1].trim());
        }
        const tracklistContainer = context.querySelector("music-container");
        const tracklistRows = (tracklistContainer?.shadowRoot ?? tracklistContainer)?.querySelectorAll(PREVIOUS_TRACK_SELECTOR) || [];
        const albumTracks = Array.from(tracklistRows).map((track, index) => {
            const trackPosition = `${index + 1}`;
            const trackExtraArtists = [];
            const trackArtists = normalizeArtists(getTextFromTag(".col3 > music-link", track, "title") || albumArtists.map((artist) => artist.name), trackExtraArtists);
            const rawTrackTitle = getTextFromTag(".col1 > music-link a", track) ?? getTextFromTag(".col1 > music-link", track);
            return {
                pos: trackPosition,
                extraartists: trackExtraArtists,
                artists: trackArtists,
                title: normalizeTitle(rawTrackTitle, trackExtraArtists),
                duration: normalizeDuration(getTextFromTag(".col4 > music-link", track, "title")),
                isBonus: isBonusTrack(rawTrackTitle)
            };
        });
        return {
            thumb: albumCover,
            cover: albumCover,
            extraartists: albumExtraArtists,
            artists: albumArtists,
            title: albumTitle,
            rawTitle: rawAlbumTitle,
            label: albumLabel,
            released: albumReleased,
            tracks: albumTracks
        };
    }
    function parseOldestLayout() {
        const albumCover = getTextFromTag(".albumArtWrapper img", null, "src");
        const albumExtraArtists = [];
        const albumArtists = normalizeMainArtists(getTextFromTag(".artistLink"), albumExtraArtists);
        const rawAlbumTitle = getTextFromTag(".viewTitle");
        return {
            thumb: albumCover,
            cover: albumCover,
            extraartists: albumExtraArtists,
            artists: albumArtists,
            title: normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists),
            rawTitle: rawAlbumTitle,
            label: stripCopyright(getTextFromTag(".copyrightContent")),
            released: normalizeReleaseDate(getTextFromTag(".releaseDate")?.replace(/^Released on\s+/i, "")),
            tracks: Array.from(document.querySelectorAll(OLDEST_TRACK_SELECTOR), (track, index) => {
                const trackExtraArtists = [];
                const trackArtists = normalizeArtists(getTextFromTag(".title .artist", track) ?? albumArtists.map((artist) => artist.name), trackExtraArtists);
                const rawTrackTitle = getTextFromTag(".title", track, "title");
                return {
                    pos: `${index + 1}`,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: normalizeTitle(rawTrackTitle, trackExtraArtists),
                    duration: normalizeDuration(getTextFromTag(".listViewDuration", track)),
                    isBonus: isBonusTrack(rawTrackTitle)
                };
            })
        };
    }
    function parsePage() {
        if (document.querySelector(OLDEST_TRACK_SELECTOR)) return parseOldestLayout();
        return document.querySelector("music-detail-header") ? parsePreviousLayout() : parseCurrentLayout();
    }
    var amazonmusic = {
        id: "amazonmusic",
        test: matchUrls("https://music.amazon.*/albums/*", "https://www.amazon.*/music/player/albums/*", "https://web.archive.org/web/*/*music.amazon.*/albums/*", "https://web.archive.org/web/*/*amazon.*/music/player/albums/*"),
        hasRelease: () => !isWebarchive() || document.querySelector(`${TRACK_SELECTOR}, ${PREVIOUS_TRACK_SELECTOR}, ${OLDEST_TRACK_SELECTOR}`) !== null,
        supports: { formats: ["MP3"] },
        parse: async () => {
            const release = parsePage();
            if (!release.title || release.tracks.length === 0) throw new Error("No album found on the page. Wait until it is loaded and try again.");
            const tracks = release.tracks.map((track) => ({
                ...track,
                artists: creditListedRemixers(track.artists, track.title, track.extraartists)
            }));
            return {
                ...release,
                tracks,
                artists: removeReleaseGuests(release.artists, tracks)
            };
        }
    };
    var ADDRESS_PATTERN = /(?:https?:\/\/|www\.)\S+|(?<![\w@.])[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|info)\b(?:\/\S*)?|(?<=\s[-–—|]\s|\()[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?=[).\s]*$)/g;
    var AFTER_NAME_PATTERN = /(?<=[^\s,&/])\s+(?:@|(?:at|for|with\s+the\s+help\s+of)\s+\S|of\s+(?:\S+\s+)*(?:audio|studios?|mastering|recordings?|sound)\b).*$/i;
    var NAME_PART_PATTERN = /^\s+(?:At|For)\s/;
    var OPEN_BRACKET_PATTERN = /\s*[([][^()[\]]*$/;
    var NAME_PARTICLES = new Set([
        "a",
        "an",
        "the",
        "of",
        "and",
        "n",
        "in",
        "on",
        "to",
        "de",
        "del",
        "der",
        "den",
        "des",
        "di",
        "da",
        "do",
        "du",
        "el",
        "la",
        "le",
        "les",
        "van",
        "von",
        "y",
        "dj",
        "mc"
    ]);
    var ORDINARY_WORD_PATTERN = /^["'(]?\p{Ll}[\p{L}'’-]*[.!?")]*$/u;
    var PROSE_START_PATTERN = /^(?:(?:the|its|their|our|all|various|respective)\s+\p{Ll}|artists\s+\p{Ll}|\p{Ll}+\s+artists\b)/u;
    var EXCEPTION_PATTERN = /\s+except\s.*?\sby\s+/gi;
    var NAME_REMARK_PATTERN = /\s*\(\p{Ll}[^()]*\)/gu;
    var MIX_TARGET_PATTERN = /\s+to\s.*$/;
    var SENTENCE_END_PATTERN = /(?<!(?:^|[\s.])(?:\p{L}|mr|mrs|dr|st|jr|sr|prof|feat|ft|vs))\.(?:\s.*)?$/iu;
    var MAX_CREDIT_LINE_WORDS = 8;
    function isCreditLine(line, isDescription) {
        return line.split(/\s+/).length <= MAX_CREDIT_LINE_WORDS && !/[^.]\.$/.test(line) || !isDescription && !/\p{Lu}/u.test(line);
    }
    function cutProse(names) {
        const result = [];
        for (const name of names) {
            const words = name.split(/\s+/);
            const proseStart = /^\P{L}*(?:dj|mc)\s+\S+$/iu.test(name) ? -1 : words.findIndex((word) => ORDINARY_WORD_PATTERN.test(word) && !NAME_PARTICLES.has(word));
            if (proseStart === -1) {
                result.push(name);
                continue;
            }
            const nameWords = words.slice(0, proseStart);
            if (nameWords.filter((word) => !NAME_PARTICLES.has(word)).length > 1) result.push(nameWords.join(" "));
            break;
        }
        return result;
    }
    function cleanCreditNames(text, isCredit) {
        const names = removeAliases(text.replace(ADDRESS_PATTERN, "").replace(/[([]\s*[)\]]/g, "").replace(EXCEPTION_PATTERN, ", ").replace(AFTER_NAME_PATTERN, (ending) => NAME_PART_PATTERN.test(ending) ? ending : "").replace(OPEN_BRACKET_PATTERN, "").replace(oxfordPattern, " $1 ").split(joinerPattern)).filter((_part, index) => index % 2 === 0).map((name) => name.replace(/^[\s:–—-]+|[\s:,;|–—-]+$/g, "")).filter((name) => name && !PROSE_START_PATTERN.test(name));
        return (isCredit ? names : cutProse(names)).join(", ");
    }
    function addCredits(names, role, extraArtists) {
        if (!isValidCreditPhrase(names)) return;
        parseArtists(names).forEach(({ name }) => {
            if (!extraArtists.some((existing) => existing.name === name && existing.role === role)) {extraArtists.push({
                name,
                role
            });}
        });
    }
    function extractStudioCredits(line, extraArtists, isCredit) {
        for (const [, roles, text] of line.matchAll(TEXT_CREDIT_PATTERN)) {
            const names = cleanCreditNames(text.replace(NAME_REMARK_PATTERN, "").replace(SENTENCE_END_PATTERN, "").replace(MIX_TARGET_PATTERN, ""), isCredit);
            if (/\b\d{4}\b/.test(names)) continue;
            const keywords = roles.match(TEXT_ROLE_PATTERN) ?? [];
            Object.entries(TEXT_CREDIT_ROLES).filter(([, pattern]) => keywords.some((keyword) => pattern.test(keyword))).forEach(([role]) => addCredits(names, role, extraArtists));
        }
    }
    function extractTextCredits(line, extraArtists, isDescription = false) {
        const text = line.trim();
        const isCredit = isCreditLine(text, isDescription);
        const lineStart = text.match(TRACK_CREDIT_PATTERN)?.[1];
        const isTrackCredit = Boolean(lineStart && !/^credits$/i.test(lineStart) && lineStart.search(TEXT_ROLE_PATTERN) === -1);
        for (const credit of text.split(TEXT_CREDIT_SEPARATOR_PATTERN)) {
            extractExtraArtists(credit, extraArtists, [], (names) => cleanCreditNames(names, isCredit));
            if (!isTrackCredit) extractStudioCredits(credit, extraArtists, isCredit);
        }
    }
    var RELEASE_DATE_PATTERN = /\brelease[sd]\s+((?:[a-z]+\s+\d{1,2},|\d{1,2}\s+[a-z]+)\s+\d{4})/i;
    var TITLE_SELECTOR = "#name-section .trackTitle, #trackInfoInner dl .trackTitle";
    var ARCHIVED_HOME_PATTERN = /^https:\/\/web\.archive\.org\/web\/[^/]+\/(?:https?:\/\/)?[^/?#]+\.bandcamp\.com(?::\d+)?\/?(?:[?#].*)?$/i;
    var FUSED_NUMBER = "(?!VOL|PART|PT|DISC)[A-Z]{2,10}(?!-?(?:19|20)\\d{2}\\b)-?(?:0\\d{1,4}|[1-9]\\d{2,4})[A-Z]{0,3}";
    var CATALOG_NUMBER = `${FUSED_NUMBER}|(?!(?:VOL|VOLUME|PART|PT|DISC|CD|LP|EP|MIX|TRACK|EPISODE|CHAPTER)\\b)[A-Z]{2,10} 0\\d{1,4}[A-Z]{0,3}`;
    var NUMBER_TITLE_PATTERN = new RegExp(`^${FUSED_NUMBER}$`);
    var LEADING_NUMBER_PATTERN = new RegExp(`^(?:[[(](${CATALOG_NUMBER})[)\\]]\\s*(?:[-:|]\\s*)?|(${CATALOG_NUMBER})(?:\\s+[-|/]+|:)\\s+)(?=\\S)`);
    var TRAILING_NUMBER_PATTERN = new RegExp(`(?<=\\S)(?:\\s*[[(](${CATALOG_NUMBER})[)\\]]|\\s+[-|/]+\\s+(${CATALOG_NUMBER}))$`);
    var TITLE_ARTIST_PATTERN = /^(\S(?:.*?\S)??)(?:\s+[-|]|:)\s+(?=\S)/;
    var isReleaseUrl = matchUrls("https://*.bandcamp.com/album/*", "https://*.bandcamp.com/track/*", "https://web.archive.org/web/*/*.bandcamp.com*/album/*", "https://web.archive.org/web/*/*.bandcamp.com*/track/*");
    function buildPrefixRegex(prefixes) {
        const escaped = prefixes.map((prefix) => escapeRegExp(prefix).replace(/\s+/g, "\\s+"));
        return new RegExp(`(?:${escaped.join("|")})[\\s:-]+(\\S.+)`, "i");
    }
    function buildCatalogRegex(prefixes) {
        const escaped = prefixes.map((prefix) => escapeRegExp(prefix).replace(/\s+/g, "\\s+"));
        return new RegExp(`(?:${escaped.join("|")})[\\s:-]+([A-Za-z0-9][\\w./-]{1,19})`, "i");
    }
    function extractCatalogNumber(items) {
        const catRegex = buildCatalogRegex([
            "Catalog Number",
            "Catalog No.",
            "Catalog No",
            "Catalogue N°",
            "Cat.#",
            "Cat#",
            "CatNo",
            "Cat.no",
            "Cat. Number",
            "Cat. No.",
            "Cat. No",
            "Cat No.",
            "Cat No",
            "Cat.",
            "Catalog#",
            "Catalog #",
            "Catalogue Number",
            "Catalogue #",
            "Catalogue No.",
            "Catalogue No"
        ]);
        const bracketedCatRegex = /\[([A-Z0-9-]{3,15})\]/;
        let labelNumber = null;
        items.some((element) => {
            const match = element.match(catRegex);
            if (match?.[1] && !/\b[Nn][Oo]\s+[a-z]+[./-]*$/.test(match[0])) {
                labelNumber = cleanString(match[1]);
                return true;
            }
            const bracketMatch = element.match(bracketedCatRegex);
            if (bracketMatch?.[1]) {
                labelNumber = cleanString(bracketMatch[1]);
                return true;
            }
            return false;
        });
        if (!labelNumber) {
            const suspectedCat = items.find((item) => /^[A-Z0-9]{3,10}-\d{1,5}$/.test(item) || /^[A-Z]{2,4}\d{3,6}$/.test(item));
            if (suspectedCat) labelNumber = suspectedCat;
        }
        return labelNumber;
    }
    function extractLabelLineNumber(items, label) {
        const match = items.find((item) => item.toLowerCase().includes(label.toLowerCase()) && TRAILING_NUMBER_PATTERN.test(item))?.match(TRAILING_NUMBER_PATTERN);
        return match?.[1] || match?.[2] || null;
    }
    function removeTitleArtist(title, artist) {
        const match = title.match(TITLE_ARTIST_PATTERN);
        if (!match) return title;
        const isPageArtist = match[1].toLowerCase() === artist?.toLowerCase();
        const isVarious = VARIOUS_ARTISTS.some((pattern) => match[1].search(pattern) !== -1);
        return isPageArtist || isVarious ? title.slice(match[0].length) : title;
    }
    function splitReleaseTitle(rawTitle, artist) {
        const title = removeTitleArtist(rawTitle ?? "", artist);
        if (NUMBER_TITLE_PATTERN.test(title)) {return {
            title,
            number: title
        };}
        const match = title.match(LEADING_NUMBER_PATTERN) || title.match(TRAILING_NUMBER_PATTERN);
        if (!match) {return {
            title,
            number: null
        };}
        return {
            title: removeTitleArtist(title.replace(match[0], ""), artist),
            number: match[1] || match[2]
        };
    }
    function extractLinkedLabel() {
        const [linkText] = getManyTextFromTags(".back-to-label-link .back-link-text", null, true);
        return getTextFromTag(".back-to-label-link .back-to-label-name") || cleanString(linkText?.split("\n").slice(1).join(" "));
    }
    function extractLabelName(items) {
        const labelRegex = buildPrefixRegex([
            "Label",
            "Released on",
            "Record Label"
        ]);
        let albumLabel = null;
        items.some((element) => {
            if (/label|released\s+on/i.test(element) && element.length < 100) {
                const match = element.match(labelRegex);
                if (match?.[1]) {
                    albumLabel = cleanString(match[1]);
                    return true;
                }
            }
            return false;
        });
        return albumLabel;
    }
    function extractSingleTrackDuration() {
        const domDuration = getTextFromTag(".time_total") || getTextFromTag(".time");
        if (domDuration) {
            const normalized = normalizeDuration(domDuration);
            if (normalized) return normalized;
        }
        const tralbumScript = document.querySelector("script[data-tralbum]");
        if (tralbumScript) {try {
            const trackDuration = JSON.parse(tralbumScript.getAttribute("data-tralbum") || "{}").trackinfo?.[0]?.duration;
            if (trackDuration != null) {
                const normalized = normalizeDuration(trackDuration);
                if (normalized) return normalized;
            }
        } catch {}}
        try {
            const trackDuration = unsafeWindow.TralbumData?.trackinfo?.[0]?.duration;
            if (trackDuration != null) {
                const normalized = normalizeDuration(trackDuration);
                if (normalized) return normalized;
            }
        } catch {}
        const jsonLdScript = document.querySelector("script[type=\"application/ld+json\"]");
        if (jsonLdScript) {try {
            const jsonLd = JSON.parse(jsonLdScript.textContent || "{}");
            if (jsonLd.duration) {
                const normalized = normalizeDuration(jsonLd.duration);
                if (normalized) return normalized;
            }
        } catch {}}
        const metaDuration = getTextFromTag("meta[itemprop=\"duration\"]", null, "content");
        if (metaDuration) return normalizeDuration(metaDuration);
        return "";
    }
    var bandcamp = {
        id: "bandcamp",
        test: (url) => isReleaseUrl(url) || ARCHIVED_HOME_PATTERN.test(url),
        hasRelease: () => document.querySelector(`${TITLE_SELECTOR}, #track_table .track_row_view`) !== null,
        supports: { formats: [
            "WAV",
            "FLAC",
            "AIFF",
            "MP3"
        ] },
        parse: async () => {
            const smallCover = isWebarchive() ? getTextFromTag("#tralbumArt img[itemprop=\"image\"]", null, "src") : getTextFromTag("a.popupImage img", null, "src");
            const albumCover = isWebarchive() ? smallCover : getTextFromTag("a.popupImage", null, "href");
            const albumExtraArtists = [];
            const about = getManyTextFromTags(".tralbum-about", null, true);
            const credits = getManyTextFromTags(".tralbum-credits", null, true);
            const rawArtist = isWebarchive() ? getTextFromTag("[itemtype*=\"MusicGroup\"] meta[itemprop=\"name\"]", null, "content") || getTextFromTag("#name-section [itemprop=\"byArtist\"]") || getTextFromTag("#name-section h3 > span:last-of-type") || getTextFromTag("#trackInfoInner dl h3 > a:last-of-type") : getTextFromTag("#name-section [itemprop=\"byArtist\"]") || getTextFromTag("#name-section h3 > span:last-of-type") || getTextFromTag("#band-name-location .title");
            const albumArtists = normalizeMainArtists(rawArtist, albumExtraArtists);
            about.flatMap((text) => text.split(/\r?\n/)).forEach((line) => extractTextCredits(line, albumExtraArtists, true));
            credits.flatMap((text) => text.split(/\r?\n/)).forEach((line) => extractTextCredits(line, albumExtraArtists));
            const { title: rawTitle, number: titleNumber } = splitReleaseTitle(getTextFromTag(TITLE_SELECTOR), rawArtist);
            const isNumberTitle = rawTitle === titleNumber;
            const albumTitle = isNumberTitle ? rawTitle : normalizeAlbumTitle(rawTitle, albumExtraArtists);
            let albumTracks = Array.from(document.querySelectorAll("#track_table .track_row_view")).map((track, index) => {
                const trackPosition = `${index + 1}`;
                const trackExtraArtists = [];
                const { artists: trackArtists, title: trackTitle, bpm: trackBpm, isBonus } = splitArtistTitle(getTextFromTag(".title > span, .title > a", track), albumArtists, trackExtraArtists);
                return {
                    pos: trackPosition,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: trackTitle,
                    duration: normalizeDuration(getTextFromTag(".time", track)),
                    bpm: trackBpm,
                    isBonus
                };
            });
            if (albumTracks.length === 0 && rawTitle) {
                const trackExtraArtists = [];
                const { artists: trackArtists, title: trackTitle, bpm: trackBpm, isBonus } = splitArtistTitle(rawTitle, albumArtists, trackExtraArtists);
                const trackDuration = extractSingleTrackDuration();
                albumTracks = [{
                    pos: "1",
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: isNumberTitle ? albumTitle : trackTitle,
                    duration: trackDuration,
                    bpm: trackBpm,
                    isBonus
                }];
            }
            const location = document.querySelector("#band-name-location");
            const accountName = location ? getTextFromTag(".title", location) : null;
            let albumLabel = (accountName !== null && LABEL_NAME_PATTERN.test(accountName) && accountName.toLowerCase() !== rawArtist?.toLowerCase() ? null : extractLinkedLabel()) || accountName;
            const aboutItems = about.flatMap((credit) => credit.split(/\r?\n/).map((line) => cleanString(line)).filter(Boolean));
            const creditItems = credits.flatMap((credit) => credit.split(/\r?\n/).map((line) => cleanString(line)).filter(Boolean));
            const combinedItems = [...aboutItems, ...creditItems];
            if (!albumLabel) albumLabel = extractLabelName(combinedItems);
            if (!albumLabel) albumLabel = getTextFromTag("[itemprop=\"publisher\"]");
            const labelNumber = titleNumber || extractCatalogNumber(combinedItems) || (albumLabel ? extractLabelLineNumber(combinedItems, albumLabel) : null);
            const releaseText = isWebarchive() ? getTextFromTag(".tralbum-credits") || getManyTextFromTags(".tralbumData").find((text) => RELEASE_DATE_PATTERN.test(text)) || getTextFromTag(".tralbumData") : getTextFromTag(".tralbum-credits");
            let albumReleased = normalizeReleaseDate(releaseText?.match(RELEASE_DATE_PATTERN)?.[1] ?? releaseText);
            if (albumReleased) {
                const dateParts = albumReleased.split("-");
                const year = Number.parseInt(dateParts[0], 10);
                const month = dateParts[1] ? Number.parseInt(dateParts[1], 10) : 0;
                if (year < 2008 || year === 2008 && month < 9) albumReleased = null;
            }
            return {
                thumb: smallCover,
                cover: albumCover,
                extraartists: albumExtraArtists,
                artists: replaceCompilationArtist(albumArtists, albumTracks),
                title: albumTitle,
                rawTitle,
                label: albumLabel,
                number: labelNumber,
                released: albumReleased,
                is24Bit: is24BitText(getTextFromTag(".audio-quality")),
                tracks: albumTracks
            };
        }
    };
    var NEXT_DATA_SELECTOR = "script#__NEXT_DATA__";
    var BUCKET_TRACK_SELECTOR = ".interior-release-tracks .bucket-item.track";
    var GRID_TRACK_SELECTOR = ".track-grid-release [data-json]";
    function hasArchivedTracks() {
        return document.querySelector(`${BUCKET_TRACK_SELECTOR}, ${GRID_TRACK_SELECTOR}`) !== null || Boolean(document.querySelector(NEXT_DATA_SELECTOR)?.textContent.includes("\"mix_name\""));
    }
    function readArtists(selector, parent = null) {
        return Array.from(new Set(getManyTextFromTags(selector, parent)), (name) => ({ name }));
    }
    function readDetails(row, name, value) {
        const lines = Array.from(document.querySelectorAll(row), (line) => ({
            name: getTextFromTag(name, line) ?? "",
            value: getTextFromTag(value, line) ?? ""
        }));
        const find = (start) => lines.find((line) => line.name.startsWith(start))?.value ?? "";
        return {
            label: { name: find("Label") },
            catalog_number: find("Catalog"),
            publish_date: find("Release Date")
        };
    }
    function parseNextData(json) {
        const { release, dehydratedState } = JSON.parse(json).props.pageProps;
        const tracksPage = dehydratedState?.queries.find(({ queryKey }) => queryKey[0] === "tracks")?.state.data;
        if (!release || !tracksPage) return null;
        if (tracksPage.next) throw new Error(`The archived page holds only the first ${tracksPage.results.length} tracks of this release.`);
        return {
            ...release,
            tracks: tracksPage.results
        };
    }
    function parseBucketLayout() {
        return {
            ...readDetails(".interior-release-chart-content-item", ".category", ".value"),
            name: getTextFromTag(".interior-release-chart-content h1") ?? "",
            artists: readArtists(".interior-release-chart-content-list a[data-artist]"),
            image: { uri: getTextFromTag(".interior-release-chart-artwork", null, "src") ?? "" },
            tracks: Array.from(document.querySelectorAll(BUCKET_TRACK_SELECTOR), (row) => ({
                name: getTextFromTag(".buk-track-primary-title", row) ?? "",
                mix_name: getTextFromTag(".buk-track-remixed", row) ?? "",
                artists: readArtists(".buk-track-artists a", row),
                remixers: readArtists(".buk-track-remixers a", row),
                length: getTextFromTag(".buk-track-length", row) ?? "",
                bpm: Number(getTextFromTag(".buk-track-bpm", row))
            }))
        };
    }
    function parseGridLayout() {
        return {
            ...readDetails(".meta-data tr", ".meta-data-label", ".meta-data-value"),
            name: getTextFromTag(".release-detail h2") ?? "",
            artists: readArtists(".release-detail h2 + div a"),
            image: { uri: getTextFromTag(".release-detail .tile-image", null, "src") ?? "" },
            tracks: Array.from(document.querySelectorAll(GRID_TRACK_SELECTOR), (element) => {
                const { name, mixName, length, bpm, artists } = JSON.parse(element.getAttribute("data-json") ?? "");
                const isRemixer = ({ type }) => type.toLowerCase() === "remixer";
                return {
                    name,
                    mix_name: mixName,
                    artists: artists.filter((artist) => !isRemixer(artist)),
                    remixers: artists.filter(isRemixer),
                    length,
                    bpm
                };
            })
        };
    }
    function getArchivedData() {
        const json = document.querySelector(NEXT_DATA_SELECTOR)?.textContent;
        let data = null;
        if (json) data = parseNextData(json);
        else if (document.querySelector(BUCKET_TRACK_SELECTOR)) data = parseBucketLayout();
        else if (document.querySelector(GRID_TRACK_SELECTOR)) data = parseGridLayout();
        if (!data) throw new Error("The archived page holds no tracks of a release.");
        if (data.artists.length === 0) {
            const names = new Set(data.tracks.flatMap((track) => track.artists.map((artist) => artist.name)));
            data.artists = Array.from(names, (name) => ({ name }));
        }
        return data;
    }
    var RELEASE_URL_PATTERN = /^https:\/\/(?:[^/]+\.)?beatport\.com(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/release\/[^/]+\/(\d+)\/?(?:[?#].*)?$/i;
    var ARCHIVED_RELEASE_URL_PATTERN = /^https:\/\/web\.archive\.org\/web\/[^/]+\/(?:https?:\/\/)?(?:[^/]+\.)?beatport\.com(?::\d+)?(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/release\/[^/]*\/\d+\/?(?:[?#].*)?$/i;
    var RELEASES_API_URL = "https://api.beatport.com/v4/catalog/releases";
    var BARCODE_PATTERN$1 = /^\d{12,13}$/;
    var THUMB_SIZE = "350";
    async function getData$1() {
        const releaseId = unsafeWindow.location.href.match(RELEASE_URL_PATTERN)?.[1];
        if (!releaseId) throw new Error("This is not a Beatport release page. Open a release and try again.");
        const accessToken = (await networkRequest({
            url: "https://www.beatport.com/api/auth/refresh-anon-token",
            method: "POST",
            responseType: "json"
        })).access_token;
        if (!accessToken) throw new Error("Beatport access token not found");
        const [meta, tracks] = await Promise.all([networkRequest({
            url: `${RELEASES_API_URL}/${releaseId}`,
            headers: { Authorization: `Bearer ${accessToken}` },
            responseType: "json"
        }), getTracks(releaseId, accessToken)]);
        return {
            ...meta,
            tracks
        };
    }
    async function getTracks(releaseId, accessToken) {
        const tracks = [];
        let hasNext = true;
        for (let page = 1; hasNext; page++) {
            const { results, next } = await networkRequest({
                url: `${RELEASES_API_URL}/${releaseId}/tracks?per_page=100&page=${page}`,
                headers: { Authorization: `Bearer ${accessToken}` },
                responseType: "json"
            });
            tracks.push(...results);
            hasNext = Boolean(next);
        }
        return tracks;
    }
    function toCredits(artists, extraArtists) {
        return artists.map((artist) => ({
            name: capitalizeName(extractExtraArtists(cleanString(artist.name) ?? "", extraArtists)),
            join: ","
        })).filter((artist) => artist.name);
    }
    function isOwnVersion(mixName, artists, remixers) {
        const names = new Set(artists.map(({ name }) => name));
        return artists.length === remixers.length && remixers.every(({ name }) => names.has(name) && !mixName.toLowerCase().includes(name.toLowerCase())) && !/remix|rmx|rework/i.test(mixName);
    }
    var beatport = {
        id: "beatport",
        test: (url) => RELEASE_URL_PATTERN.test(url) || ARCHIVED_RELEASE_URL_PATTERN.test(url),
        hasRelease: () => !isWebarchive() || hasArchivedTracks(),
        supports: { formats: [
            "WAV",
            "FLAC",
            "AIFF",
            "MP3"
        ] },
        parse: async () => {
            const data = isWebarchive() ? getArchivedData() : await getData$1();
            const albumCover = data.image.uri;
            const smallCover = data.image.dynamic_uri?.replace("{w}", THUMB_SIZE).replace("{h}", THUMB_SIZE) ?? (albumCover || null);
            const albumExtraArtists = [];
            const rawAlbumTitle = data.name;
            const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
            const albumLabel = data.label.name;
            const labelNumber = BARCODE_PATTERN$1.test(data.catalog_number) ? null : data.catalog_number;
            const albumReleased = data.publish_date;
            const albumTracks = data.tracks.map((track, index) => {
                const trackPosition = `${index + 1}`;
                let trackExtraArtists = [];
                let trackArtists = toCredits(track.artists, trackExtraArtists);
                const rawTrackTitle = track.mix_name !== "" ? `${track.name} (${track.mix_name})` : track.name;
                const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
                const remixers = toCredits(track.remixers ?? [], trackExtraArtists);
                if (remixers.length > 0 && !/^original\b/i.test(track.mix_name)) {
                    trackExtraArtists = trackExtraArtists.filter((credit) => credit.role !== "Remix");
                    if (!isOwnVersion(track.mix_name, trackArtists, remixers)) {trackExtraArtists.push(...remixers.map(({ name }) => ({
                        name,
                        role: "Remix"
                    })));}
                }
                if (trackExtraArtists.length > 0) {
                    const extraArtistNames = new Set(trackExtraArtists.map((extraArtist) => extraArtist.name.toLowerCase()));
                    const filteredArtists = trackArtists.filter((trackArtist) => !extraArtistNames.has(trackArtist.name.toLowerCase()));
                    if (filteredArtists.length > 0) trackArtists = filteredArtists;
                }
                const trackDuration = track.length;
                const trackBpm = track.bpm;
                return {
                    pos: trackPosition,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: trackTitle,
                    duration: trackDuration,
                    bpm: trackBpm,
                    isBonus: isBonusTrack(rawTrackTitle)
                };
            });
            const releaseArtists = removeReleaseGuests(toCredits(data.artists, albumExtraArtists), albumTracks);
            const mainArtists = normalizeMainArtists(releaseArtists.map((artist) => artist.name));
            return {
                thumb: smallCover,
                cover: albumCover,
                extraartists: albumExtraArtists,
                artists: mainArtists[0]?.name === "Various" ? mainArtists : releaseArtists,
                title: albumTitle,
                rawTitle: rawAlbumTitle,
                label: albumLabel,
                released: albumReleased,
                number: labelNumber,
                tracks: albumTracks
            };
        }
    };
    var DETAILS_SELECTOR = ".product-page .product-details";
    var BARCODE_PATTERN = /^\d{12,13}$/;
    var OLD_DETAILS_SELECTOR = "#itemDetail";
    function getCovers(pageCover) {
        const sizePattern = /^(https:\/\/[^/]+\/r\/)[a-z](?=\/)/;
        return {
            thumb: pageCover?.replace(sizePattern, "$1s") ?? null,
            cover: pageCover?.replace(sizePattern, "$1b") ?? null
        };
    }
    function parseOldLayout$1() {
        const details = document.querySelector(`${OLD_DETAILS_SELECTOR} .sectionRight`);
        const albumExtraArtists = [];
        const albumArtists = normalizeMainArtists(getManyTextFromTags("h2 a", details), albumExtraArtists);
        const rawAlbumTitle = getTextFromTag("li:nth-child(2)", details);
        const [number, released] = (getTextFromTag(".catNum", details) ?? "").split(" / ");
        const tracks = Array.from(document.querySelectorAll("#trackList tbody tr")).map((row, index) => {
            const extraArtists = [];
            const rawTitle = getTextFromTag(".trackTitle", row);
            const artistNames = getManyTextFromTags(".trackArtist a", row);
            return {
                pos: `${index + 1}`,
                extraartists: extraArtists,
                artists: artistNames.length > 0 ? normalizeArtists(artistNames, extraArtists) : albumArtists,
                title: normalizeTitle(rawTitle, extraArtists),
                duration: normalizeDuration(getTextFromTag(".trackTime", row)),
                isBonus: isBonusTrack(rawTitle)
            };
        });
        return {
            ...getCovers(getTextFromTag(`${OLD_DETAILS_SELECTOR} .action img`, null, "src")?.replace(/^\/\//, "https://") ?? null),
            extraartists: albumExtraArtists,
            artists: albumArtists,
            title: normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists),
            rawTitle: rawAlbumTitle,
            label: getTextFromTag("li:nth-child(3)", details),
            released: normalizeReleaseDate(released),
            number: number || null,
            tracks
        };
    }
    var bleep = {
        id: "bleep",
        test: matchUrls("https://bleep.com/release/*", "https://web.archive.org/web/*/bleep.com*/release/*"),
        hasRelease: () => document.querySelector(`${DETAILS_SELECTOR}, ${OLD_DETAILS_SELECTOR}`) !== null,
        supports: {
            formats: [
                "WAV",
                "FLAC",
                "MP3"
            ],
            formats24Bit: ["WAV"]
        },
        parse: async () => {
            if (document.querySelector(OLD_DETAILS_SELECTOR)) return parseOldLayout$1();
            const albumMainArtistsRaw = getManyTextFromTags(`${DETAILS_SELECTOR} .main-artists a`);
            const albumMainArtistsSource = albumMainArtistsRaw.length > 0 ? albumMainArtistsRaw : getTextFromTag(`${DETAILS_SELECTOR} .artist a`);
            const covers = getCovers(getTextFromTag(".product-page .main-product-image img", null, "src"));
            const albumExtraArtists = [];
            const albumArtists = normalizeMainArtists(albumMainArtistsSource, albumExtraArtists);
            const rawAlbumTitle = getTextFromTag(`${DETAILS_SELECTOR} .release-title`);
            const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
            const albumLabel = getTextFromTag(`${DETAILS_SELECTOR} .label`);
            const catalogueNumber = getTextFromTag(`${DETAILS_SELECTOR} .catalogue-number`);
            const labelNumber = catalogueNumber && BARCODE_PATTERN.test(catalogueNumber) ? null : catalogueNumber;
            const albumReleased = normalizeReleaseDate(getTextFromTag(`${DETAILS_SELECTOR} .product-release-date`));
            const albumTracks = Array.from(document.querySelectorAll(".track-list > li")).map((track, index) => {
                const featuredArtistAnchors = new Set(track.querySelectorAll(".track-featured-artists a"));
                const mainArtistAnchors = new Set([...track.querySelectorAll(".track-main-artists a"), ...track.querySelectorAll(".track-artist a")]);
                featuredArtistAnchors.forEach((anchor) => mainArtistAnchors.delete(anchor));
                const trackMainArtists = Array.from(mainArtistAnchors).map((anchor) => cleanString(anchor.textContent)).filter((text) => Boolean(text));
                const trackFeaturedArtists = getManyTextFromTags(".track-featured-artists a", track);
                const trackPosition = `${index + 1}`;
                const trackExtraArtists = [];
                const trackArtists = trackMainArtists.length > 0 ? normalizeArtists(trackMainArtists, trackExtraArtists) : albumArtists;
                const rawTrackTitle = getTextFromTag(".track-name [itemprop=\"name\"], .track-name [itemprop=\"\"]", track);
                const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
                const trackDuration = normalizeDuration(getTextFromTag(".track-duration", track));
                if (trackFeaturedArtists.length > 0) {normalizeArtists(trackFeaturedArtists).forEach((artist) => {
                    if (!trackExtraArtists.some((extraArtist) => extraArtist.name === artist.name && extraArtist.role === "Featuring")) {trackExtraArtists.push({
                        ...artist,
                        role: "Featuring"
                    });}
                });}
                return {
                    pos: trackPosition,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: trackTitle,
                    duration: trackDuration,
                    isBonus: isBonusTrack(rawTrackTitle)
                };
            });
            const featuredArtists = getManyTextFromTags(`${DETAILS_SELECTOR} .featured-artists a`);
            if (featuredArtists.length > 0) {normalizeArtists(featuredArtists).forEach((artist) => {
                if (!albumExtraArtists.some((extraArtist) => extraArtist.name === artist.name && extraArtist.role === "Featuring")) {albumExtraArtists.push({
                    ...artist,
                    role: "Featuring"
                });}
            });}
            return {
                ...covers,
                extraartists: albumExtraArtists,
                artists: albumArtists,
                title: albumTitle,
                rawTitle: rawAlbumTitle,
                label: albumLabel,
                released: albumReleased,
                is24Bit: getManyTextFromTags(".digital-description").some(is24BitText),
                number: labelNumber,
                tracks: albumTracks
            };
        }
    };
    function findCover() {
        for (const script of document.querySelectorAll("script[type=\"application/ld+json\"]")) {try {
            const variants = (JSON.parse(script.textContent ?? "")["@graph"] ?? []).find(({ url }) => url && unsafeWindow.location.pathname.endsWith(new URL(url).pathname))?.hasVariant ?? [];
            const variant = variants.find(({ category }) => category === "Digital music download") ?? variants[0];
            if (variant?.image) return variant.image;
        } catch {}}
        return null;
    }
    function findTracklist(formatName) {
        const tracklists = Array.from(document.querySelectorAll(".tracklisting-container"));
        const formatId = Array.from(document.querySelectorAll("select[data-select-switcher-target] option")).find((option) => cleanString(option.textContent) === formatName)?.value;
        return tracklists.find((tracklist) => tracklist.getAttribute("data-switcher-id") === formatId) ?? tracklists[0];
    }
    var boomkat = {
        id: "boomkat",
        test: matchUrls("https://boomkat.com/artists/*/releases/*/*", "https://web.archive.org/web/*/*boomkat.com*/artists/*/releases/*/*"),
        hasRelease: () => document.querySelector(".tracklisting-container li") !== null,
        supports: { formats: [
            "WAV",
            "FLAC",
            "AIFF",
            "ALAC",
            "MP3"
        ] },
        parse: async () => {
            const variants = Array.from(document.querySelectorAll("[data-role=\"product-variant\"]"));
            const download = variants.find((variant) => /^(?:mp3|lossless)/i.test(getTextFromTag("h4 span", variant) ?? ""));
            const variant = download ?? variants[0];
            const lossless = variants.find((variant) => /^lossless/i.test(getTextFromTag("h4 span", variant) ?? ""));
            const variantName = variant ? getTextFromTag("h4 span", variant) : null;
            const variantDetails = variant ? getTextFromTag("p", variant) : null;
            const tracklist = findTracklist(download ? "Download" : variantName);
            if (!tracklist) throw new Error("No tracklist found on the page.");
            const albumCover = findCover() ?? getTextFromTag("#release_gallery_image_0 img", null, "src");
            const albumExtraArtists = [];
            const albumArtists = normalizeMainArtists(getTextFromTag("[data-role=\"release-header-grid\"] h1"), albumExtraArtists);
            const rawAlbumTitle = getTextFromTag("[data-role=\"release-header-grid\"] [data-role=\"title\"]");
            const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
            const detailBlocks = Array.from(document.querySelectorAll("[data-role=\"release-details\"] > span"));
            const labelBlock = detailBlocks.find((block) => /^label:/i.test(cleanString(block.textContent) ?? ""));
            const albumLabel = labelBlock ? getTextFromTag("a", labelBlock) : null;
            const datePattern = /release date:/i;
            const [labelNumber, variantDate] = (variantDetails ?? "").split(datePattern);
            const headerDate = variantDetails ? detailBlocks.find((block) => datePattern.test(block.textContent))?.textContent.split(datePattern)[1] : null;
            const releaseDate = variantDate ?? headerDate;
            const albumTracks = Array.from(tracklist.querySelectorAll("li")).map((track, index) => {
                const trackExtraArtists = [];
                const titleRow = track.querySelector("span.tabular-nums")?.parentElement ?? track;
                const linkedTitle = getTextFromTag("a", titleRow);
                const plainText = cleanString(getVisibleText(titleRow));
                const trackArtistsRaw = linkedTitle && plainText?.replace(/^[-–—]\s*/, "");
                const trackArtists = trackArtistsRaw ? normalizeArtists(trackArtistsRaw, trackExtraArtists) : albumArtists;
                const rawTrackTitle = linkedTitle || plainText;
                const trackTitle = normalizeTitle(rawTrackTitle, trackExtraArtists);
                const trackDuration = normalizeDuration(getTextFromTag("div.tabular-nums", track));
                return {
                    pos: `${index + 1}`,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: trackTitle,
                    duration: trackDuration,
                    isBonus: isBonusTrack(rawTrackTitle)
                };
            });
            return {
                thumb: albumCover,
                cover: albumCover,
                extraartists: albumExtraArtists,
                artists: albumArtists,
                title: albumTitle,
                rawTitle: rawAlbumTitle,
                label: albumLabel,
                number: cleanString(labelNumber.replace(/\|\s*$/, "")),
                released: normalizeReleaseDate(cleanString(releaseDate)),
                is24Bit: is24BitText(lossless?.textContent ?? null),
                tracks: albumTracks
            };
        }
    };
    var OLD_TRACK_SELECTOR = "#track-table tr[id^=\"track_\"]";
    function parseOldLayout() {
        const details = new Map(Array.from(document.querySelectorAll(".album-main-details li"), (line) => [getTextFromTag(".label", line), line]));
        const albumExtraArtists = [];
        const readLinks = (name) => {
            const line = details.get(name);
            return line ? getManyTextFromTags("a", line) : [];
        };
        const albumArtists = normalizeMainArtists(readLinks("Artist:"), albumExtraArtists);
        const rawTitle = getTextFromTag(".product-name h1");
        const cover = getTextFromTag(".product-image img", null, "src");
        return {
            thumb: cover,
            cover,
            extraartists: albumExtraArtists,
            artists: albumArtists,
            title: normalizeAlbumTitle(rawTitle, albumExtraArtists),
            rawTitle,
            label: readLinks("Label:")[0] ?? null,
            released: normalizeReleaseDate(details.get("Release Date:")?.textContent),
            is24Bit: is24BitText(getTextFromTag(".product-available-format")),
            tracks: Array.from(document.querySelectorAll(OLD_TRACK_SELECTOR), (row, index) => {
                const extraArtists = [];
                const rawTrackTitle = getTextFromTag(".track-name", row);
                return {
                    pos: `${index + 1}`,
                    extraartists: extraArtists,
                    artists: albumArtists,
                    title: normalizeTitle(rawTrackTitle, extraArtists),
                    duration: normalizeDuration(getTextFromTag(".track-name + td", row)),
                    isBonus: isBonusTrack(rawTrackTitle)
                };
            })
        };
    }
    var hdtracks = {
        id: "hdtracks",
        test: matchUrls("https://*.hdtracks.com/*#/album/*", "https://web.archive.org/web/*/*hdtracks.com*/*"),
        hasRelease: () => !isWebarchive() || document.querySelector(OLD_TRACK_SELECTOR) !== null,
        supports: {
            formats: [
                "WAV",
                "FLAC",
                "AIFF",
                "ALAC",
                "DSF"
            ],
            formats24Bit: [
                "WAV",
                "FLAC",
                "AIFF",
                "ALAC"
            ]
        },
        parse: async () => {
            if (document.querySelector(OLD_TRACK_SELECTOR)) return parseOldLayout();
            const context = document.querySelector(".list-page.page-current:not(.page-swipeback-active)") || document.querySelector(".list-page.page-current");
            const albumCover = getTextFromTag(".list-info .list-cover", context, "style")?.match(/background-image:\s*url\("?(.*?)"?\)/)?.[1] ?? null;
            const albumExtraArtists = [];
            const albumArtists = normalizeMainArtists(getTextFromTag(".list-info .list-artist", context), albumExtraArtists);
            const rawTitle = getTextFromTag(".list-info .list-title h2", context);
            const albumTitle = normalizeAlbumTitle(rawTitle, albumExtraArtists);
            const labelLine = getTextFromTag(".list-info .list-artist + p", context);
            const albumLabel = labelLine && /^[P℗]\s?\d{4}$/.test(labelLine) ? null : labelLine;
            const albumReleased = normalizeReleaseDate(getTextFromTag(".list-content .list-footer p:first-child", context));
            const albumTracks = Array.from((context || document).querySelectorAll(".tracks-table .list:not(.tracks-table-header) > ul > li")).map((track, index) => {
                const trackPosition = `${index + 1}`;
                const trackExtraArtists = [];
                const trackArtists = normalizeArtists(getTextFromTag(".item-cell.artist", track, "", true), trackExtraArtists);
                const rawTrackTitle = getTextFromTag(".item-cell.title", track, "", true);
                return {
                    pos: trackPosition,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: normalizeTitle(rawTrackTitle, trackExtraArtists),
                    duration: normalizeDuration(getTextFromTag(".item-cell.duration .duration-container", track)),
                    isBonus: isBonusTrack(rawTrackTitle)
                };
            });
            if (!rawTitle || albumTracks.length === 0) throw new Error("No album found on the page. Wait until it is loaded and try again.");
            return {
                thumb: albumCover,
                cover: albumCover,
                extraartists: albumExtraArtists,
                artists: albumArtists,
                title: albumTitle,
                rawTitle,
                label: albumLabel,
                released: albumReleased,
                is24Bit: is24BitText(getTextFromTag(".list-info .quality", context)),
                tracks: albumTracks
            };
        }
    };
    var OLD_TRACK_TITLE_SELECTOR = ".product_tracklist_heading_records_title";
    var TRACK_TITLE_SELECTOR = `[id^="title-"][itemprop="name"], ${OLD_TRACK_TITLE_SELECTOR}`;
    function getCatalogNumber(release) {
        return cleanString(Array.from(release?.querySelectorAll("strong") ?? []).find((element) => element.textContent.trim() === "Cat:")?.nextSibling?.textContent) || getTextFromTag("#product_info_cat_no", release);
    }
    var junodownload = {
        id: "junodownload",
        test: matchUrls("https://web.archive.org/web/*/*junodownload.com*/products/*"),
        hasRelease: () => document.querySelector(TRACK_TITLE_SELECTOR) !== null,
        supports: { formats: [
            "WAV",
            "FLAC",
            "AIFF",
            "MP3"
        ] },
        parse: async () => {
            const release = document.querySelector("[itemtype$=\"schema.org/MusicAlbum\"]");
            const smallCover = getTextFromTag("img[itemprop=\"image\"], #product_image_front img", release, "src");
            const albumCover = getTextFromTag("img[data-src-full]", release, "data-src-full") || smallCover;
            const albumExtraArtists = [];
            const artistLine = getTextFromTag(".product-artist, #product_heading_artist", release);
            const artistLinks = getManyTextFromTags(".product-artist a, #product_heading_artist a", release);
            const albumArtists = normalizeMainArtists(artistLinks.join("/") === artistLine ? artistLinks : artistLine, albumExtraArtists);
            const rawAlbumTitle = getTextFromTag(".product-title a, #product_heading_title a", release);
            const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
            const albumLabel = getTextFromTag(".product-label, #product_heading_label", release);
            const albumReleased = normalizeReleaseDate(getTextFromTag("[itemprop=\"datePublished\"], #product_info_released_on", release));
            const titleElements = Array.from(document.querySelectorAll(TRACK_TITLE_SELECTOR));
            const isCompilation = albumArtists[0]?.name === "Various" || titleElements.length > 1 && titleElements.every((element) => element.matches(OLD_TRACK_TITLE_SELECTOR) && / - /.test(element.textContent));
            const albumTracks = titleElements.map((element, index) => {
                const row = element.closest(".product-tracklist-track, .product_tracklist_records, tr");
                const rawTitle = cleanString(element.textContent) || "";
                const rawArtist = getTextFromTag("meta[itemprop=\"byArtist\"]", row, "content");
                const artistPrefix = `${rawArtist} - `;
                const durationCell = row?.querySelector("meta[itemprop=\"duration\"]")?.parentElement ?? row?.querySelector(".product_tracklist_heading_records_length");
                const trackExtraArtists = [];
                let trackArtists = albumArtists;
                let trackTitle;
                if (rawArtist && rawTitle.startsWith(artistPrefix)) {
                    trackArtists = normalizeArtists(rawArtist, trackExtraArtists);
                    trackTitle = normalizeTitle(rawTitle.slice(artistPrefix.length), trackExtraArtists);
                } else if (isCompilation) ({artists: trackArtists, title: trackTitle} = splitArtistTitle(rawTitle, albumArtists, trackExtraArtists));
                else trackTitle = normalizeTitle(rawTitle, trackExtraArtists);
                return {
                    pos: `${index + 1}`,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: trackTitle,
                    duration: normalizeDuration(cleanString(durationCell?.textContent)),
                    bpm: Number.parseInt(durationCell?.nextElementSibling?.textContent ?? "", 10) || void 0,
                    isBonus: isBonusTrack(rawTitle)
                };
            });
            return {
                thumb: smallCover,
                cover: albumCover,
                extraartists: albumExtraArtists,
                artists: albumArtists,
                title: albumTitle,
                rawTitle: rawAlbumTitle,
                label: albumLabel,
                released: albumReleased,
                number: getCatalogNumber(release),
                tracks: albumTracks
            };
        }
    };
    function hasOnlyRemixers(track) {
        return track.artists.every(({ name }) => track.extraartists.some((credit) => credit.role === "Remix" && credit.name.toLowerCase() === name.toLowerCase()));
    }
    function getData() {
        const scripts = document.querySelectorAll("script[type=\"application/ld+json\"]");
        let data = null;
        Array.from(scripts).some((script) => {
            try {
                const jsonData = JSON.parse(script.textContent || "{}");
                if (jsonData["@type"] === "Product") {
                    data = jsonData;
                    return true;
                }
            } catch {
                return false;
            }
            return false;
        });
        return data;
    }
    function getTrackItems() {
        const items = Array.from(document.querySelectorAll("#playerTracks > .player__item"));
        return items.length > 0 ? items : Array.from(document.querySelectorAll(".track__items, ol.tracks li.track"));
    }
    function getPageDate() {
        const text = getTextFromTag(".album-meta__item, #info .meta p span") ?? "";
        const [, country, language] = unsafeWindow.location.pathname.match(/\/([a-z]{2})-([a-z]{2})\/album\//) ?? [];
        const numbers = text.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/);
        if (numbers) {
            const [day, month] = country === "us" ? [numbers[2], numbers[1]] : [numbers[1], numbers[2]];
            const century = Number(numbers[3]) > 30 ? "19" : "20";
            return normalizeReleaseDate(`${day}/${month}/${numbers[3].length === 2 ? `${century}${numbers[3]}` : numbers[3]}`);
        }
        const words = text.match(/(\d{1,2})(?:er|\.)?\s+(?:de\s+)?(\p{L}+)\s+(?:de\s+)?(\d{4})/u);
        if (words && language) {
            const month = Array.from({ length: 12 }, (_value, index) => new Date(Date.UTC(2e3, index, 1)).toLocaleString(language, {
                month: "long",
                timeZone: "UTC"
            }).toLowerCase()).indexOf(words[2].toLowerCase()) + 1;
            if (month > 0) return normalizeReleaseDate(`${words[1]}/${month}/${words[3]}`);
        }
        return normalizeReleaseDate(text);
    }
    function getTrackCount() {
        return Number(getTextFromTag("#playerTracks", null, "data-nbtracks")) || 0;
    }
    function requestMoreTracks() {
        const button = document.querySelector(".player-more__button");
        if (button) button.click();
        else unsafeWindow.infiniteScroll("/v4/ajax/album/load-tracks");
    }
    async function waitForMoreTracks(loaded) {
        for (let attempt = 0; attempt < 100 && getTrackItems().length <= loaded; attempt++) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    var qobuz = {
        id: "qobuz",
        test: matchUrls("https://www.qobuz.com/*/album/*", "https://web.archive.org/web/*/*qobuz.com*/album/*"),
        hasRelease: () => !isWebarchive() || getTrackItems().length > 0,
        supports: { formats: [
            "WAV",
            "FLAC",
            "AIFF",
            "MP3"
        ] },
        beforeParse: async () => {
            try {
                let loaded = -1;
                while (getTrackItems().length < getTrackCount() && getTrackItems().length > loaded) {
                    loaded = getTrackItems().length;
                    requestMoreTracks();
                    await waitForMoreTracks(loaded);
                }
            } catch (error) {
                console.warn(`${LOG_PREFIX} Qobuz did not load more tracks:`, error);
            }
        },
        parse: async () => {
            const trackItems = getTrackItems();
            if (trackItems.length < getTrackCount()) throw new Error(`Only ${trackItems.length} of ${getTrackCount()} tracks are loaded. Click "See more" below the tracks until all are shown and try again.`);
            const data = getData();
            const smallCover = getTextFromTag(".album-cover__image", null, "src") ?? getTextFromTag("#product-cover-link img", null, "data-src");
            const albumCover = (isWebarchive() ? smallCover : smallCover?.replace(/_\d+(\.[a-z0-9]+)$/i, "_max$1")) || null;
            const albumExtraArtists = [];
            const albumArtists = normalizeMainArtists(getTextFromTag(".album-meta__title .artist-name, .album-meta__artist, #info h2"), albumExtraArtists);
            const rawAlbumTitle = getTextFromTag(".album-meta__title .album-title") ?? getTextFromTag("h1.album-meta__title, #info h1", null, "title");
            const albumTitle = normalizeAlbumTitle(rawAlbumTitle, albumExtraArtists);
            const albumLabel = getTextFromTag(".album-meta__item a[href*=\"/label/\"], #info a[href*=\"/label/\"]");
            const albumReleased = data?.releaseDate || (isWebarchive() ? getPageDate() : null);
            const albumTracks = trackItems.map((track, index) => {
                const artistRow = getTextFromTag(".track__item--artist", track);
                const trackPosition = `${index + 1}`;
                const trackExtraArtists = [];
                const trackArtists = artistRow ? normalizeArtists([artistRow], trackExtraArtists) : albumArtists;
                const rawTrackTitle = getTextFromTag(".track__item--name, .track-title", track);
                return {
                    pos: trackPosition,
                    extraartists: trackExtraArtists,
                    artists: trackArtists,
                    title: normalizeTitle(rawTrackTitle, trackExtraArtists),
                    duration: normalizeDuration(getTextFromTag(".track__item--duration, .duration", track)?.match(/\d+(?::\d+)+/)?.[0]),
                    isBonus: isBonusTrack(rawTrackTitle)
                };
            });
            const toKey = (name) => name.toLowerCase().replace(/^the /, "");
            const albumArtistNames = new Set(albumArtists.map(({ name }) => toKey(name)));
            const hasOtherPerformers = albumTracks.some(({ artists, title }) => !artists.some(({ name }) => albumArtistNames.has(toKey(name)) || title.toLowerCase().includes(name.toLowerCase())));
            if (albumArtists[0]?.name !== "Various" && !hasOtherPerformers) for (const track of albumTracks.filter(hasOnlyRemixers)) track.artists = albumArtists;
            return {
                thumb: smallCover,
                cover: albumCover,
                extraartists: albumExtraArtists,
                artists: albumArtists,
                title: albumTitle,
                rawTitle: rawAlbumTitle,
                label: albumLabel,
                released: albumReleased,
                is24Bit: is24BitText(getTextFromTag(".album-meta .album-quality")),
                tracks: albumTracks
            };
        }
    };
    var PROVIDER_STYLES = Object.fromEntries(Object.entries(Object.assign({
        "./bandcamp/styles.css": styles_default$10,
        "./bleep/styles.css": styles_default$9
    })).map(([path, content]) => {
        const match = path.match(/^\.\/([^/]+)\/styles\.css$/);
        return match ? [match[1], content] : null;
    }).filter((entry) => entry !== null));
    var DigitalStoreRegistry = {
        list: [
            bandcamp,
            qobuz,
            junodownload,
            beatport,
            sevendigital,
            amazonmusic,
            bleep,
            hdtracks,
            boomkat
        ],
        detectByLocation: () => DigitalStoreRegistry.list.find((provider) => provider.test(unsafeWindow.location.href)),
        getStyles: (storeId) => PROVIDER_STYLES[storeId]
    };
    var FORBIDDEN_KEYS = new Set([
        "__proto__",
        "prototype",
        "constructor"
    ]);
    function defineOwnProperty(target, key, value) {
        Object.defineProperty(target, key, {
            value,
            writable: true,
            enumerable: true,
            configurable: true
        });
    }
    function getValueByPath(object, path) {
        if (!path) return object;
        return path.split(".").reduce((current, key) => current?.[key], object);
    }
    function setValueByPath(object, path, value) {
        if (!object || !path) return;
        const parts = path.split(".");
        if (parts.some((part) => FORBIDDEN_KEYS.has(part))) return;
        let current = object;
        for (let index = 0; index < parts.length - 1; index++) {
            const key = parts[index];
            const nextKey = parts[index + 1];
            const existing = Reflect.get(current, key);
            const isContainer = existing !== null && (typeof existing === "object" || typeof existing === "function");
            if (!Object.hasOwn(current, key) || !isContainer) {
                const nextContainer = /^\d+$/.test(nextKey) ? [] : {};
                defineOwnProperty(current, key, nextContainer);
                current = nextContainer;
            } else current = existing;
        }
        defineOwnProperty(current, parts[parts.length - 1], value);
    }
    function cloneDeep(data) {
        return JSON.parse(JSON.stringify(data));
    }
    function renderTemplate(template, data, domElement, { replace = false } = {}) {
        if (replace) domElement.textContent = "";
        const templateElement = document.createElement("template");
        templateElement.innerHTML = template;
        const fragment = templateElement.content.cloneNode(true);
        walk(fragment, data);
        domElement.append(fragment);
    }
    function resolveText(context, rawPath) {
        const path = rawPath.trim();
        const value = path === "" ? context && typeof context === "object" && "_value" in context ? context._value : context : getValueByPath(context, path);
        return value != null ? String(value) : "";
    }
    function isWrapper(element) {
        return element.tagName === "VAR" || "unwrap" in element.dataset;
    }
    function unwrap(element, context) {
        const children = Array.from(element.childNodes);
        if (element.parentElement) {
            element.before(...children);
            element.remove();
        }
        for (const childNode of children) walk(childNode, context);
    }
    function processIf(element, context) {
        if (!element.dataset.if) return false;
        const expression = element.dataset.if.trim();
        const isInverted = expression.startsWith("!");
        const path = isInverted ? expression.slice(1).trim() : expression;
        const isShown = Boolean(getValueByPath(context, path)) !== isInverted;
        element.removeAttribute("data-if");
        if (!isShown) {
            element.remove();
            return true;
        }
        if (isWrapper(element)) {
            unwrap(element, context);
            return true;
        }
        return false;
    }
    function processLoop(element, context) {
        if (!element.dataset.loop) return false;
        const loopPath = element.dataset.loop;
        const items = getValueByPath(context, loopPath) ?? [];
        if (!Array.isArray(items)) throw new TypeError(`Data for "${loopPath}" must be an array`);
        items.forEach((item, index) => {
            const clone = element.cloneNode(true);
            clone.removeAttribute("data-loop");
            walk(clone, {
                _value: item,
                ...item && typeof item === "object" ? item : {},
                _index: index,
                _first: index === 0,
                _last: index === items.length - 1
            });
            if (isWrapper(element)) element.before(...Array.from(clone.childNodes));
            else element.before(clone);
        });
        element.remove();
        return true;
    }
    function processAttr(element, context) {
        if (!element.dataset.attr) return;
        element.dataset.attr.split("|").forEach((binding) => {
            const [key, path] = binding.split(":");
            const value = getValueByPath(context, path);
            if (value != null) {
                if (key === "class") {
                    const classNames = String(value).trim().split(/\s+/).filter(Boolean);
                    if (classNames.length) element.classList.add(...classNames);
                } else element.setAttribute(key, String(value));
            }
        });
        element.removeAttribute("data-attr");
    }
    function processText(element, context) {
        if (element.dataset.text == null) return;
        element.textContent = resolveText(context, element.dataset.text);
        element.removeAttribute("data-text");
    }
    function processValue(element, context) {
        if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) || element.dataset.value == null) return;
        element.value = resolveText(context, element.dataset.value);
        element.removeAttribute("data-value");
    }
    function processVar(element, context) {
        if (element.tagName === "VAR" && !element.firstElementChild) {
            element.replaceWith(document.createTextNode(resolveText(context, element.textContent ?? "")));
            return true;
        }
        if (isWrapper(element)) {
            unwrap(element, context);
            return true;
        }
        return false;
    }
    function walk(node, context) {
        if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
            for (const child of Array.from(node.childNodes)) walk(child, context);
            return;
        }
        if (node.nodeType === Node.COMMENT_NODE) {
            node.parentElement?.removeChild(node);
            return;
        }
        if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node;
            if (processIf(element, context) || processLoop(element, context)) return;
            processAttr(element, context);
            processText(element, context);
            processValue(element, context);
            if (processVar(element, context)) return;
            for (const child of Array.from(element.childNodes)) walk(child, context);
        }
    }
    var styles_default$8 = ".discogs-submitter__inject{z-index:999998;filter:drop-shadow(0 0 1px rgba(var(--ds-palette-secondary-color), 1)) drop-shadow(0 0 2px rgba(var(--ds-palette-secondary-color), 1));flex-direction:column;transition:all .5s;display:flex;position:fixed;top:50%;transform:translateY(-50%);@media (prefers-reduced-motion:reduce){transition:none}&.is-position-left{left:0;& .discogs-submitter__button.is-inject{mask:radial-gradient(var(--ds-radius) at 100% var(--ds-radius), rgba(var(--ds-color-black), 0) 98%, rgba(var(--ds-color-black), 1) 101%) 0 calc(-1 * var(--ds-radius)) / var(--ds-radius) 100% repeat-y, conic-gradient(rgba(var(--ds-color-black), 1) 0 0) padding-box;border-radius:0 50% 50% 0}&.is-hidden{opacity:0;pointer-events:none;transform:translate(-100%,-50%)}}&.is-position-right{right:0;& .discogs-submitter__button.is-inject{mask:radial-gradient(var(--ds-radius) at 0 var(--ds-radius), rgba(var(--ds-color-black), 0) 98%, rgba(var(--ds-color-black), 1) 101%) 100% calc(-1 * var(--ds-radius)) / var(--ds-radius) 100% repeat-y, conic-gradient(rgba(var(--ds-color-black), 1) 0 0) padding-box;border-radius:50% 0 0 50%}&.is-hidden{opacity:0;pointer-events:none;transform:translate(100%,-50%)}}&.is-position-bottom{top:auto;bottom:0;left:50%;transform:translate(-50%);& .discogs-submitter__button.is-inject{mask:radial-gradient(var(--ds-radius) at var(--ds-radius) 0, rgba(var(--ds-color-black), 0) 98%, rgba(var(--ds-color-black), 1) 101%) calc(-1 * var(--ds-radius)) 100% / 100% var(--ds-radius) repeat-x, conic-gradient(rgba(var(--ds-color-black), 1) 0 0) padding-box;border-inline:var(--ds-radius) solid rgba(var(--ds-color-black), 0);border-block:0;border-radius:50% 50% 0 0}&.is-hidden{opacity:0;pointer-events:none;transform:translate(-50%,100%)}}&:hover{filter:drop-shadow(0 0 1px rgba(var(--ds-palette-primary-color), 1)) drop-shadow(0 0 2px rgba(var(--ds-palette-primary-color), 1));& .discogs-submitter__button.is-inject{background:rgba(var(--ds-palette-secondary-color), 1)}}}.discogs-submitter__button.is-inject{box-sizing:content-box;border-block:var(--ds-radius) solid rgba(var(--ds-color-black), 0);background:rgba(var(--ds-palette-primary-color), 1);font-size:14px;&.is-icon{padding:.5em}}";
    var template_default$8 = "<div class=\"discogs-submitter__inject\" role=\"button\" tabindex=\"0\" data-attr=\"title:scriptName|aria-label:scriptName\">\n  <svg class=\"discogs-submitter__button is-icon is-large is-inject\" aria-hidden=\"true\"><use href=\"#ds-icon-logo\"></use></svg>\n</div>\n";
    var InjectButton = class {
        element;
        constructor() {
            const wrapper = document.createElement("div");
            renderTemplate(template_default$8, { scriptName: USERSCRIPT.NAME }, wrapper);
            this.element = wrapper.firstElementChild;
            injectStyle(`${USERSCRIPT.ID}-inject-button-styles`, styles_default$8);
        }
        setPosition(side) {
            this.element.classList.toggle("is-position-left", side === "left");
            this.element.classList.toggle("is-position-right", side === "right");
            this.element.classList.toggle("is-position-bottom", side === "bottom");
        }
        setHidden(hidden) {
            this.element.classList.toggle("is-hidden", hidden);
        }
    };
    var styles_default$7 = ".discogs-submitter__about{margin-left:auto;display:flex;& .discogs-submitter__button.is-about[aria-expanded=true]{background:rgba(var(--ds-palette-secondary-color), 1);color:rgba(var(--ds-palette-primary-color), 1)}}.discogs-submitter__about__card{z-index:3;box-shadow:0 4px 16px rgba(var(--ds-color-black), .25);border:1px solid rgba(var(--ds-palette-secondary-color), .35);border-radius:var(--ds-radius);background:rgba(var(--ds-palette-primary-color), 1);outline:none;width:280px;padding:16px 16px 10px;font-size:13px;line-height:1.35;position:absolute;bottom:calc(100% + 8px);right:0}.discogs-submitter.is-dark .discogs-submitter__about__card{--ds-color-primary:72, 201, 155}.discogs-submitter__about__head{align-items:center;gap:12px;display:flex}.discogs-submitter__about__logo{flex:none;width:40px;height:40px}.discogs-submitter__about__name{font-size:15px;font-weight:700}.discogs-submitter__about__version{opacity:.75;font-size:12px}.discogs-submitter__about__text{margin:12px 0}.discogs-submitter__about__links{justify-content:center;gap:16px;display:flex}.discogs-submitter__about .discogs-submitter__about__link{color:rgba(var(--ds-color-primary), 1);text-underline-offset:2px;text-decoration:underline;&:hover{text-decoration:none}}.discogs-submitter__about__credit{border-top:1px solid rgba(var(--ds-palette-secondary-color), .15);text-align:center;margin-top:14px;padding-top:8px;font-size:11px;& .discogs-submitter__about__link{color:currentColor;text-decoration:none;&:hover{text-decoration:underline}}}.discogs-submitter__about__heart{vertical-align:middle;color:rgba(var(--ds-color-error), 1);font-family:var(--ds-font-monospace);animation:1s ease-in-out infinite ds-pulse;display:inline-block;@media (prefers-reduced-motion:reduce){animation:none}}@keyframes ds-pulse{0%{transform:scale(1)}50%{transform:scale(1.2)}to{transform:scale(1)}}";
    var styles_default$6 = ".discogs-submitter__header{gap:var(--ds-gap);padding:calc(var(--ds-gap) / 2) var(--ds-gap) var(--ds-gap);display:flex}.discogs-submitter__header__cover{width:40px;height:40px}.discogs-submitter__header__cover__logo,.discogs-submitter__header__cover__image{width:100%;height:100%}.discogs-submitter__header__cover__image{outline:1px solid rgba(var(--ds-palette-secondary-color), 1);border:1px solid rgba(var(--ds-palette-primary-color), 1);border-radius:calc(var(--ds-radius) / 2);object-fit:cover}.discogs-submitter__header__content{justify-content:space-between;align-items:center;gap:var(--ds-gap);flex:auto;display:flex}.discogs-submitter__header__title{text-shadow:0 0 10px rgba(var(--ds-palette-primary-color), .5);font-size:18px;font-weight:700}.discogs-submitter__header__actions{align-items:center;gap:4px;display:flex;& .discogs-submitter__button.is-icon{color:inherit;background:0 0;padding:6px;&:hover{background:rgba(var(--ds-palette-secondary-color), .12)}}}.discogs-submitter.is-position-left{& .discogs-submitter__header,& .discogs-submitter__header__actions,& .discogs-submitter__header__content{flex-direction:row-reverse}}.discogs-submitter.is-position-bottom .discogs-submitter__header{padding-bottom:calc(var(--ds-gap) / 2)}";
    var styles_default$5 = ".discogs-submitter__loader{visibility:hidden;opacity:0;z-index:10;backdrop-filter:blur(5px);background:rgba(var(--ds-palette-primary-color), .85);flex-direction:column;justify-content:center;align-items:center;gap:16px;width:100%;height:100%;transition:opacity .2s,visibility .2s;display:flex;position:absolute;top:0;left:0;&.is-loading{visibility:visible;opacity:1}@media (prefers-reduced-motion:reduce){transition:none}}.discogs-submitter__loader__icon{width:72px;height:72px;animation:1.8s linear infinite ds-spinner;@media (prefers-reduced-motion:reduce){animation:none}}.discogs-submitter__loader__cover{outline:1px solid rgba(var(--ds-palette-secondary-color), 1);box-shadow:0 6px 24px rgba(var(--ds-color-black), .3);border:1px solid rgba(var(--ds-palette-primary-color), 1);border-radius:var(--ds-radius);background:var(--ds-thumb-url) no-repeat 50%;object-fit:cover;background-size:cover;width:140px;height:140px}.discogs-submitter__loader__bar{background:rgba(var(--ds-palette-secondary-color), .12);border-radius:2px;width:140px;height:3px;position:relative;overflow:hidden;&:after{border-radius:inherit;background:rgba(var(--ds-color-primary), 1);content:\"\";width:40%;animation:1.2s ease-in-out infinite ds-slide;position:absolute;top:0;bottom:0;left:0}@media (prefers-reduced-motion:reduce){&:after{opacity:.5;width:100%;animation:none}}}.discogs-submitter__loader__label{color:rgba(var(--ds-palette-secondary-color), 1);font-size:14px}";
    var styles_default$4 = ".discogs-submitter__results{--ds-field-background:rgba(var(--ds-palette-secondary-color), .045);gap:0 var(--ds-gap);font-size:12px;line-height:normal;font-family:var(--ds-font-sans);flex-wrap:wrap;display:flex;& .is-mono{font-family:var(--ds-font-monospace);font-variant-numeric:tabular-nums}}.discogs-submitter.is-dark .discogs-submitter__results{--ds-color-primary:72, 201, 155;--ds-field-background:rgba(var(--ds-palette-secondary-color), .08)}.discogs-submitter__results__tracks{display:contents}.discogs-submitter.is-position-bottom{& .discogs-submitter__results,& .discogs-submitter__results__tracks{width:calc(50% - var(--ds-gap) / 2);scrollbar-color:rgba(var(--ds-palette-secondary-color), 1) transparent;scrollbar-gutter:stable;scrollbar-width:thin;height:100%;padding:0 8px;overflow:auto}& .discogs-submitter__results{align-content:start}& .discogs-submitter__results__tracks{display:block;position:absolute;top:0;right:0}}.discogs-submitter__results__row{--row-background:transparent;--button-opacity:.3;gap:calc(var(--ds-gap) / 2);box-shadow:-8px 0 0 var(--row-background), 8px 0 0 var(--row-background);border-bottom:1px solid rgba(var(--ds-palette-secondary-color), .1);background:var(--row-background);grid-template-columns:62px 1fr;width:100%;padding:3px 0;transition:background .15s,box-shadow .15s;display:grid;&.is-half{width:calc(50% - var(--ds-gap) / 2)}&.is-tracklist{grid-template-columns:18px 1fr 1fr 52px;&>.discogs-submitter__results__head{text-align:left}&>.discogs-submitter__results__body:last-child{text-align:right}}&.is-notes{gap:calc(var(--ds-gap) / 6);grid-template-columns:1fr;&>.discogs-submitter__results__head{text-align:left}}&:is(:not(.is-tracklist),.is-track):is(:hover,:focus-within){--row-background:rgba(var(--ds-color-primary), .09);--ds-field-background:rgba(var(--ds-palette-primary-color), 1);--button-opacity:.75}}.discogs-submitter__results__head{text-align:right;padding-top:5px;font-weight:700}.discogs-submitter__results__body{flex-direction:column;align-items:start;gap:2px;display:flex;&.is-multiple{flex-flow:wrap;align-content:start;& .discogs-submitter__results__field{width:auto;max-width:100%}}&.is-inner{padding-left:8px}&.is-plain{padding-top:5px;display:block}&.is-number{font-weight:700}}.discogs-submitter__results__row.is-format-row>.discogs-submitter__results__body{align-items:center;column-gap:6px}.discogs-submitter__results__field{flex-wrap:nowrap;align-items:start;gap:2px;width:100%;display:flex;& .discogs-submitter__textarea{overflow:hidden;&.is-multiline{resize:vertical;width:100%;min-height:60px;overflow:auto}&:not(:focus,.is-check:placeholder-shown):is(:has(+.is-restore),:has(+.discogs-submitter__date+.is-restore)){background:rgba(var(--ds-color-primary), .12)}&.is-check:placeholder-shown{border-color:rgba(var(--ds-color-warning), 1);--placeholder-opacity:.75;background:rgba(var(--ds-color-warning), .22)}}& .discogs-submitter__select:not(.is-open):has(~.is-restore){background:rgba(var(--ds-color-primary), .12)}& .discogs-submitter__button.is-icon{--size:24px;opacity:var(--button-opacity);background:0 0;flex:none;padding:5px;&:is(:hover,:focus-visible){opacity:1;background:rgba(var(--ds-palette-secondary-color), .1);color:inherit}&.is-remove:is(:hover,:focus-visible){fill:rgba(var(--ds-color-error), 1);background:rgba(var(--ds-color-error), .12)}&.is-restore{opacity:1;color:rgba(var(--ds-color-primary), 1)}}}.discogs-submitter__results__dash{flex:none;justify-content:center;align-items:center;width:14px;height:24px;display:inline-flex}.discogs-submitter__textarea.is-join{min-width:28px;font-weight:700;font-family:var(--ds-font-monospace);text-align:center;padding-inline:4px}.discogs-submitter__select:has(>.is-role){min-width:min-content;& .discogs-submitter__select__placeholder{white-space:normal;overflow:visible}}.discogs-submitter__date{flex:none;display:inline-flex;position:relative}.discogs-submitter__date__input{opacity:0;pointer-events:none;border:0;width:100%;height:100%;padding:0;position:absolute;inset:0}";
    var styles_default$3 = ".discogs-submitter__resize{z-index:1;cursor:ew-resize;touch-action:none;user-select:none;outline:none;width:8px;height:100%;position:absolute;top:0;&:after{opacity:0;background:rgba(var(--ds-palette-secondary-color), 1);content:\"\";width:3px;height:100%;transition:opacity .15s;position:absolute;top:0;left:0}&:is(:hover,:active,:focus-visible):after{opacity:1}}.discogs-submitter.is-position-left .discogs-submitter__resize{border-right:1px solid rgba(var(--ds-palette-primary-color), 1);right:0;&:after{left:auto;right:0}}.discogs-submitter.is-position-right .discogs-submitter__resize{border-left:1px solid rgba(var(--ds-palette-primary-color), 1);left:0}.discogs-submitter.is-position-bottom .discogs-submitter__resize{cursor:ns-resize;border-top:1px solid rgba(var(--ds-palette-primary-color), 1);width:100%;height:8px;left:0;&:after{width:100%;height:3px}}";
    var styles_default$2 = ".discogs-submitter__status{--status-color:rgba(var(--ds-palette-secondary-color), 1);align-items:start;gap:var(--ds-gap);z-index:1;transition:var(--ds-transition);border-left:4px solid var(--status-color);border-radius:calc(var(--ds-radius) / 2);margin-bottom:12px;padding:8px 10px;font-size:13px;line-height:1.35;display:flex;position:relative;overflow:hidden;&:after{opacity:.1;z-index:-1;transition:var(--ds-transition);background:var(--status-color);content:\"\";width:100%;height:100%;position:absolute;top:0;left:0}&.is-success{--status-color:rgba(var(--ds-color-success), 1)}&.is-error{--status-color:rgba(var(--ds-color-error), 1)}&.is-info{--status-color:rgba(var(--ds-color-info), 1)}&.is-warning{--status-color:rgba(var(--ds-color-warning), 1)}& .discogs-submitter__button{flex:none;margin-left:auto;&.is-debug{--size:24px;opacity:.55;color:inherit;background:0 0;padding:4px;&:is(:hover,:focus-visible,.is-success,.is-error){opacity:1}&.is-success{color:rgba(var(--ds-color-success), 1)}&.is-error{color:rgba(var(--ds-color-error), 1)}}}}.discogs-submitter__status__title{font-size:14px;font-weight:700}.discogs-submitter.is-position-bottom .discogs-submitter__status{flex:1 1 0;margin-bottom:0}";
    var styles_default$1 = ".discogs-submitter{visibility:hidden;opacity:0;z-index:999999;box-sizing:border-box;box-shadow:0 0 15px rgba(var(--ds-color-black), .3);background:rgba(var(--ds-palette-primary-color), 1);width:var(--ds-panel-width);color:rgba(var(--ds-palette-secondary-color), 1);color-scheme:light;flex-direction:column;justify-content:start;transition:all .5s;display:flex;position:fixed;top:0;bottom:0;overflow:hidden;@media (prefers-reduced-motion:reduce){transition:none}&:after{z-index:-1;mask-image:linear-gradient(to bottom, rgba(var(--ds-color-black), 1) 0%, rgba(var(--ds-color-black), .025) 150px);filter:blur(4px)opacity(80%);background:var(--ds-thumb-url) no-repeat 50% 0;content:\"\";background-size:100%;width:100%;height:100%;position:absolute;top:0;left:0;overflow:hidden;transform:scale(1.04)}&.is-open{visibility:visible;opacity:1}&.is-resizing{transition:none}&.is-dark{color-scheme:dark;&:after{filter:blur(4px)opacity(40%)}}&.is-position-left{left:0;transform:translate(-100%);&.is-open{transform:translate(0)}}&.is-position-right{right:0;transform:translate(100%);&.is-open{transform:translate(0)}}&.is-position-bottom{width:100%;height:var(--ds-panel-height);top:auto;left:0;transform:translateY(100%);&.is-open{transform:translateY(0)}}:root:has(#wm-ipp-base) &.is-webarchive:not(.is-position-bottom){top:var(--wm-toolbar-height,0)}}.discogs-submitter__content{scrollbar-color:rgba(var(--ds-palette-secondary-color), 1) transparent;scrollbar-gutter:stable;scrollbar-width:thin;-webkit-overflow-scrolling:touch;height:100%;margin:0 12px;padding:0 8px;overflow:auto;&::-webkit-scrollbar{width:6px}}.discogs-submitter__footer{padding:12px var(--ds-gap) calc(var(--ds-gap) / 2)}.discogs-submitter.is-position-bottom{& .discogs-submitter__content{flex:1 1 0;min-height:0;padding:0;position:relative;overflow:visible}& .discogs-submitter__footer{align-items:center;gap:var(--ds-gap);padding-top:calc(var(--ds-gap) / 2);display:flex}}@keyframes ds-spinner{0%{transform:rotate(0)}to{transform:rotate(360deg)}}@keyframes ds-slide{0%{transform:translate(-100%)}to{transform:translate(250%)}}";
    var styles_default = ".discogs-submitter__actions{flex-wrap:nowrap;align-items:center;gap:12px;display:flex;position:relative;& .discogs-submitter__button{--size:48px;font-size:18px;&.is-icon{flex:none;padding:11px}}}.discogs-submitter.is-position-bottom .discogs-submitter__actions{flex:0 0 420px}";
    function mapToPayload(data, sourceUrl, options) {
        const { format = "WAV" } = options || {};
        const releaseArtists = data.artists || [];
        const tracks = data.tracks || [];
        const firstTrackArtists = tracks[0]?.artists || [];
        const allTracksShareSameArtists = tracks.length > 0 && tracks.every((track) => {
            const trackArtists = track.artists || [];
            if (trackArtists.length !== firstTrackArtists.length) return false;
            return trackArtists.every((artist, index) => artist.name === firstTrackArtists[index].name && artist.join === firstTrackArtists[index].join);
        });
        let finalReleaseArtists = releaseArtists;
        if ((!finalReleaseArtists.length || finalReleaseArtists.length === 1 && !finalReleaseArtists[0].name) && allTracksShareSameArtists && firstTrackArtists.length > 0) finalReleaseArtists = firstTrackArtists;
        const allTracksMatchRelease = hasReleaseArtists(tracks, finalReleaseArtists);
        const labelName = data.label || "Not On Label";
        const releaseFormat = options?.descriptions || extractFormatFromTitle(data.rawTitle || data.title);
        const totalTracks = String(tracks.length || 1);
        let finalArtists = finalReleaseArtists;
        if ((!finalArtists.length || finalArtists[0]?.name === "") && tracks.length > 1) {
            if (new Set(tracks.map((track) => (track.artists?.[0]?.name || "").toLowerCase()).filter(Boolean)).size >= 4) {finalArtists = [{
                name: VARIOUS_ARTIST_NAME,
                join: ","
            }];}
        }
        const payload = {
            cover: data.cover || null,
            title: data.title || "",
            artists: finalArtists.length ? finalArtists : [{
                name: "",
                join: ","
            }],
            extraartists: groupExtraArtists(data.extraartists || []),
            country: options?.country !== void 0 ? options.country : data.country || "Worldwide",
            released: data.released || "",
            labels: [{
                name: labelName,
                catno: data.number || "none"
            }],
            format: [{
                name: "File",
                qty: totalTracks,
                desc: [format, ...releaseFormat],
                text: resolveFormatText(format, options?.formatText)
            }],
            tracks: tracks.map((track) => ({
                pos: track.pos || "",
                artists: allTracksMatchRelease ? [] : track.artists || [],
                extraartists: groupExtraArtists(track.extraartists || []),
                title: track.title || "",
                duration: track.duration || ""
            })),
            notes: data.notes ?? createNotes(tracks),
            submissionNotes: data.submissionNotes || `${sourceUrl}\n---\nA digital release has been added.`
        };
        return {
            _previewObject: payload,
            full_data: JSON.stringify(payload),
            sub_notes: payload.submissionNotes
        };
    }
    function createNotes(tracks) {
        const bonusNotes = tracks.filter((track) => track.isBonus).map((track) => `Track ${track.pos} is a bonus track.`);
        const bpmNotes = tracks.filter((track) => track.bpm).map((track) => `${track.pos}: ${track.bpm}`);
        return [bonusNotes.join("\n"), bpmNotes.length > 0 ? `BPM's:\n${bpmNotes.join("\n")}` : ""].filter(Boolean).join("\n\n");
    }
    function hasReleaseArtists(tracks, releaseArtists) {
        const toSortedNames = (artists) => artists.map((artist) => (artist.name || "").trim().toLowerCase()).sort();
        const haveNames = (releaseNames) => tracks.every((track) => {
            const trackNames = toSortedNames(track.artists || []);
            return trackNames.length === releaseNames.length && trackNames.every((name, index) => name === releaseNames[index]);
        });
        const releaseNames = toSortedNames(releaseArtists);
        return tracks.length > 0 && (haveNames(releaseNames) || haveNames(releaseNames.filter(Boolean)));
    }
    function isDistributor(label) {
        const name = cleanString(label)?.toLowerCase() ?? "";
        return DISTRIBUTOR_LABEL_PATTERN.test(name) || DISTRIBUTORS.some((distributor) => distributor.toLowerCase() === name);
    }
    function normalizeLabel(label, primaryArtistName) {
        const cleanLabel = cleanString(label) || "";
        const cleanArtist = cleanString(primaryArtistName) || "";
        if (!cleanLabel) return NOT_ON_LABEL;
        if (cleanArtist && cleanLabel.toLowerCase() === cleanArtist.toLowerCase()) return `${NOT_ON_LABEL} (${cleanArtist} Self-released)`;
        return cleanLabel;
    }
    function loadSetting(name, allowedValues, fallback) {
        const savedValue = readValue(name);
        return allowedValues.find((value) => value === savedValue) ?? fallback;
    }
    function loadSizeSetting(name) {
        const savedValue = readValue(name);
        return typeof savedValue === "number" && Number.isFinite(savedValue) && savedValue > 0 ? savedValue : null;
    }
    function readValue(name) {
        try {
            return GM_getValue(name);
        } catch (error) {
            console.warn(`${LOG_PREFIX} Setting "${name}" cannot be read:`, error);
            return;
        }
    }
    function saveSetting(name, value) {
        try {
            GM_setValue(name, value);
        } catch (error) {
            console.warn(`${LOG_PREFIX} Setting "${name}" cannot be saved:`, error);
        }
    }
    var template_item_default = "<div class=\"discogs-submitter__select__list__item\" role=\"option\" data-attr=\"id:id|data-value:value|title:iconLabel|aria-label:iconLabel\">\n  <var data-if=\"iconHref\">\n    <svg class=\"discogs-submitter__select__list__icon\" aria-hidden=\"true\"><use data-attr=\"href:iconHref\"></use></svg>\n  </var>\n\n  <var data-if=\"!iconHref\">\n    <var data-if=\"isMultiple\">\n      <svg class=\"discogs-submitter__checkbox\" aria-hidden=\"true\"><use href=\"#ds-icon-square\"></use></svg>\n      <span><var>text</var></span>\n    </var>\n\n    <var data-if=\"!isMultiple\">\n      <var>text</var>\n    </var>\n  </var>\n</div>\n";
    var template_default$7 = "<div class=\"discogs-submitter__select\" data-attr=\"class:containerClass\">\n  <div class=\"discogs-submitter__select__label\" role=\"combobox\" tabindex=\"0\" aria-haspopup=\"listbox\" aria-expanded=\"false\" data-attr=\"aria-label:label|aria-controls:listId\">\n    <var data-if=\"hasIcons\">\n      <svg class=\"discogs-submitter__button is-icon is-large\" aria-hidden=\"true\"><use></use></svg>\n    </var>\n\n    <var data-if=\"!hasIcons\">\n      <div class=\"discogs-submitter__select__placeholder\"><var>placeholder</var></div>\n      <var data-if=\"isMultiple\">\n        <div class=\"discogs-submitter__select__count\"><var>count</var></div>\n      </var>\n\n      <svg class=\"discogs-submitter__select__arrow\" aria-hidden=\"true\"><use href=\"#ds-icon-chevron-down\"></use></svg>\n    </var>\n  </div>\n\n  <div class=\"discogs-submitter__select__list\" inert>\n    <var data-if=\"search\">\n      <input class=\"discogs-submitter__select__search\" type=\"text\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" data-attr=\"placeholder:search|aria-label:search|aria-controls:listId\">\n    </var>\n    <div class=\"discogs-submitter__select__options\" role=\"listbox\" data-attr=\"id:listId|aria-label:label|aria-multiselectable:isMultiple\"></div>\n  </div>\n</div>\n";
    var LIST_MARGIN_PX = 8;
    function toSearchable(text) {
        return ` ${(text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(" ")}`;
    }
    var Select = class Select {
        select;
        sharedValues;
        static instances = new WeakMap();
        static createdCount = 0;
        static opened = null;
        isMultiple;
        hasIcons;
        name;
        placeholderText;
        listId;
        container;
        label;
        items = [];
        search;
        placeholder;
        count;
        isOpen = false;
        constructor(select, sharedValues) {
            this.select = select;
            this.sharedValues = sharedValues;
            this.isMultiple = select.multiple;
            this.hasIcons = Boolean(select.options[0]?.dataset.icon);
            this.name = select.getAttribute("aria-label") ?? "";
            this.placeholderText = select.dataset.placeholder || (this.isMultiple ? "Select options..." : "Select an option...");
            this.listId = `${USERSCRIPT.ID}-select-${++Select.createdCount}`;
            const wrapper = document.createElement("div");
            renderTemplate(template_default$7, {
                containerClass: `${this.isMultiple ? "is-multiple" : ""} ${this.hasIcons ? "is-icons" : ""}`,
                label: this.name || null,
                hasIcons: this.hasIcons,
                listId: this.listId,
                placeholder: this.placeholderText,
                count: "",
                isMultiple: this.isMultiple,
                search: select.dataset.search
            }, wrapper);
            this.container = wrapper.firstElementChild;
            this.label = getRequiredElement(this.container, ".discogs-submitter__select__label");
            this.placeholder = this.container.querySelector(".discogs-submitter__select__placeholder");
            this.count = this.container.querySelector(".discogs-submitter__select__count");
            this.search = this.container.querySelector(".discogs-submitter__select__search");
            if (!this.sharedValues) this.renderItems();
            select.setAttribute("hidden", "true");
            select.before(this.container);
            this.container.appendChild(select);
            this.bindEvents();
            this.refresh();
            Select.instances.set(this.container, this);
        }
        static getChoice(select) {
            return Array.from(select.options).filter((option) => option.selected).map((option) => option.value);
        }
        fillSharedList() {
            if (!this.sharedValues) return;
            const choice = Select.getChoice(this.select);
            const values = [...choice, ...this.sharedValues.filter((value) => !choice.includes(value))];
            this.select.replaceChildren(...values.map((name) => {
                const option = document.createElement("option");
                option.value = name;
                option.text = name;
                return option;
            }));
            Array.from(this.select.options).forEach((option) => {
                option.selected = choice.includes(option.value);
            });
            getRequiredElement(this.container, ".discogs-submitter__select__options").replaceChildren();
            this.renderItems();
            this.refresh();
        }
        renderItems() {
            const options = getRequiredElement(this.container, ".discogs-submitter__select__options");
            Array.from(this.select.options).forEach((option, index) => {
                renderTemplate(template_item_default, {
                    id: `${this.listId}-option-${index}`,
                    value: option.value,
                    text: option.text,
                    iconHref: this.hasIcons ? `#ds-icon-${option.dataset.icon}` : null,
                    iconLabel: this.hasIcons ? option.text : null,
                    isMultiple: this.isMultiple
                }, options);
            });
            this.items = Array.from(options.querySelectorAll(".discogs-submitter__select__list__item"));
            this.items.forEach((item, index) => item.addEventListener("click", () => this.selectOption(index)));
        }
        refresh() {
            this.items.forEach((item, index) => {
                const { selected } = this.select.options[index];
                item.classList.toggle("is-selected", selected);
                item.setAttribute("aria-selected", String(selected));
                item.querySelector(".discogs-submitter__checkbox use")?.setAttribute("href", selected ? "#ds-icon-square-check" : "#ds-icon-square");
            });
            this.updateLabel();
        }
        filter() {
            const query = toSearchable(this.search?.value ?? "");
            let firstMatch;
            let bestMatch;
            this.items.forEach((item, index) => {
                const position = toSearchable(this.select.options[index].text).indexOf(query);
                item.hidden = position === -1;
                if (position !== -1) firstMatch ??= item;
                if (position === 0) bestMatch ??= item;
            });
            this.setActive(query.trim() ? bestMatch ?? firstMatch : void 0);
        }
        setActive(activeItem) {
            const focusTarget = this.search ?? this.label;
            this.items.forEach((item) => item.classList.toggle("is-active", item === activeItem));
            if (activeItem) {
                focusTarget.setAttribute("aria-activedescendant", activeItem.id);
                activeItem.scrollIntoView({ block: "nearest" });
            } else focusTarget.removeAttribute("aria-activedescendant");
        }
        moveActive(step) {
            const shownItems = this.items.filter((item) => !item.hidden);
            const activeIndex = shownItems.findIndex((item) => item.classList.contains("is-active"));
            const nextItem = activeIndex === -1 ? shownItems.find((item) => item.classList.contains("is-selected")) ?? shownItems[0] : shownItems[activeIndex + step];
            if (nextItem) this.setActive(nextItem);
        }
        updateLabel() {
            const selectedOptions = Array.from(this.select.options).filter((option) => option.selected);
            const text = selectedOptions[0]?.text ?? this.placeholderText;
            if (this.hasIcons) {
                const label = `${this.name}: ${text}`;
                this.label.setAttribute("title", label);
                this.label.setAttribute("aria-label", label);
                getRequiredElement(this.label, "use").setAttribute("href", `#ds-icon-${selectedOptions[0]?.dataset.icon}`);
            }
            if (this.placeholder) {
                this.placeholder.textContent = text;
                this.placeholder.classList.toggle("is-selected", selectedOptions.length > 0);
            }
            if (this.count) {
                this.count.textContent = selectedOptions.length > 1 ? `+${selectedOptions.length - 1}` : "";
                this.label.title = selectedOptions.length > 1 ? selectedOptions.map((option) => option.text).join(", ") : "";
            }
        }
        bindEvents() {
            this.label.addEventListener("click", () => this.toggleDropdown());
            this.label.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (!event.repeat && !this.chooseActive()) this.toggleDropdown();
                } else this.handleListKeydown(event);
            });
            this.search?.addEventListener("input", () => this.filter());
            this.search?.addEventListener("keydown", (event) => {
                event.stopPropagation();
                if (event.key === "Enter") {
                    event.preventDefault();
                    if (!event.repeat) this.chooseActive();
                } else this.handleListKeydown(event);
            });
            this.search?.addEventListener("keyup", (event) => event.stopPropagation());
        }
        handleListKeydown(event) {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                if (!this.isOpen) this.openDropdown();
                this.moveActive(event.key === "ArrowDown" ? 1 : -1);
            } else if (event.key === "Escape" && this.isOpen) {
                event.preventDefault();
                this.closeDropdown();
            } else if (event.key === "Tab" && this.isOpen) this.closeDropdown();
        }
        chooseActive() {
            const index = this.items.findIndex((item) => item.classList.contains("is-active"));
            if (index === -1) return false;
            this.selectOption(index);
            return true;
        }
        toggleDropdown() {
            if (this.isOpen) this.closeDropdown();
            else this.openDropdown();
        }
        openDropdown() {
            this.isOpen = true;
            Select.opened = this;
            this.fillSharedList();
            this.container.classList.add("is-open");
            this.placeList();
            this.setListInert(false);
            this.label.setAttribute("aria-expanded", "true");
            document.addEventListener("click", this.handleOutsideClick);
            this.search?.focus();
        }
        placeList() {
            const list = getRequiredElement(this.container, ".discogs-submitter__select__list");
            this.container.classList.remove("is-upward");
            list.style.left = "";
            list.style.maxWidth = "";
            list.style.maxHeight = "";
            const trigger = this.container.getBoundingClientRect();
            let areaTop = 0;
            let areaBottom = window.innerHeight;
            let areaLeft = 0;
            let areaRight = document.documentElement.clientWidth;
            let isAbsolute = false;
            for (let parent = this.container.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
                const { overflowY, position } = getComputedStyle(parent);
                if (isAbsolute && position === "static") continue;
                isAbsolute = position === "absolute";
                if (overflowY !== "visible") {
                    const area = parent.getBoundingClientRect();
                    const contentLeft = area.left + parent.clientLeft;
                    areaTop = Math.max(areaTop, area.top);
                    areaBottom = Math.min(areaBottom, area.bottom);
                    areaLeft = Math.max(areaLeft, contentLeft);
                    areaRight = Math.min(areaRight, contentLeft + parent.clientWidth);
                }
            }
            const roomAcross = areaRight - areaLeft - 16;
            if (list.offsetWidth > roomAcross) list.style.maxWidth = `${Math.max(roomAcross, 0)}px`;
            const excess = trigger.left + this.container.clientLeft + list.offsetLeft + list.offsetWidth - (areaRight - LIST_MARGIN_PX);
            if (excess > 0) list.style.left = `${list.offsetLeft - excess}px`;
            const roomBelow = areaBottom - (trigger.top + this.container.clientTop + list.offsetTop) - LIST_MARGIN_PX;
            const roomAbove = trigger.top - areaTop - LIST_MARGIN_PX;
            const isUpward = list.offsetHeight > roomBelow && roomAbove > roomBelow;
            const room = isUpward ? roomAbove : roomBelow;
            this.container.classList.toggle("is-upward", isUpward);
            if (list.offsetHeight > room) list.style.maxHeight = `${Math.max(room, 0)}px`;
        }
        setListInert(isInert) {
            getRequiredElement(this.container, ".discogs-submitter__select__list").toggleAttribute("inert", isInert);
        }
        closeDropdown() {
            this.isOpen = false;
            if (Select.opened === this) Select.opened = null;
            if (this.search) {
                if (document.activeElement === this.search) this.label.focus();
                this.search.value = "";
            }
            this.filter();
            this.container.classList.remove("is-open");
            this.setListInert(true);
            this.label.setAttribute("aria-expanded", "false");
            document.removeEventListener("click", this.handleOutsideClick);
        }
        handleOutsideClick = (event) => {
            if (!this.container.contains(event.target)) this.closeDropdown();
        };
        selectOption(index) {
            const option = this.select.options[index];
            if (this.isMultiple) option.selected = !option.selected;
            else {
                Array.from(this.select.options).forEach((otherOption) => {
                    otherOption.selected = false;
                });
                option.selected = true;
                this.closeDropdown();
            }
            this.refresh();
            this.select.dispatchEvent(new Event("change", { bubbles: true }));
        }
        static closeOpen() {
            Select.opened?.closeDropdown();
        }
        static init(select, sharedValues) {
            if (!select.parentNode || !Select.isEnhanced(select.parentNode)) new Select(select, sharedValues);
        }
        static isEnhanced(node) {
            return Select.instances.has(node);
        }
        static sync(container, next) {
            const instance = Select.instances.get(container);
            if (!instance) return;
            if (instance.sharedValues) {
                if (Select.getChoice(instance.select).join() === Select.getChoice(next).join()) return;
                instance.select.replaceChildren(...Array.from(next.options));
                getRequiredElement(instance.container, ".discogs-submitter__select__options").replaceChildren();
                instance.items = [];
            } else if (instance.isMultiple) {Array.from(instance.select.options).forEach((option, index) => {
                option.selected = next.options[index].selected;
            });}
            else instance.select.value = next.value;
            instance.refresh();
        }
    };
    var template_default$6 = "<svg class=\"discogs-submitter__button is-icon is-large is-about\" role=\"button\" tabindex=\"0\" title=\"About\" aria-label=\"About\" aria-expanded=\"false\" data-attr=\"aria-controls:cardId\"><use href=\"#ds-icon-circle-info\"></use></svg>\n\n<div class=\"discogs-submitter__about__card\" role=\"group\" aria-label=\"About\" tabindex=\"-1\" hidden data-attr=\"id:cardId\">\n  <div class=\"discogs-submitter__about__head\">\n    <svg class=\"discogs-submitter__about__logo\" aria-hidden=\"true\"><use href=\"#ds-icon-logo\"></use></svg>\n\n    <div>\n      <div class=\"discogs-submitter__about__name\"><var>name</var></div>\n      <div class=\"discogs-submitter__about__version\">Version <var>version</var></div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__about__text\">Turns the release on this page into a Discogs draft. Nothing is published until you review it.</div>\n\n  <div class=\"discogs-submitter__about__links\">\n    <a class=\"discogs-submitter__about__link\" data-attr=\"href:homepage\" target=\"_blank\">Homepage</a>\n    <a class=\"discogs-submitter__about__link\" data-attr=\"href:supportURL\" target=\"_blank\">Report Bug</a>\n  </div>\n\n  <div class=\"discogs-submitter__about__credit\">\n    <a class=\"discogs-submitter__about__link\" data-attr=\"href:funding\" target=\"_blank\">Made with <span class=\"discogs-submitter__about__heart\">♥</span> for music</a>\n  </div>\n</div>\n";
    var AboutController = class {
        slot;
        button;
        card;
        constructor(slot) {
            this.slot = slot;
            renderTemplate(template_default$6, {
                cardId: `${USERSCRIPT.ID}-about`,
                name: USERSCRIPT.NAME,
                version: USERSCRIPT.VERSION,
                homepage: USERSCRIPT.HOMEPAGE,
                supportURL: USERSCRIPT.SUPPORT_URL,
                funding: USERSCRIPT.FUNDING_URL
            }, slot);
            this.button = getRequiredElement(slot, ".discogs-submitter__button.is-about");
            this.card = getRequiredElement(slot, ".discogs-submitter__about__card");
            this.bindEvents();
        }
        bindEvents() {
            bindActivation(this.button, () => this.setOpen(this.card.hasAttribute("hidden")));
            this.slot.addEventListener("keydown", (event) => {
                if (event.key === "Escape" && !this.card.hidden) {
                    event.preventDefault();
                    this.button.focus();
                    this.setOpen(false);
                }
            });
            this.slot.addEventListener("focusout", (event) => {
                if (event.relatedTarget && !this.slot.contains(event.relatedTarget)) this.setOpen(false);
            });
        }
        close() {
            this.setOpen(false);
        }
        setOpen(isOpen) {
            this.card.hidden = !isOpen;
            this.button.setAttribute("aria-expanded", String(isOpen));
            if (isOpen) document.addEventListener("click", this.handleOutsideClick);
            else document.removeEventListener("click", this.handleOutsideClick);
        }
        handleOutsideClick = (event) => {
            if (!this.slot.contains(event.target)) this.setOpen(false);
        };
    };
    var template_cover_default = "<var data-if=\"thumb\">\n  <img class=\"discogs-submitter__header__cover__image\" data-attr=\"src:thumb\" alt=\"\" />\n</var>\n\n<var data-if=\"!thumb\">\n  <svg class=\"discogs-submitter__header__cover__logo\" aria-hidden=\"true\"><use href=\"#ds-icon-logo\"></use></svg>\n</var>\n";
    var template_default$5 = "<div class=\"discogs-submitter__header__cover\"></div>\n\n<div class=\"discogs-submitter__header__content\">\n  <div class=\"discogs-submitter__header__title\">\n    <var>scriptName</var>\n  </div>\n\n  <div class=\"discogs-submitter__header__actions\">\n    <select class=\"is-theme\" data-value=\"themeChoice\" aria-label=\"Theme\">\n      <option value=\"light\" data-icon=\"sun\">Light</option>\n      <option value=\"dark\" data-icon=\"moon\">Dark</option>\n      <option value=\"auto\" data-icon=\"circle-half\">Auto</option>\n    </select>\n    <select class=\"is-dock\" data-value=\"dockSide\" aria-label=\"Dock side\">\n      <option value=\"left\" data-icon=\"dock-left\">Left</option>\n      <option value=\"right\" data-icon=\"dock-right\">Right</option>\n      <option value=\"bottom\" data-icon=\"dock-bottom\">Bottom</option>\n    </select>\n    <svg class=\"discogs-submitter__button is-icon is-large is-close\" role=\"button\" tabindex=\"0\" title=\"Close widget\" aria-label=\"Close widget\"><use href=\"#ds-icon-close\"></use></svg>\n  </div>\n</div>\n";
    var HeaderController = class {
        slot;
        getThumb;
        shownThumb;
        constructor(slot, hooks, getThumb, dockSide, themeChoice) {
            this.slot = slot;
            this.getThumb = getThumb;
            renderTemplate(template_default$5, {
                scriptName: USERSCRIPT.NAME,
                dockSide,
                themeChoice
            }, slot);
            const themeSelect = getRequiredElement(slot, "select.is-theme");
            const dockSelect = getRequiredElement(slot, "select.is-dock");
            Select.init(themeSelect);
            themeSelect.addEventListener("change", () => hooks.onThemeChange?.(themeSelect.value));
            Select.init(dockSelect);
            dockSelect.addEventListener("change", () => hooks.onPositionChange?.(dockSelect.value));
            bindActivation(getRequiredElement(slot, ".discogs-submitter__button.is-close"), () => hooks.onClose?.());
            this.updateCover();
        }
        updateCover() {
            const thumb = this.getThumb();
            if (thumb === this.shownThumb) return;
            this.shownThumb = thumb;
            renderTemplate(template_cover_default, { thumb }, getRequiredElement(this.slot, ".discogs-submitter__header__cover"), { replace: true });
        }
    };
    var template_default$4 = "<var data-if=\"thumb\">\n  <img class=\"discogs-submitter__loader__cover\" data-attr=\"src:thumb\" alt=\"\" />\n</var>\n\n<var data-if=\"!thumb\">\n  <svg class=\"discogs-submitter__loader__icon\" aria-hidden=\"true\"><use href=\"#ds-icon-logo\"></use></svg>\n</var>\n\n<div class=\"discogs-submitter__loader__bar\"></div>\n\n<div class=\"discogs-submitter__loader__label\"><var>label</var></div>\n";
    var LoaderController = class {
        element;
        getThumb;
        constructor(element, getThumb) {
            this.element = element;
            this.getThumb = getThumb;
        }
        setActive(isActive, label = "Please wait...") {
            this.element.classList.toggle("is-loading", isActive);
            if (isActive) {renderTemplate(template_default$4, {
                thumb: this.getThumb(),
                label
            }, this.element, { replace: true });}
        }
        setLabel(message) {
            getRequiredElement(this.element, ".discogs-submitter__loader__label").textContent = message;
        }
    };
    function handleFieldKeydown(event) {
        const target = event.target;
        if (event.key === "Enter" && !target.classList.contains("is-multiline")) {
            event.preventDefault();
            target.blur();
        }
        event.stopPropagation();
    }
    function getKey(element) {
        const source = element.matches(".discogs-submitter__results__field") ? element.querySelector("[data-field]") : element;
        return [
            "data-field",
            "data-index",
            "data-subindex",
            "aria-label"
        ].map((name) => source?.getAttribute(name) ?? "").join("|");
    }
    function isSame(current, next) {
        if (next instanceof HTMLSelectElement) return Select.isEnhanced(current);
        if (current.nodeName !== next.nodeName) return false;
        return !(current instanceof Element && next instanceof Element) || getKey(current) === getKey(next);
    }
    function patchNode(current, next) {
        if (next instanceof HTMLSelectElement) {
            Select.sync(current, next);
            return;
        }
        if (!(current instanceof Element && next instanceof Element)) {
            if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
            return;
        }
        for (const { name } of Array.from(current.attributes)) if (name !== "style" && !next.hasAttribute(name)) current.removeAttribute(name);
        for (const { name, value } of Array.from(next.attributes)) if (current.getAttribute(name) !== value) current.setAttribute(name, value);
        const isField = (node) => node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement;
        if (isField(current)) {
            const field = current;
            const { value } = next;
            if (field.value !== value) field.value = value;
            return;
        }
        patchChildren(current, next);
    }
    function patchChildren(current, next) {
        let cursor = current.firstChild;
        for (const nextChild of Array.from(next.childNodes)) {
            let match = cursor;
            while (match && !isSame(match, nextChild)) match = nextChild instanceof Element ? match.nextSibling : null;
            if (!match) {
                current.insertBefore(nextChild, cursor);
                continue;
            }
            while (cursor && cursor !== match) {
                const skipped = cursor;
                cursor = cursor.nextSibling;
                skipped.remove();
            }
            cursor = match.nextSibling;
            patchNode(match, nextChild);
        }
        while (cursor) {
            const rest = cursor;
            cursor = cursor.nextSibling;
            rest.remove();
        }
    }
    function keepFocus(container, update) {
        const controls = Array.from(container.querySelectorAll("textarea, [tabindex=\"0\"]"));
        const index = controls.findIndex((control) => control === document.activeElement);
        update();
        if (index !== -1 && !controls[index].isConnected) [...controls.slice(index), ...controls.slice(0, index).reverse()].find((control) => control.isConnected)?.focus();
    }
    var template_default$3 = "<div class=\"discogs-submitter__results\">\n  <div class=\"discogs-submitter__results__row\">\n    <div class=\"discogs-submitter__results__head\">Artists</div>\n    <div class=\"discogs-submitter__results__body is-multiple\">\n      <var data-loop=\"releaseArtists\">\n        <div class=\"discogs-submitter__results__field\">\n          <textarea class=\"discogs-submitter__textarea is-edit\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Release artist\" data-field=\"artists.name\" data-value=\"name\" data-attr=\"data-index:_index\" placeholder=\"Artist...\"></textarea>\n          <var data-if=\"_canRestore\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"artists.name\" data-attr=\"data-index:_index\" title=\"Restore original artist\" aria-label=\"Restore original artist\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n          <var data-if=\"_canRemove\"><svg class=\"discogs-submitter__button is-icon is-remove\" role=\"button\" tabindex=\"0\" data-field=\"artists.name\" data-attr=\"data-index:_index\" title=\"Remove artist\" aria-label=\"Remove artist\"><use href=\"#ds-icon-trash\"></use></svg></var>\n        </div>\n        <var data-if=\"!_last\">\n          <div class=\"discogs-submitter__results__field\">\n            <textarea class=\"discogs-submitter__textarea is-edit is-join\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Artist join\" data-field=\"artists.join\" data-value=\"join\" data-attr=\"data-index:_index\" placeholder=\",\"></textarea>\n          </div>\n        </var>\n      </var>\n      <div class=\"discogs-submitter__results__field\">\n        <svg class=\"discogs-submitter__button is-icon is-add\" role=\"button\" tabindex=\"0\" data-field=\"artists\" title=\"Add artist\" aria-label=\"Add artist\"><use href=\"#ds-icon-plus\"></use></svg>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__row\">\n    <div class=\"discogs-submitter__results__head\">Title</div>\n    <div class=\"discogs-submitter__results__body\">\n      <div class=\"discogs-submitter__results__field\">\n        <textarea class=\"discogs-submitter__textarea is-edit is-check\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Release title\" data-field=\"title\" data-value=\"rawTitle\" placeholder=\"Title...\"></textarea>\n        <var data-if=\"canRestore.title\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"title\" title=\"Restore original title\" aria-label=\"Restore original title\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__row is-half\">\n    <div class=\"discogs-submitter__results__head\">Label</div>\n    <div class=\"discogs-submitter__results__body\">\n      <div class=\"discogs-submitter__results__field\">\n        <textarea class=\"discogs-submitter__textarea is-edit is-check\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Record label\" data-field=\"label\" data-value=\"rawLabel\" placeholder=\"Label...\"></textarea>\n        <var data-if=\"canRestore.label\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"label\" title=\"Restore original label\" aria-label=\"Restore original label\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__row is-half\">\n    <div class=\"discogs-submitter__results__head\">Catalog</div>\n    <div class=\"discogs-submitter__results__body\">\n      <div class=\"discogs-submitter__results__field\">\n        <textarea class=\"discogs-submitter__textarea is-edit is-mono\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Catalog number\" data-field=\"number\" data-value=\"rawNumber\" placeholder=\"Catalog...\"></textarea>\n        <var data-if=\"canRestore.number\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"number\" title=\"Restore original catalog\" aria-label=\"Restore original catalog number\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__row is-half\">\n    <div class=\"discogs-submitter__results__head\">Released</div>\n    <div class=\"discogs-submitter__results__body\">\n      <div class=\"discogs-submitter__results__field\">\n        <textarea class=\"discogs-submitter__textarea is-edit is-mono\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Release date\" data-field=\"released\" data-value=\"rawReleased\" placeholder=\"Date...\"></textarea>\n        <span class=\"discogs-submitter__date\">\n          <input class=\"discogs-submitter__date__input is-edit is-date-picker\" type=\"date\" tabindex=\"-1\" aria-hidden=\"true\" data-field=\"released\" data-value=\"rawReleased\">\n          <svg class=\"discogs-submitter__button is-icon is-date\" role=\"button\" tabindex=\"0\" data-field=\"released\" title=\"Pick a date\" aria-label=\"Pick a release date\"><use href=\"#ds-icon-calendar\"></use></svg>\n        </span>\n        <var data-if=\"canRestore.released\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"released\" title=\"Restore original release date\" aria-label=\"Restore original release date\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__row is-half\">\n    <div class=\"discogs-submitter__results__head\">Country</div>\n    <div class=\"discogs-submitter__results__body\">\n      <div class=\"discogs-submitter__results__field\">\n        <select class=\"is-edit is-country\" autocomplete=\"off\" aria-label=\"Release country\" data-field=\"country\" data-placeholder=\"Country...\" data-search=\"Search...\">\n          <option value=\"\">–</option>\n          <optgroup data-unwrap data-loop=\"availableCountries\">\n            <option data-attr=\"value:_value\" data-if=\"isSelected\" data-text=\"_value\" selected></option>\n            <option data-attr=\"value:_value\" data-if=\"!isSelected\" data-text=\"_value\"></option>\n          </optgroup>\n        </select>\n        <var data-if=\"canRestore.country\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"country\" title=\"Restore original country\" aria-label=\"Restore original country\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__row is-format-row\">\n    <div class=\"discogs-submitter__results__head\">Format</div>\n    <div class=\"discogs-submitter__results__body is-multiple\">\n      <var data-loop=\"format\"> <var>qty</var> x <var>name</var>, </var>\n      <div class=\"discogs-submitter__results__field\">\n        <select class=\"is-format\" autocomplete=\"off\" aria-label=\"File format\" data-placeholder=\"Format...\">\n          <optgroup data-unwrap data-loop=\"availableFormats\">\n            <option data-attr=\"value:_value\" data-if=\"isSelected\" data-text=\"_value\" selected></option>\n            <option data-attr=\"value:_value\" data-if=\"!isSelected\" data-text=\"_value\"></option>\n          </optgroup>\n        </select>\n      </div>\n      <div class=\"discogs-submitter__results__field\">\n        <select class=\"is-description\" multiple autocomplete=\"off\" aria-label=\"Format description\" data-placeholder=\"Description...\">\n          <optgroup data-unwrap data-loop=\"availableDescriptions\">\n            <option data-attr=\"value:_value\" data-if=\"isSelected\" data-text=\"_value\" selected></option>\n            <option data-attr=\"value:_value\" data-if=\"!isSelected\" data-text=\"_value\"></option>\n          </optgroup>\n        </select>\n      </div>\n      <div class=\"discogs-submitter__results__field\">\n        <textarea class=\"discogs-submitter__textarea is-edit\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Format details\" data-field=\"formatText\" data-value=\"formatText\" placeholder=\"Free Text...\"></textarea>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__tracks\">\n    <div class=\"discogs-submitter__results__row is-tracklist\">\n      <div class=\"discogs-submitter__results__head\">#</div>\n      <div class=\"discogs-submitter__results__head\">Artist</div>\n      <div class=\"discogs-submitter__results__head\">Title / Credits</div>\n      <div class=\"discogs-submitter__results__head\">Duration</div>\n    </div>\n\n    <var data-if=\"!tracks.length\">\n      <div class=\"discogs-submitter__results__row\">\n        <div class=\"discogs-submitter__results__body\">⚠️ No tracks found.</div>\n      </div>\n    </var>\n\n    <var data-loop=\"tracks\">\n      <div class=\"discogs-submitter__results__row is-tracklist is-track\" data-attr=\"data-index:_index\">\n        <div class=\"discogs-submitter__results__body is-plain is-mono is-number\"><var>pos</var></div>\n        <div class=\"discogs-submitter__results__body is-multiple\">\n          <var data-if=\"showTrackArtists\">\n            <var data-loop=\"trackArtists\">\n              <div class=\"discogs-submitter__results__field\">\n                <textarea class=\"discogs-submitter__textarea is-edit\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Track artist\" data-field=\"tracks.artists.name\" data-value=\"name\" data-attr=\"data-index:_trackIndex|data-subindex:_index\" placeholder=\"Artist...\"></textarea>\n                <var data-if=\"_canRestore\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"tracks.artists.name\" data-attr=\"data-index:_trackIndex|data-subindex:_index\" title=\"Restore original artist\" aria-label=\"Restore original track artist\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n                <svg class=\"discogs-submitter__button is-icon is-remove\" role=\"button\" tabindex=\"0\" data-field=\"tracks.artists.name\" data-attr=\"data-index:_trackIndex|data-subindex:_index\" title=\"Remove artist\" aria-label=\"Remove track artist\"><use href=\"#ds-icon-trash\"></use></svg>\n              </div>\n              <var data-if=\"!_last\">\n                <div class=\"discogs-submitter__results__field\">\n                  <textarea class=\"discogs-submitter__textarea is-edit is-join\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Track artist join\" data-field=\"tracks.artists.join\" data-value=\"join\" data-attr=\"data-index:_trackIndex|data-subindex:_index\" placeholder=\",\"></textarea>\n                </div>\n              </var>\n            </var>\n          </var>\n          <div class=\"discogs-submitter__results__field\">\n            <svg class=\"discogs-submitter__button is-icon is-add\" role=\"button\" tabindex=\"0\" data-field=\"tracks.artists\" data-attr=\"data-index:_index\" title=\"Add artist\" aria-label=\"Add track artist\"><use href=\"#ds-icon-plus\"></use></svg>\n          </div>\n        </div>\n        <div class=\"discogs-submitter__results__body\">\n          <div class=\"discogs-submitter__results__field\">\n            <textarea class=\"discogs-submitter__textarea is-edit is-check\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Track title\" data-field=\"tracks.title\" data-value=\"title\" data-attr=\"data-index:_index\" placeholder=\"Title...\"></textarea>\n            <var data-if=\"_canRestore\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"tracks.title\" data-attr=\"data-index:_index\" title=\"Restore original title\" aria-label=\"Restore original track title\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n            <svg class=\"discogs-submitter__button is-icon is-add\" role=\"button\" tabindex=\"0\" data-field=\"tracks.extraartists\" data-attr=\"data-index:_index\" title=\"Add credit\" aria-label=\"Add track credit\"><use href=\"#ds-icon-plus\"></use></svg>\n          </div>\n          <var data-loop=\"trackExtraartists\">\n            <div class=\"discogs-submitter__results__body is-multiple is-inner\">\n              <div class=\"discogs-submitter__results__field\">\n                <select class=\"is-edit is-role\" multiple autocomplete=\"off\" aria-label=\"Track credit role\" data-field=\"tracks.extraartists.role\" data-attr=\"data-index:_trackIndex|data-subindex:_index\" data-placeholder=\"Role...\" data-search=\"Search...\">\n                  <option data-loop=\"_roles\" data-attr=\"value:_value\" data-text=\"_value\" selected></option>\n                </select>\n                <span class=\"discogs-submitter__results__dash\">–</span>\n                <textarea class=\"discogs-submitter__textarea is-edit\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Track credit artist\" data-field=\"tracks.extraartists.name\" data-value=\"name\" data-attr=\"data-index:_trackIndex|data-subindex:_index\" placeholder=\"Artist...\"></textarea>\n                <var data-if=\"_canRestore\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"tracks.extraartists.name\" data-attr=\"data-index:_trackIndex|data-subindex:_index\" title=\"Restore original credit\" aria-label=\"Restore original track credit\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n                <svg class=\"discogs-submitter__button is-icon is-remove\" role=\"button\" tabindex=\"0\" data-field=\"tracks.extraartists.name\" data-attr=\"data-index:_trackIndex|data-subindex:_index\" title=\"Remove credit\" aria-label=\"Remove track credit\"><use href=\"#ds-icon-trash\"></use></svg>\n              </div>\n            </div>\n          </var>\n        </div>\n        <div class=\"discogs-submitter__results__body is-plain is-mono\"><var>duration</var></div>\n      </div>\n    </var>\n  </div>\n\n  <div class=\"discogs-submitter__results__row is-notes\">\n    <div class=\"discogs-submitter__results__head\">Credits</div>\n    <div class=\"discogs-submitter__results__body\">\n      <var data-loop=\"rawExtraartists\">\n        <div class=\"discogs-submitter__results__field\">\n          <select class=\"is-edit is-role\" multiple autocomplete=\"off\" aria-label=\"Credit role\" data-field=\"extraartists.role\" data-attr=\"data-index:_index\" data-placeholder=\"Role...\" data-search=\"Search...\">\n            <option data-loop=\"_roles\" data-attr=\"value:_value\" data-text=\"_value\" selected></option>\n          </select>\n          <span class=\"discogs-submitter__results__dash\">–</span>\n          <textarea class=\"discogs-submitter__textarea is-edit\" rows=\"1\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Credit artist\" data-field=\"extraartists.name\" data-value=\"name\" data-attr=\"data-index:_index\" placeholder=\"Artist...\"></textarea>\n          <var data-if=\"_canRestore\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"extraartists.name\" data-attr=\"data-index:_index\" title=\"Restore original credit\" aria-label=\"Restore original credit\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n          <svg class=\"discogs-submitter__button is-icon is-remove\" role=\"button\" tabindex=\"0\" data-field=\"extraartists.name\" data-attr=\"data-index:_index\" title=\"Remove credit\" aria-label=\"Remove credit\"><use href=\"#ds-icon-trash\"></use></svg>\n        </div>\n      </var>\n      <div class=\"discogs-submitter__results__field\">\n        <svg class=\"discogs-submitter__button is-icon is-add\" role=\"button\" tabindex=\"0\" data-field=\"extraartists\" title=\"Add credit\" aria-label=\"Add credit\"><use href=\"#ds-icon-plus\"></use></svg>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__row is-notes\">\n    <div class=\"discogs-submitter__results__head\">Notes</div>\n    <div class=\"discogs-submitter__results__body\">\n      <div class=\"discogs-submitter__results__field\">\n        <textarea class=\"discogs-submitter__textarea is-edit is-multiline\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Release notes\" data-field=\"notes\" data-value=\"rawNotes\" placeholder=\"Notes...\"></textarea>\n        <var data-if=\"canRestore.notes\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"notes\" title=\"Restore original notes\" aria-label=\"Restore original notes\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"discogs-submitter__results__row is-notes\">\n    <div class=\"discogs-submitter__results__head\">Submission Notes</div>\n    <div class=\"discogs-submitter__results__body\">\n      <div class=\"discogs-submitter__results__field\">\n        <textarea class=\"discogs-submitter__textarea is-edit is-multiline\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" aria-label=\"Submission notes\" data-field=\"submissionNotes\" data-value=\"rawSubmissionNotes\" placeholder=\"Submission Notes...\"></textarea>\n        <var data-if=\"canRestore.submissionNotes\"><svg class=\"discogs-submitter__button is-icon is-restore\" role=\"button\" tabindex=\"0\" data-field=\"submissionNotes\" title=\"Restore original submission notes\" aria-label=\"Restore original submission notes\"><use href=\"#ds-icon-rotate-left\"></use></svg></var>\n      </div>\n    </div>\n  </div>\n</div>\n";
    var RESTORABLE_FIELDS = [
        "title",
        "label",
        "number",
        "released",
        "country",
        "notes",
        "submissionNotes"
    ];
    function renderFragment(release, options, container, editedData, canRestore) {
        const { selectedFormat, selectedDescriptions, formatText, supports } = options;
        const tracks = release.tracks || [];
        const releaseArtists = editedData.artists || [];
        const showTrackArtists = tracks.some((track) => (track.artists || []).length > 0);
        renderTemplate(template_default$3, {
            ...release,
            canRestore: Object.fromEntries(RESTORABLE_FIELDS.map((field) => [field, canRestore(field)])),
            releaseArtists: releaseArtists.map((artist, index) => ({
                ...artist,
                _index: index,
                _last: index === releaseArtists.length - 1,
                _canRestore: canRestore(`artists.${index}.name`),
                _canRemove: releaseArtists.length > 1
            })),
            rawTitle: editedData.title,
            rawLabel: editedData.label || "",
            rawNumber: editedData.number || "none",
            rawReleased: editedData.released || "",
            rawExtraartists: (editedData.extraartists || []).map((credit, index) => ({
                ...credit,
                _roles: splitRoles(credit.role),
                _index: index,
                _canRestore: canRestore(`extraartists.${index}.name`)
            })),
            rawNotes: editedData.notes,
            rawSubmissionNotes: editedData.submissionNotes,
            availableCountries: ALLOWED_COUNTRIES.map((country) => ({
                _value: country,
                isSelected: country === editedData.country
            })),
            availableFormats: supports.formats.map((format) => ({
                _value: format,
                isSelected: format === selectedFormat
            })),
            formatText,
            availableDescriptions: RELEASE_TYPES.map((type) => ({
                _value: type,
                isSelected: selectedDescriptions.includes(type)
            })),
            tracks: tracks.map((track, trackIndex) => {
                const rawTrack = editedData.tracks[trackIndex];
                return {
                    ...track,
                    trackArtists: (rawTrack?.artists || []).map((artist, artistIndex) => ({
                        ...artist,
                        _trackIndex: trackIndex,
                        _index: artistIndex,
                        _last: artistIndex === (rawTrack?.artists || []).length - 1,
                        _canRestore: canRestore(`tracks.${trackIndex}.artists.${artistIndex}.name`)
                    })),
                    trackExtraartists: (rawTrack?.extraartists || []).map((credit, creditIndex) => ({
                        ...credit,
                        _roles: splitRoles(credit.role),
                        _trackIndex: trackIndex,
                        _index: creditIndex,
                        _canRestore: canRestore(`tracks.${trackIndex}.extraartists.${creditIndex}.name`)
                    })),
                    showTrackArtists,
                    _index: trackIndex,
                    _canRestore: canRestore(`tracks.${trackIndex}.title`)
                };
            })
        }, container, { replace: true });
    }
    function resolvePath(element) {
        const { field, index, subindex } = element.dataset;
        if (!field) return "";
        if (field === "formatText") return "formatText";
        if (field === "artists.name" || field === "artists.join" || field === "extraartists.name" || field === "extraartists.role") {
            const [collection, leaf] = field.split(".");
            return `${collection}.${index}.${leaf}`;
        }
        if (field.startsWith("tracks.")) {
            const [, collection, leaf] = field.split(".");
            if (collection === "artists" || collection === "extraartists") return `tracks.${index}.${collection}.${subindex}.${leaf}`;
            return `tracks.${index}.${collection}`;
        }
        return field;
    }
    function resolveCollectionPath(element) {
        const { field, index } = element.dataset;
        if (field === "artists" || field === "extraartists") return field;
        if (field === "tracks.artists" || field === "tracks.extraartists") return `tracks.${index}.${field.split(".")[1]}`;
        return "";
    }
    function resolveEntryRemoval(element) {
        const path = resolvePath(element);
        if (!path) return null;
        const parts = path.split(".");
        parts.pop();
        const index = Number.parseInt(parts.pop() ?? "", 10);
        if (Number.isNaN(index) || parts.length === 0) return null;
        return {
            arrayPath: parts.join("."),
            index
        };
    }
    function isSameName(left, right) {
        return (left || "").trim().toLowerCase() === right.trim().toLowerCase();
    }
    function linkArtists(releaseArtists, trackArtists) {
        const links = new Map();
        const rest = [...trackArtists];
        for (const artist of releaseArtists) {
            const index = rest.findIndex((other) => isSameName(other.name, artist.name));
            if (index === -1) return null;
            links.set(artist, rest.splice(index, 1)[0]);
        }
        return rest.length ? null : links;
    }
    function countEmptyFields(release) {
        return [
            release.title,
            release.label,
            ...release.tracks.map((track) => track.title)
        ].filter((value) => !value).length;
    }
    var PreviewController = class {
        state;
        contentElement;
        hooks;
        originals = new WeakMap();
        followers = new Map();
        originalsSource = null;
        clearedNames = new WeakMap();
        isRenderHeld = false;
        isRenderPending = false;
        isButtonKeyHeld = false;
        constructor(state, contentElement, hooks) {
            this.state = state;
            this.contentElement = contentElement;
            this.hooks = hooks;
        }
        render() {
            this.isRenderPending = false;
            if (!this.state.editedData || !this.state.currentDigitalStore) return;
            this.collectOriginals();
            const previewObject = this.updatePayload(this.state.editedData)._previewObject;
            const rawJsonString = JSON.stringify(previewObject, null, 2);
            const fresh = document.createElement("div");
            renderFragment(previewObject, {
                selectedFormat: this.state.selectedFormat || "WAV",
                selectedDescriptions: this.state.selectedDescriptions,
                formatText: this.state.formatText,
                supports: this.state.currentDigitalStore.supports
            }, fresh, this.state.editedData, (path) => this.canRestore(path));
            keepFocus(this.contentElement, () => patchChildren(this.contentElement, fresh));
            for (const selector of [
                ".is-format",
                ".is-description",
                ".is-country"
            ]) Select.init(getRequiredElement(this.contentElement, selector));
            this.contentElement.querySelectorAll("select.is-role").forEach((select) => Select.init(select, CREDIT_ROLES));
            this.autosizeAll();
            this.hooks.onRendered(rawJsonString, countEmptyFields(this.state.editedData));
        }
        updatePayload(editedData) {
            this.state.formatText = resolveFormatText(this.state.selectedFormat, this.state.formatText);
            this.state.currentPayload = mapToPayload(editedData, unsafeWindow.location.href, {
                format: this.state.selectedFormat || "WAV",
                descriptions: this.state.selectedDescriptions,
                formatText: this.state.formatText,
                country: editedData.country || ""
            });
            return this.state.currentPayload;
        }
        bindEvents() {
            this.contentElement.addEventListener("pointerdown", (event) => this.trackPointer(event), true);
            this.contentElement.addEventListener("change", (event) => this.handleChange(event));
            this.contentElement.addEventListener("click", (event) => {
                const action = this.resolveActionButton(event.target);
                if (action) this.runAction(action.kind, action.button);
            });
            this.contentElement.addEventListener("keydown", (event) => {
                const target = event.target;
                this.isButtonKeyHeld &&= event.repeat;
                if (target.classList.contains("is-edit")) {
                    if (this.isButtonKeyHeld) {
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                    }
                    handleFieldKeydown(event);
                    if (event.key === "Tab" && !this.isRenderHeld) {
                        this.isRenderHeld = true;
                        this.releaseRender();
                    }
                    return;
                }
                if (event.key === "Enter" || event.key === " ") {
                    const action = this.resolveActionButton(target);
                    if (action) {
                        event.preventDefault();
                        if (!event.repeat) {
                            this.isButtonKeyHeld = true;
                            this.runAction(action.kind, action.button);
                        }
                    }
                }
            });
            this.contentElement.addEventListener("keyup", (event) => {
                if (event.target.classList.contains("is-edit")) event.stopPropagation();
            });
            this.contentElement.addEventListener("input", (event) => {
                const target = event.target;
                if (target instanceof HTMLTextAreaElement && target.classList.contains("is-edit")) this.autosizeTextareas([target]);
            });
            let width = 0;
            new ResizeObserver(() => {
                if (this.contentElement.offsetWidth !== width) {
                    width = this.contentElement.offsetWidth;
                    this.autosizeAll();
                }
            }).observe(this.contentElement);
        }
        trackPointer(event) {
            if (this.isRenderHeld || event.button > 0 || event.ctrlKey) return;
            this.isRenderHeld = true;
            const release = () => {
                window.removeEventListener("pointerup", release, true);
                window.removeEventListener("pointercancel", release, true);
                this.releaseRender();
            };
            window.addEventListener("pointerup", release, true);
            window.addEventListener("pointercancel", release, true);
        }
        releaseRender() {
            setTimeout(() => {
                this.isRenderHeld = false;
                if (this.isRenderPending) this.render();
            });
        }
        clear() {
            this.contentElement.innerHTML = "";
        }
        getDefaultFormatText() {
            return getDefaultFormatText(this.state.selectedFormat || "WAV", get24BitFormats(this.state.editedData, this.state.currentDigitalStore?.supports));
        }
        handleChange(event) {
            const target = event.target;
            if (target.classList.contains("is-format")) {
                this.state.selectedFormat = target.value;
                if (!this.state.isFormatTextEdited) this.state.formatText = this.getDefaultFormatText();
                this.render();
            } else if (target.classList.contains("is-description")) {
                const select = target;
                this.state.selectedDescriptions = Array.from(select.selectedOptions).map((option) => option.value);
                this.render();
            } else if (target.classList.contains("is-edit") && this.state.editedData) {
                const value = target instanceof HTMLSelectElement && target.multiple ? Array.from(target.options).filter((option) => option.selected).map((option) => option.value).join(", ") : target.value;
                const isBlank = target.classList.contains("is-check") && !value.trim();
                this.updateEditedData(target, isBlank ? "" : value);
                if (this.isRenderHeld) {
                    this.isRenderPending = true;
                    this.updatePayload(this.state.editedData);
                } else this.render();
            }
        }
        autosizeAll() {
            const panes = [this.contentElement, ...this.contentElement.querySelectorAll(".discogs-submitter__results, .discogs-submitter__results__tracks")];
            const positions = panes.map((pane) => pane.scrollTop);
            this.autosizeTextareas(this.contentElement.querySelectorAll("textarea.is-edit"));
            panes.forEach((pane, index) => {
                pane.scrollTop = positions[index];
            });
        }
        autosizeTextareas(textareas) {
            const fields = Array.from(textareas);
            fields.forEach((field) => {
                field.style.height = "auto";
            });
            const heights = fields.map((field) => field.scrollHeight + field.offsetHeight - field.clientHeight);
            fields.forEach((field, index) => {
                field.style.height = `${heights[index]}px`;
            });
        }
        resolveActionButton(target) {
            const addButton = target.closest(".discogs-submitter__button.is-add");
            if (addButton) {return {
                kind: "add",
                button: addButton
            };}
            const removeButton = target.closest(".discogs-submitter__button.is-remove");
            if (removeButton) {return {
                kind: "remove",
                button: removeButton
            };}
            const dateButton = target.closest(".discogs-submitter__button.is-date");
            if (dateButton) {return {
                kind: "date",
                button: dateButton
            };}
            const restoreButton = target.closest(".discogs-submitter__button.is-restore");
            if (restoreButton) {return {
                kind: "restore",
                button: restoreButton
            };}
            return null;
        }
        runAction(kind, button) {
            if (kind === "add") this.handleAdd(button);
            else if (kind === "remove") this.handleRemove(button);
            else if (kind === "date") getRequiredElement(this.contentElement, "input.is-date-picker").showPicker();
            else this.handleRestore(button);
        }
        collectOriginals() {
            const { editedData, originalData } = this.state;
            if (!editedData || !originalData || this.originalsSource === editedData) return;
            this.originalsSource = editedData;
            this.originals = new WeakMap();
            const pair = (entries = [], originals = []) => {
                entries.forEach((entry, index) => {
                    if (originals[index]) this.originals.set(entry, originals[index]);
                });
            };
            for (const [index, holder] of [editedData, ...editedData.tracks].entries()) {
                const original = [originalData, ...originalData.tracks][index];
                pair(holder.artists, original?.artists);
                pair(holder.extraartists, original?.extraartists);
            }
            this.followers.clear();
            for (const track of editedData.tracks) {
                const links = linkArtists(editedData.artists ?? [], track.artists ?? []);
                if (links) this.followers.set(track, links);
            }
        }
        stopFollowing(arrayPath) {
            const trackPath = arrayPath.match(/^(tracks\.\d+)\.artists$/)?.[1];
            const track = trackPath && getValueByPath(this.state.editedData, trackPath);
            if (!track) return;
            for (const linked of this.followers.get(track)?.values() ?? []) if (!linked.name.trim() && !this.originals.has(linked) && !this.clearedNames.has(linked) && track.artists.includes(linked)) track.artists.splice(track.artists.indexOf(linked), 1);
            this.followers.delete(track);
        }
        getOriginalValue(path) {
            const entryMatch = path.match(/^(.*artists\.\d+)\.(\w+)$/);
            if (!entryMatch) return getValueByPath(this.state.originalData, path);
            const entry = getValueByPath(this.state.editedData, entryMatch[1]);
            return entry && getValueByPath(this.originals.get(entry), entryMatch[2]);
        }
        canRestore(path) {
            const originalValue = this.getOriginalValue(path);
            if (originalValue === void 0 && this.getNamedEntry(path)) return false;
            const toShown = (value) => value || (path === "number" ? "none" : "");
            return toShown(getValueByPath(this.state.editedData, path)) !== toShown(originalValue);
        }
        handleRestore(element) {
            const path = resolvePath(element);
            if (!path || !this.state.originalData || !this.state.editedData) return;
            const originalValue = this.getOriginalValue(path);
            const entry = this.getNamedEntry(path);
            if (entry && typeof originalValue === "string") this.restoreArtist(entry, originalValue);
            else setValueByPath(this.state.editedData, path, originalValue);
            const field = element.closest(".discogs-submitter__results__field")?.querySelector(`.is-edit[data-field="${element.dataset.field}"]`);
            this.render();
            this.focusField(field);
        }
        focusField(field) {
            (field instanceof HTMLSelectElement ? field.parentElement?.querySelector("[role=\"combobox\"]") : field)?.focus();
        }
        handleAdd(element) {
            if (!this.state.editedData) return;
            const arrayPath = resolveCollectionPath(element);
            if (!arrayPath) return;
            const collection = getValueByPath(this.state.editedData, arrayPath);
            if (!Array.isArray(collection)) return;
            const entry = arrayPath.endsWith("extraartists") ? {
                name: "",
                role: ""
            } : {
                name: "",
                join: ","
            };
            collection.push(entry);
            if (arrayPath === "artists") {for (const [track, links] of this.followers) {
                const linked = { ...entry };
                track.artists.push(linked);
                links.set(entry, linked);
            }}
            this.stopFollowing(arrayPath);
            this.render();
            const entryPath = `${arrayPath}.${collection.length - 1}.`;
            this.focusField(Array.from(this.contentElement.querySelectorAll(".is-edit")).find((field) => resolvePath(field).startsWith(entryPath)));
        }
        handleRemove(element) {
            if (!this.state.editedData) return;
            const removal = resolveEntryRemoval(element);
            if (!removal) return;
            const collection = getValueByPath(this.state.editedData, removal.arrayPath);
            if (Array.isArray(collection)) {
                const [entry] = collection.splice(removal.index, 1);
                for (const [track, links] of this.followers) {
                    const linked = links.get(entry);
                    if (linked) {
                        track.artists.splice(track.artists.indexOf(linked), 1);
                        links.delete(entry);
                        this.closeArtists(track.artists);
                    }
                }
                this.stopFollowing(removal.arrayPath);
                this.closeArtists(collection);
                this.render();
            }
        }
        closeArtists(artists) {
            const last = artists.at(-1);
            if (last?.join) last.join = ",";
        }
        updateEditedData(element, value) {
            const path = resolvePath(element);
            if (!path || !this.state.editedData) return;
            if (path === "formatText") {
                this.state.formatText = value;
                this.state.isFormatTextEdited = resolveFormatText(this.state.selectedFormat, value) !== this.getDefaultFormatText();
            } else {
                const entry = this.getNamedEntry(path);
                if (entry) this.renameArtist(entry, value);
                else {
                    this.changeLinkedJoins(path, value);
                    setValueByPath(this.state.editedData, path, value);
                }
            }
        }
        changeLinkedJoins(path, value) {
            const entryPath = path.match(/^(artists\.\d+)\.join$/)?.[1];
            const entry = entryPath && getValueByPath(this.state.editedData, entryPath);
            if (!entry) return;
            for (const links of this.followers.values()) {
                const linked = links.get(entry);
                if (linked && linked.join === entry.join) linked.join = value;
            }
        }
        getBlankPeers(entry) {
            const pairs = Array.from(this.followers.values()).flatMap((links) => Array.from(links));
            const releaseEntry = pairs.find((pair) => pair.includes(entry))?.[0];
            return pairs.filter(([artist]) => artist === releaseEntry).flat().filter((peer) => !peer.name.trim());
        }
        getNamedEntry(path) {
            const match = path.match(/^(.*artists\.\d+)\.name$/);
            return match ? getValueByPath(this.state.editedData, match[1]) ?? null : null;
        }
        getNamesakes(entry) {
            const { editedData } = this.state;
            const name = entry.name.trim() ? entry.name : this.clearedNames.get(entry) ?? "";
            if (!editedData) return [];
            if (!name) return this.getBlankPeers(entry);
            return [editedData, ...editedData.tracks].flatMap((holder) => [...holder.artists ?? [], ...holder.extraartists ?? []]).filter((other) => isSameName(other.name, name));
        }
        renameArtist(entry, newName) {
            if (newName.trim()) {
                this.getNamesakes(entry).forEach((namesake) => {
                    namesake.name = newName;
                });
                this.clearedNames.delete(entry);
            } else if (entry.name.trim()) this.clearedNames.set(entry, entry.name);
            entry.name = newName;
        }
        restoreArtist(entry, originalName) {
            for (const namesake of this.getNamesakes(entry)) {
                const parsedName = this.originals.get(namesake)?.name;
                if (parsedName !== void 0 && isSameName(parsedName, originalName)) namesake.name = parsedName;
            }
            this.clearedNames.delete(entry);
            entry.name = originalName;
        }
    };
    var MAX_WINDOW_SHARE = .9;
    var KEY_STEP_PX = 20;
    var DIMENSIONS = {
        width: {
            setting: "panel-width",
            property: "--ds-panel-width",
            min: 480,
            getDefault: () => 580,
            getWindowSize: () => window.innerWidth
        },
        height: {
            setting: "panel-height",
            property: "--ds-panel-height",
            min: 320,
            getDefault: () => window.innerHeight / 2,
            getWindowSize: () => window.innerHeight
        }
    };
    var KEYS = {
        left: {
            enlarge: "ArrowRight",
            reduce: "ArrowLeft"
        },
        right: {
            enlarge: "ArrowLeft",
            reduce: "ArrowRight"
        },
        bottom: {
            enlarge: "ArrowUp",
            reduce: "ArrowDown"
        }
    };
    var ResizeController = class {
        element;
        handle;
        side;
        drag = null;
        savedSizes = {
            width: loadSizeSetting(DIMENSIONS.width.setting),
            height: loadSizeSetting(DIMENSIONS.height.setting)
        };
        constructor(element, handle, side) {
            this.element = element;
            this.handle = handle;
            this.side = side;
            this.refresh();
            this.bindEvents();
        }
        setSide(side) {
            this.side = side;
            this.refresh();
        }
        bindEvents() {
            window.addEventListener("resize", () => {
                Select.closeOpen();
                this.refresh();
            });
            this.handle.addEventListener("pointerdown", (event) => this.startDrag(event));
            this.handle.addEventListener("pointermove", (event) => {
                if (!(event.buttons & 1)) this.endDrag(true);
                else if (this.drag) this.resize(this.drag.size + this.getOffset(event) - this.drag.position);
            });
            this.handle.addEventListener("pointerup", () => this.endDrag(true));
            this.handle.addEventListener("pointercancel", () => this.endDrag(false));
            this.handle.addEventListener("dblclick", () => {
                this.savedSizes[this.getDimensionName()] = null;
                this.refresh();
                this.save();
            });
            this.handle.addEventListener("keydown", (event) => this.handleKeydown(event));
        }
        startDrag(event) {
            if (event.button !== 0 || event.ctrlKey || !event.isPrimary) return;
            const name = this.getDimensionName();
            Select.closeOpen();
            this.handle.setPointerCapture(event.pointerId);
            this.drag = {
                position: this.getOffset(event),
                size: this.getSize(name),
                savedSize: this.savedSizes[name]
            };
        }
        endDrag(isAccepted) {
            if (!this.drag) return;
            const name = this.getDimensionName();
            const { size, savedSize } = this.drag;
            this.drag = null;
            if (isAccepted && this.getSize(name) !== size) {
                this.save();
                return;
            }
            this.savedSizes[name] = savedSize;
            this.refresh();
        }
        handleKeydown(event) {
            const { enlarge, reduce } = KEYS[this.side];
            if (![enlarge, reduce].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            event.stopPropagation();
            const size = this.getSize(this.getDimensionName());
            Select.closeOpen();
            this.resize(size + (event.key === enlarge ? KEY_STEP_PX : -20));
            if (this.getSize(this.getDimensionName()) !== size) this.save();
        }
        getDimensionName() {
            return this.side === "bottom" ? "height" : "width";
        }
        getOffset(event) {
            if (this.side === "bottom") return -event.clientY;
            return this.side === "left" ? event.clientX : -event.clientX;
        }
        getSize(name, size = this.savedSizes[name]) {
            const { min, getDefault } = DIMENSIONS[name];
            return Math.round(Math.min(Math.max(size ?? getDefault(), min), this.getMaxSize(name)));
        }
        getMaxSize(name) {
            return Math.floor(DIMENSIONS[name].getWindowSize() * MAX_WINDOW_SHARE);
        }
        resize(size) {
            const name = this.getDimensionName();
            const newSize = this.getSize(name, size);
            if (newSize !== this.getSize(name)) {
                this.savedSizes[name] = newSize;
                this.refresh();
            }
        }
        save() {
            const name = this.getDimensionName();
            saveSetting(DIMENSIONS[name].setting, this.savedSizes[name] ?? "");
        }
        refresh() {
            const name = this.getDimensionName();
            this.element.classList.add("is-resizing");
            for (const dimension of ["width", "height"]) this.element.style.setProperty(DIMENSIONS[dimension].property, `${this.getSize(dimension)}px`);
            this.element.getBoundingClientRect();
            this.element.classList.remove("is-resizing");
            this.handle.setAttribute("aria-orientation", name === "width" ? "vertical" : "horizontal");
            this.handle.setAttribute("aria-valuemin", String(Math.min(DIMENSIONS[name].min, this.getMaxSize(name))));
            this.handle.setAttribute("aria-valuemax", String(this.getMaxSize(name)));
            this.handle.setAttribute("aria-valuenow", String(this.getSize(name)));
        }
    };
    var template_default$2 = "<div class=\"discogs-submitter__status__text\">Waiting...</div>\n<svg class=\"discogs-submitter__button is-icon is-debug\" role=\"button\" tabindex=\"0\" hidden title=\"Copy debug info\" aria-label=\"Copy debug info to clipboard\"><use href=\"#ds-icon-bug\"></use></svg>\n";
    var StatusController = class {
        statusElement;
        getStore;
        hasParsedData;
        textElement;
        debugButton;
        emptyFieldCount = 0;
        isReadyShown = false;
        constructor(statusElement, getStore, hasParsedData) {
            this.statusElement = statusElement;
            this.getStore = getStore;
            this.hasParsedData = hasParsedData;
            this.statusElement.setAttribute("role", "status");
            this.statusElement.setAttribute("aria-live", "polite");
            renderTemplate(template_default$2, {}, this.statusElement, { replace: true });
            this.textElement = getRequiredElement(this.statusElement, ".discogs-submitter__status__text");
            this.debugButton = getRequiredElement(this.statusElement, ".discogs-submitter__button.is-debug");
        }
        set(message, kind) {
            this.isReadyShown = false;
            this.textElement.innerHTML = message;
            this.statusElement.classList.remove("is-error", "is-success", "is-info", "is-warning");
            this.statusElement.classList.add(`is-${kind}`);
            this.debugButton.toggleAttribute("hidden", kind !== "error");
        }
        restoreReady() {
            if (!this.hasParsedData()) return;
            this.showReady();
        }
        showReady() {
            const title = this.emptyFieldCount ? `Parsed. Empty fields to check: ${this.emptyFieldCount}` : "Parsed. Ready to submit";
            this.set(`<div class="discogs-submitter__status__title">${title}</div>${this.getStoreWarning()}`, this.emptyFieldCount ? "warning" : "success");
            this.debugButton.removeAttribute("hidden");
            this.isReadyShown = true;
        }
        setEmptyFieldCount(count) {
            const isChanged = count !== this.emptyFieldCount;
            this.emptyFieldCount = count;
            if (isChanged && this.isReadyShown) this.showReady();
        }
        setDebugPayload(text) {
            this.statusElement.dataset.debugPayload = text;
        }
        clearDebugPayload() {
            delete this.statusElement.dataset.debugPayload;
        }
        getDebugPayload() {
            return this.statusElement.dataset.debugPayload ?? null;
        }
        setDebugFeedback(className, isActive) {
            this.debugButton.classList.toggle(className, isActive);
        }
        bindDebugCopy(handler) {
            bindActivation(this.debugButton, handler);
        }
        getStoreWarning() {
            if (this.getStore()?.id === "bandcamp") return "Be sure to check the metadata, as formatting can vary significantly between labels and artists.";
            return "The list of artists is presented in random order, separated by commas (`,`), and may not exactly match the list of authors from the official release source.";
        }
    };
    var template_default$1 = "<svg class=\"discogs-submitter__button is-icon is-large is-danger\" role=\"button\" tabindex=\"0\" title=\"Restore all original data\" aria-label=\"Restore all original data\" hidden><use href=\"#ds-icon-rotate-left\"></use></svg>\n<div class=\"discogs-submitter__button is-full is-large is-primary\" role=\"button\" tabindex=\"0\" aria-label=\"Submit release to Discogs\" hidden>Submit to Discogs</div>\n<div class=\"discogs-submitter__about\"></div>\n";
    var DISCOGS_URL = "https://www.discogs.com";
    var SENDING_LABEL = "Sending to Discogs...";
    var MIN_STEP_DURATION_MS = 5e3;
    var DISCOGS_POST_RETRIES = 0;
    var DISCOGS_POST_TIMEOUT_MS = 6e4;
    var SubmissionController = class {
        state;
        loader;
        status;
        onRestoreAll;
        isStatusVisible;
        submitButton;
        restoreAllButton;
        isSubmitting = false;
        submittedRelease = null;
        missedFailure = null;
        constructor(state, slot, loader, status, onRestoreAll, isStatusVisible) {
            this.state = state;
            this.loader = loader;
            this.status = status;
            this.onRestoreAll = onRestoreAll;
            this.isStatusVisible = isStatusVisible;
            renderTemplate(template_default$1, {}, slot, { replace: true });
            this.submitButton = getRequiredElement(slot, ".discogs-submitter__button.is-primary");
            this.restoreAllButton = getRequiredElement(slot, ".discogs-submitter__button.is-danger");
        }
        bindEvents() {
            bindActivation(this.submitButton, () => void this.submit());
            bindActivation(this.restoreAllButton, () => this.onRestoreAll());
        }
        setHidden(hidden) {
            for (const button of [this.submitButton, this.restoreAllButton]) button.toggleAttribute("hidden", hidden);
        }
        async submit() {
            if (!this.state.currentPayload) return;
            if (this.isSubmitting) {
                if (!this.isSubmittedReleaseShown()) this.status.set("The previous release is still being sent to Discogs. Please try again in a moment.", "warning");
                return;
            }
            this.isSubmitting = true;
            this.submittedRelease = this.state.originalData;
            this.loader.setActive(true, SENDING_LABEL);
            const coverUrl = this.state.editedData?.cover;
            const title = this.state.editedData?.title;
            const getReleaseLabel = () => this.isSubmittedReleaseShown() && this.isStatusVisible() ? "" : ` for "${escapeHtml(title)}"`;
            let coverUploadFailed = false;
            let releaseId = null;
            try {
                const formData = new FormData();
                formData.append("full_data", this.state.currentPayload.full_data);
                formData.append("sub_notes", this.state.currentPayload.sub_notes);
                const jsonData = await this.runStep(SENDING_LABEL, () => networkRequest({
                    method: "POST",
                    url: `${DISCOGS_URL}/submission/release/create`,
                    data: formData,
                    responseType: "json",
                    cookiePartition: void 0
                }, DISCOGS_POST_RETRIES, DISCOGS_POST_TIMEOUT_MS));
                if (!jsonData?.id) throw new Error("Response missing release ID");
                releaseId = jsonData.id;
                if (coverUrl && !isHttpUrl(coverUrl)) {
                    console.warn(`${LOG_PREFIX} Skipping cover upload: unsupported URL scheme:`, coverUrl);
                    coverUploadFailed = true;
                } else if (coverUrl) {try {
                    await this.runStep("Draft created. Uploading cover image...", async () => {
                        const coverBlob = await networkRequest({
                            url: coverUrl,
                            method: "GET",
                            responseType: "blob"
                        });
                        const imageFormData = new FormData();
                        imageFormData.append("image", coverBlob, "cover.jpg");
                        imageFormData.append("pos", "1");
                        await networkRequest({
                            method: "POST",
                            url: `${DISCOGS_URL}/release/${releaseId}/images/upload`,
                            data: imageFormData,
                            cookiePartition: void 0
                        }, DISCOGS_POST_RETRIES, DISCOGS_POST_TIMEOUT_MS);
                    });
                } catch (imageError) {
                    console.error(`${LOG_PREFIX} Cover upload failed:`, imageError);
                    coverUploadFailed = true;
                }}
                GM_openInTab(`${DISCOGS_URL}/release/edit/${releaseId}`, true);
                if (coverUploadFailed) this.reportFailure(`Draft created${getReleaseLabel()}, but cover upload failed!<br /><strong><em>Please review your draft before publishing on Discogs!</em></strong>`, "warning");
                else if (this.isSubmittedReleaseShown()) this.status.restoreReady();
            } catch (error) {
                let errorMessage = error.message || String(error);
                if (errorMessage.includes("404")) errorMessage = "This usually means you are not logged in or use Containers, Incognito, or strict tracking protection.";
                else if (!/HTTP Error: 4\d\d/.test(errorMessage)) errorMessage += ". The draft may still have been created: check your drafts on Discogs before submitting again.";
                this.reportFailure(`Failed to create Discogs draft${getReleaseLabel()}:<br />${escapeHtml(errorMessage)}`, "error");
            } finally {
                this.isSubmitting = false;
                if (this.isSubmittedReleaseShown()) this.loader.setActive(false);
            }
        }
        showMissedFailure() {
            if (this.missedFailure && this.isStatusVisible()) {
                this.status.set(this.missedFailure.message, this.missedFailure.kind);
                this.missedFailure = null;
            }
        }
        reportFailure(message, kind) {
            this.status.set(message, kind);
            if (!this.isStatusVisible()) {this.missedFailure = {
                message,
                kind
            };}
        }
        isSubmittedReleaseShown() {
            return this.state.originalData === this.submittedRelease;
        }
        async runStep(message, operation) {
            if (this.isSubmittedReleaseShown()) this.loader.setLabel(message);
            const startTime = Date.now();
            const result = await operation();
            const elapsed = Date.now() - startTime;
            if (elapsed < MIN_STEP_DURATION_MS) await new Promise((resolve) => setTimeout(resolve, MIN_STEP_DURATION_MS - elapsed));
            return result;
        }
    };
    var template_default = "<aside data-attr=\"id:scriptId|class:rootClasses|aria-label:scriptName\" role=\"dialog\" aria-modal=\"false\">\n  <div class=\"discogs-submitter__header\"></div>\n\n  <div class=\"discogs-submitter__content\"></div>\n\n  <div class=\"discogs-submitter__footer\">\n    <div class=\"discogs-submitter__status\"></div>\n\n    <div class=\"discogs-submitter__actions\"></div>\n  </div>\n\n  <div class=\"discogs-submitter__resize\" role=\"separator\" tabindex=\"0\" title=\"Drag to resize, double-click to reset\" aria-label=\"Resize the widget\"></div>\n\n  <div class=\"discogs-submitter__loader\" role=\"status\" aria-busy=\"true\" aria-label=\"Loading\"></div>\n</aside>\n";
    var MIN_OPAQUE_ALPHA = .9;
    var DARK_LUMINANCE_LIMIT = .179;
    var MIN_CONTAINER_WIDTH_RATIO = .9;
    var MIN_CONTAINER_HEIGHT_RATIO = .5;
    function detectPageTheme() {
        return getBackgroundTheme() ?? getDeclaredTheme();
    }
    function getDeclaredTheme() {
        const declarations = [getComputedStyle(document.documentElement).colorScheme, document.querySelector("meta[name=\"color-scheme\"]")?.content];
        for (const declaration of declarations) {
            const isLight = /\blight\b/i.test(declaration ?? "");
            const isDark = /\bdark\b/i.test(declaration ?? "");
            if (isLight !== isDark) return isDark ? "dark" : "light";
        }
        return null;
    }
    function getBackgroundTheme() {
        return getContainerTheme(document.body) ?? getColorTheme(document.body) ?? getColorTheme(document.documentElement);
    }
    function getContainerTheme(parent) {
        for (const child of parent.children) {
            const theme = isPageContainer(child, parent) ? getContainerTheme(child) ?? getColorTheme(child) : null;
            if (theme) return theme;
        }
        return null;
    }
    function isPageContainer(element, parent) {
        const { width, height } = element.getBoundingClientRect();
        const minHeight = Math.max(window.innerHeight, parent.scrollHeight * MIN_CONTAINER_HEIGHT_RATIO);
        if (width < window.innerWidth * MIN_CONTAINER_WIDTH_RATIO || height < minHeight) return false;
        const { position, visibility, opacity } = getComputedStyle(element);
        return position !== "fixed" && visibility !== "hidden" && opacity !== "0";
    }
    function getColorTheme(element) {
        const [red, green, blue, alpha] = parseColor(getComputedStyle(element).backgroundColor);
        if (alpha < MIN_OPAQUE_ALPHA) return null;
        return getLuminance(red, green, blue) < DARK_LUMINANCE_LIMIT ? "dark" : "light";
    }
    function parseColor(color) {
        const [red, green, blue, alpha = 1] = color.startsWith("rgb") ? (color.match(/[\d.]+/g) ?? []).map(Number) : [];
        if (blue !== void 0) {return [
            red,
            green,
            blue,
            alpha
        ];}
        const canvas = document.createElement("canvas");
        canvas.width = 1;
        canvas.height = 1;
        const context = canvas.getContext("2d");
        if (!context) {return [
            0,
            0,
            0,
            0
        ];}
        context.fillStyle = "transparent";
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [canvasRed, canvasGreen, canvasBlue, canvasAlpha] = context.getImageData(0, 0, 1, 1).data;
        return [
            canvasRed,
            canvasGreen,
            canvasBlue,
            canvasAlpha / 255
        ];
    }
    function getLuminance(...channels) {
        const [red, green, blue] = channels.map((channel) => {
            const share = channel / 255;
            return share <= .04045 ? share / 12.92 : ((share + .055) / 1.055) ** 2.4;
        });
        return .2126 * red + .7152 * green + .0722 * blue;
    }
    var THEME_CHOICES = [
        "light",
        "dark",
        "auto"
    ];
    var THEME_SETTING = "theme";
    var ThemeController = class {
        element;
        darkSystemQuery = window.matchMedia("(prefers-color-scheme: dark)");
        choice = loadSetting(THEME_SETTING, THEME_CHOICES, "auto");
        constructor(element) {
            this.element = element;
            this.refresh();
            this.darkSystemQuery.addEventListener("change", () => this.refresh());
        }
        getChoice() {
            return this.choice;
        }
        choose(choice) {
            this.choice = choice;
            saveSetting(THEME_SETTING, choice);
            this.refresh();
        }
        refresh() {
            this.element.classList.toggle("is-dark", this.getTheme() === "dark");
        }
        getTheme() {
            if (this.choice !== "auto") return this.choice;
            return detectPageTheme() ?? (this.darkSystemQuery.matches ? "dark" : "light");
        }
    };
    function createWidgetState() {
        return {
            currentDigitalStore: null,
            currentPayload: null,
            originalData: null,
            editedData: null,
            selectedFormat: null,
            selectedDescriptions: [],
            formatText: "",
            isFormatTextEdited: false
        };
    }
    var WIDGET_CSS = Object.values([
        styles_default$7,
        styles_default$6,
        styles_default$5,
        styles_default$4,
        styles_default$3,
        styles_default$2,
        styles_default$1,
        styles_default
    ]).join("\n");
    var WIDGET_STYLES_ID = `${USERSCRIPT.ID}-widget-styles`;
    var DOCK_SIDE_SETTING = "dock-side";
    var DEBUG_FEEDBACK_DURATION_MS = 2e3;
    var Widget = class {
        state = createWidgetState();
        hooks;
        element;
        theme;
        resize;
        loader;
        header;
        status;
        preview;
        submission;
        about;
        parseId = 0;
        isParsing = false;
        side = loadSetting(DOCK_SIDE_SETTING, [
            "left",
            "right",
            "bottom"
        ], "right");
        brokenThumb = null;
        constructor(hooks = {}) {
            this.hooks = hooks;
        }
        init() {
            injectStyle(WIDGET_STYLES_ID, WIDGET_CSS);
            this.buildPopup();
            this.composeControllers();
            this.bindEvents();
            this.hooks.onPositionChange?.(this.side);
        }
        mount() {
            if (this.element.isConnected) return;
            document.getElementById(USERSCRIPT.ID)?.remove();
            document.body.appendChild(this.element);
        }
        open(store) {
            this.state.currentDigitalStore = store;
            this.theme.refresh();
            this.element.classList.add("is-open");
            this.hooks.onOpen?.();
            this.startParsing();
        }
        reset() {
            this.element.classList.remove("is-open");
            this.parseId++;
            this.isParsing = false;
            Select.closeOpen();
            this.about.close();
            this.clearRelease();
            this.loader.setActive(false);
            this.preview.clear();
            this.status.set("Ready to parse...", "info");
            this.submission.setHidden(true);
            this.updateCover();
            this.hooks.onClose?.();
        }
        clearRelease() {
            this.state.currentPayload = null;
            this.state.originalData = null;
            this.state.editedData = null;
        }
        buildPopup() {
            const data = {
                scriptId: USERSCRIPT.ID,
                scriptName: USERSCRIPT.NAME,
                rootClasses: `${USERSCRIPT.ID} is-position-${this.side}${isWebarchive() ? " is-webarchive" : ""}`
            };
            const wrapper = document.createElement("div");
            renderTemplate(template_default, data, wrapper);
            this.element = wrapper.firstElementChild;
            this.mount();
        }
        getThumb() {
            const thumb = this.state.editedData?.thumb ?? null;
            return thumb === this.brokenThumb ? null : thumb;
        }
        updateCover() {
            const thumb = this.getThumb();
            const { style } = document.documentElement;
            if (isHttpUrl(thumb)) style.setProperty("--ds-thumb-url", `url('${thumb}')`);
            else style.removeProperty("--ds-thumb-url");
            this.header.updateCover();
        }
        composeControllers() {
            this.theme = new ThemeController(this.element);
            this.resize = new ResizeController(this.element, getRequiredElement(this.element, ".discogs-submitter__resize"), this.side);
            this.loader = new LoaderController(getRequiredElement(this.element, ".discogs-submitter__loader"), () => this.getThumb());
            this.header = new HeaderController(getRequiredElement(this.element, ".discogs-submitter__header"), {
                onClose: () => {
                    this.element.classList.remove("is-open");
                    this.hooks.onClose?.();
                },
                onPositionChange: (side) => this.setPosition(side),
                onThemeChange: (choice) => this.theme.choose(choice)
            }, () => this.getThumb(), this.side, this.theme.getChoice());
            this.status = new StatusController(getRequiredElement(this.element, ".discogs-submitter__status"), () => this.state.currentDigitalStore, () => Boolean(this.state.originalData));
            this.preview = new PreviewController(this.state, getRequiredElement(this.element, ".discogs-submitter__content"), { onRendered: (rawJson, emptyFieldCount) => {
                this.status.setDebugPayload(rawJson);
                this.status.setEmptyFieldCount(emptyFieldCount);
                this.updateCover();
                this.submission.setHidden(false);
            } });
            this.submission = new SubmissionController(this.state, getRequiredElement(this.element, ".discogs-submitter__actions"), this.loader, this.status, () => this.resetEditsToOriginal(), () => this.element.classList.contains("is-open") && !this.isParsing);
            this.about = new AboutController(getRequiredElement(this.element, ".discogs-submitter__about"));
        }
        primeFormatDefaults() {
            this.state.selectedFormat = this.state.currentDigitalStore?.supports.formats[0] || "WAV";
            this.state.selectedDescriptions = extractFormatFromTitle(this.state.originalData?.rawTitle || this.state.originalData?.title);
            this.state.formatText = getDefaultFormatText(this.state.selectedFormat, get24BitFormats(this.state.originalData, this.state.currentDigitalStore?.supports));
            this.state.isFormatTextEdited = false;
        }
        resetEditsToOriginal() {
            if (!this.state.originalData) return;
            this.state.editedData = cloneDeep(this.state.originalData);
            this.primeFormatDefaults();
            this.preview.render();
            this.status.showReady();
        }
        async startParsing() {
            const store = this.state.currentDigitalStore;
            if (!store) return;
            const parseId = ++this.parseId;
            this.isParsing = true;
            this.clearRelease();
            this.status.set("Parsing current release...", "info");
            this.loader.setActive(true);
            this.submission.setHidden(true);
            this.preview.clear();
            this.status.clearDebugPayload();
            try {
                await store.beforeParse?.();
                const data = removeRepeatedGuests(await store.parse());
                if (parseId !== this.parseId) return;
                if (data.tracks.length === 0) throw new Error("No release found on the page. Wait until it is loaded and try again.");
                data.country = DEFAULT_COUNTRY;
                const primaryArtistName = (data.artists?.[0]?.name || "").trim();
                if (isDistributor(data.label)) {
                    data.label = null;
                    data.number = null;
                }
                data.label = normalizeLabel(data.label, primaryArtistName);
                if (primaryArtistName && primaryArtistName !== "Various") {
                    for (const track of data.tracks) if (!track.artists?.length) track.artists = data.artists;
                }
                this.state.originalData = cloneDeep(data);
                this.state.editedData = cloneDeep(data);
                this.primeFormatDefaults();
                const initialPayload = mapToPayload(this.state.editedData, unsafeWindow.location.href, {
                    format: this.state.selectedFormat || "WAV",
                    descriptions: this.state.selectedDescriptions
                });
                if (!this.state.editedData.notes && initialPayload._previewObject.notes) {
                    this.state.editedData.notes = initialPayload._previewObject.notes;
                    this.state.originalData.notes = initialPayload._previewObject.notes;
                }
                if (!this.state.editedData.submissionNotes) {
                    this.state.editedData.submissionNotes = initialPayload._previewObject.submissionNotes;
                    this.state.originalData.submissionNotes = initialPayload._previewObject.submissionNotes;
                }
                this.preview.render();
                this.status.showReady();
            } catch (error) {
                if (parseId !== this.parseId) return;
                this.clearRelease();
                this.updateCover();
                const errorMessage = error.message || String(error);
                this.status.set(escapeHtml(errorMessage), "error");
                this.status.setDebugPayload(`URL: ${unsafeWindow.location.href}\nVersion: ${USERSCRIPT.VERSION}\nError Trace:\n${error.stack || error}`);
            } finally {
                if (parseId === this.parseId) {
                    this.isParsing = false;
                    this.loader.setActive(false);
                    if (this.state.originalData) this.submission.showMissedFailure();
                }
            }
        }
        bindEvents() {
            this.preview.bindEvents();
            this.submission.bindEvents();
            this.status.bindDebugCopy(() => void this.handleDebugCopy());
            this.element.addEventListener("error", (event) => {
                this.brokenThumb = event.target.getAttribute("src");
                this.updateCover();
            }, true);
        }
        setPosition(side) {
            this.side = side;
            saveSetting(DOCK_SIDE_SETTING, side);
            this.element.classList.toggle("is-position-left", side === "left");
            this.element.classList.toggle("is-position-right", side === "right");
            this.element.classList.toggle("is-position-bottom", side === "bottom");
            this.resize.setSide(side);
            this.hooks.onPositionChange?.(side);
        }
        async handleDebugCopy() {
            const textToCopy = this.status.getDebugPayload();
            if (!textToCopy) return;
            this.loader.setActive(true);
            const feedback = (className) => {
                this.status.setDebugFeedback(className, true);
                setTimeout(() => {
                    this.status.setDebugFeedback(className, false);
                    this.loader.setActive(false);
                }, DEBUG_FEEDBACK_DURATION_MS);
            };
            try {
                await GM_setClipboard(textToCopy, "text");
                feedback("is-success");
            } catch {
                feedback("is-error");
            }
        }
    };
    var MUTATION_DEBOUNCE_MS = 100;
    var POST_NAVIGATION_DELAYS_MS = [
        100,
        300,
        600,
        1e3
    ];
    function getPageUrl(url) {
        const { origin, pathname, hash } = new URL(url);
        return `${origin}${pathname}${hash.startsWith("#/") ? hash.split("?")[0] : ""}`;
    }
    var SpaObserver = class {
        currentUrl;
        debounceTimer = null;
        constructor() {
            this.currentUrl = getPageUrl(unsafeWindow.location.href);
        }
        start(handlers) {
            const checkUrl = () => this.handlePotentialUrlChange(handlers);
            const handleMutation = () => {
                checkUrl();
                if (this.debounceTimer) clearTimeout(this.debounceTimer);
                this.debounceTimer = setTimeout(handlers.onMutate, MUTATION_DEBOUNCE_MS);
            };
            new MutationObserver(handleMutation).observe(document.documentElement, {
                childList: true,
                subtree: true
            });
            unsafeWindow.navigation?.addEventListener("currententrychange", checkUrl);
            unsafeWindow.addEventListener("popstate", checkUrl);
        }
        handlePotentialUrlChange(handlers) {
            const newUrl = getPageUrl(unsafeWindow.location.href);
            if (newUrl === this.currentUrl) return;
            this.currentUrl = newUrl;
            handlers.onUrlChange();
            POST_NAVIGATION_DELAYS_MS.forEach((delay) => setTimeout(handlers.onMutate, delay));
        }
    };
    var GLOBAL_CSS = Object.values([
        ".discogs-submitter,.discogs-submitter__inject{text-shadow:none;text-transform:none;font-size:14px;font-weight:400;line-height:1.2;font-family:var(--ds-font-sans)!important;& *,& :after,& :before{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;box-sizing:border-box;text-rendering:optimizelegibility}& a{text-decoration:none}& em{font-style:oblique}& strong{font-weight:700}& [hidden]{display:none!important}}",
        ":root{--ds-font-sans:\"Helvetica Neue\", Helvetica, Arial, sans-serif;--ds-font-monospace:\"SFMono-Regular\", Menlo, Monaco, Consolas, \"Liberation Mono\", \"Courier New\", monospace;--ds-gap:20px;--ds-radius:12px;--ds-transition:all .3s ease;--ds-color-primary:19, 134, 99;--ds-color-success:40, 167, 69;--ds-color-error:220, 53, 69;--ds-color-warning:255, 193, 7;--ds-color-info:23, 162, 184;--ds-color-white:255, 255, 255;--ds-color-black:0, 0, 0;--ds-palette-secondary-color:var(--ds-color-black);--ds-palette-primary-color:var(--ds-color-white)}.discogs-submitter.is-dark{--ds-color-error:255, 120, 130;--ds-palette-secondary-color:236, 240, 238;--ds-palette-primary-color:27, 30, 29}",
        ".discogs-submitter__select,.discogs-submitter__textarea{z-index:1;transition:var(--ds-transition);border-radius:calc(var(--ds-radius) / 4);background:var(--ds-field-background);padding:calc(var(--ds-gap) / 6) calc(var(--ds-gap) / 4);min-width:24px;min-height:24px;color:rgba(var(--ds-palette-secondary-color), 1);font-size:inherit;border:1px solid #0000;font-family:inherit;line-height:normal;display:inline-block;position:relative;&:hover{border-color:rgba(var(--ds-palette-secondary-color), .35)}}.discogs-submitter__textarea{field-sizing:content;resize:none;white-space:pre-wrap;word-break:break-word;width:auto;max-width:100%;&:focus{z-index:2;outline:.1px solid rgba(var(--ds-palette-secondary-color), 1);border-color:rgba(var(--ds-palette-secondary-color), 1);background:rgba(var(--ds-palette-primary-color), 1);color:rgba(var(--ds-palette-secondary-color), 1)}&::placeholder{color:rgba(var(--ds-palette-secondary-color), var(--placeholder-opacity,.62))}}.discogs-submitter__select{--max-width:160px;vertical-align:middle;max-width:var(--max-width);user-select:none;&.is-open{z-index:2;border-color:rgba(var(--ds-palette-secondary-color), .62);background:rgba(var(--ds-palette-primary-color), 1);& .discogs-submitter__select__arrow{transform:rotate(180deg)}& .discogs-submitter__select__list{opacity:1;display:block;transform:translateY(4px);@starting-style{opacity:0;transform:translateY(0)}}}&.is-upward .discogs-submitter__select__list{top:auto;bottom:100%}&.is-upward.is-open .discogs-submitter__select__list{transform:translateY(-4px)}}.discogs-submitter__select__arrow{transition:var(--ds-transition);fill:currentColor;flex:none;width:.75em;height:.75em}.discogs-submitter__select__placeholder{transition:var(--ds-transition);text-overflow:ellipsis;white-space:nowrap;width:100%;overflow:hidden;&:not(.is-selected){color:rgba(var(--ds-palette-secondary-color), .62)}}.discogs-submitter__select__count{white-space:nowrap;font-size:9px;&:empty{display:none}}.discogs-submitter__select__label{align-items:center;gap:calc(var(--ds-gap) / 6);z-index:2;flex-wrap:nowrap;display:flex;position:relative}.discogs-submitter__select__list{z-index:1;-webkit-overflow-scrolling:touch;opacity:0;width:max-content;min-width:max(140px,100% + 2px);max-width:280px;max-height:240px;transition:opacity .15s ease, transform .15s ease, display .15s allow-discrete;box-shadow:0 6px 20px rgba(var(--ds-color-black), .2);border:1px solid rgba(var(--ds-palette-secondary-color), .18);border-radius:calc(var(--ds-radius) / 2);background:rgba(var(--ds-palette-primary-color), 1);scrollbar-color:rgba(var(--ds-palette-secondary-color), .35) transparent;scrollbar-width:thin;color:rgba(var(--ds-palette-secondary-color), 1);scroll-padding:3em 4px 4px;display:none;position:absolute;top:100%;left:-1px;overflow-y:auto;&:has(>.discogs-submitter__select__search){width:240px}}.discogs-submitter__select__options{padding:4px}.discogs-submitter__select__search{z-index:1;border:0;border-bottom:1px solid rgba(var(--ds-palette-secondary-color), .12);background:rgba(var(--ds-palette-primary-color), 1);width:100%;color:rgba(var(--ds-palette-secondary-color), 1);font-size:inherit;outline:none;padding:8px 12px;font-family:inherit;position:sticky;top:0;&::placeholder{color:rgba(var(--ds-palette-secondary-color), .6)}}.discogs-submitter__select__list__item{align-items:center;gap:calc(var(--ds-gap) / 4);cursor:pointer;border-radius:calc(var(--ds-radius) / 3);flex-wrap:nowrap;padding:4px 8px;display:flex;&:is(:hover,.is-active){background:rgba(var(--ds-palette-secondary-color), .08)}&.is-active{outline:1px solid rgba(var(--ds-palette-secondary-color), .62);outline-offset:-1px}&.is-selected{background:rgba(var(--ds-color-primary), .16);&:hover{background:rgba(var(--ds-color-primary), .26)}}& .discogs-submitter__checkbox{flex:none}}.discogs-submitter__select.is-icons{background:0 0;border:0;outline:none;min-width:0;max-width:none;padding:0;& .discogs-submitter__select__label{border-radius:100%}& .discogs-submitter__select__list{transform-origin:50% 16px;box-shadow:0 4px 16px rgba(var(--ds-color-black), .25);border-color:rgba(var(--ds-palette-secondary-color), .35);border-radius:17px;width:calc(100% + 2px);min-width:0;max-width:none;padding-top:32px;transition-duration:.3s;top:-1px;left:-1px;overflow:hidden;transform:scale(.9)}&.is-open .discogs-submitter__select__list{transform:none;@starting-style{transform:scale(.9)}}& .discogs-submitter__select__options{border-top:1px solid rgba(var(--ds-palette-secondary-color), .2);flex-direction:column;gap:2px;padding:2px;display:flex}& .discogs-submitter__select__list__item{transition:var(--ds-transition);border-radius:100%;justify-content:center;height:28px;padding:0;&.is-active{outline-color:rgba(var(--ds-palette-secondary-color), 1);background:0 0}&.is-selected{background:rgba(var(--ds-color-primary), 1);color:rgba(var(--ds-palette-primary-color), 1)}&:hover{background:rgba(var(--ds-palette-secondary-color), .6);color:rgba(var(--ds-palette-primary-color), 1)}}}.discogs-submitter__select__list__icon{fill:currentColor;flex:none;width:20px;height:20px}.discogs-submitter__checkbox{transition:var(--ds-transition);fill:currentColor;width:1.15em;height:1.15em}",
        ".discogs-submitter__button{--size:18px;transition:var(--ds-transition);cursor:pointer;border-radius:calc(var(--ds-radius) / 4);background:rgba(var(--ds-palette-secondary-color), .1);padding:calc(var(--ds-gap) / 4);height:var(--size);color:currentColor;user-select:none;text-align:center;justify-content:center;align-items:center;font-size:8px;font-weight:700;display:inline-flex;&.is-icon{fill:currentColor;width:var(--size);border-radius:100%;padding:0;&:hover{background:rgba(var(--ds-palette-secondary-color), 1);color:rgba(var(--ds-palette-primary-color), 1)}}&.is-full{width:100%;display:flex}&.is-large{--size:32px;font-size:16px;&:not(.is-icon){border-radius:calc(var(--ds-radius) / 2);padding:0 calc(var(--ds-gap) / 2)}}&.is-primary{background:rgba(var(--ds-color-primary), 1);color:rgba(var(--ds-color-white), 1);&:hover{outline:2px solid rgba(var(--ds-palette-secondary-color), 1);outline-offset:2px;background:rgba(var(--ds-palette-secondary-color), 1);color:rgba(var(--ds-palette-primary-color), 1)}}&.is-danger{background:rgba(var(--ds-palette-secondary-color), .08);&:hover{background:rgba(var(--ds-color-error), .15);color:rgba(var(--ds-color-error), 1)}}}"
    ]).join("\n");
    var GLOBAL_STYLES_ID = `${USERSCRIPT.ID}-styles`;
    var PROVIDER_STYLES_ID_PREFIX = `${USERSCRIPT.ID}-styles-`;
    function injectGlobalStyles() {
        injectStyle(GLOBAL_STYLES_ID, GLOBAL_CSS);
    }
    function injectProviderStyles(storeId, css) {
        const styleId = `${PROVIDER_STYLES_ID_PREFIX}${storeId}`;
        if (document.getElementById(styleId)) return;
        removeProviderStyles();
        if (css) injectStyle(styleId, css);
    }
    function removeProviderStyles() {
        document.querySelectorAll(`style[id^="${PROVIDER_STYLES_ID_PREFIX}"]`).forEach((element) => element.remove());
    }
    var ICON_REGISTRY = {
        "ds-icon-logo": "<svg height=\"488\" viewBox=\"0 0 488 488\" width=\"488\" xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><linearGradient id=\"ds-logo-disc\" x1=\"50%\" x2=\"50%\" y1=\"0%\" y2=\"100%\"><stop offset=\"0\" stop-color=\"#0b0b0b\"/><stop offset=\"1\" stop-color=\"#333\"/></linearGradient><linearGradient id=\"ds-logo-label\" x1=\"50%\" x2=\"50.022587%\" y1=\"50%\" y2=\"50.022724%\"><stop offset=\"0\" stop-color=\"#f20000\"/><stop offset=\"1\" stop-color=\"#d8d8d8\"/></linearGradient><g fill=\"none\" fill-rule=\"evenodd\"><circle cx=\"244\" cy=\"244\" fill=\"url(#ds-logo-disc)\" r=\"242\" stroke=\"#fff\" stroke-width=\"4\"/><circle cx=\"245.1\" cy=\"244.2\" fill=\"url(#ds-logo-label)\" r=\"104.8\" stroke=\"#292929\" stroke-width=\"12\"/><g fill=\"#000\" fill-rule=\"nonzero\"><g transform=\"translate(192.5 290)\"><path d=\"m1.675 2.86v7.14h1.47v-5.01h.02l1.75 5.01h1.21l1.75-5.06h.02v5.06h1.47v-7.14h-2.21l-1.58 4.91h-.02l-1.67-4.91z\"/><path d=\"m12.545 7.24.93-2.62h.02l.9 2.62zm.15-4.38-2.7 7.14h1.58l.56-1.59h2.67l.54 1.59h1.63l-2.67-7.14z\"/><path d=\"m17.595 2.86v7.14h1.57v-2.3l.9-.91 2.15 3.21h1.97l-3.06-4.32 2.79-2.82h-1.96l-2.79 2.96v-2.96z\"/><path d=\"m24.815 2.86v7.14h5.42v-1.32h-3.85v-1.75h3.46v-1.22h-3.46v-1.53h3.77v-1.32z\"/><path d=\"m35.645 8.68v-4.5h1.12c.3866667 0 .7116667.055.975.165s.475.26833333.635.475.275.455.345.745.105.615.105.975c0 .39333333-.05.72666667-.15 1s-.2333333.495-.4.665-.3566667.29166667-.57.365-.4333333.11-.66.11zm-1.57-5.82v7.14h3.08c.5466667 0 1.0216667-.09166667 1.425-.275s.74-.435 1.01-.755.4716667-.7.605-1.14.2-.92.2-1.44c0-.59333333-.0816667-1.11-.245-1.55s-.39-.80666667-.68-1.1-.6333333-.51333333-1.03-.66-.825-.22-1.285-.22z\"/><path d=\"m43.055 6.09v-2.01h1.72c.36 0 .63.07833333.81.235s.27.40833333.27.755c0 .36-.09.62-.27.78s-.45.24-.81.24zm-1.57-3.23v7.14h1.57v-2.79h1.57c.3933333 0 .6766667.08666667.85.26s.2866667.44666667.34.82c.04.28666667.07.58666667.09.9s.0733333.58333333.16.81h1.57c-.0733333-.1-.1283333-.22166667-.165-.365s-.0633333-.295-.08-.455-.0283333-.31666667-.035-.47-.0133333-.28666667-.02-.4c-.0133333-.18-.0383333-.36-.075-.54s-.095-.345-.175-.495-.1833333-.28-.31-.39-.2866667-.19166667-.48-.245v-.02c.4-.16.6883333-.39333333.865-.7s.265-.67.265-1.09c0-.27333333-.0483333-.52833333-.145-.765s-.2366667-.445-.42-.625-.4033333-.32166667-.66-.425-.545-.155-.865-.155z\"/><path d=\"m50.505 7.24.93-2.62h.02l.9 2.62zm.15-4.38-2.7 7.14h1.58l.56-1.59h2.67l.54 1.59h1.63l-2.67-7.14z\"/><path d=\"m55.555 2.86v7.14h1.57v-2.95h2.99v-1.22h-2.99v-1.65h3.45v-1.32z\"/><path d=\"m63.065 4.18v5.82h1.57v-5.82h2.14v-1.32h-5.85v1.32z\"/><path d=\"m75.535 9.19.16.81h1v-3.86h-3v1.17h1.58c-.0466667.5-.2116667.88166667-.495 1.145s-.685.395-1.205.395c-.3533333 0-.6533333-.06833333-.9-.205s-.4466667-.31833333-.6-.545-.265-.48166667-.335-.765-.105-.575-.105-.875c0-.31333333.035-.61666667.105-.91s.1816667-.555.335-.785.3533333-.41333333.6-.55.5466667-.205.9-.205c.38 0 .7033333.1.97.3s.4466667.5.54.9h1.5c-.04-.40666667-.15-.76666667-.33-1.08s-.4083333-.57666667-.685-.79-.5866667-.375-.93-.485-.6983333-.165-1.065-.165c-.5466667 0-1.0383333.09666667-1.475.29s-.805.46-1.105.8-.53.73833333-.69 1.195-.24.95166667-.24 1.485c0 .52.08 1.005.24 1.455s.39.84166667.69 1.175.6683333.595 1.105.785.9283333.285 1.475.285c.3466667 0 .69-.0716667 1.03-.215.34-.14333333.65-.395.93-.755z\"/><path d=\"m79.535 6.09v-2.01h1.72c.36 0 .63.07833333.81.235s.27.40833333.27.755c0 .36-.09.62-.27.78s-.45.24-.81.24zm-1.57-3.23v7.14h1.57v-2.79h1.57c.3933333 0 .6766667.08666667.85.26s.2866667.44666667.34.82c.04.28666667.07.58666667.09.9s.0733333.58333333.16.81h1.57c-.0733333-.1-.1283333-.22166667-.165-.365s-.0633333-.295-.08-.455-.0283333-.31666667-.035-.47-.0133333-.28666667-.02-.4c-.0133333-.18-.0383333-.36-.075-.54s-.095-.345-.175-.495-.1833333-.28-.31-.39-.2866667-.19166667-.48-.245v-.02c.4-.16.6883333-.39333333.865-.7s.265-.67.265-1.09c0-.27333333-.0483333-.52833333-.145-.765s-.2366667-.445-.42-.625-.4033333-.32166667-.66-.425-.545-.155-.865-.155z\"/><path d=\"m85.185 2.86v7.14h5.42v-1.32h-3.85v-1.75h3.46v-1.22h-3.46v-1.53h3.77v-1.32z\"/><path d=\"m93.465 7.24.93-2.62h.02l.9 2.62zm.15-4.38-2.7 7.14h1.58l.56-1.59h2.67l.54 1.59h1.63l-2.67-7.14z\"/><path d=\"m99.175 4.18v5.82h1.57v-5.82h2.14v-1.32h-5.85v1.32z\"/><path d=\"m24.585 19.24.93-2.62h.02l.9 2.62zm.15-4.38-2.7 7.14h1.58l.56-1.59h2.67l.54 1.59h1.63l-2.67-7.14z\"/><path d=\"m34.795 21.19.16.81h1v-3.86h-3v1.17h1.58c-.0466667.5-.2116667.8816667-.495 1.145s-.685.395-1.205.395c-.3533333 0-.6533333-.0683333-.9-.205s-.4466667-.3183333-.6-.545-.265-.4816667-.335-.765-.105-.575-.105-.875c0-.3133333.035-.6166667.105-.91s.1816667-.555.335-.785.3533333-.4133333.6-.55.5466667-.205.9-.205c.38 0 .7033333.1.97.3s.4466667.5.54.9h1.5c-.04-.4066667-.15-.7666667-.33-1.08s-.4083333-.5766667-.685-.79-.5866667-.375-.93-.485-.6983333-.165-1.065-.165c-.5466667 0-1.0383333.0966667-1.475.29s-.805.46-1.105.8-.53.7383333-.69 1.195-.24.9516667-.24 1.485c0 .52.08 1.005.24 1.455s.39.8416667.69 1.175.6683333.595 1.105.785.9283333.285 1.475.285c.3466667 0 .69-.0716667 1.03-.215s.65-.395.93-.755z\"/><path d=\"m39.025 19.24.93-2.62h.02l.9 2.62zm.15-4.38-2.7 7.14h1.58l.56-1.59h2.67l.54 1.59h1.63l-2.67-7.14z\"/><path d=\"m44.075 14.86v7.14h1.57v-7.14z\"/><path d=\"m47.025 14.86v7.14h1.47v-4.78h.02l2.97 4.78h1.57v-7.14h-1.47v4.79h-.02l-2.98-4.79z\"/><path d=\"m59.555 14.69h-1.19c-.22.32-.4116667.67-.575 1.05s-.3.7733333-.41 1.18-.1933333.815-.25 1.225-.085.8016667-.085 1.175c0 .7866667.115 1.56.345 2.32s.555 1.4833333.975 2.17h1.18c-.38-.7266667-.655-1.4733333-.825-2.24s-.255-1.55-.255-2.35c0-.7866667.0866667-1.5616667.26-2.325s.45-1.4983333.83-2.205z\"/><path d=\"m61.765 17.83v1c.1733333 0 .355.005.545.015s.365.0466667.525.11.2916667.165.395.305.155.3433333.155.61c0 .34-.11.6083333-.33.805s-.49.295-.81.295c-.2066667 0-.385-.0366667-.535-.11s-.275-.1716667-.375-.295-.1766667-.27-.23-.44-.0833333-.3483333-.09-.535h-1.35c-.0066667.4066667.0516667.7666667.175 1.08s.2983333.5783333.525.795.5016667.3816667.825.495.6816667.17 1.075.17c.34 0 .6666667-.05.98-.15s.59-.2466667.83-.44.4316667-.4333333.575-.72.215-.6133333.215-.98c0-.4-.11-.7433333-.33-1.03s-.5233333-.4733333-.91-.56v-.02c.3266667-.0933333.5716667-.27.735-.53s.245-.56.245-.9c0-.3133333-.07-.59-.21-.83s-.3216667-.4433333-.545-.61-.475-.2916667-.755-.375-.56-.125-.84-.125c-.36 0-.6866667.0583333-.98.175s-.545.2816667-.755.495-.3733333.4683333-.49.765-.1816667.625-.195.985h1.35c-.0066667-.36.0816667-.6583333.265-.895s.455-.355.815-.355c.26 0 .49.08.69.24s.3.39.3.69c0 .2-.0483333.36-.145.48s-.22.2116667-.37.275-.3116667.1016667-.485.115-.3366667.0133333-.49 0z\"/><path d=\"m67.225 18.46v-1.54h-1.57v1.54zm-1.57 2v1.54h1.57v-1.54z\"/><path d=\"m71.745 22v-7h-1.13c-.04.2666667-.1233333.49-.25.67s-.2816667.325-.465.435-.39.1866667-.62.23-.4683333.0616667-.715.055v1.07h1.76v4.54z\"/><path d=\"m75.105 16.9c0-.16.0283333-.3.085-.42s.135-.22.235-.3.215-.1416667.345-.185.265-.065.405-.065c.22 0 .3983333.0333333.535.1s.2433333.15.32.25.1283333.205.155.315.04.2116667.04.305c0 .3-.1.5283333-.3.685s-.45.235-.75.235c-.2866667 0-.5366667-.0783333-.75-.235s-.32-.385-.32-.685zm-1.29-.13c0 .3466667.0866667.65.26.91s.43.4366667.77.53v.02c-.42.1-.745.3-.975.6s-.345.6733333-.345 1.12c0 .38.075.7066667.225.98s.35.5.6.68.5333333.3116667.85.395.645.125.985.125c.3266667 0 .6466667-.045.96-.135s.5933333-.225.84-.405.445-.4066667.595-.68.225-.5966667.225-.97c0-.44-.1133333-.8116667-.34-1.115s-.55-.5016667-.97-.595v-.02c.34-.1133333.595-.3.765-.56s.255-.5633333.255-.91c0-.1733333-.04-.3683333-.12-.585s-.2116667-.42-.395-.61-.425-.3516667-.725-.485-.6666667-.2-1.1-.2c-.2866667 0-.57.04-.85.12s-.5316667.2-.755.36-.405.36-.545.6-.21.5166667-.21.83zm1.13 3.11c0-.36.12-.635.36-.825s.5333333-.285.88-.285c.1666667 0 .3216667.0266667.465.08s.27.13.38.23.1966667.2183333.26.355.095.2883333.095.455c0 .1733333-.03.3333333-.09.48s-.145.2716667-.255.375-.2366667.1833333-.38.24-.3016667.085-.475.085c-.1666667 0-.3266667-.0283333-.48-.085s-.285-.1366667-.395-.24-.1983333-.2283333-.265-.375-.1-.31-.1-.49z\"/><path d=\"m78.885 23.81h1.18c.22-.3133333.4133333-.66.58-1.04s.305-.7716667.415-1.175.1916667-.81.245-1.22.08-.8016667.08-1.175c0-.7866667-.115-1.5633333-.345-2.33s-.555-1.4933333-.975-2.18h-1.17c.3666667.7266667.6366667 1.4766667.81 2.25s.26 1.56.26 2.36c0 .7866667-.0883333 1.5583333-.265 2.315s-.4483333 1.4883333-.815 2.195z\"/></g><g transform=\"translate(158 266)\"><path d=\"m2.946 2.97h.54c-.008-.236-.053-.439-.135-.609s-.194-.311-.336-.423-.307-.194-.495-.246-.392-.078-.612-.078c-.196 0-.387.025-.573.075s-.352.126-.498.228-.263.232-.351.39-.132.345-.132.561c0 .196.039.359.117.489s.182.236.312.318.277.148.441.198.331.094.501.132.337.075.501.111.311.083.441.141.234.133.312.225.117.212.117.36c0 .156-.032.284-.096.384s-.148.179-.252.237-.221.099-.351.123-.259.036-.387.036c-.16 0-.316-.02-.468-.06s-.285-.102-.399-.186-.206-.191-.276-.321-.105-.285-.105-.465h-.54c0 .26.047.485.141.675s.222.346.384.468.35.213.564.273.441.09.681.09c.196 0 .393-.023.591-.069s.377-.12.537-.222.291-.234.393-.396.153-.357.153-.585c0-.212-.039-.388-.117-.528s-.182-.256-.312-.348-.277-.165-.441-.219-.331-.101-.501-.141-.337-.077-.501-.111-.311-.077-.441-.129-.234-.119-.312-.201-.117-.189-.117-.321c0-.14.027-.257.081-.351s.126-.169.216-.225.193-.096.309-.12.234-.036.354-.036c.296 0 .539.069.729.207s.301.361.333.669z\"/><path d=\"m4.38 1.716v4.284h.57v-4.284z\"/><path d=\"m6.48 5.52v-3.324h.96c.264 0 .486.037.666.111s.327.182.441.324.196.314.246.516.075.431.075.687c0 .264-.027.489-.081.675s-.123.341-.207.465-.179.222-.285.294-.213.127-.321.165-.21.062-.306.072-.176.015-.24.015zm-.57-3.804v4.284h1.47c.356 0 .664-.05.924-.15s.474-.245.642-.435.292-.424.372-.702.12-.597.12-.957c0-.688-.178-1.2-.534-1.536s-.864-.504-1.524-.504z\"/><path d=\"m10.134 1.716v4.284h2.976v-.48h-2.406v-1.482h2.226v-.48h-2.226v-1.362h2.388v-.48z\"/><path d=\"m16.206 4.23.726-1.998h.012l.714 1.998zm.426-2.514-1.668 4.284h.582l.48-1.29h1.812l.468 1.29h.63l-1.674-4.284z\"/></g><g transform=\"translate(291 266)\"><path d=\"m11.456 6v-4.254h-.39c-.028.16-.08.292-.156.396s-.169.186-.279.246-.233.101-.369.123-.276.033-.42.033v.408h1.104v3.048z\"/><path d=\"m12.92 3.252h.51c-.004-.128.009-.255.039-.381s.079-.239.147-.339.155-.181.261-.243.233-.093.381-.093c.112 0 .218.018.318.054s.187.088.261.156.133.149.177.243.066.199.066.315c0 .148-.023.278-.069.39s-.114.216-.204.312-.203.191-.339.285-.294.197-.474.309c-.148.088-.29.182-.426.282s-.258.216-.366.348-.197.287-.267.465-.115.393-.135.645h2.778v-.45h-2.184c.024-.132.075-.249.153-.351s.172-.197.282-.285.231-.171.363-.249.264-.157.396-.237c.132-.084.26-.172.384-.264s.234-.195.33-.309.173-.243.231-.387.087-.31.087-.498c0-.2-.035-.376-.105-.528s-.165-.279-.285-.381-.261-.18-.423-.234-.335-.081-.519-.081c-.224 0-.424.038-.6.114s-.323.181-.441.315-.205.293-.261.477-.078.384-.066.6z\"/><path d=\"m17.486 1.716v1.548h.408v-1.548zm-.84 0v1.548h.408v-1.548z\"/><path d=\"m21.254 3.768v-1.572h1.116c.324 0 .561.067.711.201s.225.329.225.585-.075.452-.225.588-.387.202-.711.198zm-.57-2.052v4.284h.57v-1.752h1.308c.432.004.759-.106.981-.33s.333-.536.333-.936-.111-.711-.333-.933-.549-.333-.981-.333z\"/><path d=\"m24.47 2.898v3.102h.51v-1.38c0-.2.02-.377.06-.531s.104-.285.192-.393.204-.19.348-.246.318-.084.522-.084v-.54c-.276-.008-.504.048-.684.168s-.332.306-.456.558h-.012v-.654z\"/><path d=\"m26.75 4.452c0-.188.025-.355.075-.501s.119-.269.207-.369.191-.176.309-.228.243-.078.375-.078.257.026.375.078.221.128.309.228.157.223.207.369.075.313.075.501-.025.355-.075.501-.119.268-.207.366-.191.173-.309.225-.243.078-.375.078-.257-.026-.375-.078-.221-.127-.309-.225-.157-.22-.207-.366-.075-.313-.075-.501zm-.54 0c0 .228.032.44.096.636s.16.367.288.513.286.26.474.342.404.123.648.123c.248 0 .465-.041.651-.123s.343-.196.471-.342.224-.317.288-.513.096-.408.096-.636-.032-.441-.096-.639-.16-.37-.288-.516-.285-.261-.471-.345-.403-.126-.651-.126c-.244 0-.46.042-.648.126s-.346.199-.474.345-.224.318-.288.516-.096.411-.096.639z\"/><path d=\"m29.822 2.898v3.102h.51v-1.932c0-.06.015-.135.045-.225s.078-.177.144-.261.152-.156.258-.216.233-.09.381-.09c.116 0 .211.017.285.051s.133.082.177.144.075.135.093.219.027.176.027.276v2.034h.51v-1.932c0-.24.072-.432.216-.576s.342-.216.594-.216c.124 0 .225.018.303.054s.139.085.183.147.074.135.09.219.024.174.024.27v2.034h.51v-2.274c0-.16-.025-.297-.075-.411s-.12-.207-.21-.279-.198-.125-.324-.159-.267-.051-.423-.051c-.204 0-.391.046-.561.138s-.307.222-.411.39c-.064-.192-.174-.328-.33-.408s-.33-.12-.522-.12c-.436 0-.77.176-1.002.528h-.012v-.456z\"/><path d=\"m35.312 4.452c0-.188.025-.355.075-.501s.119-.269.207-.369.191-.176.309-.228.243-.078.375-.078.257.026.375.078.221.128.309.228.157.223.207.369.075.313.075.501-.025.355-.075.501-.119.268-.207.366-.191.173-.309.225-.243.078-.375.078-.257-.026-.375-.078-.221-.127-.309-.225-.157-.22-.207-.366-.075-.313-.075-.501zm-.54 0c0 .228.032.44.096.636s.16.367.288.513.286.26.474.342.404.123.648.123c.248 0 .465-.041.651-.123s.343-.196.471-.342.224-.317.288-.513.096-.408.096-.636-.032-.441-.096-.639-.16-.37-.288-.516-.285-.261-.471-.345-.403-.126-.651-.126c-.244 0-.46.042-.648.126s-.346.199-.474.345-.224.318-.288.516-.096.411-.096.639z\"/><path d=\"m1.808 10.57v.432c.096-.012.198-.018.306-.018.128 0 .247.017.357.051s.205.086.285.156.144.156.192.258.072.219.072.351c0 .128-.025.243-.075.345s-.117.188-.201.258-.182.124-.294.162-.23.057-.354.057c-.292 0-.514-.087-.666-.261s-.232-.399-.24-.675h-.51c-.004.22.027.416.093.588s.161.317.285.435.274.207.45.267.372.09.588.09c.2 0 .389-.027.567-.081s.333-.135.465-.243.237-.243.315-.405.117-.349.117-.561c0-.256-.063-.478-.189-.666s-.319-.31-.579-.366v-.012c.168-.076.308-.188.42-.336s.168-.318.168-.51c0-.196-.033-.366-.099-.51s-.157-.262-.273-.354-.253-.161-.411-.207-.329-.069-.513-.069c-.212 0-.399.034-.561.102s-.297.162-.405.282-.191.264-.249.432-.091.354-.099.558h.51c0-.124.016-.242.048-.354s.081-.21.147-.294.15-.151.252-.201.221-.075.357-.075c.216 0 .396.057.54.171s.216.285.216.513c0 .112-.022.212-.066.3s-.103.161-.177.219-.16.102-.258.132-.201.045-.309.045h-.108c-.02 0-.04 0-.06 0-.016 0-.034-.002-.054-.006z\"/><path d=\"m5.144 10.57v.432c.096-.012.198-.018.306-.018.128 0 .247.017.357.051s.205.086.285.156.144.156.192.258.072.219.072.351c0 .128-.025.243-.075.345s-.117.188-.201.258-.182.124-.294.162-.23.057-.354.057c-.292 0-.514-.087-.666-.261s-.232-.399-.24-.675h-.51c-.004.22.027.416.093.588s.161.317.285.435.274.207.45.267.372.09.588.09c.2 0 .389-.027.567-.081s.333-.135.465-.243.237-.243.315-.405.117-.349.117-.561c0-.256-.063-.478-.189-.666s-.319-.31-.579-.366v-.012c.168-.076.308-.188.42-.336s.168-.318.168-.51c0-.196-.033-.366-.099-.51s-.157-.262-.273-.354-.253-.161-.411-.207-.329-.069-.513-.069c-.212 0-.399.034-.561.102s-.297.162-.405.282-.191.264-.249.432-.091.354-.099.558h.51c0-.124.016-.242.048-.354s.081-.21.147-.294.15-.151.252-.201.221-.075.357-.075c.216 0 .396.057.54.171s.216.285.216.513c0 .112-.022.212-.066.3s-.103.161-.177.219-.16.102-.258.132-.201.045-.309.045h-.108c-.02 0-.04 0-.06 0-.016 0-.034-.002-.054-.006z\"/><path d=\"m12.644 13v-4.254h-.39c-.028.16-.08.292-.156.396s-.169.186-.279.246-.233.101-.369.123-.276.033-.42.033v.408h1.104v3.048z\"/><path d=\"m15.512 8.614-1.77 4.482h.432l1.776-4.482z\"/><path d=\"m17.15 10.57v.432c.096-.012.198-.018.306-.018.128 0 .247.017.357.051s.205.086.285.156.144.156.192.258.072.219.072.351c0 .128-.025.243-.075.345s-.117.188-.201.258-.182.124-.294.162-.23.057-.354.057c-.292 0-.514-.087-.666-.261s-.232-.399-.24-.675h-.51c-.004.22.027.416.093.588s.161.317.285.435.274.207.45.267.372.09.588.09c.2 0 .389-.027.567-.081s.333-.135.465-.243.237-.243.315-.405.117-.349.117-.561c0-.256-.063-.478-.189-.666s-.319-.31-.579-.366v-.012c.168-.076.308-.188.42-.336s.168-.318.168-.51c0-.196-.033-.366-.099-.51s-.157-.262-.273-.354-.253-.161-.411-.207-.329-.069-.513-.069c-.212 0-.399.034-.561.102s-.297.162-.405.282-.191.264-.249.432-.091.354-.099.558h.51c0-.124.016-.242.048-.354s.081-.21.147-.294.15-.151.252-.201.221-.075.357-.075c.216 0 .396.057.54.171s.216.285.216.513c0 .112-.022.212-.066.3s-.103.161-.177.219-.16.102-.258.132-.201.045-.309.045h-.108c-.02 0-.04 0-.06 0-.016 0-.034-.002-.054-.006z\"/><path d=\"m21.314 8.716v4.284h.57v-1.83h1.392c.14 0 .252.021.336.063s.152.098.204.168.09.152.114.246.044.193.06.297c.02.104.032.21.036.318s.008.209.012.303.013.179.027.255.041.136.081.18h.636c-.06-.072-.105-.155-.135-.249s-.053-.193-.069-.297-.026-.21-.03-.318-.01-.214-.018-.318c-.012-.104-.029-.204-.051-.3s-.056-.183-.102-.261-.108-.145-.186-.201-.179-.096-.303-.12v-.012c.26-.072.449-.206.567-.402s.177-.424.177-.684c0-.348-.115-.622-.345-.822s-.549-.3-.957-.3zm1.758 1.974h-1.188v-1.494h1.416c.268 0 .462.068.582.204s.18.312.18.528c0 .156-.027.283-.081.381s-.126.176-.216.234-.195.097-.315.117-.246.03-.378.03z\"/><path d=\"m25.454 12.334v.666h.666v-.666z\"/><path d=\"m27.662 10.768v-1.572h1.116c.324 0 .561.067.711.201s.225.329.225.585-.075.452-.225.588-.387.202-.711.198zm-.57-2.052v4.284h.57v-1.752h1.308c.432.004.759-.106.981-.33s.333-.536.333-.936-.111-.711-.333-.933-.549-.333-.981-.333z\"/><path d=\"m29.936 12.334v.666h.666v-.666z\"/><path d=\"m31.586 8.716v4.284h.54v-3.564h.012l1.338 3.564h.486l1.338-3.564h.012v3.564h.54v-4.284h-.78l-1.356 3.6-1.35-3.6z\"/><path d=\"m36.83 12.334v.666h.666v-.666z\"/></g><g transform=\"translate(195.5 179)\"><path d=\"m9.10546875.15625h3.01562505c2.1510416 0 3.8307291.49479167 5.0390624 1.484375.8854167.72395833 1.5390626 1.44791667 1.9609376 2.171875h.7421874c.6354167 1.08333333.953125 2.01822917.953125 2.8046875v.109375c0 .015625-.0364583.06770833-.109375.15625l-.2656249-.046875h-.421875v.2578125c0 .07291667-.0364584.109375-.109375.109375h-.578125v.421875h.578125c.0729166.01041667.109375.046875.109375.109375v.1015625c0 .77083333-.2994792 1.77864583-.8984375 3.0234375-.0729167.0104167-.109375.046875-.109375.109375v.046875h1.0078125c.0677083.0104167.1015625.046875.1015625.109375-.1145834.0677083-.21875.1015625-.3125001.1015625h-.9062499l-.7890626.9609375h-1.0078125c-.5312499 0-.7968749.0859375-.7968749.2578125v.0546875h1.375c.0729166.0104167.109375.046875.109375.109375-.0572917 0-.2682292.1588542-.6328126.4765625-1.3333333.953125-2.6223958 1.4296875-3.8671875 1.4296875h-5.83593745v-1.90625c0-.0729167-.03385417-.109375-.1015625-.109375h-.109375c-.91666667 0-1.375-.0520833-1.375-.15625v-.0546875c.01041667-.0677083.046875-.1015625.109375-.1015625h1.375c.06770833 0 .1015625-.0364583.1015625-.109375v-.8515625c.234375 0 .58854167-.015625 1.0625-.046875v-.109375c-.47916667-.0364583-.81510417-.0546875-1.0078125-.0546875l-.0546875-.1015625v-3.125c0-.05208333-.05208333-.10677083-.15625-.1640625h-.4765625c-.06770833 0-.1015625-.03385417-.1015625-.1015625v-.2109375c0-.08333333.140625-.13802083.421875-.1640625l.1015625.0546875.375-.3203125c.45833333 0 .6875-.05208333.6875-.15625v-2.8046875c0-.08333333-.28385417-.15625-.8515625-.21875v-3.390625l.0546875-.1015625c.70833333-.03645833 1.23958333-.0546875 1.59375-.0546875zm2.17187505 2.96875v.578125c.0104166.07291667.0442708.109375.1015624.109375h.640625c.0677084.01041667.1015625.046875.1015625.109375v2.8046875c0 .02604167-.0520833.078125-.15625.15625l-.2656249-.046875h-.3203126l-.2109374.3671875h-.4765626c-.0677083.01041667-.1015624.046875-.1015624.109375v.3125h.578125c.03125 0 .0859374.0546875.1640624.1640625l-.0546874.265625v2.0625c0 .078125.0182291.1484375.0546874.2109375-.0364583.0625-.0546874.1328125-.0546874.2109375v.2109375l.0546874.265625h.6328125c.0781251 0 .1484375.0182292.2109375.0546875.0625001-.0364583.1328125-.0546875.2109376-.0546875l.0546874.109375-.2109374.1015625c-.0729167 0-.1093751-.015625-.1093751-.046875l-.3671874.046875h-.4218751l-.0546874.265625v.109375c.0104166.0729167.0442708.109375.1015624.109375h1.1171876c.34375 0 .9088541-.1614583 1.6953125-.484375.5312499-.03125.9192708-.046875 1.1640624-.046875l.0546875-.109375c-.3541666-.0364583-.6197916-.0546875-.796875-.0546875h-.1015624v-.1015625c.6510416-.4739583 1.1276041-1.1640625 1.4296875-2.0703125l.2656249-1.109375-.1640624-.109375h-.4765626c-.0677083 0-.1015624-.03385417-.1015624-.1015625v-.2109375c0-.05208333.0520833-.10677083.15625-.1640625.0364583 0 .0546874.01822917.0546874.0546875.328125 0 .5390626-.10677083.6328126-.3203125h.3203124l.3671876-.046875v-.109375c-.1302084-1.04166667-.640625-1.99479167-1.53125-2.859375-.7760417-.0625-1.2552084-.1875-1.4375-.375-.5677084-.31770833-1.0442709-.4765625-1.4296876-.4765625h-1.21875c-.0677083.01041667-.1015624.046875-.1015624.109375zm-4.07812505.6875h.1015625c.07291667.01041667.109375.046875.109375.109375v.1015625c0 .0625-.08854167.11458333-.265625.15625l-.0546875-.1015625v-.15625c.01041667-.07291667.046875-.109375.109375-.109375zm7.52343745 3.0703125h.578125c.0729167.01041667.109375.046875.109375.109375v.0546875c0 .06770833-.0364583.1015625-.109375.1015625h-.4765624c-.0677084 0-.1015626-.03385417-.1015626-.1015625zm-8.48437495.265625h.109375c.07291667.01041667.109375.046875.109375.109375v.265625c0 .06770833-.03645833.1015625-.109375.1015625h-.2109375v-.3671875c.01041667-.07291667.04427083-.109375.1015625-.109375z\"/><path d=\"m21.3554688.1796875h3.6484374c.0729167 0 .1276042.19270833.1640626.578125h.578125c.0729166.015625.109375.05208333.109375.109375l-.1640625.109375c-.1197917-.03645833-.1901042-.0546875-.2109375-.0546875-.0625.03645833-.1328126.0546875-.2109376.0546875v-.0546875c-.0677083.03645833-.1197916.0546875-.15625.0546875v6.2421875c0 .08333333.140625.13541667.421875.15625.0625-.03645833.1328126-.0546875.2109376-.0546875 0 .015625.0364583.06770833.109375.15625v.1640625c0 .046875-.0546875.09895833-.1640625.15625h-.3125001c-.109375 0-.1640624-.01822917-.1640624-.0546875l-.2578126.0546875h-.53125c-.0729166.01041667-.109375.046875-.109375.109375v.2109375c.0104167.06770833.046875.1015625.109375.1015625h1.109375v3.703125c0 .078125.0182292.1484375.0546876.2109375-.0572917.1770833-.1640625.265625-.3203126.265625 0-.0364583-.0182291-.0546875-.0546874-.0546875l-.046875.109375v1.53125c.0104166.0729167.0442708.109375.1015624.109375.0625-.0364583.1328126-.0546875.2109376-.0546875.0729166.1302083.109375.2708333.109375.421875l-.109375.0546875h-2.328125c-.296875 0-.7708334-.0182292-1.421875-.0546875v-.3125l-.375-.2109375c0-.0364583-.0182292-.0546875-.0546876-.0546875l.0546876-.375v-.3125c0-.0833333-.0182292-.1536458-.0546876-.2109375.0364584-.0625.0546876-.1328125.0546876-.2109375v-.265625c0-.0677083-.1588542-.15625-.4765626-.265625-.0364583-.0677083-.0546874-.1197917-.0546874-.15625.0572916-.1458333.1119791-.21875.1640624-.21875h.2109376c.0625 0 .1145833.1588542.15625.4765625h.265625c.0729166 0 .109375-.0338542.109375-.1015625v-3.9140625c0-.07291667-.0364584-.109375-.109375-.109375-.6197917-.03645833-.9895834-.0546875-1.109375-.0546875l-.0546876-.1015625v-.15625c0-.05208333.0520834-.10677083.15625-.1640625.0364584 0 .0546876.01822917.0546876.0546875l.109375-.0546875h1.109375c.0677083 0 .1015624-.03385417.1015624-.1015625v-.1640625l-.1015624-.15625-.375.0546875h-.1015626c-.0520833 0-.1041666-.05208333-.15625-.15625v-6.140625l.046875-.1015625c-.0520833-.03645833-.15625-.0546875-.3125-.0546875v-.109375h.265625v-.5234375c.0104167-.07291667.0442709-.109375.1015626-.109375zm.265625.6875c.0104166.07291667.046875.109375.109375.109375h.1015624c.0729167 0 .109375-.03645833.109375-.109375s-.0364583-.109375-.109375-.109375h-.1015624c-.0729167.015625-.109375.05208333-.109375.109375z\"/><path d=\"m31.3085937.1328125c.0572917.03645833.125.0546875.2031251.0546875h.1562499c.7500001 0 1.2473959.0859375 1.4921876.2578125h.3046875c.1041666 0 .5494791.16927083 1.3359374.5078125h.515625c.0520834 0 .1041667.05208333.15625.15625-.0364583.03645833-.1744791.0546875-.4140624.0546875.6197916.546875.9296875.85416667.9296875.921875v.0546875c-.0156251.05729167-.6692709.69010417-1.9609375 1.8984375h-.71875c-.6979167-.671875-1.2291667-1.03125-1.59375-1.078125h-.0468751c-.6874999 0-1.0312499.13802083-1.0312499.4140625-.1458334 0-.2317709.23958333-.2578126.71875l.0546876.2578125h.4609374c.1145834 0 .2682292.0859375.4609376.2578125.2395833.046875.359375.11458333.359375.203125l-.0468751.1015625.1015625.0546875h1.234375v.15625h-1.0312499v.046875c.0104166.09375.3697916.265625 1.0781249.515625 1.359375.40104167 2.4401042.95052083 3.2421876 1.6484375 0 .04166667.171875.24739583.515625.6171875-.4114584.03125-.6171876.08072917-.6171876.1484375.078125 0 .1302084.0859375.1562501.2578125h.6171875c.09375 0 .1953124.20572917.3046874.6171875l-.1015624.0546875h-.515625c-.0677084.01041667-.1015626.04427083-.1015626.1015625h.671875c.046875 0 .0963542.05208333.1484376.15625v.1015625c0 .06770833-.0338542.1015625-.1015626.1015625h-.515625v.0546875c0 .17708333.0182292.46875.0546876.875 0 .5677083-.2057292 1.2369792-.6171876 2.0078125-.0677083.0104167-.1015624.0442708-.1015624.1015625v.1015625h.71875c.0677083.0104167.1015624.0442708.1015624.1015625-.0416666 0-.2630208.2239583-.6640624.671875-.8958334.6822917-2.1145834 1.0234375-3.65625 1.0234375h-.046875c-1.8906251 0-3.4348959-.5833333-4.6328126-1.75-.890625-.0572917-1.3359374-.2447917-1.3359374-.5625-.328125-.296875-.5-.5703125-.515625-.8203125.5104166-.3385417.9036458-.578125 1.1796874-.71875l.2109376.046875c.0989583-.0260417.5963541-.3177083 1.4921874-.875h.6171876c.0572916 0 .2447916.2578125.5625.7734375v.1015625h-.15625v.1015625c.5833333.515625 1.1666666.7734375 1.75.7734375.890625-.1458333 1.3359374-.5755208 1.3359374-1.2890625 0-.109375-.0859374-.34895833-.2578124-.71875h.515625v-.046875c-.0885417-.171875-.2239584-.2578125-.40625-.2578125h-.515625c-.1458334 0-.3359376-.01822917-.5703126-.0546875l-.1015624.0546875c-.0677084-.03645833-.1197917-.0546875-.15625-.0546875v-.1015625h.0546875c.0937499 0 .4374999-.01822917 1.0312499-.0546875v-.1015625l-1.4453125-.4609375c-.1041666 0-.2239583-.01822917-.359375-.0546875-.0572916.03645833-.125.0546875-.2031249.0546875-.2187501-.10416667-.5286459-.20833333-.9296876-.3125v-.1015625h.3671876v-.1015625c-1.0625-.39583333-1.7838542-.92708333-2.1640626-1.59375-.2604166-.35416667-.4140624-.74739583-.4609374-1.1796875l.1015624-.0546875h.2031251c.0364583 0 .0546875.01822917.0546875.0546875.0520833-.03645833.1536458-.0546875.3046875-.0546875v-.1015625h-.6640625v-.1015625c.171875 0 .2578124-.03385417.2578124-.1015625l-.359375-.2109375c-.0520833-.13541667-.1041666-.203125-.15625-.203125h-.5703124v-.4140625c0-1.07291667.4973958-2.015625 1.4921875-2.828125h.1562499c.0364584 0 .0546876.01822917.0546876.0546875l.1015624-.0546875.1015626.0546875c.2083333-.03645833.3124999-.08854167.3124999-.15625l-.109375-.0546875h-.3046875v-.046875c.4427084-.25520833.6640625-.40885417.6640625-.4609375 0-.09895833.4114584-.18489583 1.2343751-.2578125h.7734374c.0781251 0 .1484375-.01822917.2109375-.0546875zm-2.9843749 4.8359375v.1015625h.046875v-.1015625zm.1484374 0v.1015625h.15625c0-.06770833-.0338541-.1015625-.1015624-.1015625zm-2.2578124 0h.1015624v.1015625h-.1015624zm.2578124 0h.1484376v.1015625h-.1484376zm3.9609376 4.0625h.5078124v.15625l-.359375-.0546875h-.1484374zm-1.546875.921875v.109375h.0546874v-.109375z\"/><path d=\"m42.4726562.15625c.0364584 0 .0546876.01822917.0546876.0546875l.203125-.0546875c1.65625 0 3.0703124.39583333 4.2421875 1.1875 1.2395833 0 1.8593749.13802083 1.8593749.4140625.7760417.625 1.3776042 1.296875 1.8046876 2.015625v.3125l-1.9140626.9765625c-.3541666.20833333-.6119791.3125-.7734374.3125h-.515625c-.7760417-1.08333333-1.4817709-1.703125-2.1171875-1.859375-.2083334-.09895833-.5364584-.21875-.984375-.359375-.6093751 0-1.3151042.20572917-2.1171875.6171875v.0546875c.3802083 0 .5703124.03385417.5703124.1015625-.9322916.83854167-1.3984374 1.4921875-1.3984374 1.9609375-.1093751.13020833-.2109376.47395833-.3046876 1.03125h-1.0390624c-.0677084.01041667-.1015626.046875-.1015626.109375 0 .046875.0520834.09635417.1562501.1484375h.8749999c.0520834 0 .1380209.43229167.2578126 1.296875.1770833.69791667.5390624 1.31770833 1.0859375 1.859375l-.1015625.046875h-.5703126v.109375c.4583334.4479167 1.2161459.7916667 2.2734375 1.03125.3906251 0 .9609375-.15625 1.7109376-.46875.6927083 0 1.2265625-.2239583 1.6015625-.671875h.046875v-.1015625h-.515625v-.046875c.1302083-.234375.3541666-.54427083.671875-.9296875h.6171874c.0729167 0 .6770834.30989583 1.8125001.9296875.7239583 0 1.2239583.1536458 1.4999999.4609375v.0546875c-.140625.1510417-.2109375.2369792-.2109375.2578125l-.3593749-.0546875c-.2239584 0-.5338542.34375-.9296875 1.03125-.1510417.0729167-.4270834.109375-.8281251.109375h-.1015624c-.0520834 0-.1041667.0494792-.15625.1484375h.671875v.15625c-1.0989584 1.0208333-2.0286459 1.5911458-2.7890626 1.7109375-.546875.2708333-1.1666666.40625-1.859375.40625h-1.0859374c-1.8802084 0-3.5520834-.6692708-5.015625-2.0078125-.1458334-.1770833-.4036459-.265625-.7734376-.265625-.1197916.0364583-.1874999.0546875-.203125.0546875-.140625-.0520833-.2109374-.1041667-.2109374-.15625.0104166-.0677083.046875-.1015625.109375-.1015625.0364583 0 .0859374.0182292.1484375.0546875l.3125-.0546875h.1015625v-.0546875c-.6197917-.8489583-.9296876-1.3645833-.9296876-1.546875v-.0546875h.5156251l.2578124-.046875c-.4010416-.91666667-.6249999-1.84635417-.6718749-2.7890625h-.6640626v-.15625h.5625c.0677084 0 .1015626-.03385417.1015626-.1015625 0-.07291667-.0338542-.109375-.1015626-.109375h-.9296874c-.0677084 0-.1015626-.03385417-.1015626-.1015625v-.15625c.15625 0 .2604167-.015625.3125-.046875l.1015626.046875c.515625 0 .7734374-.06770833.7734374-.203125.0677084-.97395833.3437501-1.88802083.828125-2.7421875v-.046875c0-.06770833-.0338541-.1015625-.1015624-.1015625h-.515625l-.109375-.0546875c.6197916-1.09375 1.3255208-1.8515625 2.1171874-2.2734375 0-.06770833-.0338541-.1015625-.1015624-.1015625h-1.03125v-.0546875c.4010416-.359375 1.1249999-.6875 2.171875-.984375.5572916-.09895833 1.0572916-.1484375 1.5-.1484375h.1015624c.0781251 0 .1458334-.01822917.203125-.0546875zm-3.359375 7.234375v.15625h.15625c.0677084 0 .1015626-.03645833.1015626-.109375l-.1015626-.046875zm5.4765626 2.890625h.46875c.0677083.0104167.1015624.0442708.1015624.1015625-.4322916.3802083-.7421874.5703125-.9296874.5703125h-.4140626v-.1015625c.1302084 0 .3880209-.1901042.7734376-.5703125z\"/><path d=\"m59.0820313.1796875c1.2135416 0 2.2395833.2578125 3.078125.7734375-.0625001.03125-.1302084.046875-.2031251.046875v.1015625c.1250001 0 .6015626.32552083 1.4296876.9765625.203125 0 .4088541.06770833.6171875.203125h.5703125l.25.0546875v.0546875c0 .06770833-.0338542.1015625-.1015625.1015625h-.2578125c-.03125 0-.046875-.01822917-.046875-.0546875-.0572917.03645833-.1432292.0546875-.2578126.0546875v.046875c.7760417.86458333 1.3567709 2.02864583 1.7421876 3.4921875l-.1484376.1015625h-1.234375v.0546875c.5052084 0 .796875.015625.875.046875.0572917-.03125.1432292-.046875.2578126-.046875h.1015624c.1354167 0 .203125.32552083.203125.9765625.0104167.06770833.0442709.1015625.1015626.1015625h.515625c.03125 0 .046875.015625.046875.046875l.109375-.046875h.046875c.2083333.02083333.3125.0703125.3125.1484375 0 1.140625-.3255209 2.2890625-.9765626 3.4453125l-.1015624.046875h-.9765626l-.2109374.15625h-.5078126c-.0677083.0104167-.1015624.0442708-.1015624.1015625.375 0 .5625.0182292.5625.0546875-.796875 1.3125-2.0286459 2.2864583-3.6953125 2.921875-.8125001.2083333-1.5494792.3125-2.2109375.3125h-.5625001c-.4010416 0-.6744791-.0364583-.8203125-.109375-.0677083.0364583-.1197916.0546875-.15625.0546875-1.5052083-.2552083-2.6848958-.7526042-3.5390625-1.4921875-.6614583-.5572917-1.1927083-1.1197917-1.5937499-1.6875-.0572917-.0364583-.125-.0546875-.203125-.0546875h-.4609376v-.1015625h.5078126c0-.1041667.0364583-.15625.109375-.15625h.6640624l.2578126-.046875c-.53125-1.01041667-.8229167-1.93489583-.875-2.7734375v-.15625l.0546874-.1015625c.03125 0 .046875.01822917.046875.0546875.515625-.03645833.8932292-.0546875 1.1328126-.0546875h.765625v-.0546875c0-.06770833-.0338542-.1015625-.1015626-.1015625h-1.84375c-.0416666 0-.1276041-.11979167-.2578124-.359375h-.875c-.0677084 0-.1015626-.03385417-.1015626-.1015625s.1380209-.11979167.4140626-.15625v-.203125c-.0364584 0-.0885417-.015625-.15625-.046875-.0677084.03125-.1197917.046875-.15625.046875-.03125-.06770833-.046875-.11979167-.046875-.15625.0989583-1.1875.5416666-2.3828125 1.328125-3.5859375.3020833-.41145833.578125-.6171875.8281249-.6171875.4427084 0 .6640625-.05208333.6640625-.15625-.1145833-.06770833-.2161458-.1015625-.3046875-.1015625h-.0546875l-.2578124.046875-.0468751-.1015625.0468751-.1015625c-.1354167 0-.203125-.03385417-.203125-.1015625.2552083-.22395833.7343749-.54947917 1.4374999-.9765625h.5625001c.9166666-.546875 2.2526041-.8203125 4.0078125-.8203125zm-4.2656251 6.4140625v.1015625l.3125.2109375v.1015625c0 .06770833-.0364583.1015625-.109375.1015625h-.25v.15625h.9218751c.0572916 0 .1093749.11979167.1562499.359375.734375.03125 1.28125.046875 1.640625.046875h.40625v.1015625c0 .07291667-.0338541.109375-.1015624.109375-.0625-.03645833-.1119792-.0546875-.1484376-.0546875-.0364583 0-.0546874.01822917-.0546874.0546875l-.2578126-.0546875c-.125 0-.6041666.01822917-1.4375.0546875v.25c.1666667.83854167.59375 1.59375 1.28125 2.265625.3802084.2604167.5703126.4140625.5703126.4609375l-.1015626.046875h-.71875l.046875.1015625v.0546875h-.3046874v.1015625h.6171874c.609375.171875 1.0182292.2578125 1.2265626.2578125.1979166 0 .5234374-.0520833.9765624-.15625 0-.0677083-.0338541-.1015625-.1015624-.1015625h-.2578126v-.1015625h.5625c.0364584 0 .2760417-.0520833.71875-.15625h.515625c.078125 0 .1458334-.015625.203125-.046875.0677084.03125.1197917.046875.15625.046875.671875-.2864583 1.2708334-.91927083 1.7968751-1.8984375.2031249-.6875.3046875-1.08072917.3046875-1.1796875v-.4140625c0-.05729167-.1692709-.10677083-.5078126-.1484375l-.1015624.046875h-.359375c-.140625 0-.2109376-.34114583-.2109376-1.0234375l-.25-.0546875h-1.75v-.1015625c.515625-.03125.8932292-.046875 1.1328126-.046875h.765625v-.0546875c-.3229167-.91145833-.8359376-1.61197917-1.5390626-2.1015625-.7760416-.47916667-1.4088541-.71875-1.8984374-.71875-1.4322917 0-2.5963542.734375-3.4921876 2.203125-.2395833.60416667-.359375.99739583-.359375 1.1796875zm-3.5390624 1.078125h.5625c.0677083.01041667.1015624.04427083.1015624.1015625l-.1015624.0546875h-.5625zm12.625.2109375-.046875.1015625v.046875h.046875c0-.06770833.0338541-.1015625.1015624-.1015625v-.046875zm-6.3125.765625h.0546874c.0677084.01041667.1015626.04427083.1015626.1015625v.15625c0 .06770833-.0338542.1015625-.1015626.1015625h-.0546874c-.0677084 0-.1015626-.03385417-.1015626-.1015625v-.15625c.0104167-.06770833.0442709-.1015625.1015626-.1015625zm-6.0078126.5625h.3125l.046875.2578125-.1484374.1015625h-.15625c-.0677084 0-.1197917-.1015625-.15625-.3046875z\"/><path d=\"m74.9414062.1953125c1.21875 0 2.3463542.29166667 3.3828126.875v.046875c-.1822917 0-.3359376.01822917-.4609375.0546875v.046875c.7708333.36458333 1.5729166 1.1171875 2.4062499 2.2578125.3333334 0 .5390626.1015625.6171876.3046875 0 .046875-.1015626.09895833-.3046875.15625 0 .15625-.5651042.48177083-1.6953125.9765625-.5104167.33854167-.8697917.5078125-1.078125.5078125h-.40625l-.9765626-1.171875c-.25-.13020833-.3854166-.234375-.40625-.3125v-.046875h.203125v-.109375c-.046875 0-.2682291-.1015625-.6640624-.3046875h-.2109376c-.3177083 0-.5729166-.06770833-.765625-.203125h-.8203124c-.078125 0-.1458334.015625-.203125.046875l-.1015626-.046875c-1.1822916.36979167-1.953125.84895833-2.3124999 1.4375-.0833334.09895833-.3046875.16666667-.6640625.203125v.046875c.0104166.07291667.0442708.109375.1015624.109375.0677084 0 .1015626-.01822917.1015626-.0546875l.515625.0546875h.921875v.046875c0 .06770833-.0338542.1015625-.1015626.1015625h-1.234375c-.203125.13541667-.4062499.71614583-.609375 1.7421875v.4140625c0 .41666667.1015626.96354167.3046876 1.640625l-.1015625.046875h-.5156251l-.3046874.0546875c-.0677084-.03645833-.1197917-.0546875-.15625-.0546875l-.1015626.0546875c-.0677083-.03645833-.1197916-.0546875-.15625-.0546875v.0546875c.2291667.65104167.6901042 1.1979167 1.3828126 1.640625.3385416.2395833.578125.359375.71875.359375h1.28125c.8020833.2395833 1.3854166.359375 1.75.359375.7083333-.2395833 1.1510416-.359375 1.328125-.359375.0677083.0364583.1197916.0546875.15625.0546875.7760416-.5208333 1.1848958-.8463542 1.2265624-.9765625.1979167-.140625.4713542-.5.8203126-1.078125v-.0546875h-4.1015626c-.0677083 0-.1015624-.03385417-.1015624-.1015625v-1.4296875c.171875-.10416667.2578124-.19010417.2578124-.2578125l-.046875-.1015625c.03125-.0625.046875-.1328125.046875-.2109375-.171875-.04166667-.2578124-.09114583-.2578124-.1484375.0677083-.08854167.1015624-.140625.1015624-.15625.0729167 0 .109375.01822917.109375.0546875.4010417-.03645833.6901042-.0546875.8671876-.0546875h5.3359374c.0729167 0 .140625.01822917.203125.0546875.0572917-.03645833.1250001-.0546875.203125-.0546875h.921875l.3125.359375v.3046875c-.171875.09375-.2760416.31770833-.3125.671875-.03125.5-.046875.84114583-.046875 1.0234375.171875 0 .2578126.03385417.2578126.1015625v.0546875c-.390625 1.3333333-.734375 2-1.03125 2-.0572917-.0364583-.125-.0546875-.203125-.0546875-.8020834 1.4479167-2.2369792 2.5078125-4.3046876 3.1796875-.578125.1041667-1.0052083.15625-1.28125.15625h-.9765624c-2.625 0-4.6927084-1.1119792-6.203125-3.3359375h-1.3828126c-.171875-.09375-.4635416-.6744792-.875-1.7421875v-.3125h1.3828126l-.203125-1.640625v-.25c.1510416-1.30208333.2864583-1.953125.40625-1.953125.6614583-.03125 1.0911458-.046875 1.2890624-.046875v-.1015625h-.0546874c-.359375 0-.90625-.01822917-1.640625-.0546875 0-.05208333.171875-.11979167.515625-.203125.6614583-1.66145833 1.6848958-2.875 3.0703124-3.640625.5416667 0 1.0052084-.11979167 1.390625-.359375.9166667-.41145833 2.078125-.6171875 3.484375-.6171875zm-8.875 4.6640625h.15625v.15625c-.1197916.03645833-.1875.0546875-.203125.0546875l-.0546874-.109375c.0104166-.06770833.0442708-.1015625.1015624-.1015625zm6.7734376 1.796875c.3385416.02604167.5078124.078125.5078124.15625 0 .06770833-.0338541.1015625-.1015624.1015625h-.4609376c-.0677083 0-.1015624-.03385417-.1015624-.1015625 0-.05208333.0520833-.10416667.15625-.15625zm-.671875.0546875h.109375c.0677083.01041667.1015624.04427083.1015624.1015625v.1015625h-.2109374c-.0677084 0-.1015626-.03385417-.1015626-.1015625.0104167-.06770833.0442709-.1015625.1015626-.1015625z\"/><path d=\"m87.1054688.1328125c.0572916.03645833.125.0546875.203125.0546875h.15625c.75 0 1.2473958.0859375 1.4921874.2578125h.3046876c.1041666 0 .5494791.16927083 1.3359374.5078125h.515625c.0520834 0 .1041667.05208333.15625.15625-.0364583.03645833-.1744791.0546875-.4140624.0546875.6197916.546875.9296874.85416667.9296874.921875v.0546875c-.015625.05729167-.6692708.69010417-1.9609374 1.8984375h-.71875c-.6979167-.671875-1.2291667-1.03125-1.59375-1.078125h-.046875c-.6875 0-1.03125.13802083-1.03125.4140625-.1458334 0-.2317709.23958333-.2578126.71875l.0546876.2578125h.4609374c.1145834 0 .2682292.0859375.4609376.2578125.2395833.046875.359375.11458333.359375.203125l-.046875.1015625.1015624.0546875h1.234375v.15625h-1.03125v.046875c.0104167.09375.3697917.265625 1.078125.515625 1.359375.40104167 2.4401042.95052083 3.2421876 1.6484375 0 .04166667.171875.24739583.515625.6171875-.4114584.03125-.6171876.08072917-.6171876.1484375.078125 0 .1302084.0859375.15625.2578125h.6171876c.09375 0 .1953124.20572917.3046874.6171875l-.1015624.0546875h-.515625c-.0677084.01041667-.1015626.04427083-.1015626.1015625h.671875c.046875 0 .0963542.05208333.1484376.15625v.1015625c0 .06770833-.0338542.1015625-.1015626.1015625h-.515625v.0546875c0 .17708333.0182292.46875.0546876.875 0 .5677083-.2057292 1.2369792-.6171876 2.0078125-.0677083.0104167-.1015624.0442708-.1015624.1015625v.1015625h.71875c.0677083.0104167.1015624.0442708.1015624.1015625-.0416666 0-.2630208.2239583-.6640624.671875-.8958334.6822917-2.1145834 1.0234375-3.65625 1.0234375h-.046875c-1.890625 0-3.4348959-.5833333-4.6328126-1.75-.890625-.0572917-1.3359374-.2447917-1.3359374-.5625-.328125-.296875-.5-.5703125-.515625-.8203125.5104166-.3385417.9036458-.578125 1.1796874-.71875l.2109376.046875c.0989583-.0260417.5963541-.3177083 1.4921874-.875h.6171876c.0572916 0 .2447916.2578125.5625.7734375v.1015625h-.15625v.1015625c.5833333.515625 1.1666666.7734375 1.75.7734375.890625-.1458333 1.3359374-.5755208 1.3359374-1.2890625 0-.109375-.0859374-.34895833-.2578124-.71875h.515625v-.046875c-.0885417-.171875-.2239584-.2578125-.40625-.2578125h-.515625c-.1458334 0-.3359376-.01822917-.5703126-.0546875l-.1015624.0546875c-.0677084-.03645833-.1197917-.0546875-.15625-.0546875v-.1015625h.0546874c.09375 0 .4375-.01822917 1.03125-.0546875v-.1015625l-1.4453124-.4609375c-.1041667 0-.2239584-.01822917-.359375-.0546875-.0572917.03645833-.125.0546875-.203125.0546875-.21875-.10416667-.5286459-.20833333-.9296876-.3125v-.1015625h.3671876v-.1015625c-1.0625-.39583333-1.7838542-.92708333-2.1640626-1.59375-.2604166-.35416667-.4140624-.74739583-.4609374-1.1796875l.1015624-.0546875h.203125c.0364584 0 .0546876.01822917.0546876.0546875.0520833-.03645833.1536458-.0546875.3046874-.0546875v-.1015625h-.6640624v-.1015625c.171875 0 .2578124-.03385417.2578124-.1015625l-.359375-.2109375c-.0520833-.13541667-.1041666-.203125-.15625-.203125h-.5703124v-.4140625c0-1.07291667.4973958-2.015625 1.4921874-2.828125h.15625c.0364584 0 .0546876.01822917.0546876.0546875l.1015624-.0546875.1015626.0546875c.2083333-.03645833.3125-.08854167.3125-.15625l-.109375-.0546875h-.3046876v-.046875c.4427084-.25520833.6640626-.40885417.6640626-.4609375 0-.09895833.4114583-.18489583 1.234375-.2578125h.7734374c.078125 0 .1484376-.01822917.2109376-.0546875zm-2.984375 4.8359375v.1015625h.046875v-.1015625zm.1484374 0v.1015625h.15625c0-.06770833-.0338541-.1015625-.1015624-.1015625zm-2.2578124 0h.1015624v.1015625h-.1015624zm.2578124 0h.1484376v.1015625h-.1484376zm3.9609376 4.0625h.5078124v.15625l-.359375-.0546875h-.1484374zm-1.546875.921875v.109375h.0546874v-.109375z\"/><path d=\"m6.15625 16.1328125c.05729167.0364583.125.0546875.203125.0546875h.15625c.75 0 1.24739583.0859375 1.4921875.2578125h.3046875c.10416667 0 .54947917.1692708 1.3359375.5078125h.515625c.0520833 0 .1041667.0520833.15625.15625-.0364583.0364583-.1744792.0546875-.4140625.0546875.6197917.546875.9296875.8541667.9296875.921875v.0546875c-.015625.0572917-.6692708.6901042-1.9609375 1.8984375h-.71875c-.69791667-.671875-1.22916667-1.03125-1.59375-1.078125h-.046875c-.6875 0-1.03125.1380208-1.03125.4140625-.14583333 0-.23177083.2395833-.2578125.71875l.0546875.2578125h.4609375c.11458333 0 .26822917.0859375.4609375.2578125.23958333.046875.359375.1145833.359375.203125l-.046875.1015625.1015625.0546875h1.234375v.15625h-1.03125v.046875c.01041667.09375.36979167.265625 1.078125.515625 1.359375.4010417 2.4401042.9505208 3.2421875 1.6484375 0 .0416667.171875.2473958.515625.6171875-.4114583.03125-.6171875.0807292-.6171875.1484375.078125 0 .1302083.0859375.15625.2578125h.6171875c.09375 0 .1953125.2057292.3046875.6171875l-.1015625.0546875h-.515625c-.0677083.0104167-.1015625.0442708-.1015625.1015625h.671875c.046875 0 .0963542.0520833.1484375.15625v.1015625c0 .0677083-.0338542.1015625-.1015625.1015625h-.515625v.0546875c0 .1770833.0182292.46875.0546875.875 0 .5677083-.2057292 1.2369792-.6171875 2.0078125-.0677083.0104167-.1015625.0442708-.1015625.1015625v.1015625h.71875c.0677083.0104167.1015625.0442708.1015625.1015625-.0416667 0-.2630208.2239583-.6640625.671875-.8958333.6822917-2.11458333 1.0234375-3.65625 1.0234375h-.046875c-1.890625 0-3.43489583-.5833333-4.6328125-1.75-.890625-.0572917-1.3359375-.2447917-1.3359375-.5625-.328125-.296875-.5-.5703125-.515625-.8203125.51041667-.3385417.90364583-.578125 1.1796875-.71875l.2109375.046875c.09895833-.0260417.59635417-.3177083 1.4921875-.875h.6171875c.05729167 0 .24479167.2578125.5625.7734375v.1015625h-.15625v.1015625c.58333333.515625 1.16666667.7734375 1.75.7734375.890625-.1458333 1.3359375-.5755208 1.3359375-1.2890625 0-.109375-.0859375-.3489583-.2578125-.71875h.515625v-.046875c-.08854167-.171875-.22395833-.2578125-.40625-.2578125h-.515625c-.14583333 0-.3359375-.0182292-.5703125-.0546875l-.1015625.0546875c-.06770833-.0364583-.11979167-.0546875-.15625-.0546875v-.1015625h.0546875c.09375 0 .4375-.0182292 1.03125-.0546875v-.1015625l-1.4453125-.4609375c-.10416667 0-.22395833-.0182292-.359375-.0546875-.05729167.0364583-.125.0546875-.203125.0546875-.21875-.1041667-.52864583-.2083333-.9296875-.3125v-.1015625h.3671875v-.1015625c-1.0625-.3958333-1.78385417-.9270833-2.1640625-1.59375-.26041667-.3541667-.4140625-.7473958-.4609375-1.1796875l.1015625-.0546875h.203125c.03645833 0 .0546875.0182292.0546875.0546875.05208333-.0364583.15364583-.0546875.3046875-.0546875v-.1015625h-.6640625v-.1015625c.171875 0 .2578125-.0338542.2578125-.1015625l-.359375-.2109375c-.05208333-.1354167-.10416667-.203125-.15625-.203125h-.5703125v-.4140625c0-1.0729167.49739583-2.015625 1.4921875-2.828125h.15625c.03645833 0 .0546875.0182292.0546875.0546875l.1015625-.0546875.1015625.0546875c.20833333-.0364583.3125-.0885417.3125-.15625l-.109375-.0546875h-.3046875v-.046875c.44270833-.2552083.6640625-.4088542.6640625-.4609375 0-.0989583.41145833-.1848958 1.234375-.2578125h.7734375c.078125 0 .1484375-.0182292.2109375-.0546875zm-2.984375 4.8359375v.1015625h.046875v-.1015625zm.1484375 0v.1015625h.15625c0-.0677083-.03385417-.1015625-.1015625-.1015625zm-2.2578125 0h.1015625v.1015625h-.1015625zm.2578125 0h.1484375v.1015625h-.1484375zm3.9609375 4.0625h.5078125v.15625l-.359375-.0546875h-.1484375zm-1.546875.921875v.109375h.0546875v-.109375z\"/><path d=\"m12.296875 16.1796875h3.5859375c.0729167.0104167.109375.0442708.109375.1015625v3.75h.984375c.0729167.0104167.109375.0442708.109375.1015625v.0546875c-.46875.0364583-.8177083.0546875-1.046875.0546875h-.046875v.359375l-.265625.2109375v.3125c.1197917 0 .2421875.0859375.3671875.2578125h.625c.0677083.0104167.1015625.046875.1015625.109375v2.703125c0 .0677083-.0338542.1015625-.1015625.1015625-.0364583 0-.0546875-.015625-.0546875-.046875-.0572917.03125-.125.046875-.203125.046875v.109375c0 .078125.015625.1458333.046875.203125 0 .3125-.15625.46875-.46875.46875v.0546875l.3671875.046875.2109375-.046875c.1354167 0 .2395833.2604167.3125.78125.1041667.078125.15625.1979167.15625.359375l-.2109375.109375c-.1875-.0364583-.34375-.0546875-.46875-.0546875h-.0546875c0 .3385417.3984375.7213542 1.1953125 1.1484375.1979167.1041667.5807292.171875 1.1484375.203125.7395833-.2135417 1.3307292-.6302083 1.7734375-1.25.0104167-.0677083.0442708-.1015625.1015625-.1015625h.4140625c.2916667 0 .4817708-.1744792.5703125-.5234375l.0546875-.2578125v-.8828125c0-.2447917.0338542-.4348958.1015625-.5703125-.0677083 0-.1015625-.0364583-.1015625-.109375v-2.1875l.0546875-.2578125c-.1510417-.1041667-.3958333-.15625-.734375-.15625 0 .0364583-.015625.0546875-.046875.0546875 0-.1875-.1223958-.2916667-.3671875-.3125v-.3125l.3125-.2109375c0-.2760417.0338542-.4140625.1015625-.4140625h.9375v-.1015625c-.46875-.0364583-.8151042-.0546875-1.0390625-.0546875v-3.75c.0104167-.0677083.0442708-.1015625.1015625-.1015625h3.5390625c.0729167.0104167.109375.0442708.109375.1015625v3.6484375c.0104167.0677083.0442708.1015625.1015625.1015625h.8828125c.0729167.0104167.109375.0442708.109375.1015625-.1770833.0729167-.4895833.109375-.9375.109375h-.109375c0 .3125-.1015625.46875-.3046875.46875v.4140625c.171875 0 .2578125.0338542.2578125.1015625l-.0546875.109375.2578125.046875h.5234375l.15625.109375-.0546875.2578125v3.8515625c0 .078125.0182292.1458333.0546875.203125-.0364583.3489583-.0885417.5234375-.15625.5234375h-.625c-.1145833 0-.234375.3125-.359375.9375-.2395833.6614583-.8307292 1.3723958-1.7734375 2.1328125.0677083.0104167.1015625.0442708.1015625.1015625v.0546875c-1.140625.5885417-2.1979167.8828125-3.171875.8828125-.1458333 0-.2838542.0182292-.4140625.0546875-1.4479167 0-2.75-.2604167-3.90625-.78125-.3177083-.2083333-.6302083-.3307292-.9375-.3671875-.9375-.6458333-1.5625-1.4609375-1.875-2.4453125l-.1015625-.515625.1015625-.0546875h.578125c.046875 0 .0989583-.0520833.15625-.15625l-.0546875-.7265625c.0364583-.0677083.0546875-.1197917.0546875-.15625l-.15625-.109375h-.625c-.0729167 0-.109375-.0338542-.109375-.1015625l.109375-.046875h.359375v-.625l.3671875-.2109375c0-.2083333.0182292-.3125.0546875-.3125l-.0546875-.3671875v-.9375c0-.125.0182292-.28125.0546875-.46875-.0364583-.0416667-.0546875-.1614583-.0546875-.359375v-.109375c0-.03125.0182292-.046875.0546875-.046875 0-.09375-.1041667-.1640625-.3125-.2109375-.0677083.0364583-.1197917.0546875-.15625.0546875v-.0546875l-.109375.0546875h-.203125c-.09375-.171875-.1640625-.2578125-.2109375-.2578125h-.1015625v-.15625l-.0546875-.265625c.2083333 0 .3125-.1901042.3125-.5703125h1.0390625v-.1015625c-.515625-.0364583-.8619792-.0546875-1.0390625-.0546875l-.0546875-.1015625v-3.6484375c.0104167-.0677083.046875-.1015625.109375-.1015625zm9.8828125 7.390625c0 .0677083-.0338542.1015625-.1015625.1015625v.0546875h.1015625l.0546875-.1015625v-.0546875z\"/><path d=\"m27.2265625 16.15625h4.7109375c1.9479167 0 3.3229167.6875 4.125 2.0625-.09375.0260417-.3072917.0598958-.640625.1015625.15625.3229167.296875.78125.421875 1.375h.53125c.0729167 0 .109375.0520833.109375.15625h.6328125c.0677083.015625.1015625.0520833.1015625.109375v.2109375c0 .0729167-.0338542.109375-.1015625.109375-.0364583 0-.0546875-.0182292-.0546875-.0546875-.0364583 0-.0546875.0182292-.0546875.0546875l-.2578125-.0546875h-.21875c0 1.3072917-.5442708 2.2942708-1.6328125 2.9609375v.1015625c1.40625.6197917 2.109375 1.7135417 2.109375 3.28125v.421875h.0546875c.046875 0 .2239583-.0182292.53125-.0546875l.0546875.109375c-.0260417.4583333-.0963542.6875-.2109375.6875h-.21875c-.078125 0-.1484375-.0182292-.2109375-.0546875-.1197917 0-.2786458.3177083-.4765625.953125l-.421875.421875-.3671875-.0546875h-.15625c-.9635417.9895833-1.9505208 1.484375-2.9609375 1.484375h-7.7734375c-.0729167 0-.109375-.0364583-.109375-.109375v-1.265625c.0104167-.0729167.046875-.109375.109375-.109375h.5234375c.0729167 0 .109375-.0338542.109375-.1015625v-.109375c0-.1041667-.0182292-.15625-.0546875-.15625l.0546875-.265625v-3.1171875c0-.0729167-.0364583-.109375-.109375-.109375h-.3125c-.3020833 0-.7786458-.0182292-1.4296875-.0546875l-.0546875-.1015625v-.0546875l.0546875-.1015625c.6510417-.0364583 1.1276042-.0546875 1.4296875-.0546875h.3671875l.0546875-.265625v-3.9140625l-.0546875-.3125c.0364583-.0625.0546875-.1510417.0546875-.265625v-.1640625c0-.0416667-.125-.1276042-.375-.2578125v-1.21875c0-.046875.1067708-.0989583.3203125-.15625.0364583-.0729167.0546875-.1276042.0546875-.1640625 0-.109375-.0182292-.4427083-.0546875-1 .0364583-.53125.0729167-.8151042.109375-.8515625.7552083-.03125 1.3177083-.046875 1.6875-.046875zm-2.9609375 2.1640625h.109375v1.3203125h-.109375zm.375 0h.1015625v1.3203125h-.1015625zm4.9140625.6875h-.953125v.5859375c.0104167.0677083.046875.1015625.109375.1015625h.4765625c.015625 0 .0677083.0364583.15625.109375l-.0546875.3671875v1.7421875c.0104167.0729167.046875.109375.109375.109375h2.109375c.7760417-.3125 1.1640625-.7708333 1.1640625-1.375v-.421875h.640625v-.0546875c0-.1510417-.0729167-.2578125-.21875-.3203125l-.1015625.0546875c-.0364583 0-.0546875-.0182292-.0546875-.0546875l-.1015625.0546875h-.265625c-.125-.140625-.25-.2109375-.375-.2109375h-.421875c-.421875-.4583333-.7552083-.6875-1-.6875h-1.0625c-.03125 0-.046875-.0182292-.046875-.0546875zm-.2109375 5.65625v.1640625h.578125c.5260417 0 1.2317708-.0182292 2.1171875-.0546875-.0208333-.1041667-.1614583-.15625-.421875-.15625h-.84375c-.3020833 0-.7786458.015625-1.4296875.046875zm-1.90625.1640625c0 .0677083-.015625.1015625-.046875.1015625.03125.0677083.046875.1197917.046875.15625h1.75v-.15625l-.375-.1015625zm5.7109375 0v.2109375l.0546875.1015625.3671875-.0546875h1.375c.0729167 0 .109375-.0338542.109375-.1015625v-.0546875c0-.0677083-.0364583-.1015625-.109375-.1015625zm-9.9375 0c.0677083.0104167.1015625.0442708.1015625.1015625v.0546875c0 .0677083-.0338542.1015625-.1015625.1015625-.0729167 0-.109375-.0338542-.109375-.1015625v-.0546875c.0104167-.0677083.046875-.1015625.109375-.1015625zm6.453125.3125h-.3203125l-.0546875.375c0 .1041667.0182292.15625.0546875.15625l-.0546875.265625v.265625c0 .3020833.0182292.6171875.0546875.9453125-.0364583.1354167-.0546875.2942708-.0546875.4765625l.109375.0546875h3.2265625c.2864583 0 .6015625-.2109375.9453125-.6328125-.421875-.0364583-.6328125-.0885417-.6328125-.15625.1197917 0 .2083333-.3359375.265625-1.0078125-.28125-.4947917-.4401042-.7421875-.4765625-.7421875-.2604167 0-1.125-.0182292-2.59375-.0546875l-.3671875.0546875v-.0546875z\"/><path d=\"m38.3046875 16.15625c.1927083.0364583.3515625.0546875.4765625.0546875h1.6953125c.078125 0 .1484375-.0182292.2109375-.0546875.4583333 0 .6875.1588542.6875.4765625l1 2.5859375h.4765625v.1640625h-.3125c-.0729167.0104167-.109375.0442708-.109375.1015625 0 .0625.1588542.1171875.4765625.1640625l.0546875.1015625v.265625h-.2109375c.28125.8697917.9140625 2.4895833 1.8984375 4.859375l.265625-.046875h.3203125l-.0546875-.375v-.2109375c.0729167-.2291667.109375-.4036458.109375-.5234375-.0729167 0-.109375-.0364583-.109375-.109375v-.0546875c.0104167-.0677083.046875-.1015625.109375-.1015625h.046875l.109375.0546875 1.6875-4.125.265625.0546875c.0208333 0 .0911458-.0182292.2109375-.0546875v-.1640625h-.2578125c-.0729167 0-.109375-.0338542-.109375-.1015625l1.109375-2.8515625.109375-.0546875h3.484375c.0729167.0104167.109375.0442708.109375.1015625v2.90625h.3125c.0729167.015625.109375.0520833.109375.109375l-.109375.0546875h-.3125v4.0703125h.265625c.0677083.0104167.1015625.0442708.1015625.1015625v.0546875c0 .0520833-.0520833.1041667-.15625.15625h-.0546875l-.109375-.046875-.046875.1015625v1.0078125h.578125c.0729167.0104167.109375.0442708.109375.1015625v3.3828125c0 .0729167-.0364583.109375-.109375.109375h-.578125v2.0078125c0 .0677083-.0364583.1015625-.109375.1015625h-1.7421875c-.3541667 0-.8828125-.015625-1.5859375-.046875v-1.75l-.0546875-.2578125.109375-.0546875h.3671875l.265625-.0546875v-2.8515625c.140625-.2135417.2109375-.4270833.2109375-.640625-.3854167-.0260417-.578125-.078125-.578125-.15625.2083333-.6666667.3645833-1 .46875-1 .140625 0 .2109375-.0364583.2109375-.109375v-.1015625c-.2447917 0-.3671875-.0546875-.3671875-.1640625v-.953125h-.0546875c-.046875 0-.1875.3359375-.421875 1.0078125.2135417.046875.3203125.0989583.3203125.15625 0 .09375-.125.1640625-.375.2109375 0-.03125-.015625-.046875-.046875-.046875-.140625.2552083-.28125.625-.421875 1.109375h.5234375c.0729167.0104167.109375.0442708.109375.1015625-.53125 1.3177083-.8671875 2.2005208-1.0078125 2.6484375-.2291667.5625-.3697917.84375-.421875.84375h-.6328125l-.796875 2.109375h-.9453125c-.3541667 0-.8828125-.015625-1.5859375-.046875-.4583333-1.1458333-.6875-1.8333333-.6875-2.0625h.4765625c.0677083 0 .1015625-.0364583.1015625-.109375-.6458333-1.6145833-.9817708-2.53125-1.0078125-2.75v-.6875c-.0208333 0-.2473958-.015625-.6796875-.046875l-.0546875.1015625v3.3828125c0 .0729167-.0364583.109375-.109375.109375h-.4765625c-.0677083.0104167-.1015625.0442708-.1015625.1015625v.1640625h.265625c.0677083.0104167.1015625.0442708.1015625.1015625 0 .0729167-.0338542.109375-.1015625.109375h-.265625v1.53125c0 .0677083-.0364583.1015625-.109375.1015625h-1.8515625c-.296875 0-.7708333-.015625-1.421875-.046875l-.0546875-.109375v-1.375l.3203125-.2109375-.3203125-.2109375v-.0546875c.0104167-.0677083.046875-.1015625.109375-.1015625h.578125l.0546875-.265625v-3.0703125l-.0546875-.2578125h-.578125c-.0729167 0-.109375-.0364583-.109375-.109375v-4.6015625c.0104167-.0677083.046875-.1015625.109375-.1015625h.2578125v-.421875h-.2578125c-.0729167 0-.109375-.0364583-.109375-.109375v-.046875h.3671875c.0729167 0 .109375-.0364583.109375-.109375v-.109375c-.078125 0-.1484375-.015625-.2109375-.046875-.0625.03125-.1328125.046875-.2109375.046875l-.0546875-.1015625v-1.1640625c0-.078125.0182292-.1484375.0546875-.2109375-.0364583-.0625-.0546875-.1328125-.0546875-.2109375v-1.21875c.0104167-.0677083.046875-.1015625.109375-.1015625h.3125c.203125 0 .3255208-.0182292.3671875-.0546875zm6.609375 3.0625h.3203125c.0364583 0 .0546875.0182292.0546875.0546875l.1015625-.0546875h.0546875v.1640625h-.53125c-.0677083 0-.1015625-.0364583-.1015625-.109375zm1.4296875 0h.53125v.1640625h-.53125c-.0729167 0-.109375-.0364583-.109375-.109375zm-5.390625 2.9140625v2.6953125h.6875v-.796875c-.2135417-.84375-.4427083-1.4765625-.6875-1.8984375zm4.703125 1.421875v.1640625h.0546875c.0677083 0 .1015625-.0364583.1015625-.109375v-.15625h-.046875c-.0729167.0104167-.109375.0442708-.109375.1015625zm-.265625 1.2734375c0 .03125-.0182292.046875-.0546875.046875.2395833.6979167.4166667 1.0859375.53125 1.1640625l.265625-.8984375c-.0729167-.1145833-.109375-.203125-.109375-.265625z\"/><path d=\"m52.9375 16.1796875h3.6484375c.0729167 0 .1276042.1927083.1640625.578125h.578125c.0729167.015625.109375.0520833.109375.109375l-.1640625.109375c-.1197917-.0364583-.1901042-.0546875-.2109375-.0546875-.0625.0364583-.1328125.0546875-.2109375.0546875v-.0546875c-.0677083.0364583-.1197917.0546875-.15625.0546875v6.2421875c0 .0833333.140625.1354167.421875.15625.0625-.0364583.1328125-.0546875.2109375-.0546875 0 .015625.0364583.0677083.109375.15625v.1640625c0 .046875-.0546875.0989583-.1640625.15625h-.3125c-.109375 0-.1640625-.0182292-.1640625-.0546875l-.2578125.0546875h-.53125c-.0729167.0104167-.109375.046875-.109375.109375v.2109375c.0104167.0677083.046875.1015625.109375.1015625h1.109375v3.703125c0 .078125.0182292.1484375.0546875.2109375-.0572917.1770833-.1640625.265625-.3203125.265625 0-.0364583-.0182292-.0546875-.0546875-.0546875l-.046875.109375v1.53125c.0104167.0729167.0442708.109375.1015625.109375.0625-.0364583.1328125-.0546875.2109375-.0546875.0729167.1302083.109375.2708333.109375.421875l-.109375.0546875h-2.328125c-.296875 0-.7708333-.0182292-1.421875-.0546875v-.3125l-.375-.2109375c0-.0364583-.0182292-.0546875-.0546875-.0546875l.0546875-.375v-.3125c0-.0833333-.0182292-.1536458-.0546875-.2109375.0364583-.0625.0546875-.1328125.0546875-.2109375v-.265625c0-.0677083-.1588542-.15625-.4765625-.265625-.0364583-.0677083-.0546875-.1197917-.0546875-.15625.0572917-.1458333.1119792-.21875.1640625-.21875h.2109375c.0625 0 .1145833.1588542.15625.4765625h.265625c.0729167 0 .109375-.0338542.109375-.1015625v-3.9140625c0-.0729167-.0364583-.109375-.109375-.109375-.6197917-.0364583-.9895833-.0546875-1.109375-.0546875l-.0546875-.1015625v-.15625c0-.0520833.0520833-.1067708.15625-.1640625.0364583 0 .0546875.0182292.0546875.0546875l.109375-.0546875h1.109375c.0677083 0 .1015625-.0338542.1015625-.1015625v-.1640625l-.1015625-.15625-.375.0546875h-.1015625c-.0520833 0-.1041667-.0520833-.15625-.15625v-6.140625l.046875-.1015625c-.0520833-.0364583-.15625-.0546875-.3125-.0546875v-.109375h.265625v-.5234375c.0104167-.0729167.0442708-.109375.1015625-.109375zm.265625.6875c.0104167.0729167.046875.109375.109375.109375h.1015625c.0729167 0 .109375-.0364583.109375-.109375s-.0364583-.109375-.109375-.109375h-.1015625c-.0729167.015625-.109375.0520833-.109375.109375z\"/><path d=\"m58.9375 16.171875h8.7890625c.078125 0 .1484375.0182292.2109375.0546875.0625-.0364583.1328125-.0546875.2109375-.0546875.0729167.0885417.109375.1588542.109375.2109375l-.0546875.109375c.0364583.1822917.1067708.3229167.2109375.421875v2l-.0546875.1015625-.265625-.046875h-1.1015625l-.3203125.046875c-.0572917-.03125-.1432292-.046875-.2578125-.046875l-.3671875.046875c-.0625-.03125-.1328125-.046875-.2109375-.046875l-.109375.046875c-.0364583 0-.0546875-.015625-.0546875-.046875l-.2578125.046875h-.53125v1.84375c0 .0729167-.140625.1276042-.421875.1640625 0 .1354167-.0338542.203125-.1015625.203125h-.4765625c-.0677083.015625-.1015625.0520833-.1015625.109375.0104167.0677083.0442708.1015625.1015625.1015625h.53125l.1015625.0546875-.0546875.265625v.4765625l.3203125.2109375c0 .0677083-.2109375.1197917-.6328125.15625v3.1015625c0 .0989583-.1770833.1692708-.53125.2109375v.0546875h.796875c.2083333.09375.3125.1640625.3125.2109375v4.1640625c0 .0677083-.0338542.1015625-.1015625.1015625h-2.109375c-.3541667 0-.8802083-.0182292-1.578125-.0546875-.0364583-.6458333-.0546875-1.1197917-.0546875-1.421875v-2.84375c-.3177083-.0677083-.4765625-.1380208-.4765625-.2109375l-.1015625.0546875h-.4765625v-.0546875c.0104167-.0677083.046875-.1015625.109375-.1015625l.2578125.0546875c.0677083-.0364583.1223958-.0546875.1640625-.0546875v-3.1640625c.0104167-.0677083.0442708-.1015625.1015625-.1015625h.4765625v-.2109375c-.1770833 0-.265625-.0338542-.265625-.1015625v-.6875c0-.0729167-.0364583-.109375-.109375-.109375h-.46875c-.0729167 0-.109375-.0338542-.109375-.1015625.0104167-.0729167.046875-.109375.109375-.109375h.46875l.2109375-.2578125h.265625l.0546875-.4765625c0-.0677083-.0182292-.1015625-.0546875-.1015625l.0546875-.265625v-.84375c0-.1510417-.0703125-.2552083-.2109375-.3125-.0364583 0-.0546875.015625-.0546875.046875l-.265625-.046875h-3.046875c-.0729167 0-.109375-.0364583-.109375-.109375v-2c-.140625 0-.2109375-.0338542-.2109375-.1015625v-.0546875c0-.078125.0182292-.1484375.0546875-.2109375-.0364583-.0625-.0546875-.1328125-.0546875-.2109375.0364583 0 .0546875-.0182292.0546875-.0546875.7552083-.0364583 1.3177083-.0546875 1.6875-.0546875zm.46875 5.0546875h.109375c.0677083.015625.1015625.0520833.1015625.109375 0 .0677083-.0338542.1015625-.1015625.1015625h-.109375c-.0677083 0-.1015625-.0338542-.1015625-.1015625.0104167-.0729167.0442708-.109375.1015625-.109375zm1.4765625 4.1640625v.1015625h.0546875v-.1015625z\"/><path d=\"m68.7578125 16.171875h8.7890625c.078125 0 .1484375.0182292.2109375.0546875.0625-.0364583.1328125-.0546875.2109375-.0546875.0729167.0885417.109375.1588542.109375.2109375l-.0546875.109375c.0364583.1822917.1067708.3229167.2109375.421875v2l-.0546875.1015625-.265625-.046875h-1.1015625l-.3203125.046875c-.0572917-.03125-.1432292-.046875-.2578125-.046875l-.3671875.046875c-.0625-.03125-.1328125-.046875-.2109375-.046875l-.109375.046875c-.0364583 0-.0546875-.015625-.0546875-.046875l-.2578125.046875h-.53125v1.84375c0 .0729167-.140625.1276042-.421875.1640625 0 .1354167-.0338542.203125-.1015625.203125h-.4765625c-.0677083.015625-.1015625.0520833-.1015625.109375.0104167.0677083.0442708.1015625.1015625.1015625h.53125l.1015625.0546875-.0546875.265625v.4765625l.3203125.2109375c0 .0677083-.2109375.1197917-.6328125.15625v3.1015625c0 .0989583-.1770833.1692708-.53125.2109375v.0546875h.796875c.2083333.09375.3125.1640625.3125.2109375v4.1640625c0 .0677083-.0338542.1015625-.1015625.1015625h-2.109375c-.3541667 0-.8802083-.0182292-1.578125-.0546875-.0364583-.6458333-.0546875-1.1197917-.0546875-1.421875v-2.84375c-.3177083-.0677083-.4765625-.1380208-.4765625-.2109375l-.1015625.0546875h-.4765625v-.0546875c.0104167-.0677083.046875-.1015625.109375-.1015625l.2578125.0546875c.0677083-.0364583.1223958-.0546875.1640625-.0546875v-3.1640625c.0104167-.0677083.0442708-.1015625.1015625-.1015625h.4765625v-.2109375c-.1770833 0-.265625-.0338542-.265625-.1015625v-.6875c0-.0729167-.0364583-.109375-.109375-.109375h-.46875c-.0729167 0-.109375-.0338542-.109375-.1015625.0104167-.0729167.046875-.109375.109375-.109375h.46875l.2109375-.2578125h.265625l.0546875-.4765625c0-.0677083-.0182292-.1015625-.0546875-.1015625l.0546875-.265625v-.84375c0-.1510417-.0703125-.2552083-.2109375-.3125-.0364583 0-.0546875.015625-.0546875.046875l-.265625-.046875h-3.046875c-.0729167 0-.109375-.0364583-.109375-.109375v-2c-.140625 0-.2109375-.0338542-.2109375-.1015625v-.0546875c0-.078125.0182292-.1484375.0546875-.2109375-.0364583-.0625-.0546875-.1328125-.0546875-.2109375.0364583 0 .0546875-.0182292.0546875-.0546875.7552083-.0364583 1.3177083-.0546875 1.6875-.0546875zm.46875 5.0546875h.109375c.0677083.015625.1015625.0520833.1015625.109375 0 .0677083-.0338542.1015625-.1015625.1015625h-.109375c-.0677083 0-.1015625-.0338542-.1015625-.1015625.0104167-.0729167.0442708-.109375.1015625-.109375zm1.4765625 4.1640625v.1015625h.0546875v-.1015625z\"/><path d=\"m79.0625 16.15625h7.515625c.046875 0 .0989583.0520833.15625.15625v1.8046875c0 .046875.0520833.0989583.15625.15625h.2109375c.0833333 0 .15625-.0182292.21875-.0546875.171875.046875.2578125.0989583.2578125.15625v.109375c0 .0677083-.0338542.1015625-.1015625.1015625h-.265625v.265625c0 .0729167-.0364583.109375-.109375.109375h-3.6484375c-.3697917 0-.9322917.0182292-1.6875.0546875v.4765625c.0104167.0677083.0442708.1015625.1015625.1015625h.4765625c.0729167.0104167.109375.046875.109375.109375v2.2734375h4.6015625c.0677083.0104167.1015625.0442708.1015625.1015625v.796875c0 .0677083-.1927083.1197917-.578125.15625l-.109375-.0546875-.3125.0546875c-.0729167-.0364583-.1276042-.0546875-.1640625-.0546875l-.0546875.265625v.8984375l.0546875.53125-.15625.109375h-4.5c0 .1197917-.1223958.1901042-.3671875.2109375l-.3203125-.0546875h-.1015625c-.0729167.0104167-.109375.046875-.109375.109375v.046875h.3203125l.53125.0546875v1.75c0 .1875.1041667.2916667.3125.3125 0 .078125.0182292.1484375.0546875.2109375-.0364583.0625-.0546875.1328125-.0546875.2109375v.0546875h5.03125c.0677083 0 .1197917.1770833.15625.53125h.7890625c.0729167.0104167.109375.0442708.109375.1015625 0 .0729167-.0364583.109375-.109375.109375h-.578125l-.265625.0546875v2.0078125h-8.671875c-.0364583 0-.0546875-.0182292-.0546875-.0546875l-.109375.0546875h-.3125c-.0520833 0-.1067708-.0520833-.1640625-.15625v-.109375c0-.0364583.0182292-.0546875.0546875-.0546875l-.0546875-.1015625v-1.2734375l-.265625-.046875h-.46875c-.0729167 0-.109375-.0364583-.109375-.109375v-.109375c.0104167-.0677083.046875-.1015625.109375-.1015625.5885417-.0364583 1.046875-.0546875 1.375-.0546875h.2109375v-.1015625l-.53125-.0546875h-.2109375c-.0729167 0-.109375-.0520833-.109375-.15625l.0546875-.109375c-.0364583-.0625-.0546875-.1328125-.0546875-.2109375 0-.046875.1067708-.0989583.3203125-.15625.0364583-.0625.0546875-.1354167.0546875-.21875 0-.1510417-.125-.2369792-.375-.2578125v-1.8046875l.0546875-.1015625-.1015625-.0546875h-.6875c-.0729167 0-.109375-.0338542-.109375-.1015625.0104167-.0729167.046875-.109375.109375-.109375h.6328125c.0677083 0 .1015625-.0364583.1015625-.109375v-1.7421875c0-.0729167.0546875-.109375.1640625-.109375s.4427083-.015625 1-.046875v-3.2265625c0-.109375-.1927083-.1640625-.578125-.1640625h-.109375v-.84375l.375-.2109375v-.109375c0-.0677083-.0364583-.1015625-.109375-.1015625h-.6328125c-.0729167 0-.109375-.0364583-.109375-.109375v-1.8515625l.0546875-.1015625c.7083333-.0364583 1.2369792-.0546875 1.5859375-.0546875zm-2.0078125 6.3515625h.265625c.0677083.0104167.1015625.0442708.1015625.1015625v.265625c0 .0677083-.0338542.1015625-.1015625.1015625h-.265625c-.0729167 0-.109375-.0338542-.109375-.1015625v-.265625c.015625-.0677083.0520833-.1015625.109375-.1015625zm1.90625 5.8671875h.4765625v-.1015625h-.375c-.0677083.0104167-.1015625.0442708-.1015625.1015625zm5.7109375.0546875v.2109375c.0104167.0729167.046875.109375.109375.109375h.734375c0-.0416667.0182292-.0963542.0546875-.1640625-.0364583-.0677083-.0546875-.1197917-.0546875-.15625z\"/><path d=\"m88.3515625 16.15625c.0677083 0 .1015625.0182292.1015625.0546875.53125-.0364583.921875-.0546875 1.171875-.0546875h3.703125c1.34375 0 2.2447917.1223958 2.703125.3671875.3177083.09375.5130208.2005208.5859375.3203125-.0364583.0625-.0546875.1328125-.0546875.2109375.5520833.265625 1.0286458.8489583 1.4296875 1.75.25.75.375 1.3151042.375 1.6953125 0 .1302083-.0520833.5546875-.15625 1.2734375.2083333 0 .3125.0364583.3125.109375-.4010417 1.0989583-1.0364583 1.9114583-1.90625 2.4375l-.796875.3125v.0546875c.0833333.078125.2786458.3619792.5859375.8515625-.1145833.0677083-.203125.1015625-.265625.1015625l.0546875.109375v.0546875c-.640625.03125-1.0651042.046875-1.2734375.046875v.0546875c.0104167.0729167.046875.109375.109375.109375h1.3203125l.4765625.578125c.3489583 0 .578125.1770833.6875.53125v.0546875c-.1770833 0-.265625.0364583-.265625.109375 1.0989583 1.578125 1.6484375 2.390625 1.6484375 2.4375-.140625.0260417-.2109375.0598958-.2109375.1015625.2447917.3697917.3671875.5833333.3671875.640625l-.1015625.046875h-2.65625c-.296875 0-.7734375-.015625-1.4296875-.046875-.28125-.4010417-.421875-.6145833-.421875-.640625.0572917-.0364583.1458333-.0546875.265625-.0546875v-.046875c-1.0260417-1.5572917-1.5390625-2.40625-1.5390625-2.546875h.2109375v-.109375c-.109375-.3489583-.3203125-.5234375-.6328125-.5234375-.2760417-.3541667-.4895833-.53125-.640625-.53125h-.953125v.265625c0 .03125-.015625.046875-.046875.046875l.046875.109375v2.4375h.5859375c.0729167.0104167.109375.046875.109375.109375 0 .0677083-.0364583.1015625-.109375.1015625h-.5859375c0 .1770833-.015625.265625-.046875.265625l.046875.109375v.6328125c0 .078125-.015625.1484375-.046875.2109375.03125.0677083.046875.1223958.046875.1640625l-.1015625.046875h-2.171875c-.3541667 0-.8854167-.015625-1.59375-.046875v-1.2734375c.0104167-.0729167.046875-.109375.109375-.109375h.578125v-.15625h-.578125c-.0729167 0-.109375-.0364583-.109375-.109375v-2.75l-.265625-.0546875h-1.0546875c-.0729167 0-.109375-.0364583-.109375-.109375l.109375-.0546875c.8802083-.015625 1.3203125-.0494792 1.3203125-.1015625 0-.109375.0364583-.1640625.109375-.1640625.0677083.0364583.1197917.0546875.15625.0546875l.0546875-.1015625v-3.609375c.0104167-.0677083.0442708-.1015625.1015625-.1015625h.265625l.0546875-.3203125c-.0677083-.0364583-.1197917-.0546875-.15625-.0546875-.3125.0364583-.4895833.0546875-.53125.0546875 0-.28125-.140625-.421875-.421875-.421875v-.265625l.3671875-.2109375v-3.5546875l.3203125-.2109375v-.53125c.0104167-.0677083.0442708-.1015625.1015625-.1015625h.375c.1197917 0 .2083333-.0182292.265625-.0546875zm2.8046875 2.8125c0 .03125-.015625.046875-.046875.046875.03125.3541667.046875.6197917.046875.796875v.3203125c0 .0364583-.015625.0546875-.046875.0546875l.046875.1015625v.0546875c0 .3177083-.140625.4765625-.421875.4765625v.3203125c.28125.0208333.421875.0729167.421875.15625h-.046875c.03125.0677083.046875.1197917.046875.15625h1.2734375v.109375h-.4765625l-.2109375.265625h-.265625v.53125h1.640625c.7135417 0 1.1927083-.1770833 1.4375-.53125.3489583 0 .5234375-.125.5234375-.375h-.4765625l-.1015625-.046875c.0677083-.2447917.1015625-.4583333.1015625-.640625v-.421875c0-.3697917-.3177083-.7760417-.953125-1.21875-.078125-.0729167-.4296875-.125-1.0546875-.15625l-.109375.046875-.109375-.046875c-.03125 0-.046875.015625-.046875.046875-.125-.03125-.1979167-.046875-.21875-.046875-.3072917.03125-.4817708.046875-.5234375.046875-.1979167-.03125-.3411458-.046875-.4296875-.046875zm-3.015625 2.5390625v.0546875h.1015625v-.0546875zm.265625 0v.0546875h.1015625v-.0546875zm10.015625-.0546875h.15625v.109375h-.15625zm.3671875 0h.1640625v.109375h-.1640625zm.265625 0h.4765625v.109375h-.4765625zm-7.734375 4.1875-.109375-.0546875c0 .0729167-.0338542.109375-.1015625.109375.03125.0677083.046875.1197917.046875.15625.3541667-.03125.6197917-.046875.796875-.046875h.0546875l.1015625.046875.21875-.3671875c-.140625-.3177083-.2291667-.4765625-.265625-.4765625h-.4765625c-.0729167 0-.1276042.2109375-.1640625.6328125zm-1.59375.2109375v.0546875c.0104167.0729167.046875.109375.109375.109375h.953125c.0677083 0 .1015625-.0364583.1015625-.109375v-.0546875zm4.2421875 3.9765625h.1015625c0 .0572917.0364583.1276042.109375.2109375v.109375c-.046875-.0052083-.1171875-.09375-.2109375-.265625zm.3671875.53125h.0546875v.109375h-.0546875z\"/></g></g><g fill=\"#fff\"><circle cx=\"245.1\" cy=\"244.2\" r=\"11\" stroke=\"#323232\" stroke-width=\"2\"/><g transform=\"translate(-2)\"><path d=\"m244.1 448.2c-112.8 0-204-91.2-204-204 0-4 3.2-8 8-8 4 0 8 3.2 8 8-.8 104 84 188.8 188 188.8 4 0 8 3.2 8 8 0 4-4 7.2-8 7.2z\"/><path d=\"m440.9 252.2c-4 0-8-3.2-8-8 0-104-84.8-188.8-188.8-188.8-4 0-8-3.2-8-8 0-4 3.2-8 8-8 112.8 0 204 92 204 204 0 4.8-3.2 8.8-7.2 8.8z\"/><path d=\"m244.1 401c-86.4 0-156.8-70.4-156.8-156.8 0-4 3.2-8 8-8 4 0 8 3.2 8 8 0 77.6 63.2 141.6 141.6 141.6 4 0 8 3.2 8 8-.8 4-4.8 7.2-8.8 7.2z\"/><path d=\"m392.9 252.2c-4 0-8-3.2-8-8 0-77.6-63.2-141.6-141.6-141.6-4 0-8-3.2-8-8 0-4 3.2-8 8-8 86.4 0 156.8 70.4 156.8 156.8.8 4.8-2.4 8.8-7.2 8.8z\"/></g></g></g></svg>",
        "ds-icon-close": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"m183.1 137.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l137.4 137.3-137.3 137.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l137.3-137.4 137.4 137.3c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-137.4-137.3 137.3-137.4c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-137.3 137.4z\"/></svg>",
        "ds-icon-dock-left": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path fill-rule=\"evenodd\" d=\"M128 96h384a64 64 0 0 1 64 64v320a64 64 0 0 1-64 64H128a64 64 0 0 1-64-64V160a64 64 0 0 1 64-64zM288 160v320h224V160z\"/></svg>\n",
        "ds-icon-dock-right": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path fill-rule=\"evenodd\" d=\"M128 96h384a64 64 0 0 1 64 64v320a64 64 0 0 1-64 64H128a64 64 0 0 1-64-64V160a64 64 0 0 1 64-64zM128 160v320h224V160z\"/></svg>\n",
        "ds-icon-dock-bottom": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path fill-rule=\"evenodd\" d=\"M128 96h384a64 64 0 0 1 64 64v320a64 64 0 0 1-64 64H128a64 64 0 0 1-64-64V160a64 64 0 0 1 64-64zM128 160v160h384V160z\"/></svg>\n",
        "ds-icon-moon": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M300 80a244 244 0 1 0 256 336A208 208 0 0 1 300 80z\"/></svg>\n",
        "ds-icon-sun": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><circle cx=\"320\" cy=\"320\" r=\"120\"/><path fill=\"none\" stroke=\"currentColor\" stroke-width=\"56\" stroke-linecap=\"round\" d=\"M320 64v48M320 528v48M64 320h48M528 320h48M139 139l34 34M467 467l34 34M139 501l34-34M467 173l34-34\"/></svg>\n",
        "ds-icon-circle-half": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path fill-rule=\"evenodd\" d=\"M320 72a248 248 0 0 1 0 496a248 248 0 0 1 0-496zM320 128v384a192 192 0 0 0 0-384z\"/></svg>\n",
        "ds-icon-circle-info": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path fill-rule=\"evenodd\" d=\"M320 72a248 248 0 0 1 0 496a248 248 0 0 1 0-496zM320 128a192 192 0 0 0 0 384a192 192 0 0 0 0-384z\"/><circle cx=\"320\" cy=\"220\" r=\"34\"/><rect x=\"292\" y=\"282\" width=\"56\" height=\"156\" rx=\"28\"/></svg>\n",
        "ds-icon-bug": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"m224 160c0-53 43-96 96-96s96 43 96 96v3.6c0 15.7-12.7 28.4-28.4 28.4h-135.1c-15.7 0-28.4-12.7-28.4-28.4v-3.6zm345.6 12.8c10.6 14.1 7.7 34.2-6.4 44.8l-97.8 73.3c5.3 8.9 9.3 18.7 11.8 29.1h98.8c17.7 0 32 14.3 32 32s-14.3 32-32 32h-96v32c0 2.6-.1 5.3-.2 7.9l83.4 62.5c14.1 10.6 17 30.7 6.4 44.8s-30.7 17-44.8 6.4l-63.1-47.3c-23.2 44.2-66.5 76.2-117.7 83.9v-230.2c0-13.3-10.7-24-24-24s-24 10.7-24 24v230.2c-51.2-7.7-94.5-39.7-117.7-83.9l-63.1 47.3c-14.1 10.6-34.2 7.7-44.8-6.4s-7.7-34.2 6.4-44.8l83.4-62.5c-.1-2.6-.2-5.2-.2-7.9v-32h-96c-17.7 0-32-14.3-32-32s14.3-32 32-32h98.8c2.5-10.4 6.5-20.2 11.8-29.1l-97.8-73.3c-14.1-10.6-17-30.7-6.4-44.8s30.7-17 44.8-6.4l108.8 81.6c12.3-5.1 25.8-8 40-8h112c14.2 0 27.7 2.8 40 8l108.8-81.6c14.1-10.6 34.2-7.7 44.8 6.4z\"/></svg>",
        "ds-icon-chevron-down": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"m297.4 470.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-169.4 169.4-169.4-169.3c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z\"/></svg>",
        "ds-icon-square": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M160 96h320c35.3 0 64 28.7 64 64v320c0 35.3-28.7 64-64 64H160c-35.3 0-64-28.7-64-64V160c0-35.3 28.7-64 64-64zm0 48c-8.8 0-16 7.2-16 16v320c0 8.8 7.2 16 16 16h320c8.8 0 16-7.2 16-16V160c0-8.8-7.2-16-16-16z\"/></svg>\n",
        "ds-icon-square-check": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"m480 96c35.3 0 64 28.7 64 64v320c0 35.3-28.7 64-64 64h-320c-35.3 0-64-28.7-64-64v-320c0-35.3 28.7-64 64-64zm-42 113.7c-10.7-7.8-25.7-5.4-33.5 5.3l-119.4 164.2-52.1-52.1c-9.4-9.4-24.6-9.4-33.9 0s-9.4 24.6 0 33.9l72 72c5 5 11.9 7.5 18.8 7s13.4-4.1 17.5-9.8l135.9-187c7.8-10.7 5.4-25.7-5.3-33.5z\"/></svg>",
        "ds-icon-rotate-left": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"m88 256h144c9.7 0 18.5-5.8 22.2-14.8s1.7-19.3-5.2-26.2l-46.7-46.7c75.3-58.6 184.3-53.3 253.5 15.9 75 75 75 196.5 0 271.5s-196.5 75-271.5 0c-10.2-10.2-19-21.3-26.4-33-9.5-14.9-29.3-19.3-44.2-9.8s-19.3 29.3-9.8 44.2c9.8 15.6 21.5 30.4 35.1 43.9 100 100 262 100 362 0s100-262 0-362c-94.2-94.3-243.7-99.7-344.3-16.2l-51.7-51.8c-6.9-6.8-17.2-8.9-26.2-5.2s-14.8 12.5-14.8 22.2v144c0 13.3 10.7 24 24 24z\"/></svg>",
        "ds-icon-calendar": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path fill-rule=\"evenodd\" d=\"m224 64c17.7 0 32 14.3 32 32v32h128v-32c0-17.7 14.3-32 32-32s32 14.3 32 32v32h32c35.3 0 64 28.7 64 64v288c0 35.3-28.7 64-64 64h-320c-35.3 0-64-28.7-64-64v-288c0-35.3 28.7-64 64-64h32v-32c0-17.7 14.3-32 32-32zm-64 192v224h320v-224z\"/></svg>",
        "ds-icon-plus": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"m352 128c0-17.7-14.3-32-32-32s-32 14.3-32 32v160h-160c-17.7 0-32 14.3-32 32s14.3 32 32 32h160v160c0 17.7 14.3 32 32 32s32-14.3 32-32v-160h160c17.7 0 32-14.3 32-32s-14.3-32-32-32h-160z\"/></svg>",
        "ds-icon-trash": "<svg viewBox=\"0 0 640 640\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"m232.7 69.9-8.7 26.1h-96c-17.7 0-32 14.3-32 32s14.3 32 32 32h384c17.7 0 32-14.3 32-32s-14.3-32-32-32h-96l-8.7-26.1c-4.4-13.1-16.6-21.9-30.4-21.9h-113.8c-13.8 0-26 8.8-30.4 21.9zm279.3 138.1h-384l21.1 323.1c1.6 25.3 22.6 44.9 47.9 44.9h246c25.3 0 46.3-19.6 47.9-44.9z\"/></svg>"
    };
    function mountSvgSprite() {
        const spriteId = `${USERSCRIPT.ID}-svg-sprite`;
        if (document.getElementById(spriteId)) return;
        const sprite = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        sprite.id = spriteId;
        sprite.style.cssText = "position: absolute; width: 0; height: 0;";
        sprite.setAttribute("aria-hidden", "true");
        sprite.innerHTML = Object.entries(ICON_REGISTRY).map(([iconId, source]) => buildSymbol(iconId, source)).join("");
        document.body.appendChild(sprite);
    }
    function buildSymbol(iconId, source) {
        const svg = getRequiredElement(new DOMParser().parseFromString(source, "image/svg+xml"), "svg");
        return `<symbol id="${iconId}" viewBox="${svg.getAttribute("viewBox")}">${svg.innerHTML.trim()}</symbol>`;
    }
    var App = class {
        injectButton = new InjectButton();
        widget = new Widget({
            onOpen: () => this.injectButton.setHidden(true),
            onClose: () => this.injectButton.setHidden(false),
            onPositionChange: (side) => this.injectButton.setPosition(side)
        });
        observer = new SpaObserver();
        init() {
            if (document.getElementById(USERSCRIPT.ID)) return;
            injectGlobalStyles();
            mountSvgSprite();
            this.widget.init();
            this.bindEvents();
            this.observer.start({
                onMutate: () => this.refreshInjection(),
                onUrlChange: () => this.handleUrlChange()
            });
            this.refreshInjection();
        }
        bindEvents() {
            bindActivation(this.injectButton.element, () => {
                const store = DigitalStoreRegistry.detectByLocation();
                if (store) this.widget.open(store);
            });
        }
        refreshInjection() {
            mountSvgSprite();
            this.widget.mount();
            const store = DigitalStoreRegistry.detectByLocation();
            if (!store || store.hasRelease?.() === false) {
                this.injectButton.element.remove();
                removeProviderStyles();
                return;
            }
            if (!this.injectButton.element.isConnected) {
                document.querySelector(".discogs-submitter__inject")?.remove();
                document.body.appendChild(this.injectButton.element);
            }
            injectProviderStyles(store.id, DigitalStoreRegistry.getStyles(store.id));
        }
        handleUrlChange() {
            this.widget.reset();
            this.injectButton.element.remove();
        }
    };
    new App().init();
})();
