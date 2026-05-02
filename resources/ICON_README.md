# Application Icon

## Quick Start

Run the icon generation script after installing dependencies:

```bash
npm install
npm run generate:icon
```

This will create both `icon.png` and `icon.ico` from the provided `icon.svg`.

## Required Icon Files

For Windows packaging, you need the following icon files:

### icon.ico (Required for Windows)
- Windows application icon
- Must contain multiple sizes: 16x16, 24x24, 32x32, 48x48, 64x64, 128x128, 256x256
- Place in `resources/icon.ico`
- Used for: Application executable, taskbar, desktop shortcut, installer

### icon.png (Optional)
- PNG version for development and other platforms
- Recommended size: 256x256 or 512x512
- Place in `resources/icon.png`

### icon.svg (Source)
- Vector source file for the icon
- Used to generate PNG and ICO files
- Place in `resources/icon.svg`

## Creating Icons

### Method 1: Automated Script (Recommended)

After running `npm install`, use the provided script:

```bash
npm run generate:icon
```

This requires the `sharp` and `png-to-ico` packages (included in devDependencies).

### Method 2: Online Converter

1. Visit https://convertio.co/svg-ico/ or https://cloudconvert.com/svg-to-ico
2. Upload `icon.svg`
3. Download the ICO file with multiple sizes
4. Save as `resources/icon.ico`

### Method 3: ImageMagick (Command Line)

```bash
magick convert icon.svg -define icon:auto-resize=256,128,64,48,32,16 icon.ico
```

## Data Persistence

The application stores data in `%AppData%/laboratory-reporting-system/`:
- `laboratory-reporting-system.db` - SQLite database
- Uploaded logos

This ensures data survives application updates and reinstallation.
