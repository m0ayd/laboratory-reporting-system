/**
 * Windows Build Script for Laboratory Reporting System
 */

import fs from 'fs';
import path from 'path';
import { execSync, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.join(__dirname, '..');
const RESOURCES_DIR = path.join(ROOT_DIR, 'resources');

const REQUIRED_FILES = [
  { path: 'package.json', description: 'Package configuration' },
  { path: 'electron-builder.yml', description: 'Electron Builder configuration' },
  { path: 'electron/main.ts', description: 'Electron main process' },
  { path: 'electron/preload.ts', description: 'Electron preload script' },
];

const OPTIONAL_FILES = [
  { path: 'resources/icon.ico', description: 'Windows application icon' },
  { path: 'resources/icon.png', description: 'PNG icon for reference' },
  { path: 'LICENSE.txt', description: 'License file for installer' },
];

const RESOURCE_DIRS = [
  { path: 'resources/fonts', description: 'Arabic font files' },
  { path: 'resources/templates', description: 'Pre-defined test templates' },
];

function checkFile(filePath, description, required = true) {
  const fullPath = path.join(ROOT_DIR, filePath);
  const exists = fs.existsSync(fullPath);
  
  if (exists) {
    const stats = fs.statSync(fullPath);
    const size = stats.isDirectory() ? 'dir' : `${(stats.size / 1024).toFixed(1)}KB`;
    console.log(`  [OK] ${filePath} (${size})`);
    return true;
  } else {
    if (required) {
      console.log(`  [MISSING] ${filePath} (REQUIRED - ${description})`);
    } else {
      console.log(`  [OPTIONAL] ${filePath} (${description})`);
    }
    return !required;
  }
}

function checkPrerequisites() {
  console.log('\n=== Checking Build Prerequisites ===\n');
  let allGood = true;
  
  console.log('Required files:');
  for (const file of REQUIRED_FILES) {
    if (!checkFile(file.path, file.description, true)) {
      allGood = false;
    }
  }
  
  console.log('\nOptional files:');
  for (const file of OPTIONAL_FILES) {
    checkFile(file.path, file.description, false);
  }
  
  console.log('\nResource directories:');
  for (const dir of RESOURCE_DIRS) {
    checkFile(dir.path, dir.description, false);
  }
  
  console.log('\nDependencies:');
  if (fs.existsSync(path.join(ROOT_DIR, 'node_modules'))) {
    console.log('  [OK] node_modules');
  } else {
    console.log('  [MISSING] node_modules (run npm install first)');
    allGood = false;
  }
  
  try {
    const result = spawnSync('npx', ['electron-builder', '--version'], { 
      cwd: ROOT_DIR, encoding: 'utf-8', shell: true 
    });
    if (result.status === 0) {
      console.log(`  [OK] electron-builder (${result.stdout.trim()})`);
    } else {
      console.log('  [MISSING] electron-builder not found');
      allGood = false;
    }
  } catch (e) {
    console.log('  [ERROR] electron-builder check failed');
    allGood = false;
  }
  
  return allGood;
}

function generateIconIfMissing() {
  const icoPath = path.join(RESOURCES_DIR, 'icon.ico');
  if (fs.existsSync(icoPath)) {
    console.log('\n[OK] Icon file already exists.');
    return true;
  }
  
  console.log('\n=== Generating Icon ===\n');
  const svgPath = path.join(RESOURCES_DIR, 'icon.svg');
  if (!fs.existsSync(svgPath)) {
    console.log('[ERROR] No icon.svg found.');
    return false;
  }
  
  try {
    execSync('node scripts/generate-icon.js', { cwd: ROOT_DIR, stdio: 'inherit' });
    return fs.existsSync(icoPath);
  } catch (error) {
    console.log('[ERROR] Icon generation failed:', error.message);
    return false;
  }
}

function buildVite() {
  console.log('\n=== Building Vite Application ===\n');
  try {
    execSync('npx vite build', { cwd: ROOT_DIR, stdio: 'inherit' });
    console.log('\n[OK] Vite build complete');
    return true;
  } catch (error) {
    console.error('[ERROR] Vite build failed:', error.message);
    return false;
  }
}

function buildElectron(portable = false) {
  console.log('\n=== Building Windows Installer ===\n');
  try {
    const target = portable ? '--win portable' : '--win';
    execSync(`npx electron-builder ${target}`, { cwd: ROOT_DIR, stdio: 'inherit' });
    console.log('\n[OK] Electron build complete');
    return true;
  } catch (error) {
    console.error('[ERROR] Electron build failed:', error.message);
    return false;
  }
}

function showBuildOutput() {
  const releaseDir = path.join(ROOT_DIR, 'release');
  if (!fs.existsSync(releaseDir)) return;
  
  console.log('\n=== Build Output ===\n');
  const files = fs.readdirSync(releaseDir);
  for (const file of files) {
    const filePath = path.join(releaseDir, file);
    const stats = fs.statSync(filePath);
    if (stats.isFile()) {
      const size = (stats.size / (1024 * 1024)).toFixed(2);
      console.log(`  - ${file} (${size} MB)`);
    }
  }
}

// Main execution
const args = process.argv.slice(2);
const checkOnly = args.includes('--check-only');
const force = args.includes('--force');
const skipIcon = args.includes('--skip-icon');
const portable = args.includes('--portable');

console.log('Laboratory Reporting System - Windows Build Script');
console.log('================================================');

const prereqsOk = checkPrerequisites();

if (!prereqsOk && !force) {
  console.log('\n[WARNING] Some required files are missing.');
  if (!checkOnly) process.exit(1);
}

if (checkOnly) {
  console.log('\n[DONE] Check complete.');
  process.exit(prereqsOk ? 0 : 1);
}

if (!skipIcon && !generateIconIfMissing() && !force) {
  console.log('\n[WARNING] Icon generation failed. Use --force to continue.');
  process.exit(1);
}

console.log('\n=== Starting Build Process ===');

if (!buildVite()) process.exit(1);
if (!buildElectron(portable)) process.exit(1);

showBuildOutput();

console.log('\n=== Build Complete ===');
console.log('\nInstaller ready in release/ directory.');
console.log('Data stored in %AppData%/laboratory-reporting-system/');
