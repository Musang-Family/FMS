"use server";

import prisma from "@/lib/db";
import { google } from "googleapis";
import * as fs from "fs";
import * as path from "path";
import { Readable } from "stream";
import { format, addDays } from "date-fns";
import { id as idLocale } from "date-fns/locale";

async function findOrCreateFolder(drive: any, folderName: string, parentId: string): Promise<string> {
  const response = await drive.files.list({
    q: `mimeType = 'application/vnd.google-apps.folder' and name = '${folderName}' and '${parentId}' in parents and trashed = false`,
    fields: 'files(id)',
    spaces: 'drive',
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  
  if (response.data.files && response.data.files.length > 0) {
    return response.data.files[0].id!;
  }
  
  const fileMetadata = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
    parents: [parentId]
  };
  
  const folder = await drive.files.create({
    requestBody: fileMetadata,
    fields: 'id',
    supportsAllDrives: true,
  });
  
  return folder.data.id!;
}

async function findOrCreateSpreadsheet(drive: any, fileName: string, parentId: string): Promise<string> {
  const response = await drive.files.list({
    q: `mimeType = 'application/vnd.google-apps.spreadsheet' and name = '${fileName}' and '${parentId}' in parents and trashed = false`,
    fields: 'files(id)',
    spaces: 'drive',
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  
  if (response.data.files && response.data.files.length > 0) {
    return response.data.files[0].id!;
  }
  
  const fileMetadata = {
    name: fileName,
    mimeType: 'application/vnd.google-apps.spreadsheet',
    parents: [parentId]
  };
  
  const file = await drive.files.create({
    requestBody: fileMetadata,
    fields: 'id',
    supportsAllDrives: true,
  });
  
  return file.data.id!;
}

export async function exportBudgetToSheets(budgetId: string, unhideRealisasi: boolean = false) {
  try {
    const budget = await prisma.budget.findUnique({
      where: { id: budgetId },
    });

    if (!budget) {
      return { error: "Budget tidak ditemukan" };
    }

    const details = await prisma.budgetDetail.findMany({
      where: { budget_id: budgetId },
      include: { location: true, expenses: true },
      orderBy: { created_at: "asc" },
    });

    const start = new Date(budget.start_date);
    const end = new Date(budget.end_date);

    let sheetName = "";
    if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
      sheetName = `${format(start, "d")} - ${format(end, "d MMMM yyyy", { locale: idLocale })}`;
    } else {
      sheetName = `${format(start, "d MMM", { locale: idLocale })} - ${format(end, "d MMM yyyy", { locale: idLocale })}`;
    }

    const folderId = process.env.FOLDER_ID;
    if (!folderId) {
      return { error: "FOLDER_ID belum diatur di environment" };
    }

    const keyPath = path.join(process.cwd(), "linov-ai-5d4daf0d6ab6.json");
    if (!fs.existsSync(keyPath)) {
      return { error: "File kredensial Google tidak ditemukan" };
    }

    const credentials = JSON.parse(fs.readFileSync(keyPath, "utf8"));
    const auth = new google.auth.JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: [
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/drive"
      ],
    });

    const drive = google.drive({ version: "v3", auth });
    const sheets = google.sheets({ version: "v4", auth });

    const spreadsheetId = process.env.SPREADSHEET_ID;
    if (!spreadsheetId) {
      return { error: "SPREADSHEET_ID belum diatur di environment (.env)" };
    }

    const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId });
    
    // Find sheet by title first
    let existingSheet = spreadsheet.data.sheets?.find((s) => s.properties?.title === sheetName);
    
    // If not found by title, fallback to finding by saved database GID
    if (!existingSheet && budget.sheet_id) {
      const savedGid = Number(budget.sheet_id);
      existingSheet = spreadsheet.data.sheets?.find((s) => s.properties?.sheetId === savedGid);
    }
    
    let sheetId = existingSheet?.properties?.sheetId;

    if (sheetId === undefined || sheetId === null) {
      const defaultSheet = spreadsheet.data.sheets?.find(
        (s) => s.properties?.title === "Sheet1" || s.properties?.title === "Sheet 1"
      );
      
      if (defaultSheet) {
        sheetId = defaultSheet.properties?.sheetId;
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: [
              {
                updateSheetProperties: {
                  properties: {
                    sheetId: sheetId,
                    title: sheetName,
                  },
                  fields: "title",
                },
              },
            ],
          },
        });
      } else {
        const response = await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: [
              {
                addSheet: {
                  properties: {
                    title: sheetName,
                    index: 0,
                  },
                },
              },
            ],
          },
        });
        sheetId = response.data.replies?.[0]?.addSheet?.properties?.sheetId;
      }

      // Save the GID (Sheet ID) to the database budget record
      if (sheetId !== undefined && sheetId !== null) {
        await prisma.budget.update({
          where: { id: budgetId },
          data: { sheet_id: String(sheetId) },
        });
      }
    } else {
      // Keep database in sync with the found GID
      if (budget.sheet_id !== String(sheetId)) {
        await prisma.budget.update({
          where: { id: budgetId },
          data: { sheet_id: String(sheetId) },
        });
      }
    }

    if (sheetId === undefined || sheetId === null) {
      return { error: "Gagal mendapatkan atau membuat sheet ID" };
    }

    const values: (string | number)[][] = [];
    const requests: object[] = [];

    // Always ensure the sheet is at the leftest position
    requests.push({
      updateSheetProperties: {
        properties: {
          sheetId: sheetId,
          index: 0,
        },
        fields: "index",
      },
    });

    const workshopEvents = details.filter((d) => d.name.startsWith("Workshop Event"));
    const generalItems = details.filter((d) => !d.name.startsWith("Workshop Event"));

    workshopEvents.sort((a, b) => b.quantity - a.quantity);
    const topWorkshopEvents = workshopEvents.slice(0, 4);

    const workshopTotalRows: number[] = [];

    for (const event of topWorkshopEvents) {
      const locationName = event.location?.name || "Unknown Location";
      const eventDateStr = event.date 
        ? format(new Date(event.date), "EEEE, d MMMM yyyy", { locale: idLocale }) 
        : (budget.start_date ? format(new Date(budget.start_date), "EEEE, d MMMM yyyy", { locale: idLocale }) : "Tanggal tidak valid");

      const startRow = values.length;

      values.push([`Sains Seru di ${locationName}`]);
      values.push([`Hari ${eventDateStr}`]);
      values.push(["Pengajuan", "", "", "", "", "", "Realisasi", "", "", "No Nota"]);
      values.push(["No", "Kebutuhan", "Uraian", "Kuantitas", "Harga Satuan", "Jumlah", "Kuantitas", "Harga Satuan", "Jumlah"]);
      
      const parentRowIndex = values.length + 1;
      const expenses = (event as any).expenses || [];

      // Determine realisasi values for parent row if unhideRealisasi is true
      let parentRealisasiQtyVal = "";
      let parentRealisasiPriceVal = "";
      let parentRealisasiJumlahVal = "";

      if (unhideRealisasi) {
        const nonChildExpenses = expenses.filter((e: any) => e.is_child !== true);
        if (nonChildExpenses.length > 0) {
          const firstNonChild = nonChildExpenses[0];
          parentRealisasiQtyVal = firstNonChild.quantity || "";
          parentRealisasiPriceVal = firstNonChild.per_amount_price || "";
          parentRealisasiJumlahVal = (firstNonChild.quantity > 0 && (firstNonChild.per_amount_price || 0) > 0)
            ? `=G${parentRowIndex}*H${parentRowIndex}`
            : (firstNonChild.total || "");
        }
      }

      // Push parent row: Konsumsi
      let workshopItemIndex = 1;
      values.push([
        workshopItemIndex++, 
        "Konsumsi", 
        "Konsumsi team unedo", 
        5, 
        15000, 
        `=D${parentRowIndex}*E${parentRowIndex}`, 
        parentRealisasiQtyVal, 
        parentRealisasiPriceVal, 
        parentRealisasiJumlahVal,
        ""
      ]);

      // Only add child rows if unhideRealisasi is true!
      let childRowsCount = 0;
      if (unhideRealisasi) {
        const childExpenses = expenses.filter((e: any) => e.is_child === true);
        const nonChildExpenses = expenses.filter((e: any) => e.is_child !== true);
        const subsequentNonChild = nonChildExpenses.slice(1);
        const allChildRows = [...subsequentNonChild, ...childExpenses];
        childRowsCount = allChildRows.length;

        for (const expense of allChildRows) {
          const childRowNum = values.length + 1;
          const childRealisasiQtyVal = expense.quantity || "";
          const childRealisasiPriceVal = expense.per_amount_price || "";
          const childRealisasiJumlahVal = (expense.quantity > 0 && (expense.per_amount_price || 0) > 0)
            ? `=G${childRowNum}*H${childRowNum}`
            : (expense.total || "");

          values.push([
            workshopItemIndex++, // No/Index
            expense.name || "Konsumsi", // Kebutuhan
            expense.note || "", // Uraian (catatan only for children)
            "", // Pengajuan Kuantitas blank
            "", // Pengajuan Harga Satuan blank
            "", // Pengajuan Jumlah blank
            childRealisasiQtyVal,
            childRealisasiPriceVal,
            childRealisasiJumlahVal,
            "" // No Nota empty string
          ]);
        }
      }

      const lastDataRowIndex = values.length;
      const totalRowIndex = values.length + 1;
      
      values.push(["Total", "", "", "", "", `=SUM(F${parentRowIndex}:F${lastDataRowIndex})`, "Total", "", `=SUM(I${parentRowIndex}:I${lastDataRowIndex})`]);
      values.push([]); // Empty row separator

      workshopTotalRows.push(totalRowIndex);

      // Formatting requests
      const numDataRows = 1 + childRowsCount;
      const endHeaderRow = startRow + 4;
      const endDataRow = endHeaderRow + numDataRows;
      const totalRowIndexZeroBased = endDataRow;

      requests.push(createFontRequest(sheetId, startRow, startRow + 1, 0, 1, 11, true));
      requests.push(createFontRequest(sheetId, startRow + 1, startRow + 2, 0, 1, 10, false));
      requests.push(createFontRequest(sheetId, startRow + 2, startRow + 4, 0, 10, 10, true));
      requests.push(createAlignmentRequest(sheetId, startRow + 2, startRow + 4, 0, 10, "CENTER"));
      requests.push(createMergeRequest(sheetId, startRow + 2, startRow + 3, 0, 6));
      requests.push(createMergeRequest(sheetId, startRow + 2, startRow + 3, 6, 9));
      requests.push(createBorderRequest(sheetId, startRow + 2, totalRowIndexZeroBased + 1, 0, 10));

      // Merge "Total" (A to E)
      requests.push(createMergeRequest(sheetId, totalRowIndexZeroBased, totalRowIndexZeroBased + 1, 0, 5));
      // Make "Total" row bold
      requests.push(createFontRequest(sheetId, totalRowIndexZeroBased, totalRowIndexZeroBased + 1, 0, 6, 10, true));
    }

    // General Section
    const generalStartRow = values.length;

    values.push(["Snack, Susu, Properti dan lainnya"]);
    values.push(["Pengajuan", "", "", "", "", "", "Realisasi", "", "", "No Nota"]);
    values.push(["No", "Kebutuhan", "Uraian", "Kuantitas", "Harga Satuan", "Jumlah", "Kuantitas", "Harga Satuan", "Jumlah"]);

    requests.push(createFontRequest(sheetId, generalStartRow, generalStartRow + 1, 0, 1, 11, true));
    requests.push(createFontRequest(sheetId, generalStartRow + 1, generalStartRow + 3, 0, 10, 10, true));
    requests.push(createAlignmentRequest(sheetId, generalStartRow + 1, generalStartRow + 3, 0, 10, "CENTER"));
    requests.push(createMergeRequest(sheetId, generalStartRow + 1, generalStartRow + 2, 0, 6));
    requests.push(createMergeRequest(sheetId, generalStartRow + 1, generalStartRow + 2, 6, 9));

    const dataStartRowIndex = values.length + 1;
    
    let generalItemIndex = 1;
    for (const item of generalItems) {
      const parentRowNum = values.length + 1;
      
      const qty = (item.quantity === 0 || item.quantity === null) ? "" : item.quantity;
      const price = (item.per_quantity_price === 0 || item.per_quantity_price === null) ? "" : item.per_quantity_price;
      
      const useFormula = item.quantity > 0 && (item.per_quantity_price || 0) > 0;
      const jumlahValue = useFormula ? `=D${parentRowNum}*E${parentRowNum}` : item.total;

      const expenses = (item as any).expenses || [];

      // Determine realisasi values for parent row if unhideRealisasi is true
      let parentRealisasiQtyVal = "";
      let parentRealisasiPriceVal = "";
      let parentRealisasiJumlahVal = "";

      if (unhideRealisasi) {
        const nonChildExpenses = expenses.filter((e: any) => e.is_child !== true);
        if (nonChildExpenses.length > 0) {
          const firstNonChild = nonChildExpenses[0];
          parentRealisasiQtyVal = firstNonChild.quantity || "";
          parentRealisasiPriceVal = firstNonChild.per_amount_price || "";
          parentRealisasiJumlahVal = (firstNonChild.quantity > 0 && (firstNonChild.per_amount_price || 0) > 0)
            ? `=G${parentRowNum}*H${parentRowNum}`
            : (firstNonChild.total || "");
        }
      }

      // Push parent row: only Pengajuan is filled, Realisasi columns & No Nota are empty strings unless unhideRealisasi is true
      values.push([
        generalItemIndex++,
        item.name,
        item.detail || "",
        qty,
        price,
        jumlahValue,
        parentRealisasiQtyVal,
        parentRealisasiPriceVal,
        parentRealisasiJumlahVal,
        "" // No Nota empty string
      ]);

      // Only add child rows if unhideRealisasi is true!
      if (unhideRealisasi) {
        const childExpenses = expenses.filter((e: any) => e.is_child === true);
        const nonChildExpenses = expenses.filter((e: any) => e.is_child !== true);
        const subsequentNonChild = nonChildExpenses.slice(1);
        const allChildRows = [...subsequentNonChild, ...childExpenses];

        for (const expense of allChildRows) {
          const childRowNum = values.length + 1;
          const childRealisasiQtyVal = expense.quantity || "";
          const childRealisasiPriceVal = expense.per_amount_price || "";
          const childRealisasiJumlahVal = (expense.quantity > 0 && (expense.per_amount_price || 0) > 0)
            ? `=G${childRowNum}*H${childRowNum}`
            : (expense.total || "");

          values.push([
            generalItemIndex++, // No/Index
            expense.name || item.name, // Kebutuhan: based on expense.name, fallback to parent name
            expense.note || "", // Uraian: based on catatan (only for children)
            "", // Pengajuan Kuantitas blank
            "", // Pengajuan Harga Satuan blank
            "", // Pengajuan Jumlah blank
            childRealisasiQtyVal,
            childRealisasiPriceVal,
            childRealisasiJumlahVal,
            "" // No Nota empty string
          ]);
        }
      }
    }

    const dataEndRowIndex = values.length;
    const generalTotalRowIndex = values.length + 1;
    
    values.push(["Total", "", "", "", "", `=SUM(F${dataStartRowIndex}:F${dataEndRowIndex})`, "Total", "", `=SUM(I${dataStartRowIndex}:I${dataEndRowIndex})`]);
    
    requests.push(createBorderRequest(sheetId, generalStartRow + 1, values.length, 0, 10));
    
    // Merge "Total" (A to E)
    requests.push(createMergeRequest(sheetId, generalTotalRowIndex - 1, generalTotalRowIndex, 0, 5));
    // Make it bold
    requests.push(createFontRequest(sheetId, generalTotalRowIndex - 1, generalTotalRowIndex, 0, 6, 10, true));

    // Add 2 empty rows
    values.push([]);
    values.push([]);

    // Summary Section
    const summaryStartRow = values.length;
    const summaryStartRowIndex = values.length + 1;

    const prevStart = addDays(start, -7);
    const prevEnd = addDays(start, -1);
    const prevPeriodStr = `${format(prevStart, "d")} - ${format(prevEnd, "d MMM", { locale: idLocale })}`;

    const allTotals = [...workshopTotalRows, generalTotalRowIndex].map(r => `F${r}`).join("+");
    
    values.push(["Total Pengajuan", "", "", "", "", `=${allTotals}`]);
    values.push(["Total Dana Turun", "", "", "", "", ""]);
    values.push([`Sisa Dana ${prevPeriodStr}`, "", "", "", "", ""]);
    values.push(["Total Dana", "", "", "", "", `=F${summaryStartRowIndex + 1}+F${summaryStartRowIndex + 2}`]);

    // Formatting for Summary Labels (Col A) -> Blue, Arial 12 Bold
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: summaryStartRow, endRowIndex: summaryStartRow + 4, startColumnIndex: 0, endColumnIndex: 1 },
        cell: { 
          userEnteredFormat: { 
            textFormat: { 
              fontFamily: "Arial", 
              fontSize: 12, 
              bold: true,
              foregroundColor: { red: 0.0, green: 0.0, blue: 1.0 }
            } 
          } 
        },
        fields: "userEnteredFormat.textFormat",
      },
    });

    // Formatting for Summary Values (Col F) -> Default color, Arial 12 Bold
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: summaryStartRow, endRowIndex: summaryStartRow + 4, startColumnIndex: 5, endColumnIndex: 6 },
        cell: { 
          userEnteredFormat: { 
            textFormat: { 
              fontFamily: "Arial", 
              fontSize: 12, 
              bold: true
            } 
          } 
        },
        fields: "userEnteredFormat.textFormat",
      },
    });

    // Clear sheet values, formatting and merges before writing
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            updateCells: {
              range: { sheetId: sheetId },
              fields: "userEnteredValue,userEnteredFormat"
            }
          },
          {
            unmergeCells: {
              range: { sheetId: sheetId }
            }
          }
        ]
      }
    });

    // 3. Write data to the sheet
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${sheetName}!A1`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values,
      },
    });

    // 4. Apply formatting
    // Set Arial for all cells
    requests.unshift({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: values.length + 10, startColumnIndex: 0, endColumnIndex: 10 },
        cell: { userEnteredFormat: { textFormat: { fontFamily: "Arial", fontSize: 10 } } },
        fields: "userEnteredFormat.textFormat.fontFamily,userEnteredFormat.textFormat.fontSize",
      },
    });

    // Set column widths (Uraian=350, Kuantitas=100, Realisasi, No Nota)
    const columnWidths = [40, 150, 350, 100, 100, 100, 100, 100, 100, 150];
    columnWidths.forEach((width, idx) => {
      requests.push({
        updateDimensionProperties: {
          range: { sheetId, dimension: "COLUMNS", startIndex: idx, endIndex: idx + 1 },
          properties: { pixelSize: width },
          fields: "pixelSize",
        },
      });
    });

    // Rupiah formatting for Harga Satuan (E) and Jumlah (F) -> indices 4 and 5
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: values.length + 10, startColumnIndex: 4, endColumnIndex: 6 },
        cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"Rp\"#,##0" } } },
        fields: "userEnteredFormat.numberFormat",
      },
    });

    // Rupiah formatting for Realisasi Harga Satuan (H) and Realisasi Jumlah (I) -> indices 7 and 8
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: values.length + 10, startColumnIndex: 7, endColumnIndex: 9 },
        cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"Rp\"#,##0" } } },
        fields: "userEnteredFormat.numberFormat",
      },
    });

    // Make column F (5) and column I (8) bold
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: values.length + 10, startColumnIndex: 5, endColumnIndex: 6 },
        cell: { userEnteredFormat: { textFormat: { bold: true } } },
        fields: "userEnteredFormat.textFormat.bold",
      },
    });
    requests.push({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: values.length + 10, startColumnIndex: 8, endColumnIndex: 9 },
        cell: { userEnteredFormat: { textFormat: { bold: true } } },
        fields: "userEnteredFormat.textFormat.bold",
      },
    });

    // Hide columns G-J (only if unhideRealisasi is false)
    requests.push({
      updateDimensionProperties: {
        range: { sheetId, dimension: "COLUMNS", startIndex: 6, endIndex: 10 },
        properties: { hiddenByUser: !unhideRealisasi },
        fields: "hiddenByUser",
      },
    });

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests,
      },
    });

    return { success: true };
  } catch (error: unknown) {
    console.error("Failed to export to sheets:", error);
    return { error: `Gagal export ke Google Sheets: ${error instanceof Error ? error.message : String(error)}` };
  }
}

function createFontRequest(sheetId: number, startRow: number, endRow: number, startCol: number, endCol: number, size: number, bold: boolean) {
  return {
    repeatCell: {
      range: { sheetId, startRowIndex: startRow, endRowIndex: endRow, startColumnIndex: startCol, endColumnIndex: endCol },
      cell: { userEnteredFormat: { textFormat: { fontSize: size, bold: bold } } },
      fields: "userEnteredFormat.textFormat.fontSize,userEnteredFormat.textFormat.bold",
    },
  };
}

function createMergeRequest(sheetId: number, startRow: number, endRow: number, startCol: number, endCol: number) {
  return {
    mergeCells: {
      range: { sheetId, startRowIndex: startRow, endRowIndex: endRow, startColumnIndex: startCol, endColumnIndex: endCol },
      mergeType: "MERGE_ALL",
    },
  };
}

function createBorderRequest(sheetId: number, startRow: number, endRow: number, startCol: number, endCol: number) {
  const borderStyle = { style: "SOLID" };
  return {
    updateBorders: {
      range: { sheetId, startRowIndex: startRow, endRowIndex: endRow, startColumnIndex: startCol, endColumnIndex: endCol },
      top: borderStyle,
      bottom: borderStyle,
      left: borderStyle,
      right: borderStyle,
      innerHorizontal: borderStyle,
      innerVertical: borderStyle,
    },
  };
}

function createAlignmentRequest(sheetId: number, startRow: number, endRow: number, startCol: number, endCol: number, align: string) {
  return {
    repeatCell: {
      range: { sheetId, startRowIndex: startRow, endRowIndex: endRow, startColumnIndex: startCol, endColumnIndex: endCol },
      cell: { userEnteredFormat: { horizontalAlignment: align } },
      fields: "userEnteredFormat.horizontalAlignment",
    },
  };
}

export async function getOrCreateBudgetFolder(budgetId: string) {
  try {
    const budget = await prisma.budget.findUnique({
      where: { id: budgetId },
    });

    if (!budget) {
      return { error: "Budget tidak ditemukan" };
    }

    const folderId = process.env.FOLDER_ID;
    if (!folderId) {
      return { error: "FOLDER_ID belum diatur di environment" };
    }

    const keyPath = path.join(process.cwd(), "linov-ai-5d4daf0d6ab6.json");
    if (!fs.existsSync(keyPath)) {
      return { error: "File kredensial Google tidak ditemukan" };
    }

    const credentials = JSON.parse(fs.readFileSync(keyPath, "utf8"));
    const auth = new google.auth.JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: ["https://www.googleapis.com/auth/drive"],
    });

    const drive = google.drive({ version: "v3", auth });

    const start = new Date(budget.start_date);
    const yearName = format(start, "yyyy");
    const monthName = format(start, "MM - MMMM", { locale: idLocale });

    const yearFolderId = await findOrCreateFolder(drive, yearName, folderId);
    const monthFolderId = await findOrCreateFolder(drive, monthName, yearFolderId);

    return { success: true, folderId: monthFolderId };
  } catch (error) {
    console.error("Gagal mendapatkan folder Drive:", error);
    return { error: `Gagal mendapatkan folder Drive: ${error instanceof Error ? error.message : String(error)}` };
  }
}

export async function uploadReceiptToDrive(base64Data: string, fileName: string, parentFolderId: string) {
  try {
    const keyPath = path.join(process.cwd(), "linov-ai-5d4daf0d6ab6.json");
    if (!fs.existsSync(keyPath)) {
      return { error: "File kredensial Google tidak ditemukan" };
    }

    const credentials = JSON.parse(fs.readFileSync(keyPath, "utf8"));
    const auth = new google.auth.JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: ["https://www.googleapis.com/auth/drive"],
    });

    const drive = google.drive({ version: "v3", auth });

    const base64Content = base64Data.split(",")[1] || base64Data;
    const buffer = Buffer.from(base64Content, "base64");
    
    const bufferStream = new Readable();
    bufferStream.push(buffer);
    bufferStream.push(null);

    const fileMetadata = {
      name: fileName,
      parents: [parentFolderId],
    };
    const media = {
      body: bufferStream,
    };

    let file;
    try {
      file = await drive.files.create({
        requestBody: fileMetadata,
        media: media,
        fields: "id,webViewLink",
        supportsAllDrives: true,
      });
      return { success: true, fileId: file.data.id, viewLink: file.data.webViewLink };
    } catch (driveError) {
      console.warn("Drive upload failed, falling back to local storage:", driveError);
      
      // Ensure target directory exists
      const uploadsDir = path.join(process.cwd(), "public", "uploads");
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      // Generate a unique safe filename
      const timestamp = Date.now();
      const safeFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
      const uniqueFileName = `${timestamp}_${safeFileName}`;
      const localFilePath = path.join(uploadsDir, uniqueFileName);

      // Write the file to local workspace disk
      fs.writeFileSync(localFilePath, buffer);

      // Return local static path as the viewLink
      return { 
        success: true, 
        fileId: `local_${timestamp}`, 
        viewLink: `/uploads/${uniqueFileName}`,
        isLocalFallback: true 
      };
    }
  } catch (error) {
    console.error("Gagal memproses upload bukti:", error);
    return { error: `Gagal memproses upload bukti: ${error instanceof Error ? error.message : String(error)}` };
  }
}

function extractTotalFromText(text: string): number {
  if (!text) return 0;
  
  const lines = text.split("\n");
  const candidates: { keyword: string; value: number; lineIndex: number }[] = [];
  
  // High-priority keywords based on user receipt configurations
  const keywords = [
    /total\s*paid/i,
    /total\s*pembayaran/i,
    /total\s*dibayar/i,
    /grand\s*total/i,
    /total\s*belanja/i,
    /total\s*bayar/i,
    /jumlah\s*total/i,
    /total/i,
    /jumlah/i,
    /dibayar/i,
    /bayar/i,
    /subtotal/i,
    /netto/i,
    /amount/i
  ];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    for (const regex of keywords) {
      if (regex.test(line)) {
        // Regex to search for currency-like values (e.g. 150.000, 150,000, 150.000,00 or 150000)
        const numberRegex = /(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{4,10})/gi;
        let match;
        while ((match = numberRegex.exec(line)) !== null) {
          const rawNum = match[1];
          let cleanNumStr = rawNum.replace(/^(?:rp\.?|usd|\$)\s*/i, "");
          
          // Strip decimal cents at the end (e.g. ,00 or .00) if formatting has thousands separators
          if (/[.,]\d{2}$/.test(cleanNumStr) && (cleanNumStr.includes(".") || cleanNumStr.includes(","))) {
            cleanNumStr = cleanNumStr.slice(0, -3);
          }
          
          cleanNumStr = cleanNumStr.replace(/[.,]/g, "");
          const val = parseInt(cleanNumStr);
          if (val > 0) {
            candidates.push({ keyword: regex.source, value: val, lineIndex: i });
          }
        }
        
        // If no match found on current line, check next line
        if (i + 1 < lines.length) {
          const nextLine = lines[i + 1];
          let nextMatch;
          while ((nextMatch = numberRegex.exec(nextLine)) !== null) {
            const rawNum = nextMatch[1];
            let cleanNumStr = rawNum.replace(/^(?:rp\.?|usd|\$)\s*/i, "");
            
            if (/[.,]\d{2}$/.test(cleanNumStr) && (cleanNumStr.includes(".") || cleanNumStr.includes(","))) {
              cleanNumStr = cleanNumStr.slice(0, -3);
            }
            
            cleanNumStr = cleanNumStr.replace(/[.,]/g, "");
            const val = parseInt(cleanNumStr);
            if (val > 0) {
              candidates.push({ keyword: regex.source + "_next", value: val, lineIndex: i + 1 });
            }
          }
        }
      }
    }
  }
  
  if (candidates.length === 0) {
    // Fallback: search for any large amounts in lower half of text (common receipt totals position)
    const numberRegex = /(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{4,10})/gi;
    let match;
    const allNumbers: { value: number; index: number }[] = [];
    
    for (let i = Math.floor(lines.length * 0.5); i < lines.length; i++) {
      while ((match = numberRegex.exec(lines[i])) !== null) {
        let cleanNumStr = match[1].replace(/^(?:rp\.?|usd|\$)\s*/i, "");
        
        if (/[.,]\d{2}$/.test(cleanNumStr) && (cleanNumStr.includes(".") || cleanNumStr.includes(","))) {
          cleanNumStr = cleanNumStr.slice(0, -3);
        }
        
        cleanNumStr = cleanNumStr.replace(/[.,]/g, "");
        const val = parseInt(cleanNumStr);
        if (val > 0 && val < 50000000) { // filter out extreme values
          allNumbers.push({ value: val, index: i });
        }
      }
    }
    
    if (allNumbers.length > 0) {
      allNumbers.sort((a, b) => b.value - a.value);
      return allNumbers[0].value;
    }
    
    return 0;
  }
  
  const maxVal = Math.max(...candidates.map(c => c.value));
  const filteredCandidates = candidates.filter(c => c.value >= maxVal * 0.15);

  const priority = (kw: string) => {
    if (kw.includes("paid")) return 7;
    if (kw.includes("pembayaran")) return 6;
    if (kw.includes("grand")) return 5;
    if (kw.includes("dibayar")) return 5;
    if (kw.includes("total")) return 4;
    if (kw.includes("jumlah")) return 3;
    if (kw.includes("bayar")) return 2;
    return 1;
  };
  
  filteredCandidates.sort((a, b) => {
    const prioA = priority(a.keyword);
    const prioB = priority(b.keyword);
    if (prioA !== prioB) return prioB - prioA;
    return b.value - a.value;
  });
  
  return filteredCandidates[0]?.value || candidates[0].value;
}

export async function scanReceiptTotal(base64Data: string): Promise<{ success: boolean; total?: number; text?: string; error?: string; consoleUrl?: string }> {
  try {
    const keyPath = path.join(process.cwd(), "linov-ai-5d4daf0d6ab6.json");
    if (!fs.existsSync(keyPath)) {
      return { success: false, error: "File kredensial Google tidak ditemukan" };
    }

    const credentials = JSON.parse(fs.readFileSync(keyPath, "utf8"));
    const auth = new google.auth.JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: ["https://www.googleapis.com/auth/cloud-platform"],
    });

    const vision = google.vision({ version: "v1", auth });
    const base64Content = base64Data.split(",")[1] || base64Data;
    const isPdf = base64Data.includes("application/pdf") || base64Content.startsWith("JVBERi");

    let fullText = "";

    if (isPdf) {
      // Use vision.files.annotate for PDF files
      const fileResponse = await vision.files.annotate({
        requestBody: {
          requests: [
            {
              inputConfig: {
                content: base64Content,
                mimeType: "application/pdf",
              },
              features: [
                {
                  type: "DOCUMENT_TEXT_DETECTION",
                },
              ],
              pages: [1], // Parse first page of the receipt PDF
            },
          ],
        },
      });

      const annotateResponse = fileResponse.data.responses?.[0]?.responses?.[0];
      fullText = annotateResponse?.fullTextAnnotation?.text || "";
    } else {
      // Use vision.images.annotate for normal images
      const response = await vision.images.annotate({
        requestBody: {
          requests: [
            {
              image: {
                content: base64Content,
              },
              features: [
                {
                  type: "TEXT_DETECTION",
                },
              ],
            },
          ],
        },
      });

      const textAnnotations = response.data.responses?.[0]?.textAnnotations;
      fullText = textAnnotations?.[0]?.description || "";
    }

    if (!fullText) {
      return { success: true, total: 0, text: "" };
    }

    const extractedTotal = extractTotalFromText(fullText);
    return { success: true, total: extractedTotal, text: fullText };
  } catch (error) {
    console.error("Gagal melakukan OCR pada resi:", error);
    const errorMsg = error instanceof Error ? error.message : String(error);
    const consoleUrlMatch = errorMsg.match(/https:\/\/console\S+/);
    const consoleUrl = consoleUrlMatch ? consoleUrlMatch[0].replace(/[.)'"]/g, "") : null;

    return { 
      success: false, 
      error: errorMsg,
      consoleUrl: consoleUrl || undefined
    };
  }
}

export async function exportActualizationToSheets(budgetId: string) {
  return exportBudgetToSheets(budgetId, true);
}
