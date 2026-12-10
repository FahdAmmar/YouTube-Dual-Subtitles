/**
 * Real-browser check of the YouTube embed path: pasting a link, loading the IFrame API, building the player, the
 * Referer YouTube receives, the Content-Security-Policy, the custom controls, subtitle sync, switching videos,
 * the YouTube error codes, and recovery after a failed API load.
 *
 *   npm run build && node e2e/youtube-embed.mjs            stand-in mode (no network needed)
 *   npm run build && node e2e/youtube-embed.mjs --live     the same checks against the real youtube.com
 *
 * Needs a Chrome binary: CHROME_PATH (default /usr/bin/google-chrome), CHROME_ARGS, E2E_HEADLESS as in the other e2e files.
 *
 * STAND-IN MODE is what runs in CI and offline. The app, its CSP and the production headers from vercel.json are
 * real, and Chrome enforces them for real: the requests to www.youtube.com are answered locally instead of reaching
 * YouTube, so the embed iframe, the script loads and the Referer header it sends are genuine browser behaviour.
 * What it cannot do is prove YouTube itself plays a video: the player code and the embed page are small fakes that
 * follow the documented rules (replace the element, report ready or an error code, refuse a request without a
 * Referer with 153). A green stand-in run therefore means "this app embeds correctly"; it does NOT mean "YouTube
 * plays". Only `--live` on a machine with internet answers that, and a failing `--live` run prints the YouTube
 * error code the app received, which is the evidence needed to find the cause.
 */
import { readFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'

const LIVE = process.argv.includes('--live')
const PORT = Number(process.env.E2E_PORT ?? 4176)
const CONTROL_PORT = PORT + 1
const ORIGIN = `http://127.0.0.1:${PORT}`
const CHROME_PATH = process.env.CHROME_PATH ?? '/usr/bin/google-chrome'
const HEADLESS = process.env.E2E_HEADLESS === 'shell' ? 'shell' : true
const CHROME_ARGS = (process.env.CHROME_ARGS ?? '--no-sandbox --disable-gpu').split(' ').filter(Boolean)

const OFFICIAL_TEST_VIDEO = 'M7lc1UVf-VE'
const SECOND_VIDEO = 'dQw4w9WgXcQ'

/** The production response headers, read from the host file the deployment really uses */
const VERCEL = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const PRODUCTION_HEADERS = Object.fromEntries(
  VERCEL.headers.find((rule) => rule.source === '/(.*)').headers.map(({ key, value }) => [key, value]),
)

// The interface is driven by its Arabic text (headless Chrome reports en-US, so the language is pinned below)
const ar = readFileSync(new URL('../src/i18n/locales/ar/video.ts', import.meta.url), 'utf8')
const message = (key) => {
  const match = ar.match(new RegExp(`'${key.replace(/\./g, '\\.')}':\\s*'([^']*)'`))
  if (!match) throw new Error(`No Arabic message for ${key}`)
  return match[1]
}
const LABELS = {
  position: 'موضع التشغيل الحالي في الفيديو',
  play: 'تشغيل',
  pause: 'إيقاف مؤقت',
  changeVideo: 'تغيير الفيديو',
  arabicSubtitles: 'رفع ملف ترجمة العربية',
  goHome: 'العودة إلى الشاشة الرئيسية',
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

// ---------------------------------------------------------------------------------------------------------------
// The stand-in for YouTube (stand-in mode only)
// ---------------------------------------------------------------------------------------------------------------

/** What https://www.youtube.com/iframe_api does first: announce itself and inject the player code from the same host */
const IFRAME_API_JS = `
window.YT = window.YT || { loading: 1, loaded: 0 };
var s = document.createElement('script');
s.src = 'https://www.youtube.com/s/player/standin/www-widgetapi.vflset/www-widgetapi.js';
s.async = true;
document.head.appendChild(s);
`

/** The player code: YT.Player replaces the given element with an iframe, as the official reference describes */
const WIDGET_API_JS = `
(function () {
  var YT = window.YT;
  YT.loaded = 1;
  YT.Player = function (target, options) {
    var element = typeof target === 'string' ? document.getElementById(target) : target;
    if (!element) throw new TypeError('YT.Player: element not found');
    var params = new URLSearchParams({ enablejsapi: '1' });
    Object.entries(options.playerVars || {}).forEach(function (entry) { params.set(entry[0], String(entry[1])); });
    var iframe = document.createElement('iframe');
    iframe.id = element.id;
    iframe.className = element.className;
    iframe.width = '640';
    iframe.height = '390';
    iframe.setAttribute('allow', 'autoplay; encrypted-media; fullscreen; picture-in-picture');
    iframe.src = 'https://www.youtube.com/embed/' + options.videoId + '?' + params.toString();
    element.replaceWith(iframe);

    var self = this, playing = false, base = 0, startedAt = 0, volume = 100, muted = false, rate = 1;
    var events = options.events || {};
    function now() { return playing ? base + (performance.now() - startedAt) / 1000 : base; }
    window.addEventListener('message', function (event) {
      if (event.source !== iframe.contentWindow || !event.data) return;
      window.__standInEmbedReferrer = event.data.referrer;
      if (event.data.type === 'ready' && events.onReady) events.onReady({ target: self });
      if (event.data.type === 'error' && events.onError) events.onError({ data: event.data.code });
    });
    this.playVideo = function () { if (!playing) { playing = true; startedAt = performance.now(); } events.onStateChange && events.onStateChange({ data: 1, target: self }); };
    this.pauseVideo = function () { base = now(); playing = false; events.onStateChange && events.onStateChange({ data: 2, target: self }); };
    this.seekTo = function (seconds) { base = seconds; startedAt = performance.now(); };
    this.getCurrentTime = now;
    this.getDuration = function () { return 212; };
    this.getPlayerState = function () { return playing ? 1 : 2; };
    this.mute = function () { muted = true; };
    this.unMute = function () { muted = false; };
    this.isMuted = function () { return muted; };
    this.setVolume = function (v) { volume = v; };
    this.getVolume = function () { return volume; };
    this.setPlaybackRate = function (r) { rate = r; };
    this.getPlaybackRate = function () { return rate; };
    this.getAvailableQualityLevels = function () { return []; };
    this.setPlaybackQuality = function () {};
    this.getPlaybackQuality = function () { return 'auto'; };
    this.getVideoData = function () { return { video_id: options.videoId, title: 'Stand-in video', author: '' }; };
    this.destroy = function () { iframe.remove(); };
  };
  if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady();
})();
`

/**
 * The embed page. Documented rules only: a request that carries no Referer is refused with 153, and ids that
 * start with errNNN stand for videos that fail with the code NNN. document.referrer is what Chrome really sent.
 */
const EMBED_HTML = `<!doctype html><meta charset="utf-8"><body><script>
var id = location.pathname.split('/').pop();
var coded = /^err(\\d{3})/.exec(id);
var referrer = document.referrer;
var report = !referrer ? { type: 'error', code: 153 } : coded ? { type: 'error', code: Number(coded[1]) } : { type: 'ready' };
report.referrer = referrer;
parent.postMessage(report, '*');
</script>`

/** A 1x1 PNG for the watch-history thumbnails, so a run needs no network */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64')

/** Answers the requests to YouTube locally and records what Chrome sent; `failFirstApiRequest` simulates a dropped connection */
async function installStandIn(page, { failFirstApiRequest = false } = {}) {
  const seen = { apiRequests: 0, embedRequests: [] }
  await page.setRequestInterception(true)
  page.on('request', (request) => {
    const url = request.url()
    if (url === 'https://www.youtube.com/iframe_api') {
      seen.apiRequests += 1
      if (failFirstApiRequest && seen.apiRequests === 1) return void request.abort('connectionfailed')
      return void request.respond({ status: 200, contentType: 'application/javascript', body: IFRAME_API_JS })
    }
    if (url.startsWith('https://www.youtube.com/s/player/')) {
      return void request.respond({ status: 200, contentType: 'application/javascript', body: WIDGET_API_JS })
    }
    if (/^https:\/\/(img\.youtube\.com|i\.ytimg\.com)\//.test(url)) {
      return void request.respond({ status: 200, contentType: 'image/png', body: PIXEL })
    }
    if (url.startsWith('https://www.youtube.com/embed/')) {
      seen.embedRequests.push({ url, referer: request.headers().referer ?? null })
      return void request.respond({ status: 200, contentType: 'text/html', body: EMBED_HTML })
    }
    return void request.continue()
  })
  return seen
}

// ---------------------------------------------------------------------------------------------------------------
// Driving the app
// ---------------------------------------------------------------------------------------------------------------

async function newPage(browser, baseUrl, standInOptions) {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (error) => problems.push(`page error: ${error}`))
  page.on('console', (entry) => {
    if (entry.type() === 'error') problems.push(`console error: ${entry.text()}`)
  })
  page.on('requestfailed', (request) => problems.push(`request failed: ${request.url()} (${request.failure()?.errorText})`))
  await page.setViewport({ width: 1280, height: 800 })
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('ydc:interface-language', JSON.stringify('ar'))
    window.__cspViolations = []
    document.addEventListener('securitypolicyviolation', (event) =>
      window.__cspViolations.push(
        `${event.violatedDirective} blocked ${event.blockedURI} on ${event.documentURI} (${event.sourceFile || 'no file'}:${event.lineNumber}) sample=${JSON.stringify(event.sample)}`,
      ),
    )
  })
  const seen = LIVE ? { apiRequests: 0, embedRequests: [] } : await installStandIn(page, standInOptions)
  await page.goto(baseUrl, { waitUntil: 'networkidle0' })
  return { context, page, problems, seen }
}

