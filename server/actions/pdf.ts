"use server";

import prisma from "@/lib/db";
import { google } from "googleapis";
import * as fs from "fs";
import * as path from "path";
import { PDFDocument } from "pdf-lib";

function extractFileId(url: string): string | null {
  const matchD = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchD && matchD[1]) return matchD[1];

  const matchId = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchId && matchId[1]) return matchId[1];

  return null;
}

function isPdf(buffer: Buffer): boolean {
  return buffer.slice(0, 4).toString("utf-8") === "%PDF";
}

function isPng(buffer: Buffer): boolean {
  return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
}

function isJpg(buffer: Buffer): boolean {
  return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

async function getGoogleDriveClient() {
  const keyPath = path.join(process.cwd(), "linov-ai-5d4daf0d6ab6.json");
  if (!fs.existsSync(keyPath)) {
    throw new Error("File kredensial Google tidak ditemukan");
  }

  const credentials = JSON.parse(fs.readFileSync(keyPath, "utf8"));
  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });

  return google.drive({ version: "v3", auth });
}

async function downloadDriveFile(drive: any, fileId: string): Promise<Buffer> {
  const res = await drive.files.get(
    { fileId: fileId, alt: "media" },
    { responseType: "arraybuffer" }
  );
  return Buffer.from(res.data as ArrayBuffer);
}

async function getReceiptBuffer(receiptUrl: string): Promise<Buffer> {
  // Check if it's local upload path
  if (receiptUrl.startsWith("/uploads/")) {
    const localPath = path.join(process.cwd(), "public", receiptUrl);
    if (!fs.existsSync(localPath)) {
      throw new Error(`File lokal tidak ditemukan: ${receiptUrl}`);
    }
    return fs.readFileSync(localPath);
  }

  // Otherwise treat as Google Drive URL
  const fileId = extractFileId(receiptUrl);
  if (!fileId) {
    throw new Error(`URL bukti tidak valid atau tidak dikenali: ${receiptUrl}`);
  }

  const drive = await getGoogleDriveClient();
  return await downloadDriveFile(drive, fileId);
}

interface MergeFile {
  name: string;
  bytes: Buffer;
}

async function createMergedPdf(files: MergeFile[]): Promise<string> {
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    const fileBytes = file.bytes;
    try {
      if (isPdf(fileBytes)) {
        const srcDoc = await PDFDocument.load(fileBytes);
        const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      } else if (isPng(fileBytes)) {
        const image = await mergedPdf.embedPng(fileBytes);
        const { width, height } = image.scale(1);

        const A4_WIDTH = 595.28;
        const A4_HEIGHT = 841.89;
        const scale = Math.min(A4_WIDTH / width, A4_HEIGHT / height);
        const finalWidth = width * scale;
        const finalHeight = height * scale;

        const page = mergedPdf.addPage([A4_WIDTH, A4_HEIGHT]);
        page.drawImage(image, {
          x: (A4_WIDTH - finalWidth) / 2,
          y: (A4_HEIGHT - finalHeight) / 2,
          width: finalWidth,
          height: finalHeight,
        });
      } else if (isJpg(fileBytes)) {
        const image = await mergedPdf.embedJpg(fileBytes);
        const { width, height } = image.scale(1);

        const A4_WIDTH = 595.28;
        const A4_HEIGHT = 841.89;
        const scale = Math.min(A4_WIDTH / width, A4_HEIGHT / height);
        const finalWidth = width * scale;
        const finalHeight = height * scale;

        const page = mergedPdf.addPage([A4_WIDTH, A4_HEIGHT]);
        page.drawImage(image, {
          x: (A4_WIDTH - finalWidth) / 2,
          y: (A4_HEIGHT - finalHeight) / 2,
          width: finalWidth,
          height: finalHeight,
        });
      } else {
        console.warn(`Format file tidak didukung untuk file ${file.name}`);
      }
    } catch (err) {
      console.error(`Gagal memproses file ${file.name} ke PDF:`, err);
      // Continue to next files
    }
  }

  const pdfBytes = await mergedPdf.save();
  return Buffer.from(pdfBytes).toString("base64");
}

export async function generateDigitalNotaPdf(budgetId: string) {
  try {
    const budgetDetails = await prisma.budgetDetail.findMany({
      where: { budget_id: budgetId },
      include: { expenses: true },
    });

    const digitalExpenses = budgetDetails
      .flatMap((d) => d.expenses)
      .filter((exp) => exp.receipt_type === "DIGITAL" && exp.receipt);

    if (digitalExpenses.length === 0) {
      return { success: false, error: "Tidak ada nota digital untuk periode ini." };
    }

    const filesToMerge: MergeFile[] = [];

    for (const exp of digitalExpenses) {
      try {
        const buffer = await getReceiptBuffer(exp.receipt!);
        filesToMerge.push({
          name: exp.name || exp.id,
          bytes: buffer,
        });
      } catch (err) {
        console.error(`Gagal mendownload bukti ${exp.receipt}:`, err);
        // Continue downloading others
      }
    }

    if (filesToMerge.length === 0) {
      return { success: false, error: "Gagal mendownload semua nota digital untuk periode ini." };
    }

    const pdfBase64 = await createMergedPdf(filesToMerge);
    return { success: true, pdfBase64 };
  } catch (error) {
    console.error("Gagal membuat PDF nota digital:", error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function generateCombinedNotaPdf(budgetId: string, paperReceiptsBase64: string[]) {
  try {
    const budgetDetails = await prisma.budgetDetail.findMany({
      where: { budget_id: budgetId },
      include: { expenses: true },
    });

    const digitalExpenses = budgetDetails
      .flatMap((d) => d.expenses)
      .filter((exp) => exp.receipt_type === "DIGITAL" && exp.receipt);

    const filesToMerge: MergeFile[] = [];

    // 1. Load digital expenses
    for (const exp of digitalExpenses) {
      try {
        const buffer = await getReceiptBuffer(exp.receipt!);
        filesToMerge.push({
          name: exp.name || exp.id,
          bytes: buffer,
        });
      } catch (err) {
        console.error(`Gagal mendownload bukti ${exp.receipt}:`, err);
      }
    }

    // 2. Load paper receipts base64
    paperReceiptsBase64.forEach((base64Str, idx) => {
      const cleanBase64 = base64Str.split(",")[1] || base64Str;
      const buffer = Buffer.from(cleanBase64, "base64");
      filesToMerge.push({
        name: `Paper_Receipt_${idx + 1}`,
        bytes: buffer,
      });
    });

    if (filesToMerge.length === 0) {
      return { success: false, error: "Tidak ada nota digital atau paper yang berhasil dimuat." };
    }

    const pdfBase64 = await createMergedPdf(filesToMerge);
    return { success: true, pdfBase64 };
  } catch (error) {
    console.error("Gagal membuat PDF nota gabungan:", error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}
