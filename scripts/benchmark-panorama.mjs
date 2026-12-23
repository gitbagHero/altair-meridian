import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({preview: {port: 0, host: '127.0.0.1'}});
const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'chrome'});
try {
  const page = await browser.newPage({viewport: {width:1920, height:1080}, deviceScaleFactor: 1});
  await page.goto(server.resolvedUrls.local[0] + 'panorama/');
  await page.locator('#date').fill('2026-08-15');
  await page.locator('#credit').waitFor();
  for (const scene of ['hills','city']) {
    await page.locator('#landscape').selectOption(scene);
    const result = await page.evaluate(async () => {
      const canvas = document.querySelector('#sky');
      const intervals = [];
      const next = () => new Promise(r => requestAnimationFrame(r));
      const start = await next();
      let previous = start, now = start;
      while (now - start < 31000) {
        canvas.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight'}));
        now = await next();
        if (previous - start >= 1000) intervals.push(now - previous);
        previous = now;
      }
      intervals.sort((a,b) => a-b);
      const percentile = n => intervals[Math.floor(intervals.length * n)].toFixed(1);
      return { renderer: document.querySelector('#lights').dataset.renderer, count: intervals.length,
        p50: percentile(.5), p95: percentile(.95), p99: percentile(.99),
        within33: (100 * intervals.filter(x => x <= 33).length / intervals.length).toFixed(1) + '%' };
    });
    console.log(scene, result);
  }
} finally {
  await browser.close();
  await server.close();
}