async function submitUrl(page, url) {
  await page.waitForSelector('#video-url')
  await page.click('#video-url', { clickCount: 3 })
  await page.type('#video-url', url)
  await page.evaluate(() => document.querySelector('#video-url').form.querySelector('button[type="submit"]').click())
}

const positionSelector = `input[type="range"][aria-label="${LABELS.position}"]`
// The message is the role="alert" element; the error code sits next to it in the same panel
const playerAlert = (page) => page.evaluate(() => document.querySelector('[role="alert"]')?.parentElement?.innerText ?? null)

/** Waits for the custom controls (the app shows them once YouTube reports ready) or for an error message */
async function outcomeOf(page, timeout) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await page.$(positionSelector)) return { ready: true, alert: null }
    const alert = await playerAlert(page)
    if (alert) return { ready: false, alert }
    await sleep(150)
  }
  return { ready: false, alert: null }
}

const position = (page) => page.$eval(positionSelector, (input) => input.getAttribute('aria-valuetext'))
const iframes = (page) => page.$$eval('iframe', (frames) => frames.map((frame) => frame.getAttribute('src')))
const clickByLabel = (page, label) => page.evaluate((text) => document.querySelector(`button[aria-label="${text}"]`)?.click(), label)

async function chooseSubtitleFile(page, name, content) {
  await page.evaluate(
    (label, fileName, text) => {
      const input = document.querySelector(`input[aria-label="${label}"]`)
      const transfer = new DataTransfer()
      transfer.items.add(new File([text], fileName, { type: 'text/plain' }))
      input.files = transfer.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    },
    LABELS.arabicSubtitles,
    name,
    content,
  )
}

const stageText = (page) => page.$eval('[data-testid="video-stage"]', (stage) => stage.innerText)

// ---------------------------------------------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------------------------------------------

