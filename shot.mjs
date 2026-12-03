import { chromium } from 'playwright'
const [url, out, w, h, lang] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: +w, height: +h } })
await ctx.addInitScript((l) => {
  localStorage.setItem('portfoliohub-lang', l)
  document.cookie = `portfoliohub-lang=${l};path=/`
}, lang)
const page = await ctx.newPage()
await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 })
await page.waitForTimeout(2500)
await page.screenshot({ path: out })
await browser.close()
console.log('saved', out)
