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

    const response = await sheets.spreadsheets.get({
      spreadsheetId,
      ranges: [sheetName],
    });

    const sheet = response.data.sheets?.[0];
    console.log(`Sheet: ${sheet?.properties?.title} (ID: ${sheet?.properties?.sheetId})`);
    console.log("--- MERGES ---");
    sheet?.merges?.forEach((merge, idx) => {
      console.log(`Merge ${idx + 1}:`, JSON.stringify(merge));
    });
  } catch (error) {
    console.error("Failed to read sheet merges:", error);
  }
}

main();
