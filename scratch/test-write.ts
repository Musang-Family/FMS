import { google } from "googleapis";
import * as fs from "fs";
import * as path from "path";
import "dotenv/config";

async function main() {
  try {
    const keyPath = path.join(process.cwd(), "linov-ai-5d4daf0d6ab6.json");
    const credentials = JSON.parse(fs.readFileSync(keyPath, "utf8"));
    const auth = new google.auth.JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    const sheets = google.sheets({ version: "v4", auth });
    const spreadsheetId = process.env.SPREADSHEET_ID;
    const sheetName = "18 - 24 Mei 2026";

    console.log("Writing test values directly to B31 and C31...");
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${sheetName}!B31:C31`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [["Direct Test B31", "Direct Test C31"]],
      },
    });

    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${sheetName}!A30:J32`,
    });

    console.log("--- AFTER DIRECT WRITE: Row 30 to 32 ---");
    response.data.values?.forEach((row, idx) => {
      console.log(`Row ${30 + idx}:`, JSON.stringify(row));
    });
  } catch (error) {
    console.error("Failed to write to sheet:", error);
  }
}

main();
