import path from 'node:path';
import { defineConfig } from 'vite';
import monkey from 'vite-plugin-monkey';
import pkg from './package.json' with { type: 'json' };

const RAW_URL = 'https://raw.githubusercontent.com/denis-g/userscript-discogs-submitter/master';

export default defineConfig({
  plugins: [
    monkey({
      entry: 'src/index.ts',
      build: {
        fileName: pkg.main,
        autoGrant: false,
      },
      server: {
        open: false,
      },
      userscript: {
        'name': 'Discogs Submitter',
        'namespace': pkg.name,
        'version': pkg.version,
        'description': pkg.description,
        'author': pkg.author,
        'license': pkg.license,
        'icon': `${RAW_URL}/src/assets/icons/logo.svg`,
        'updateURL': `${RAW_URL}/${pkg.main}`,
        'downloadURL': `${RAW_URL}/${pkg.main}`,
        'supportURL': pkg.bugs.url,
        'homepage': pkg.homepage,
        'match': [
          'https://*.bandcamp.com/album/*',
          'https://*.bandcamp.com/track/*',
          // The archive also serves addresses without the scheme, so the wildcard takes it
          'https://web.archive.org/web/*/*.bandcamp.com*',
          'https://*.qobuz.com/*',
          'https://web.archive.org/web/*/*qobuz.com*/album/*',
          'https://web.archive.org/web/*/*junodownload.com*/*',
          'https://*.beatport.com/*',
          'https://web.archive.org/web/*/*beatport.com*/release/*',
          'https://*.7digital.com/artist/*/release/*',
          'https://web.archive.org/web/*/*7digital.com*/artist/*/release/*',
          'https://bleep.com/*',
          'https://web.archive.org/web/*/bleep.com*/*',
          'https://*.hdtracks.com/*',
          'https://web.archive.org/web/*/*hdtracks.com*/*',
          'https://boomkat.com/*',
          'https://web.archive.org/web/*/*boomkat.com*/artists/*',
          // The addresses of the store and of the player on `www.amazon.*`, every country
          'https://web.archive.org/web/*/*amazon.*/albums/*',
          'https://*.amazon.co.jp/*',
          'https://*.amazon.com/*',
          'https://*.amazon.ae/*',
          'https://*.amazon.co.uk/*',
          'https://*.amazon.it/*',
          'https://*.amazon.in/*',
          'https://*.amazon.eg/*',
          'https://*.amazon.com.au/*',
          'https://*.amazon.nl/*',
          'https://*.amazon.ca/*',
          'https://*.amazon.sa/*',
          'https://*.amazon.sg/*',
          'https://*.amazon.se/*',
          'https://*.amazon.es/*',
          'https://*.amazon.de/*',
          'https://*.amazon.com.tr/*',
          'https://*.amazon.com.br/*',
          'https://*.amazon.fr/*',
          'https://*.amazon.com.be/*',
          'https://*.amazon.pl/*',
          'https://*.amazon.com.mx/*',
          'https://*.amazon.cn/*',
        ],
        'connect': [
          'discogs.com',
          // Bandcamp
          'bandcamp.com',
          'bcbits.com',
          // Qobuz
          'qobuz.com',
          'static.qobuz.com',
          // Covers of archived pages, Juno Download among them
          'web.archive.org',
          // Beatport
          'beatport.com',
          'api.beatport.com',
          'geo-media.beatport.com',
          // 7digital
          '7digital.com',
          'api.7digital.com',
          'artwork-cdn.7static.com',
          // Amazon Music
          'm.media-amazon.com',
          // Bleep
          'cloudfront.net',
          // HDtracks
          'cdn.hdtracks.com',
          // Boomkat
          'images.boomkat.com',
        ],
        'grant': [
          'GM_xmlhttpRequest',
          'GM_setClipboard',
          'GM_openInTab',
          'GM_getValue',
          'GM_setValue',
          'GM_info',
          'unsafeWindow',
        ],
        'run-at': 'document-end',
      },
    }),
  ],
  build: {
    outDir: './',
    emptyOutDir: false,
    minify: false,
    cssMinify: true,
    target: ['esnext'],
    // Minimum supported browsers
    // https://caniuse.com/mdn-css_properties_field-sizing_content
    cssTarget: [
      'chrome123',
      'firefox152',
    ],
  },
  resolve: {
    alias: {
      '~': path.resolve(import.meta.dirname, './'),
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
