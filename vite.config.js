import path from 'node:path';
import { defineConfig } from 'vite';
import monkey from 'vite-plugin-monkey';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    monkey({
      entry: 'src/index.ts',
      build: {
        fileName: 'discogs-submitter.user.js',
        autoGrant: false,
      },
      server: {
        open: false,
      },
      userscript: {
        'name': 'Discogs Submitter',
        'namespace': `${pkg.name}`,
        'version': `${pkg.version}`,
        'description': `${pkg.description}`,
        'author': `${pkg.author}`,
        'license': `${pkg.license}`,
        'icon': 'https://raw.githubusercontent.com/denis-g/userscript-discogs-submitter/master/src/assets/icons/logo.svg',
        'updateURL': 'https://raw.githubusercontent.com/denis-g/userscript-discogs-submitter/master/discogs-submitter.user.js',
        'downloadURL': 'https://raw.githubusercontent.com/denis-g/userscript-discogs-submitter/master/discogs-submitter.user.js',
        'supportURL': `${pkg.bugs.url}`,
        'homepage': `${pkg.homepage}`,
        'match': [
          'https://*.bandcamp.com/album/*',
          'https://*.bandcamp.com/track/*',
          'https://web.archive.org/web/*/*://*.bandcamp.com*/album/*',
          'https://web.archive.org/web/*/*://*.bandcamp.com*/track/*',
          'https://*.qobuz.com/*',
          'https://web.archive.org/web/*/*://*.junodownload.com*/*',
          'https://*.beatport.com/*',
          'https://*.7digital.com/artist/*/release/*',
          'https://bleep.com/*',
          'https://web.archive.org/web/*/*://bleep.com*/*',
          'https://*.hdtracks.com/*',
          'https://boomkat.com/*',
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
    // Specify minimum supported browsers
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
