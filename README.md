<div align="center">

<p><img src="https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/assets/logo.png" style="width: 300px;" alt="" /></p>

![Make Draft Great Again](https://img.shields.io/badge/Make_Draft_Great-Again-dc3545.svg?style=for-the-badge&logo=discogs)
[![Install Discogs Submitter](https://img.shields.io/badge/Install_Script-Now-28a745.svg?style=for-the-badge&logo=tampermonkey)](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/discogs-submitter.user.js)
[![Greasy Fork](https://img.shields.io/badge/Greasy_Fork-View-35b5dc.svg?style=for-the-badge&logo=greasyfork)](https://greasyfork.org/en/scripts/574902-discogs-submitter)

</div>

---

# Discogs Submitter

## Description

**Discogs Submitter** is a userscript that copies music releases from digital stores to the Discogs database.
It reads the metadata from the release page, formats it by the Discogs guidelines and submits it as a draft. It never publishes a release: you review each draft on Discogs yourself.

### Supported Digital Stores

| Store                      | Release page URL pattern                                        | Catalog Number | BPM info | 24-bit | Hi-Res Cover | Web Archive |
| -------------------------- | --------------------------------------------------------------- | :------------: | :------: | :----: | :----------: | :---------: |
| **Bandcamp**               | `*.bandcamp.com/album/*`, `*.bandcamp.com/track/*`              |       🟡       |    🟡    |   ✅   |      ✅      |     ✅      |
| **Qobuz**                  | `www.qobuz.com/*/album/*`                                       |       ❌       |    ❌    |   ✅   |      ✅      |     ✅      |
| **Juno Download** (closed) | `web.archive.org/web/*/*junodownload.com/products/*`            |       ✅       |    ✅    |   ❌   |      ❌      |     ✅      |
| **Beatport**               | `*.beatport.com/release/*/*`                                    |       ✅       |    ✅    |   ❌   |      ✅      |     ✅      |
| **7digital**               | `*.7digital.com/artist/*/release/*`                             |       ❌       |    ❌    |   ✅   |      ❌      |     ✅      |
| **Amazon Music**           | `music.amazon.*/albums/*`, `www.amazon.*/music/player/albums/*` |       ❌       |    ❌    |   ❌   |      ❌      |     ✅      |
| **Bleep**                  | `bleep.com/release/*`                                           |       ✅       |    ❌    |   ✅   |      ❌      |     ✅      |
| **HDtracks**               | `*.hdtracks.com/#/album/*`                                      |       ❌       |    ❌    |   ✅   |      ✅      |     🟡      |
| **Boomkat**                | `boomkat.com/artists/*/releases/*/*`                            |       ✅       |    ❌    |   ✅   |      ✅      |     🟡      |

<div><sup><strong>Bandcamp</strong>: The catalog number is taken from the title (`[ABC001] Album Title`, `Album Title - ABC001`), the credits or the description, the BPM from the track titles. A number and the name of the artist are cut off the title. On the page of an artist of a label, the label comes from the link "more from ..." to it. An account named like a label (`Label Name Records`) stays the label when the release has another artist: the link may lead to a shop. In the Web Archive the home page of a band works too, if it shows a release.</sup></div>
<div><sup><strong>Juno Download</strong>: The store no longer works. Its releases are available only as pages saved by the Web Archive. Cover art maximum size is 700x700, pages saved before 2020 have only 150x150.</sup></div>
<div><sup><strong>7digital</strong>: Cover art maximum size is 800x800, definitely available for all releases.</sup></div>
<div><sup><strong>Boomkat</strong>: The tracklist, catalog number and date are those of the download. Without a download they come from the first format on the page. A release without a tracklist gets no button.</sup></div>
<div><sup><strong>24-bit</strong>: The script fills in <code>24-bit</code> when the page shows it for the release; on Bleep only for WAV, its FLAC is 16-bit, and on HDtracks not for DSF, which holds 1-bit audio. Beatport does not show the bit depth, so there you type it yourself.</sup></div>
<div><sup><strong>Web Archive</strong>: Almost all sites had different designs and layouts in different years. HDtracks is read from the pages of 2013 - 2019, the later ones are saved empty. Boomkat is read only at <code>/artists/*/releases/*</code>, the older <code>/products/*</code> were saved without the tracks. A saved page without tracks gets no button, and its cover is the one of the page.</sup></div>

### Screenshots

![Discogs Draft](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/discogs.png)

<details open>
<summary>Bandcamp</summary>

![Discogs Submitter - Bandcamp](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/bandcamp.png)

</details>

<details>
<summary>Qobuz</summary>

![Discogs Submitter - Qobuz](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/qobuz.png)

</details>

<details>
<summary>Juno Download</summary>

![Discogs Submitter - Juno Download](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/junodownload.png)

</details>

<details>
<summary>Beatport</summary>

![Discogs Submitter - Beatport](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/beatport.png)

</details>

<details>
<summary>7digital</summary>

![Discogs Submitter - 7digital](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/7digital.png)

</details>

<details>
<summary>Amazon Music</summary>

![Discogs Submitter - Amazon Music](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/amazonmusic.png)

</details>

<details>
<summary>Bleep</summary>

![Discogs Submitter - Bleep](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/bleep.png)

</details>

<details>
<summary>HDtracks</summary>

![Discogs Submitter - HDtracks](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/hdtracks.png)

</details>

<details>
<summary>Boomkat</summary>

![Discogs Submitter - Boomkat](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/screenshots/boomkat.png)

</details>

## Features

- **Metadata Extraction:** Reads the artists (`VA` becomes `Various`), title, label, catalog number, release date and the tracklist with track artists. A label with the same name as the primary artist (in any case) becomes `Not On Label (Artist Name Self-released)`. A compiler named in the title or the description (e.g., "Compiled by..." or "Selected by...") becomes a credit; the release keeps the artist of the page.
- **Interactive Editing:** Every field of the preview can be edited before you send the data to Discogs. Release artists, track artists and credits (with their roles) can also be added or removed. Correcting an artist name in one place corrects it in the whole release: album, tracks and credits. An artist added to the release or removed from it changes the same way in the tracks that had the artists of the release; adding or removing one in a track changes only that track. The release date has a native date picker. The country and the roles of a credit are chosen from lists with a search, several roles for one artist too; the roles are those of the Discogs Credits List without instruments and voices.
- **Dark Theme & Docking:** The theme menu in the header offers Light, Dark and Auto. Auto takes the theme of the store's page, or the one of your system when the page does not show it. The menu next to it docks the widget to the left, the right or the bottom of the window; at the bottom the release and the track list stand side by side. Drag the inner edge of the widget to change its width, or its height at the bottom; a double click on the edge brings the default size back. The theme, the side and the size are remembered on every store.
- **About:** The "i" button next to the submit button shows the installed version and the links to the homepage, the bug report form and the support page of the author.
- **Credit Extraction:** Finds credits in titles and descriptions and moves them to the credits of the track or the release.
- **Normalization:** Removes technical tags, standardizes punctuation and fixes the letter case.
- **Cover Art & BPM:** Uploads the cover art to the draft and adds the BPM to the release notes when the store shows it.
- **Bonus Tracks:** The release notes name the tracks the store marks as bonus: `Track 5 is a bonus track.`

## Normalization & Transformations

### Smart Capitalization

The script applies Title Case to names and titles in any alphabet. It keeps stylistic casing (e.g., `Sci-Fi`, `iPhone`) and common abbreviations. Abbreviations that are also words (`VA`, `OG`, `EST`) and the country of an artist (`Artist Name (FR)`) stay in capitals only where the store writes them so.

- **Standardization:** `yet another track (super mix)` → `Yet Another Track (Super Mix)`, `LIVE AT LONDON` → `Live At London`.
- **Preserved Abbreviations:** `DJ`, `VIP`, `EP`, `UK`, etc.
- **Roman Numerals:** `Part ii` → `Part II`, `Volume Xxi` → `Volume XXI`. Words that look like a numeral stay words: `Mix`, `Liv`.
- **Dotted Abbreviations:** `A.I.`, `U.S.A.` are preserved in uppercase.
- **Mixed Case:** `McDonald's`, `bOOm` are preserved exactly as written.
- **Punctuation:** Normalizes apostrophes (`‘`, `’`, `` ` ``, `´` → `'`) and cleans whitespace around parentheses.

### Title Cleaning

Common technical suffixes and bracketed tags are removed from titles, for example:

- `Track Title (Original Mix)` → `Track Title`
- `Track Title [Explicit]` → `Track Title`
- `Album Title - 24 bit` → `Album Title`
- `Track Title (156 bpm)` → `Track Title`; a BPM that names the version stays: `Track Title (156 BPM Mix)`
- `Track Title - Bonus Track`, `Bonus: Track Title` → `Track Title`, and the release notes name the bonus track

### Format Descriptions

The words of a release title also select the format descriptions, even when the cleaning removes them from the title:

- `Album Title (Remastered)` → `Remastered`; `Album Title (Compiled by Artist Name)` → `Compilation`; `Album Title (DJ Mix)` or `Album Title (Mixed by Artist Name)` → `Mixed`.
- `Track Title - Single`, `Track Title (Single)`, `Track Title Single` → `Single`, but not `Every Single Day`.

### Artist in the Track Title

Bandcamp and Juno Download may name the artist of a track in its title: `Artist Name - Track Title` → Artist: `Artist Name`, Title: `Track Title`. A numbered part or a word such as "Intro" is no artist: `Vol. 1 - Track Title` and `Intro - Track Title` stay whole.

### Credit Extraction

The script looks for artist credits in titles and release descriptions. Each one becomes a credit entry, and most are removed from the title:

- **Features:** `Track Title (feat. Artist Name)` → Title: `Track Title`, Featuring: `Artist Name`. A lowercase `f.` in front of a name means the same. A featured artist is credited once: not among the artists of the track too, and not on the release when a track has the credit.
- **Remixes (Type A):** `Track Title (Remix By Artist Name)` → Title: `Track Title (Remix By Artist Name)`, Remix: `Artist Name`.
- **Remixes (Type B):** `Track Title (Artist Name Remix)` → Title: `Track Title (Artist Name Remix)`, Remix: `Artist Name`.
- **Remixes (Type C):** `Track Title (Artist Name's Remix)` → Title: `Track Title (Artist Name's Remix)`, Remix: `Artist Name`.
- **Multiple Remixers:** `Track Title (Artist One & Artist Two Remix)` → Title: `Track Title (Artist One & Artist Two Remix)`, Remix: `Artist One` & `Artist Two`.
- **Version Numbers:** The number of a version is no remixer: `Track Title (Mix One)` and `Track Title (Version 2)` get no credit.
- **Production:** `Track Title (prod. by Artist Name)` → Title: `Track Title`, Producer: `Artist Name`.
- **Combined Roles:** `Track Title (Written & Produced by Artist Name)` → Title: `Track Title`, Producer, Written-By: `Artist Name`. The brackets are optional. A "Mixed" or "Edited" without brackets or next to other roles is skipped, as it names the engineer.
- **Release Title:** `Album Title (feat. Artist One) (Artist Two Remix)` → Title: `Album Title (Artist Two Remix)`, Featuring: `Artist One`. A remixer named in the release title is credited only on the track.
- **Descriptions:** In the text of a Bandcamp release the studio, the client and web addresses are left out: `Mastered by Artist Name at Studio Name` → Mastered By: `Artist Name`. Ordinary words are no names: `featuring band photos` gets no credit.
- **DJ Mixes:** `Album Title (Mixed by Artist Name)` → Title: `Album Title`, DJ Mix: `Artist Name`. `(Compiled & Mixed by Artist Name)` gives both Compiled By and DJ Mix. Only in the title of a release; in the text of a Bandcamp release `Mixed by` names the engineer.
- **Musicians:** Instruments and voices get no credit: `Artist Name - guitar, bass` is left out. Add such credits yourself in the draft on Discogs.

### Artist Joiner Parsing

A string with several artists is split by common joiners:

- `Artist One, Artist Two & Artist Three` → `Artist One` (join: `,`), `Artist Two` (join: `&`), `Artist Three`.
- `Artist One Presents Artist Two` → `Artist One` (join: `Presents`), `Artist Two`, and the credit Presenter: `Artist One`.
- `Artist One aka Artist Two` → `Artist One`: Discogs credits the name in front of "aka".

A Bandcamp release with four or more track artists becomes `Various` when the artist of the page neither performs nor remixes any of its tracks: the page of a label names the label there.

### Distributors

`DistroKid`, its `1234567 Records DK` and `SoundCloud Direct` are distribution services, not labels. When a store shows one as the label, the script sets `Not On Label` and drops the catalog number.

## Supported Credit Roles

These Discogs roles are recognized in track titles and release descriptions:

```text
Featuring, Presenter, Remix, DJ Mix, Compiled By, Curated By, Performer
Producer, Written-By, "Written-By, Producer", Mastered By, Artwork
```

These are recognized only in the text of a Bandcamp release:

```text
Engineer, Mixed By, Recorded By, Photography By, Music By, Lyrics By, Words By, Arranged By
```

## Usage Guide

1. Open a music release page on any supported store.
2. Click the **Discogs Submitter** button (fixed at the right edge of the page, or at the left or bottom one if you docked the widget there).
3. The widget opens and parses the data.
4. **Review and Edit:** Check the preview and fix what the script missed or got wrong. A changed field turns green and gets a **Restore** button (↺), which reverts it to its parsed value (added entries, credit roles, artist joins and the format have none). An empty title, label or track title is yellow, and the status counts such fields. Use the **Add** button (+) to append a new artist or credit, and the **Remove** button (the trash can) to delete one. The **Restore all** button (next to Submit) discards every edit and reverts the whole release to the parsed data. Moving to another page of the store closes the widget and discards the edits.
5. **Format & Description:** Select the primary **Format** (e.g., `WAV`, `FLAC`, `MP3`) and any additional **Descriptions** (e.g., `Album`, `EP`, `Reissue`). Other details go into the free-text field. The script fills in `320 kbps` for MP3, and `24-bit` for the other formats when the store shows it for the release; clear or replace the text if your files differ.
6. **Submit to Discogs:** Click **Submit to Discogs** to create your draft. A new tab will open with the Discogs release editor. If Discogs does not confirm the draft (e.g., on a timeout), check your drafts before submitting again: it may already exist.
7. **Add the genre and style:** The script does not fill them in. Choose them in the draft on Discogs before you publish it.

## Installation

### Install a Userscript Manager

- [**Tampermonkey**](https://www.tampermonkey.net): Chrome, Microsoft Edge, Safari, Opera Next, and Firefox
- [**Violentmonkey**](https://violentmonkey.github.io): Chrome, Microsoft Edge, and Firefox

The widget is built for Chrome 123, Firefox 152 and newer versions.

### Install the Script

[![Install Discogs Submitter](https://img.shields.io/badge/Install_Script-Now-28a745.svg?style=for-the-badge&logo=tampermonkey)](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/discogs-submitter.user.js)

## Something got broken?

Found a bug or have a feature request?

[![**Report a Bug**](https://img.shields.io/badge/Report_a_Bug-Issue-ffc107.svg?style=for-the-badge&logo=github)](https://github.com/denis-g/userscript-discogs-submitter/issues/new?template=bug_report.yml)
[![**Feature Request**](https://img.shields.io/badge/Feature-Request-17a2b8.svg?style=for-the-badge&logo=github)](https://github.com/denis-g/userscript-discogs-submitter/issues/new?template=feature_request.yml)

## Contributing

The development setup, the coding rules and the steps to add a store are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Hall of Fame

<img src="https://contrib.rocks/image?repo=denis-g/userscript-discogs-submitter" alt="Contributors" />

## License

[MIT](LICENSE.md)

---

<div align="center">

<a href="https://buymeacoffee.com/denis_g">
<sub>Made with <font color="#dc3545">♥</font> for music</sub>
</a>

</div>
