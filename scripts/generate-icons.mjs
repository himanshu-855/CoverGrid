import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const APP_DIR = path.resolve(process.cwd(), "src/app");

// Favicon SVG uses 2px gaps so cells stay clearly separated at 16x16.
const FAVICON_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">
  <rect x="2" y="2" width="8" height="8" rx="2" fill="#0f0003"/>
  <rect x="12" y="2" width="8" height="8" rx="2" fill="#0f0003"/>
  <rect x="22" y="2" width="8" height="8" rx="2" fill="#0f0003"/>
  <rect x="2" y="12" width="8" height="8" rx="2" fill="#0f0003"/>
  <rect x="12" y="12" width="8" height="8" rx="2" fill="#fa0f42"/>
  <rect x="2" y="22" width="8" height="8" rx="2" fill="#0f0003"/>
  <rect x="12" y="22" width="8" height="8" rx="2" fill="#0f0003"/>
  <rect x="22" y="22" width="8" height="8" rx="2" fill="#0f0003"/>
</svg>
`;

const APPLE_ICON_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" fill="none">
  <rect width="180" height="180" fill="#fff0f4"/>
  <g transform="translate(26, 26) scale(4)">
    <rect x="2.5" y="2.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="12" y="2.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="21.5" y="2.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="2.5" y="12" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="12" y="12" width="8" height="8" rx="2" fill="#fa0f42"/>
    <rect x="2.5" y="21.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="12" y="21.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="21.5" y="21.5" width="8" height="8" rx="2" fill="#0f0003"/>
  </g>
</svg>
`;

const OG_IMAGE_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
  <rect width="1200" height="630" fill="#fff0f4"/>
  <rect x="64" y="64" width="1072" height="502" rx="4" fill="#ffffff" stroke="#0f0003" stroke-opacity="0.14" stroke-width="2"/>
  <g transform="translate(128, 152) scale(3)">
    <rect x="2.5" y="2.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="12" y="2.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="21.5" y="2.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="2.5" y="12" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="12" y="12" width="8" height="8" rx="2" fill="#fa0f42"/>
    <rect x="2.5" y="21.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="12" y="21.5" width="8" height="8" rx="2" fill="#0f0003"/>
    <rect x="21.5" y="21.5" width="8" height="8" rx="2" fill="#0f0003"/>
  </g>
  <text x="252" y="224" fill="#0f0003" font-family="Inter, Arial, sans-serif" font-size="72" font-weight="800" letter-spacing="-2.16">CoverGrid</text>
  <text x="128" y="344" fill="#0f0003" font-family="Inter, Arial, sans-serif" font-size="52" font-weight="800" letter-spacing="-1.56">Every brand covered, every day.</text>
  <text x="128" y="408" fill="#0f0003" fill-opacity="0.62" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="500">Deterministic monthly rosters, 11-check validation, and Excel/CSV export.</text>
  <rect x="128" y="458" width="228" height="44" rx="4" fill="#fa0f42"/>
  <text x="154" y="487" fill="#0f0003" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="700">D2C Roster Engine</text>
</svg>
`;

async function main() {
  // 1. Delete old favicon.ico if present, then regenerate 16, 32, 48 ICO
  const faviconPath = path.join(APP_DIR, "favicon.ico");
  if (fs.existsSync(faviconPath)) {
    fs.unlinkSync(faviconPath);
  }
  const icoBuffers = await Promise.all(
    [16, 32, 48].map((sz) =>
      sharp(Buffer.from(FAVICON_SVG)).resize(sz, sz).png().toBuffer()
    )
  );
  const icoOut = await pngToIco(icoBuffers);
  fs.writeFileSync(faviconPath, icoOut);

  // 2. Generate 180x180 apple-icon.png
  await sharp(Buffer.from(APPLE_ICON_SVG))
    .resize(180, 180)
    .png()
    .toFile(path.join(APP_DIR, "apple-icon.png"));

  // 3. Generate 1200x630 opengraph-image.png
  await sharp(Buffer.from(OG_IMAGE_SVG))
    .resize(1200, 630)
    .png()
    .toFile(path.join(APP_DIR, "opengraph-image.png"));

  console.log("Generated favicon.ico (16/32/48), apple-icon.png (180x180), opengraph-image.png (1200x630)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
