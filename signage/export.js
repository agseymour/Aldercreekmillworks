// Renders the sign set (sign-set.js) to 300 dpi PNGs and print-ready PDFs, in full colour and ink-saver versions.
//   node signage/export.js [sign-id ...]
// Output (signage/out/):
//   full-colour/<id>.png + .pdf      ink-saver/<id>.png + .pdf
//   machine-tags[-ink-saver].pdf     every machine tag, 10 per letter page (2 x 5, Avery 8371/5371 layout) with cut marks
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

(async () => {
  const dir = __dirname, outDir = path.join(dir, "out");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const url = (id, ink) => "file://" + path.join(dir, "signs.html") + "?sign=" + id + (ink ? "&ink=1" : "");
  await page.goto(url(""));
  await page.waitForSelector("body[data-ready]");
  const all = await page.evaluate(() => SignSet.list.map((e) => e.id));
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : all;
  for (const ink of [false, true]) {
    const sub = path.join(outDir, ink ? "ink-saver" : "full-colour");
    fs.mkdirSync(sub, { recursive: true });
    const tags = [];
    for (const id of ids) {
      await page.goto(url(id, ink));
      await page.waitForSelector("body[data-ready]");
      const { data, inches } = await page.evaluate(() => ({ data: document.getElementById("sheet").toDataURL("image/png"), inches: document.body.dataset.inches.split("x").map(Number) }));
      fs.writeFileSync(path.join(sub, id + ".png"), Buffer.from(data.split(",")[1], "base64"));
      if (id.startsWith("tag-")) { tags.push(data); continue; }      // tags go on the combined sheet instead of their own PDF
      const [w, h] = inches;
      const pdf = await browser.newPage();
      await pdf.setContent(`<html><body style="margin:0"><img src="${data}" style="display:block;width:${w}in;height:${h}in"></body></html>`);
      await pdf.pdf({ path: path.join(sub, id + ".pdf"), width: w + "in", height: h + "in", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
      await pdf.close();
    }
    if (tags.length) {
      let html = "";
      for (let p = 0; p < tags.length; p += 10) {
        html += `<div style="position:relative;width:8.5in;height:11in;break-after:page;overflow:hidden">`;
        tags.slice(p, p + 10).forEach((d, k) => { html += `<img src="${d}" style="position:absolute;left:${0.75 + (k % 2) * 3.5}in;top:${0.5 + Math.floor(k / 2) * 2}in;width:3.5in;height:2in">`; });
        const m = (l, t, w, h) => `<div style="position:absolute;background:#999;left:${l}in;top:${t}in;width:${w}in;height:${h}in"></div>`;
        for (const x of [0.75, 4.25, 7.75]) html += m(x - 0.004, 0.1, 0.008, 0.3) + m(x - 0.004, 10.6, 0.008, 0.3);
        for (let r = 0; r <= 5; r++) html += m(0.25, 0.5 + r * 2 - 0.004, 0.4, 0.008) + m(7.85, 0.5 + r * 2 - 0.004, 0.4, 0.008);
        html += `</div>`;
      }
      const pdf = await browser.newPage();
      await pdf.setContent(`<html><body style="margin:0">${html}</body></html>`);
      await pdf.pdf({ path: path.join(outDir, "machine-tags" + (ink ? "-ink-saver" : "") + ".pdf"), width: "8.5in", height: "11in", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
      await pdf.close();
    }
    console.log((ink ? "ink-saver: " : "full colour: ") + ids.length + " signs");
  }
  await browser.close();
})();
