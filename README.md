<div align="center">

<p><img src="https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/assets/logo.png" style="width: 300px;" alt="" /></p>

![Make Draft Great Again](https://img.shields.io/badge/Make_Draft_Great-Again-dc3545.svg?style=for-the-badge&logo=discogs)
[![Install Discogs Submitter](https://img.shields.io/badge/Install_Script-Now-28a745.svg?style=for-the-badge&logo=tampermonkey)](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/discogs-submitter.user.js)
[![Greasy Fork](https://img.shields.io/badge/Greasy_Fork-View-35b5dc.svg?style=for-the-badge&logo=greasyfork)](https://greasyfork.org/en/scripts/574902-discogs-submitter)

</div>

---

# Discogs Submitter

## Description

**Discogs Submitter** is a userscript designed to automate the process of migrating music releases from popular digital stores to the Discogs database.
It extracts metadata from the source page, normalizes it to meet Discogs formatting standards, and submits it directly as a "Draft".

### Supported Digital Stores

| Store             | Release page URL pattern            | Catalog Number | BPM info | 24-bit | Hi-Res Cover | Web Archive |
| ----------------- |-------------------------------------| :------------: | :------: | :----: |:------------:|:-----------:|
| **Bandcamp**      | `*.bandcamp.com/album/*`, `*.bandcamp.com/track/*` |       🟡       |    🟡    |   ✅   |       ✅      |     ✅       |
| **Qobuz**         | `www.qobuz.com/*/album/*`           |       ❌       |    ❌    |   ✅   |      ✅       |      ❌      |
| **Juno Download** (closed) | `web.archive.org/web/*/*.junodownload.com/products/*` |       ✅       |    ✅    |   ❌   |      ❌       |      ✅ only      |
| **Beatport**      | `*.beatport.com/release/*/*`        |       ✅       |    ✅    |   ✅   |      ✅       |      ❌      |
| **7digital**      | `*.7digital.com/artist/*/release/*` |       ❌       |    ❌    |   ✅   |      ❌       |      ❌      |
| **Amazon Music**  | `music.amazon.*/albums/*`, `www.amazon.*/music/player/albums/*` |       ❌       |    ❌    |   ❌   |      ❌       |      ❌      |
| **Bleep**         | `bleep.com/release/*`               |       ✅       |    ❌    |   ✅   |      ❌       |      🟡      |
| **HDtracks**      | `*.hdtracks.com/#/album/*`          |       ❌       |    ❌    |   ✅   |      ✅       |      ❌      |
| **Boomkat**       | `boomkat.com/artists/*/releases/*/*` |       ✅       |    ❌    |   ✅   |      ✅       |      ❌      |

<div><sup><strong>Bandcamp</strong>: Catalog number and BPM extraction relies on both the release credits and description.</sup></div>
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

## Features

- **Metadata Extraction:** Automatically parses artist names (`VA` normalization), release titles, label names (with case-insensitive `Self-released` support), catalog numbers, release dates, and complete tracklists with track artists. If a release is identified as a compilation (e.g., contains "Compiled by..." or "Selected by..."), the compiler is automatically prioritized as the primary release artist.
- **Interactive Editing:** **Every field** in the widget preview is directly editable. You can fix misparsed metadata, adjust track titles, or swap labels on the fly before sending the data to Discogs. Release artists, track artists, and credits (including their roles) can also be **added or removed** on the fly — even when a release starts with a single artist. Correcting an artist name in one place corrects it in the whole release: album, tracks, and credits. The release date has a native date picker, and the country list has a search.
- **Credit Extraction:** Automatically identifies and extracts credit roles from titles and descriptions, moving them to the "Extra Artists" section while keeping the original title text clean.
- **Smart Normalization:** Automatically filters out technical tags, standardizes punctuation, and applies intelligent casing to all fields.
- **Cover Art & BPM:** Automatically fetches and attaches cover art, ensuring BPM data is included in the Discogs release notes when available.

## Normalization & Transformations

### Smart Capitalization

The script applies a Unicode-aware Title Case to all fields, ensuring consistent formatting regardless of the source. It preserves stylistic casing (e.g., `Sci-Fi`, `iPhone`) and handles common abbreviations.

- **Standardization:** `yEt AnOtHeR tRaCk (sUpEr MiX)` → `Yet Another Track (Super Mix)`, `LIVE AT LONDON` → `Live At London`.
- **Preserved Abbreviations:** `DJ`, `VIP`, `EP`, `UK`, `I`, `II`, `III`, etc.
- **Dotted Abbreviations:** `A.I.`, `U.S.A.` are preserved in uppercase.
- **Mixed Case:** `McDonald's`, `bOOm` are preserved exactly as written.
- **Punctuation:** Normalizes apostrophes (`’`, `` ` ``, `´` → `'`) and cleans whitespace around parentheses.

### Title Cleaning

To meet Discogs standards, common technical suffixes and bracketed tags are removed from track titles:
- `Track Title (Original Mix)` → `Track Title`
- `Track Title [Explicit]` → `Track Title`
- `Album Name - 24 bit` → `Album Name`
- `Track Title (156 bpm)` → `Track Title`
- `Track Title - Bonus Track` → `Track Title`

And more...

### Credit Extraction & Movement

The script scans track titles and release descriptions for artist credits. When found, it creates a `Credit` entry and (in most cases) removes the credit from the title to keep it clean.

- **Features:** `Track Title (feat. Artist Name)` → Title: `Track Title`, Featuring: `Artist Name`.
- **Remixes (Type A):** `Track Title (Remix By Artist Name)` → Title: `Track Title (Remix By Artist Name)`, Remix: `Artist Name`.
- **Remixes (Type B):** `Track Title (Artist Name Remix)` → Title: `Track Title (Artist Name Remix)`, Remix: `Artist Name`.
- **Remixes (Type C):** `Track Title (Artist Name's Remix)` → Title: `Track Title (Artist Name's Remix)`, Remix: `Artist Name`.
- **Multiple Remixers:** `Track Title (Artist One & Artist Two Remix)` → Title: `Track Title (Artist One & Artist Two Remix)`, Remix: `Artist One` & `Artist Two`.
- **Production:** `Track Title (prod. by Artist Name)` → Title: `Track Title`, Producer: `Artist Name`.
- **Release Title:** `Album Title (feat. Artist One) (Artist Two Remix)` → Title: `Album Title (Artist Two Remix)`, Featuring: `Artist One`. A remixer named in the release title is credited only on the track.

And more...

### Artist Joiner Parsing

Artist strings are automatically split into individual artists using common joiners:
- `Artist One, Artist Two & Artist Three` → `Artist One` (join: `,`), `Artist Two` (join: `&`), `Artist Three`.

### Distributors

`DistroKid` and `SoundCloud Direct` are distribution services, not labels. When a store shows one as the label, the script sets `Not On Label` and drops the catalog number.

## Supported Credit Roles

The userscript parses track titles and release descriptions for the following credit roles, automatically mapping them to the correct Discogs format:

```text
Featuring, Remix, DJ Mix
Compiled By, Artwork, Producer, Mastered By, Written-By
```

## Usage Guide

1. Open a music release page on any supported store.
2. Click the **Discogs Submitter** button (usually located near the album buy/download controls).
3. The floating widget will appear and parse the data automatically.
4. **Review and Edit:** All fields in the preview area are manually editable. If the script misses something or formats it incorrectly, you can fix it directly in the widget. Use the **Restore** button (↺) to revert an original field to its parsed value (added entries have no Restore button), the **Add** button (+) to append a new artist or credit, and the **Remove** button (×) to delete one. The **Restore all** button (next to Submit) discards every edit and reverts the whole release to the parsed data. Moving to another page of the store closes the widget and discards the edits.
5. **Format & Description:** Select the primary **Format** (e.g., `WAV`, `FLAC`, `MP3`) and any additional **Descriptions** (e.g., `24-bit`, `Album`, `EP`). For MP3, you can specify the bitrate (default is `320 kbps`) in the free-text field.
6. **Submit to Discogs:** Click **Submit to Discogs** to create your draft. A new tab will open with the Discogs release editor. If Discogs does not confirm the draft (e.g., on a timeout), check your drafts before submitting again: it may already exist.

## Installation

### Install a Userscript Manager

- [**Tampermonkey**](https://www.tampermonkey.net): Chrome, Microsoft Edge, Safari, Opera Next, and Firefox
- [**Violentmonkey**](https://violentmonkey.github.io): Chrome, Microsoft Edge, and Firefox

### Install the Script

[![Install Discogs Submitter](https://img.shields.io/badge/Install_Script-Now-28a745.svg?style=for-the-badge&logo=tampermonkey)](https://github.com/denis-g/userscript-discogs-submitter/raw/refs/heads/master/discogs-submitter.user.js)

## Something got broken?

Found a bug or have a feature request?

[![**Report a Bug**](https://img.shields.io/badge/Report_a_Bug-Issue-ffc107.svg?style=for-the-badge&logo=github)](https://github.com/denis-g/userscript-discogs-submitter/issues/new?template=bug_report.yml)
[![**Feature Request**](https://img.shields.io/badge/Feature-Request-17a2b8.svg?style=for-the-badge&logo=github)](https://github.com/denis-g/userscript-discogs-submitter/issues/new?template=feature_request.yml)

## Hall of Fame

<img src="https://contrib.rocks/image?repo=denis-g/userscript-discogs-submitter" alt="Contributors" />

---

<div align="center">

<a href="https://buymeacoffee.com/denis_g">
<sub>Made with <font color="#dc3545">♥</font> for music</sub>
</a>

</div>
