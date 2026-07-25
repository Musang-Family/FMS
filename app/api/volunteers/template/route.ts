import { NextResponse } from "next/server";
import ExcelJS from "exceljs";

export async function GET() {
  try {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Template Volunteer");

    // Enable grid lines explicitly
    worksheet.views = [{ showGridLines: true }];

    const downloadDate = new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    // ─── Shared Style Helpers ────────────────────────────────────────────────
    const styleTitle = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 16, bold: true, color: { argb: "FF1E3A5F" } };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    };

    const styleSubtitle = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 10, italic: true, color: { argb: "FF5B7FA6" } };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    };

    const styleInfoLabel = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8543A" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin", color: { argb: "FFC0392B" } },
        bottom: { style: "thin", color: { argb: "FFC0392B" } },
        left: { style: "thin", color: { argb: "FFC0392B" } },
        right: { style: "thin", color: { argb: "FFC0392B" } },
      };
    };

    const styleInfoText = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF555555" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF9F8" } };
      cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE0C9C5" } },
        bottom: { style: "thin", color: { argb: "FFE0C9C5" } },
        left: { style: "thin", color: { argb: "FFE0C9C5" } },
        right: { style: "thin", color: { argb: "FFE0C9C5" } },
      };
    };

    const styleSectionLabel = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    };

    const styleHeaderRequired = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: "FF0F2244" } },
        bottom: { style: "thin", color: { argb: "FF0F2244" } },
        left: { style: "thin", color: { argb: "FF0F2244" } },
        right: { style: "thin", color: { argb: "FF0F2244" } },
      };
    };

    const styleHeaderOptional = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4A90B8" } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: "FF2E6B8C" } },
        bottom: { style: "thin", color: { argb: "FF2E6B8C" } },
        left: { style: "thin", color: { argb: "FF2E6B8C" } },
        right: { style: "thin", color: { argb: "FF2E6B8C" } },
      };
    };

    const styleSampleRow = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF7A8494" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F4FB" } };
      cell.alignment = { vertical: "middle", horizontal: "left" };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD5DDE8" } },
        bottom: { style: "thin", color: { argb: "FFD5DDE8" } },
        left: { style: "thin", color: { argb: "FFD5DDE8" } },
        right: { style: "thin", color: { argb: "FFD5DDE8" } },
      };
    };

    const styleDataRow = (cell: ExcelJS.Cell) => {
      cell.font = { name: "Arial", size: 10, color: { argb: "FF1E293B" } };
      cell.alignment = { vertical: "middle", horizontal: "left" };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    };

    // ─── Set Column Widths ────────────────────────────────────────────────────
    worksheet.columns = [
      { key: "no", width: 6 },
      { key: "name", width: 28 },
      { key: "role", width: 22 },
      { key: "status", width: 20 },
      { key: "attendance", width: 22 },
      { key: "lastActive", width: 30 },
    ];

    // ─── Populate Sheet Rows ──────────────────────────────────────────────────
    
    // Row 1: Title
    worksheet.mergeCells("A1:F1");
    const r1 = worksheet.getRow(1);
    r1.height = 36;
    r1.getCell(1).value = "Template Import Data Volunteer";
    styleTitle(r1.getCell(1));

    // Row 2: Subtitle
    worksheet.mergeCells("A2:F2");
    const r2 = worksheet.getRow(2);
    r2.height = 20;
    r2.getCell(1).value = "Yayasan SciFun";
    styleSubtitle(r2.getCell(1));

    // Row 3: Spacer
    worksheet.getRow(3).height = 14;

    // Row 4: Info 1
    worksheet.mergeCells("B4:F4");
    const r4 = worksheet.getRow(4);
    r4.height = 22;
    r4.getCell(1).value = "!";
    r4.getCell(2).value = "Harap isi data volunteer dengan benar ke dalam tabel di bawah ini";
    styleInfoLabel(r4.getCell(1));
    for (let c = 2; c <= 6; c++) styleInfoText(r4.getCell(c));

    // Row 5: Info 2
    worksheet.mergeCells("B5:F5");
    const r5 = worksheet.getRow(5);
    r5.height = 22;
    r5.getCell(1).value = "!";
    r5.getCell(2).value = "Kolom bertanda (*) wajib diisi dan tidak boleh kosong";
    styleInfoLabel(r5.getCell(1));
    for (let c = 2; c <= 6; c++) styleInfoText(r5.getCell(c));

    // Row 6: Info 3 (Download date)
    const r6 = worksheet.getRow(6);
    r6.height = 22;
    r6.getCell(1).value = "!";
    r6.getCell(2).value = "Tanggal Unduh Template";
    r6.getCell(3).value = downloadDate;
    worksheet.mergeCells("C6:F6");
    styleInfoLabel(r6.getCell(1));
    styleInfoText(r6.getCell(2));
    for (let c = 3; c <= 6; c++) styleInfoText(r6.getCell(c));

    // Row 7: Info 4
    worksheet.mergeCells("B7:F7");
    const r7 = worksheet.getRow(7);
    r7.height = 22;
    r7.getCell(1).value = "!";
    r7.getCell(2).value = "Nilai Status yang valid: ACTIVE | ON_LEAVE | INACTIVE";
    styleInfoLabel(r7.getCell(1));
    for (let c = 2; c <= 6; c++) styleInfoText(r7.getCell(c));

    // Row 8: Info 5
    worksheet.mergeCells("B8:F8");
    const r8 = worksheet.getRow(8);
    r8.height = 22;
    r8.getCell(1).value = "!";
    r8.getCell(2).value = "Kehadiran harus berupa angka bulat antara 0 sampai 100 (persentase)";
    styleInfoLabel(r8.getCell(1));
    for (let c = 2; c <= 6; c++) styleInfoText(r8.getCell(c));

    // Row 9: Spacer
    worksheet.getRow(9).height = 14;

    // Row 10: "Contoh Data" Section Label
    worksheet.mergeCells("A10:F10");
    const r10 = worksheet.getRow(10);
    r10.height = 24;
    r10.getCell(1).value = "Contoh Data";
    styleSectionLabel(r10.getCell(1));
    for (let c = 2; c <= 6; c++) {
      r10.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    }

    // Row 11: Sample Headers
    const headers = [
      { label: "No", req: false },
      { label: "Nama *", req: true },
      { label: "Peran", req: false },
      { label: "Status *", req: true },
      { label: "Kehadiran * (0–100)", req: true },
      { label: "Aktif Terakhir (YYYY-MM-DD)", req: false },
    ];
    const r11 = worksheet.getRow(11);
    r11.height = 32;
    headers.forEach((h, idx) => {
      const cell = r11.getCell(idx + 1);
      cell.value = h.label;
      if (h.req) styleHeaderRequired(cell);
      else styleHeaderOptional(cell);
    });

    // Row 12: Sample Data
    const r12 = worksheet.getRow(12);
    r12.height = 22;
    const sampleVals = [1, "Budi Santoso", "Pengajar Sains", "ACTIVE", 85, "2026-07-20"];
    sampleVals.forEach((val, idx) => {
      const cell = r12.getCell(idx + 1);
      cell.value = val;
      styleSampleRow(cell);
    });

    // Row 13: Spacer
    worksheet.getRow(13).height = 14;

    // Row 14: "Input Data" Section Label
    worksheet.mergeCells("A14:F14");
    const r14 = worksheet.getRow(14);
    r14.height = 24;
    r14.getCell(1).value = "Input Data Volunteer";
    styleSectionLabel(r14.getCell(1));
    for (let c = 2; c <= 6; c++) {
      r14.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    }

    // Row 15: Input Headers
    const r15 = worksheet.getRow(15);
    r15.height = 32;
    headers.forEach((h, idx) => {
      const cell = r15.getCell(idx + 1);
      cell.value = h.label;
      if (h.req) styleHeaderRequired(cell);
      else styleHeaderOptional(cell);
    });

    // Rows 16–35: Blank Data Entry Rows
    for (let r = 16; r <= 35; r++) {
      const row = worksheet.getRow(r);
      row.height = 22;
      
      // Col 1: Row Number
      const cellNo = row.getCell(1);
      cellNo.value = r - 15;
      styleDataRow(cellNo);
      cellNo.alignment = { vertical: "middle", horizontal: "center" };

      // Cols 2–6: Blanks with styling and formatting
      for (let c = 2; c <= 6; c++) {
        const cell = row.getCell(c);
        styleDataRow(cell);
        if (c === 5) {
          cell.numFmt = "0";
          cell.alignment = { vertical: "middle", horizontal: "center" };
        } else if (c === 6) {
          cell.numFmt = "yyyy-mm-dd";
          cell.alignment = { vertical: "middle", horizontal: "center" };
        }
      }
    }

    // ─── Apply Data Validations (dropdowns, bounds, etc.) ──────────────────────
    
    // Status Column (D16:D35): Dropdown select
    (worksheet as any).dataValidations.add("D16:D35", {
      type: "list",
      allowBlank: true,
      formulae: ['"ACTIVE,ON_LEAVE,INACTIVE"'],
      showErrorMessage: true,
      errorTitle: "Status Tidak Valid",
      error: "Status volunteer harus dipilih dari opsi list: ACTIVE, ON_LEAVE, atau INACTIVE.",
    });

    // Attendance Column (E16:E35): Number constraint between 0 and 100
    (worksheet as any).dataValidations.add("E16:E35", {
      type: "whole",
      operator: "between",
      allowBlank: true,
      formulae: [0, 100],
      showErrorMessage: true,
      errorTitle: "Kehadiran Tidak Valid",
      error: "Nilai persentase kehadiran harus berupa angka bulat antara 0 dan 100.",
    });

    // Date Column (F16:F35): Restrict input to a valid date format/range
    (worksheet as any).dataValidations.add("F16:F35", {
      type: "date",
      operator: "greaterThan",
      allowBlank: true,
      formulae: [new Date("2000-01-01")],
      showErrorMessage: true,
      errorTitle: "Tanggal Tidak Valid",
      error: "Harap masukkan tanggal aktif terakhir yang valid dengan format YYYY-MM-DD.",
    });

    // Write to buffer
    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="template_volunteer.xlsx"',
      },
    });
  } catch (error: any) {
    console.error("Error generating Excel template:", error);
    return NextResponse.json(
      { error: "Gagal membuat template Excel." },
      { status: 500 }
    );
  }
}
