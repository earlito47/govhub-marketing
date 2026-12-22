// npm run build: `astro build`, with the one-line-per-page output folded into a
// running count.
//
// Astro prints a line for every page it writes. With 28,000 pages the
// Cloudflare build log grew too long for the dashboard to open, and the
// Cloudflare API returns only a log's first 1,000 lines, so on 2026-12-02 a
// failed preview build could not be read anywhere: its error was 27,000 lines
// past the end of what either would show. Everything else Astro prints
// (warnings, errors, our own [bids] and [competitors] lines, timings) passes
// through unchanged, and the exit code is Astro's.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const astro = fileURLToPath(new URL('../node_modules/astro/astro.js', import.meta.url));
const child = spawn(process.execPath, [astro, 'build', ...process.argv.slice(2)], {
  stdio: ['inherit', 'pipe', 'pipe'],
});

// "20:39:13   ├─ /bids/texas/some-bid/index.html (+12ms)", colors stripped.
// Our own console.log can land on the same line as the path ("└─ /404.html[bids]
// 39018 listings ..."), so whatever follows the path and timing is kept.
const ANSI = /\x1b\[[0-9;]*m/g;
const PAGE = /^(?:\d\d:\d\d:\d\d)?\s*[├└]─ \/[^\s[]*(?: \(\+[\d.]+m?s\))?\s*(.*)$/;
const EVERY = 5000;
let pages = 0;

const done = [];
function pipe(stream, out) {
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  done.push(new Promise((resolve) => rl.on('close', resolve)));
  rl.on('line', (line) => {
    const m = line.replace(ANSI, '').match(PAGE);
    if (!m) return out.write(line + '\n');
    pages++;
    if (pages % EVERY === 0) out.write(`  ... ${pages.toLocaleString('en-US')} pages written\n`);
    if (m[1]) out.write(m[1] + '\n');
  });
}
pipe(child.stdout, process.stdout);
pipe(child.stderr, process.stderr);

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));

// 'close', not 'exit': it waits for Astro's output to finish, so its last lines
// (usually the error) are not cut off.
child.on('close', async (code, signal) => {
  await Promise.all(done);
  console.log(`[build] ${pages.toLocaleString('en-US')} pages written (one line each, folded by scripts/build.mjs)`);
  if (signal) {
    console.error(
      `[build] astro build was stopped by ${signal}` +
        (signal === 'SIGKILL' ? ': usually the build machine running out of memory.' : '.'),
    );
  }
  process.exitCode = signal ? 1 : (code ?? 1);
  // Date each sitemap part by when its file changed (scripts/sitemap-lastmod.mjs).
  if (process.exitCode === 0) await (await import('./sitemap-lastmod.mjs')).main();
});