async function playbackScenario(browser, baseUrl) {
  const { context, page, problems, seen } = await newPage(browser, baseUrl)
  await submitUrl(page, `https://www.youtube.com/watch?v=${OFFICIAL_TEST_VIDEO}`)
  const outcome = await outcomeOf(page, LIVE ? 30_000 : 8_000)

  const frames = await iframes(page)
  check('IFrame created for the pasted video', frames.some((src) => src?.startsWith(`https://www.youtube.com/embed/${OFFICIAL_TEST_VIDEO}?`)), frames.join(' | ') || 'no iframe')
  if (frames[0]) {
    const params = new URL(frames[0]).searchParams
    check('IFrame URL carries enablejsapi and this page as origin', params.get('enablejsapi') === '1' && params.get('origin') === ORIGIN, `origin=${params.get('origin')}`)
  }
  if (!LIVE) {
    check('Embed request sent a Referer (the page origin)', seen.embedRequests[0]?.referer === `${ORIGIN}/`, `Referer: ${seen.embedRequests[0]?.referer}`)
  }
  check('Player reaches ready (controls appear), no error', outcome.ready, outcome.alert ? `alert: ${outcome.alert.replace(/\n/g, ' ')}` : outcome.ready ? '' : 'timed out')
  if (!outcome.ready) {
    await context.close()
    return problems
  }

  // Subtitles: a cue that starts at 2 s must be absent from the stage at 0 s and present after playing past it
  await chooseSubtitleFile(page, 'cue.srt', '1\n00:00:02,000 --> 00:00:40,000\nمرحباً\n')
  await page.waitForFunction(() => document.body.innerText.includes('cue.srt'))
  check('Subtitle cue is not shown before its start time', !(await stageText(page)).includes('مرحباً'))

  const before = await position(page)
  await clickByLabel(page, LABELS.play)
  const playing = await page.waitForSelector(`button[aria-label="${LABELS.pause}"]`, { timeout: 5_000 }).then(() => true, () => false)
  check('Play button switches to pause once playback starts', playing)
  await page.waitForFunction((text) => document.querySelector('[data-testid="video-stage"]')?.innerText.includes(text), { timeout: 12_000 }, 'مرحباً').catch(() => {})
  const after = await position(page)
  check('Playback time advances', before !== after, `${before} -> ${after}`)
  check('Subtitle cue appears once playback passes its start time', (await stageText(page)).includes('مرحباً'))

  // Seeking from the custom slider reaches the player
  await page.$eval(positionSelector, (input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '60')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await page.waitForFunction((selector) => document.querySelector(selector)?.getAttribute('aria-valuetext')?.startsWith('1:0'), { timeout: 4_000 }, positionSelector).catch(() => {})
  check('Seeking from the custom controls moves the position', (await position(page))?.startsWith('1:0'), await position(page))

  // Switching to another video
  await page.evaluate((label) => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(label))?.click(), LABELS.changeVideo)
  await submitUrl(page, `https://youtu.be/${SECOND_VIDEO}`)
  const second = await outcomeOf(page, LIVE ? 30_000 : 8_000)
  const secondFrames = await iframes(page)
  check('Switching videos shows exactly one iframe, for the new video', secondFrames.length === 1 && secondFrames[0]?.includes(`/embed/${SECOND_VIDEO}?`), secondFrames.join(' | '))
  check('Second video reaches ready', second.ready, second.ready ? '' : (second.alert ?? 'timed out'))

  const csp = await page.evaluate(() => window.__cspViolations)
  check('No Content-Security-Policy violation during the whole flow', csp.length === 0, csp.join('; '))
  check('No page or console errors during the whole flow', problems.length === 0, problems.join(' | '))
  await context.close()
}

async function errorScenario(browser, baseUrl, videoId, expectedCode, key) {
  const { context, page } = await newPage(browser, baseUrl)
  await submitUrl(page, videoId)
  const { alert } = await outcomeOf(page, 8_000)
  const text = alert?.replace(/\n/g, ' ') ?? ''
  check(`Error ${expectedCode} shows its own message and the code`, text.includes(message(key)) && text.includes(String(expectedCode)), text || 'no alert')
  await context.close()
}

