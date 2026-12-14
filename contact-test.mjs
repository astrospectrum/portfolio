import { tmpdir } from "node:os";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({channel:"chrome"});
try {
 const page = await browser.newPage();
 await page.goto((process.env.SITE_URL || "http://localhost:5174") + "/#contact");
 await page.evaluate(()=>document.fonts.ready);
 for(const [url,count] of [["https://astrospectrum.uz/",1],["https://astrospectrum.uz/photos",1],["https://t.me/astro_spectrum",2],["https://www.instagram.com/astro_spectrum/",1],["tel:+998990991112",1]]) assert.equal(await page.locator('a[href="'+url+'"]').count(),count);
 for(const width of [1366,390,320]){
 await page.setViewportSize({width,height:844});
 await page.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:"instant"}));
 await page.waitForTimeout(500);
 assert.equal(await page.evaluate(()=>document.body.scrollWidth),width);
 for (const a of await page.locator('.contact-links a').all()){
 const box=await a.boundingBox();
 assert(box.x>=0 && box.x+box.width<=width && box.y>=0 && box.y+box.height<=844);
 }
 await page.screenshot({path:tmpdir()+'/contact'+width+'.png'});
 }
} finally {await browser.close()}
