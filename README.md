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
| **Qobuz**                  | `www.qobuz.com/*/album/*`                                       |       ❌       |    ❌    |   ✅   |      ✅      |     ❌      |
| **Juno Download** (closed) | `web.archive.org/web/*/*junodownload.com/products/*`            |       ✅       |    ✅    |   ❌   |      ❌      |   ✅ only   |
| **Beatport**               | `*.beatport.com/release/*/*`                                    |       ✅       |    ✅    |   ✅   |      ✅      |     ❌      |
| **7digital**               | `*.7digital.com/artist/*/release/*`                             |       ❌       |    ❌    |   ✅   |      ❌      |     ❌      |
| **Amazon Music**           | `music.amazon.*/albums/*`, `www.amazon.*/music/player/albums/*` |       ❌       |    ❌    |   ❌   |      ❌      |     ❌      |
| **Bleep**                  | `bleep.com/release/*`                                           |       ✅       |    ❌    |   ✅   |      ❌      |     🟡      |
| **HDtracks**               | `*.hdtracks.com/#/album/*`                                      |       ❌       |    ❌    |   ✅   |      ✅      |     ❌      |
| **Boomkat**                | `boomkat.com/artists/*/releases/*/*`                            |       ✅       |    ❌    |   ✅   |      ✅      |     ❌      |

<div><sup><strong>Bandcamp</strong>: The catalog number and BPM are taken from the release credits and description. In the Web Archive the home page of a band works too, if it shows a release.</sup></div>
<div><sup><strong>Juno Download</strong>: The store no longer works. Its releases are available only as pages saved by the Web Archive. Cover art maximum size is 700x700, pages saved before 2020 have only 150x150.</sup></div>
<div><sup><strong>7digital</strong>: Cover art maximum size is 800x800, definitely available for all releases.</sup></div>
<div><sup><strong>Boomkat</strong>: The tracklist, catalog number and date are those of the download. Without a download they come from the first format on the page. A release without a tracklist gets no button.</sup></div>
<div><sup><strong>Web Archive</strong>: Almost all sites had different designs and layouts in different years.</sup></div>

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

- **Metadata Extraction:** Reads the artists (`VA` becomes `Various`), title, label, catalog number, release date and the tracklist with track artists. A label with the same name as the primary artist (in any case) becomes `Not On Label (Artist Name Self-released)`. When a release is a compilation (e.g., "Compiled by..." or "Selected by..."), the compiler becomes the primary release artist.
- **Interactive Editing:** Every field of the preview can be edited before you send the data to Discogs. Release artists, track artists and credits (with their roles) can also be added or removed. Correcting an artist name in one place corrects it in the whole release: album, tracks and credits. The release date has a native date picker, and the country list has a search.
- **Credit Extraction:** Finds credits in titles and descriptions and moves them to the credits of the track or the release.
- **Normalization:** Removes technical tags, standardizes punctuation and fixes the letter case.
- **Cover Art & BPM:** Uploads the cover art to the draft and adds the BPM to the release notes when the store shows it.

## Normalization & Transformations

### Smart Capitalization

The script applies Title Case to names and titles in any alphabet. It keeps stylistic casing (e.g., `Sci-Fi`, `iPhone`) and common abbreviations.