async function retryScenario(browser, baseUrl) {
  const { context, page, seen } = await newPage(browser, baseUrl, { failFirstApiRequest: true })
  await submitUrl(page, OFFICIAL_TEST_VIDEO)
  const first = await outcomeOf(page, 8_000)
  check('A dropped iframe_api request shows the loading-problem message', first.alert?.includes(message('video.error.youtube.apiLoad')), first.alert?.replace(/\n/g, ' ') ?? 'no alert')
  const leftover = await page.$$eval('script#youtube-iframe-api', (scripts) => scripts.length)
  check('The failed script is not left in the page', leftover === 0, `${leftover} left`)

  // In-page retry: back to the home screen through the app and open the video again, WITHOUT reloading the page,
  // because a reload would reset the loader and hide exactly the defect this guards against
  await page.evaluate((label) => document.querySelector(`button[aria-label="${label}"]`)?.click(), LABELS.goHome)
  await submitUrl(page, OFFICIAL_TEST_VIDEO)
  const second = await outcomeOf(page, 8_000)
  check('Retrying in the same page works', second.ready, second.ready ? '' : (second.alert ?? 'timed out'))
  check('The retry made a new request for iframe_api instead of waiting on the dead one', seen.apiRequests === 2, `${seen.apiRequests} requests`)
  await context.close()
}

// ---------------------------------------------------------------------------------------------------------------

const servers = []
let exitCode = 0
try {
  servers.push(await preview({ logLevel: 'error', preview: { port: PORT, strictPort: true, host: '127.0.0.1', headers: PRODUCTION_HEADERS } }))
  const browser = await puppeteer.launch({ executablePath: CHROME_PATH, args: CHROME_ARGS, headless: HEADLESS })
  try {
    console.log(`Mode: ${LIVE ? 'LIVE (real youtube.com)' : 'stand-in (YouTube answered locally)'}`)
    console.log(`Production headers applied: Referrer-Policy=${PRODUCTION_HEADERS['Referrer-Policy']}\n`)
    await playbackScenario(browser, `${ORIGIN}/`)

    if (!LIVE) {
      await errorScenario(browser, `${ORIGIN}/`, 'err100-----', 100, 'video.error.youtube.notFound')
      await errorScenario(browser, `${ORIGIN}/`, 'err101-----', 101, 'video.error.youtube.embedDisabled')
      await errorScenario(browser, `${ORIGIN}/`, 'err150-----', 150, 'video.error.youtube.embedDisabled')
      await errorScenario(browser, `${ORIGIN}/`, 'err002-----', 2, 'video.error.youtube.invalidId')
      await retryScenario(browser, `${ORIGIN}/`)

      // Negative control: the same app served with Referrer-Policy: no-referrer must end in error 153, which is
      // why that header is forbidden (see .claude/rules/tooling-and-ci.md)
      servers.push(await preview({ logLevel: 'error', preview: { port: CONTROL_PORT, strictPort: true, host: '127.0.0.1', headers: { ...PRODUCTION_HEADERS, 'Referrer-Policy': 'no-referrer' } } }))
      await errorScenario(browser, `http://127.0.0.1:${CONTROL_PORT}/`, OFFICIAL_TEST_VIDEO, 153, 'video.error.youtube.referer')
    }
  } finally {
    await browser.close()
  }
} catch (error) {
  console.error(error)
  exitCode = 1
} finally {
  await Promise.all(servers.map((server) => server.close()))
}

const failed = results.filter((result) => !result.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed${LIVE ? ' against the real YouTube' : ' (stand-in mode: this does not prove YouTube itself plays a video)'}`)
if (failed.length > 0) exitCode = 1
process.exit(exitCode)
