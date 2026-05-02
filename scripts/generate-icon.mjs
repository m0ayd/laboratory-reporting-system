/**
 * Icon Generation Script for Laboratory Reporting System
 * 
 * This script converts the SVG icon to ICO format for Windows packaging.
 * It uses sharp for SVG to PNG conversion and png-to-ico for ICO generation.
 * 
 * Usage:
 *   npm run generate:icon
 * 
 * Requirements:
 *   - sharp (npm install sharp)
 *   - png-to-ico (npm install png-to-ico)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RESOURCES_DIR = path.join(__dirname, '..', 'resources');
const SVG_PATH = path.join(RESOURCES_DIR, 'icon.svg');
const PNG_PATH = path.join(RESOURCES_DIR, 'icon.png');
const ICO_PATH = path.join(RESOURCES_DIR, 'icon.ico');

// Icon sizes required for Windows ICO
const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256];

async function generateIcon() {
  console.log('Laboratory Reporting System - Icon Generator');
  console.log('============================================\n');

  // Check if SVG exists
  if (!fs.existsSync(SVG_PATH)) {
    console.error('Error: icon.svg not found in resources directory');
    process.exit(1);
  }

  try {
    // Dynamic import for ES modules
    const sharp = (await import('sharp')).default;
    const pngToIco = (await import('png-to-ico')).default;

    console.log('1. Reading SVG file...');
    const svgBuffer = fs.readFileSync(SVG_PATH);

    console.log('2. Generating PNG files at multiple sizes...');
    const pngBuffers = [];

    for (const size of ICON_SIZES) {
      const pngBuffer = await sharp(svgBuffer)
        .resize(size, size)
        .png()
        .toBuffer();
      pngBuffers.push(pngBuffer);
      console.log(`   - Generated ${size}x${size} PNG`);
    }

    // Save the largest PNG for reference
    console.log('3. Saving 256x256 PNG...');
    await sharp(svgBuffer)
      .resize(256, 256)
      .png()
      .toFile(PNG_PATH);
    console.log(`   - Saved to ${PNG_PATH}`);

    console.log('4. Converting to ICO format...');
    const icoBuffer = await pngToIco(pngBuffers);
    fs.writeFileSync(ICO_PATH, icoBuffer);
    console.log(`   - Saved to ${ICO_PATH}`);

    console.log('\n✓ Icon generation complete!');
    console.log(`  PNG: ${PNG_PATH}`);
    console.log(`  ICO: ${ICO_PATH}`);

  } catch (error) {
    console.error('\nError generating icon:', error.message);
    console.log('\nAlternative methods:');
    console.log('1. Use online converter: https://convertio.co/svg-ico/');
    console.log('2. Use ImageMagick: magick convert icon.svg -define icon:auto-resize=256,128,64,48,32,16 icon.ico');
    console.log('3. See resources/ICON_README.md for more options');
    process.exit(1);
  }
}

generateIcon();
