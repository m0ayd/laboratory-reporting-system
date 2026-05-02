/**
 * Print IPC Handlers
 * 
 * Handles print operations from the renderer process.
 * Configures Electron print API for A4 portrait output.
 * 
 * Requirements: 7.1, 16.1, 16.2
 */

import { ipcMain, BrowserWindow } from 'electron';

/**
 * Registers all print-related IPC handlers.
 */
export function registerPrintHandlers(): void {
  // Print HTML content
  ipcMain.handle('print:printHTML', async (_event, html: string): Promise<void> => {
    const path = require('path');
    const fs = require('fs');
    const os = require('os');

    const tmpHtml = path.join(os.tmpdir(), `lab_print_${Date.now()}.html`);
    fs.writeFileSync(tmpHtml, html, 'utf-8');

    return new Promise((resolve, reject) => {
      const printWindow = new BrowserWindow({
        show: false,
        webPreferences: { nodeIntegration: false, contextIsolation: true },
      });

      printWindow.loadFile(tmpHtml);

      printWindow.webContents.on('did-finish-load', () => {
        printWindow.webContents.print(
          {
            silent: false,
            printBackground: true,
            pageSize: 'A4',
            landscape: false,
            margins: { marginType: 'custom', top: 0, bottom: 0, left: 0, right: 0 },
          },
          (success, failureReason) => {
            printWindow.close();
            try { fs.unlinkSync(tmpHtml); } catch { /* ignore */ }
            if (success) {
              resolve();
            } else {
              reject(new Error(failureReason || 'Print failed'));
            }
          }
        );
      });

      printWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
        printWindow.close();
        try { fs.unlinkSync(tmpHtml); } catch { /* ignore */ }
        reject(new Error(`Failed to load print content: ${errorDescription} (${errorCode})`));
      });
    });
  });

  // Save HTML content as PDF to a specified folder
  ipcMain.handle('print:savePDF', async (_event, html: string, fileName: string, savePath: string): Promise<{ success: boolean; filePath?: string; error?: string }> => {
    const path = require('path');
    const fs = require('fs');
    const os = require('os');

    try {
      // Ensure output directory exists
      if (!fs.existsSync(savePath)) {
        fs.mkdirSync(savePath, { recursive: true });
      }

      const filePath = path.join(savePath, `${fileName}.pdf`);
      console.log(`[savePDF] Saving to: ${filePath}`);

      // Write HTML to a temp file — loadFile works reliably in Electron 28
      const tmpHtml = path.join(os.tmpdir(), `lab_report_${Date.now()}.html`);
      fs.writeFileSync(tmpHtml, html, 'utf-8');

      const pdfWindow = new BrowserWindow({
        show: false,
        webPreferences: { nodeIntegration: false, contextIsolation: true },
      });

      await pdfWindow.loadFile(tmpHtml);

      // Wait for fonts and images to render
      await new Promise(resolve => setTimeout(resolve, 800));

      const pdfData = await pdfWindow.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4',
        landscape: false,
        margins: { marginType: 'custom', top: 0, bottom: 0, left: 0, right: 0 },
      });

      pdfWindow.close();
      fs.writeFileSync(filePath, pdfData);

      // Clean up temp file
      try { fs.unlinkSync(tmpHtml); } catch { /* ignore */ }

      return { success: true, filePath };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  });

  // Open folder picker dialog for PDF save path
  ipcMain.handle('print:selectPdfFolder', async (): Promise<string | null> => {
    const { dialog } = require('electron');
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory'],
      title: 'اختر مجلد حفظ التقارير',
    });
    return result.canceled ? null : result.filePaths[0];
  });
}
