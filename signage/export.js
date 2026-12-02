// Renders every sign in signs.html to PNG (300 dpi) and a print-ready letter-size PDF.
//   node signage/export.js [sign-id ...]      -> signage/out/<id>.png and <id>.pdf
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

(async () => {
  const dir = __dirname, outDir = path.join(dir, "out");
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const url = (id) => "file://" + path.join(dir, "signs.html") + (id ? "?sign=" + id : "");
  await page.goto(url());
  await page.waitForSelector("body[data-ready]");
  const all = await page.evaluate(() => Object.keys(SIGNS));
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : all;
  for (const id of ids) {
    await page.goto(url(id));
    await page.waitForSelector("body[data-ready]");
    const { data, w, h } = await page.evaluate(() => { const cv = document.getElementById("sheet"); return { data: cv.toDataURL("image/png"), w: cv.width, h: cv.height }; });
    const png = path.join(outDir, id + ".png");
    fs.writeFileSync(png, Buffer.from(data.split(",")[1], "base64"));
    const land = w > h, pw = land ? "11in" : "8.5in", ph = land ? "8.5in" : "11in";
    const pdfPage = await browser.newPage();
    await pdfPage.setContent(`<html><body style="margin:0"><img src="${data}" style="display:block;width:${pw};height:${ph}"></body></html>`);
    await pdfPage.pdf({ path: path.join(outDir, id + ".pdf"), width: pw, height: ph, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    await pdfPage.close();
    console.log("wrote", id);
  }
  await browser.close();
})();