- **Standardization:** `yet another track (super mix)` → `Yet Another Track (Super Mix)`, `LIVE AT LONDON` → `Live At London`.
- **Preserved Abbreviations:** `DJ`, `VIP`, `EP`, `UK`, `I`, `II`, `III`, etc.
- **Dotted Abbreviations:** `A.I.`, `U.S.A.` are preserved in uppercase.
- **Mixed Case:** `McDonald's`, `bOOm` are preserved exactly as written.
- **Punctuation:** Normalizes apostrophes (`’`, `` ` ``, `´` → `'`) and cleans whitespace around parentheses.

### Title Cleaning

Common technical suffixes and bracketed tags are removed from titles, for example:

- `Track Title (Original Mix)` → `Track Title`
- `Track Title [Explicit]` → `Track Title`
- `Album Title - 24 bit` → `Album Title`
- `Track Title (156 bpm)` → `Track Title`
- `Track Title - Bonus Track` → `Track Title`

### Artist in the Track Title

Bandcamp and Juno Download may name the artist of a track in its title: `Artist Name - Track Title` → Artist: `Artist Name`, Title: `Track Title`. A numbered part or a word such as "Intro" is no artist: `Vol. 1 - Track Title` and `Intro - Track Title` stay whole.

### Credit Extraction

The script looks for artist credits in titles and release descriptions. Each one becomes a credit entry, and most are removed from the title:

- **Features:** `Track Title (feat. Artist Name)` → Title: `Track Title`, Featuring: `Artist Name`.
- **Remixes (Type A):** `Track Title (Remix By Artist Name)` → Title: `Track Title (Remix By Artist Name)`, Remix: `Artist Name`.
- **Remixes (Type B):** `Track Title (Artist Name Remix)` → Title: `Track Title (Artist Name Remix)`, Remix: `Artist Name`.
- **Remixes (Type C):** `Track Title (Artist Name's Remix)` → Title: `Track Title (Artist Name's Remix)`, Remix: `Artist Name`.
- **Multiple Remixers:** `Track Title (Artist One & Artist Two Remix)` → Title: `Track Title (Artist One & Artist Two Remix)`, Remix: `Artist One` & `Artist Two`.
- **Version Numbers:** The number of a version is no remixer: `Track Title (Mix One)` and `Track Title (Version 2)` get no credit.
- **Production:** `Track Title (prod. by Artist Name)` → Title: `Track Title`, Producer: `Artist Name`.
- **Combined Roles:** `Track Title (Written & Produced by Artist Name)` → Title: `Track Title`, Producer, Written-By: `Artist Name`. The brackets are optional. A "Mixed" or "Edited" without brackets or next to other roles is skipped, as it names the engineer.
- **Release Title:** `Album Title (feat. Artist One) (Artist Two Remix)` → Title: `Album Title (Artist Two Remix)`, Featuring: `Artist One`. A remixer named in the release title is credited only on the track.

### Artist Joiner Parsing

A string with several artists is split by common joiners:

- `Artist One, Artist Two & Artist Three` → `Artist One` (join: `,`), `Artist Two` (join: `&`), `Artist Three`.

### Distributors

`DistroKid` and `SoundCloud Direct` are distribution services, not labels. When a store shows one as the label, the script sets `Not On Label` and drops the catalog number.

## Supported Credit Roles

These Discogs roles are recognized in track titles and release descriptions:

```text
Featuring, Remix, DJ Mix, Compiled By, Curated By, Performer
Producer, Written-By, "Written-By, Producer", Mastered By, Artwork
```

## Usage Guide

1. Open a music release page on any supported store.
2. Click the **Discogs Submitter** button (fixed at the right edge of the page).
3. The widget opens and parses the data.
4. **Review and Edit:** Check the preview and fix what the script missed or got wrong. Use the **Restore** button (↺) to revert an original field to its parsed value (added entries have no Restore button), the **Add** button (+) to append a new artist or credit, and the **Remove** button (×) to delete one. The **Restore all** button (next to Submit) discards every edit and reverts the whole release to the parsed data. Moving to another page of the store closes the widget and discards the edits.
5. **Format & Description:** Select the primary **Format** (e.g., `WAV`, `FLAC`, `MP3`) and any additional **Descriptions** (e.g., `Album`, `EP`, `Reissue`). Other details, such as `24-bit` or the bitrate of an MP3 (`320 kbps` by default), go into the free-text field.
6. **Submit to Discogs:** Click **Submit to Discogs** to create your draft. A new tab will open with the Discogs release editor. If Discogs does not confirm the draft (e.g., on a timeout), check your drafts before submitting again: it may already exist.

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
