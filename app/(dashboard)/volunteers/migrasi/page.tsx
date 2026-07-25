"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import * as XLSX from "xlsx-js-style";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { 
  Upload, 
  Download, 
  ChevronLeft, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Loader2, 
  Database,
  ArrowRight,
  RefreshCw,
  FileSpreadsheet,
  Edit2,
  Trash2
} from "lucide-react";
import { checkDuplicateVolunteers, importVolunteers } from "@/server/actions/volunteers";

interface VolunteerRow {
  name: string;
  role: string;
  status: string;
  attendance: number;
  lastActive: string;
  errors: string[];
  warnings: string[];
  isDuplicate: boolean;
  action: "CREATE" | "UPDATE" | "SKIP";
}

export default function VolunteerMigrationPage() {
  const [step, setStep] = useState(1);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<VolunteerRow[]>([]);
  const [duplicates, setDuplicates] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  
  // Edit temp form state
  const [editForm, setEditForm] = useState({
    name: "",
    role: "",
    status: "ACTIVE",
    attendance: 0,
    lastActive: ""
  });

  const [importResult, setImportResult] = useState<{
    success: boolean;
    createdCount: number;
    updatedCount: number;
    skippedCount: number;
    errors: string[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);

  const handleDeleteRow = async (index: number) => {
    const updatedRows = rows.filter((_, idx) => idx !== index);
    await recalculateValidations(updatedRows);
    setSelectedIndices(
      selectedIndices
        .filter((i) => i !== index)
        .map((i) => (i > index ? i - 1 : i))
    );
  };

  const handleDeleteSelected = async () => {
    if (selectedIndices.length === 0) return;
    if (
      confirm(
        `Apakah Anda yakin ingin menghapus ${selectedIndices.length} baris terpilih dari pratinjau?`
      )
    ) {
      const updatedRows = rows.filter((_, idx) => !selectedIndices.includes(idx));
      await recalculateValidations(updatedRows);
      setSelectedIndices([]);
    }
  };

  const downloadTemplate = async () => {
    try {
      const response = await fetch("/api/volunteers/template");
      if (!response.ok) {
        throw new Error("Gagal mengunduh template");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "template_volunteer.xlsx";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Error downloading template:", error);
      alert("Gagal mengunduh template Excel. Silakan coba kembali.");
    }
  };

  const recalculateValidations = async (updatedRows: VolunteerRow[]) => {
    try {
      const allNames = updatedRows.map((r) => r.name).filter(Boolean);
      const dbDups = await checkDuplicateVolunteers(allNames);
      setDuplicates(dbDups);

      const revalidated = updatedRows.map((row) => {
        const errors: string[] = [];
        const warnings: string[] = [];
        
        const trimmedName = row.name.trim();
        if (!trimmedName) {
          errors.push("Nama wajib diisi.");
        }
        
        const cleanStatus = row.status.trim().toUpperCase();
        if (!["ACTIVE", "ON_LEAVE", "INACTIVE"].includes(cleanStatus)) {
          errors.push(`Status '${row.status}' tidak valid. Harus ACTIVE, ON_LEAVE, atau INACTIVE.`);
        }

        if (isNaN(row.attendance) || row.attendance < 0 || row.attendance > 100) {
          errors.push("Kehadiran harus berupa angka antara 0 dan 100.");
        }

        if (row.lastActive) {
          const d = new Date(row.lastActive);
          if (isNaN(d.getTime())) {
            errors.push("Format tanggal aktif terakhir tidak valid (gunakan YYYY-MM-DD).");
          }
        }

        const isDbDuplicate = dbDups.includes(trimmedName);
        const isFileDuplicate = allNames.filter((n) => n.trim() === trimmedName).length > 1;
        const isDuplicate = isDbDuplicate || isFileDuplicate;

        if (isDuplicate) {
          if (isDbDuplicate) {
            warnings.push(`Nama '${row.name}' sudah ada di database.`);
          } else {
            warnings.push(`Nama '${row.name}' terdeteksi duplikat di dalam file.`);
          }
        }

        // If the duplicate status changed from duplicate to non-duplicate, set action to CREATE
        // If it changed from non-duplicate to duplicate, set action to SKIP
        // Otherwise, preserve the current action
        let action = row.action;
        if (!isDuplicate && row.isDuplicate) {
          action = "CREATE";
        } else if (isDuplicate && !row.isDuplicate) {
          action = "SKIP";
        }

        return {
          ...row,
          errors,
          warnings,
          isDuplicate,
          action,
        };
      });

      setRows(revalidated);
    } catch (error) {
      console.error("Failed to recalculate validations:", error);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const processFile = async (file: File) => {
    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      alert("Harap unggah file Excel (.xlsx atau .xls)");
      return;
    }
    
    setFileName(file.name);
    setIsProcessing(true);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const rawRows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });

        if (rawRows.length <= 1) {
          alert("File kosong atau hanya berisi baris header.");
          setIsProcessing(false);
          return;
        }

        // Find the last row containing headers by searching for a cell with "nama" or "full name"
        let headerRowIndex = -1;
        for (let i = rawRows.length - 1; i >= 0; i--) {
          const row = rawRows[i];
          if (Array.isArray(row)) {
            const hasNameHeader = row.some(cell => {
              if (cell === null || cell === undefined) return false;
              const cellStr = String(cell).toLowerCase();
              return cellStr.includes("nama") || cellStr.includes("full name");
            });
            if (hasNameHeader) {
              headerRowIndex = i;
              break;
            }
          }
        }

        let nameColIdx = 0;
        let roleColIdx = 1;
        let statusColIdx = 2;
        let attendanceColIdx = 3;
        let lastActiveColIdx = 4;
        let startRowIdx = 1;

        if (headerRowIndex !== -1) {
          startRowIdx = headerRowIndex + 1;
          const headerRow = rawRows[headerRowIndex];
          headerRow.forEach((cell, idx) => {
            if (cell === null || cell === undefined) return;
            const cellStr = String(cell).toLowerCase().trim();
            if (cellStr.includes("nama") || cellStr.includes("name")) {
              nameColIdx = idx;
            } else if (cellStr.includes("peran") || cellStr.includes("role") || cellStr.includes("job position")) {
              roleColIdx = idx;
            } else if (cellStr.includes("status")) {
              statusColIdx = idx;
            } else if (cellStr.includes("kehadiran") || cellStr.includes("attendance")) {
              attendanceColIdx = idx;
            } else if (cellStr.includes("aktif terakhir") || cellStr.includes("last active") || cellStr.includes("lastactive")) {
              lastActiveColIdx = idx;
            }
          });
        }

        const data: Omit<VolunteerRow, "errors" | "warnings" | "isDuplicate" | "action">[] = [];
        
        for (let i = startRowIdx; i < rawRows.length; i++) {
          const row = rawRows[i];
          // Skip completely empty rows
          if (!row || row.length === 0 || row.every(cell => cell === null || cell === undefined || cell === "")) {
            continue;
          }

          const nameVal = row[nameColIdx] ? String(row[nameColIdx]).trim() : "";
          const roleVal = row[roleColIdx] ? String(row[roleColIdx]).trim() : "";
          const statusVal = row[statusColIdx] ? String(row[statusColIdx]).trim() : "";
          const attendanceVal = row[attendanceColIdx];
          const lastActiveVal = row[lastActiveColIdx];

          // Check if this row is completely untouched (all fields blank/default in the template)
          const isUntouched = !nameVal && !roleVal && !statusVal && 
            (attendanceVal === undefined || attendanceVal === null || attendanceVal === "" || attendanceVal === 0 || Number(attendanceVal) === 0) &&
            (!lastActiveVal);

          if (isUntouched) {
            continue;
          }

          // Safe excel date conversions
          let dateStr = "";
          if (lastActiveVal) {
            if (typeof lastActiveVal === "number") {
              // Convert excel serial number to date
              const excelDate = new Date((lastActiveVal - 25569) * 86400 * 1000);
              if (!isNaN(excelDate.getTime())) {
                dateStr = excelDate.toISOString().split("T")[0];
              }
            } else {
              dateStr = String(lastActiveVal).trim();
            }
          }

          data.push({
            name: nameVal,
            role: roleVal,
            status: statusVal ? statusVal.toUpperCase() : "ACTIVE",
            attendance: attendanceVal !== undefined && attendanceVal !== null && !isNaN(Number(attendanceVal)) ? Number(attendanceVal) : 0,
            lastActive: dateStr,
          });
        }

        // Check duplicates on server
        const names = data.map((d) => d.name).filter(Boolean);
        const dupNames = await checkDuplicateVolunteers(names);
        setDuplicates(dupNames);

        // Validate all rows
        const initialRows = data.map((row) => ({
          ...row,
          errors: [],
          warnings: [],
          isDuplicate: false,
          action: "CREATE" as const,
        }));
        await recalculateValidations(initialRows);
        setStep(2);
      } catch (err) {
        console.error(err);
        alert("Gagal memproses file Excel. Pastikan format file benar.");
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleEditRow = (index: number) => {
    const row = rows[index];
    setEditIndex(index);
    setEditForm({
      name: row.name,
      role: row.role,
      status: row.status,
      attendance: row.attendance,
      lastActive: row.lastActive
    });
  };

  const handleSaveEdit = async () => {
    if (editIndex === null) return;
    
    const updatedRows = [...rows];
    updatedRows[editIndex] = {
      ...updatedRows[editIndex],
      name: editForm.name,
      role: editForm.role,
      status: editForm.status.toUpperCase(),
      attendance: Number(editForm.attendance),
      lastActive: editForm.lastActive,
    };
    
    await recalculateValidations(updatedRows);
    setEditIndex(null);
  };

  const handleActionChange = (index: number, action: "CREATE" | "UPDATE" | "SKIP") => {
    const updatedRows = [...rows];
    updatedRows[index].action = action;
    setRows(updatedRows);
  };

  const triggerImport = async () => {
    const hasErrors = rows.some((row) => row.errors.length > 0);
    if (hasErrors) {
      alert("Harap perbaiki semua data yang error sebelum melakukan eksekusi impor.");
      return;
    }

    setIsImporting(true);
    try {
      const recordsToImport = rows.map((row) => ({
        name: row.name,
        role: row.role,
        status: row.status,
        attendance: row.attendance,
        lastActive: row.lastActive || undefined,
        action: row.action
      }));

      const res = await importVolunteers(recordsToImport);
      setImportResult(res);
      setStep(3);
    } catch (err: any) {
      console.error(err);
      setImportResult({
        success: false,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        errors: [err.message || "Gagal melakukan eksekusi impor."]
      });
      setStep(3);
    } finally {
      setIsImporting(false);
    }
  };

  const resetMigration = () => {
    setStep(1);
    setFileName("");
    setRows([]);
    setDuplicates([]);
    setImportResult(null);
    setEditIndex(null);
    setSelectedIndices([]);
  };

  const errorRowsCount = rows.filter((r) => r.errors.length > 0).length;
  const warningRowsCount = rows.filter((r) => r.warnings.length > 0).length;
  const validRowsCount = rows.length - errorRowsCount;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">Migrasi Data Volunteer</h2>
          <p className="text-slate-500">Unggah dan impor data relawan secara massal menggunakan berkas spreadsheet.</p>
        </div>
        <Link href="/volunteers">
          <Button variant="outline" className="flex gap-2">
            <ChevronLeft size={16} />
            Kembali
          </Button>
        </Link>
      </div>

      {/* Steps Indicator */}
      <div className="flex items-center justify-center gap-2 max-w-xl mx-auto py-2">
        <div className="flex items-center gap-2">
          <span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 1 ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-400"}`}>1</span>
          <span className={`font-semibold text-sm ${step === 1 ? "text-blue-600" : "text-slate-500"}`}>Unggah File</span>
        </div>
        <div className={`flex-1 h-0.5 max-w-[80px] ${step >= 2 ? "bg-blue-600" : "bg-slate-200"}`}></div>
        <div className="flex items-center gap-2">
          <span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 2 ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-400"}`}>2</span>
          <span className={`font-semibold text-sm ${step === 2 ? "text-blue-600" : "text-slate-500"}`}>Tinjau & Validasi</span>
        </div>
        <div className={`flex-1 h-0.5 max-w-[80px] ${step >= 3 ? "bg-blue-600" : "bg-slate-200"}`}></div>
        <div className="flex items-center gap-2">
          <span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${step >= 3 ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-400"}`}>3</span>
          <span className={`font-semibold text-sm ${step === 3 ? "text-blue-600" : "text-slate-500"}`}>Hasil Impor</span>
        </div>
      </div>

      {/* Step 1: Upload */}
      {step === 1 && (
        <div className="grid md:grid-cols-3 gap-6">
          {/* Instructions */}
          <div className="card space-y-4 md:col-span-1 bg-white/70 backdrop-blur-sm border-slate-200 shadow-sm p-6 rounded-2xl">
            <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
              <FileSpreadsheet className="text-blue-600" size={20} />
              Panduan Impor
            </h3>
            <ul className="space-y-3 text-sm text-slate-600 list-disc list-inside">
              <li>Unduh berkas template Excel yang sudah disediakan.</li>
              <li>Kolom <strong>Nama</strong> wajib diisi dan tidak boleh kosong.</li>
              <li>Kolom <strong>Status</strong> hanya menerima nilai: <code>ACTIVE</code>, <code>ON_LEAVE</code>, atau <code>INACTIVE</code>.</li>
              <li>Kolom <strong>Kehadiran</strong> harus berupa angka dari <code>0</code> hingga <code>100</code>.</li>
              <li>Kolom <strong>Tanggal Aktif Terakhir</strong> opsional dengan format <code>YYYY-MM-DD</code>.</li>
              <li>Sistem akan mendeteksi nama duplikat secara otomatis dan memberi opsi overwrite atau skip.</li>
            </ul>

            <Button
              onClick={downloadTemplate}
              variant="outline"
              className="w-full flex justify-center gap-2 border border-slate-200 hover:bg-slate-50 font-bold"
            >
              <Download size={16} />
              Unduh Template Excel
            </Button>
          </div>

          {/* Upload Area */}
          <div className="md:col-span-2 space-y-4">
            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-blue-500 bg-white/50 hover:bg-blue-50/10 cursor-pointer rounded-2xl p-10 flex flex-col items-center justify-center gap-4 transition-all h-[280px] shadow-sm"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls"
                className="hidden"
                onChange={handleFileChange}
              />
              <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                {isProcessing ? (
                  <Loader2 size={32} className="animate-spin" />
                ) : (
                  <Upload size={32} />
                )}
              </div>
              <div className="text-center">
                <p className="font-bold text-slate-700 text-lg">
                  {isProcessing ? "Membaca berkas Excel..." : "Tarik & Lepas file Excel di sini"}
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  atau klik untuk memilih file dari komputer (.xlsx, .xls)
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Validate & Preview */}
      {step === 2 && (
        <div className="space-y-6">
          {/* Summary Alert */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">
            <div className="flex flex-wrap gap-4 text-sm font-semibold">
              <span className="flex items-center gap-1.5 text-slate-600">
                <Database size={16} />
                Total: {rows.length} baris
              </span>
              <span className="flex items-center gap-1.5 text-emerald-600">
                <CheckCircle2 size={16} />
                Valid: {validRowsCount}
              </span>
              {errorRowsCount > 0 && (
                <span className="flex items-center gap-1.5 text-red-600">
                  <XCircle size={16} />
                  Error: {errorRowsCount}
                </span>
              )}
              {warningRowsCount > 0 && (
                <span className="flex items-center gap-1.5 text-amber-600">
                  <AlertTriangle size={16} />
                  Duplikat/Warning: {warningRowsCount}
                </span>
              )}
            </div>

            <div className="flex gap-2">
              {selectedIndices.length > 0 && (
                <Button
                  onClick={handleDeleteSelected}
                  variant="ghost"
                  className="flex gap-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-3 py-1.5 rounded-xl shadow-sm text-sm font-semibold transition-all"
                  disabled={isImporting}
                >
                  <Trash2 size={16} />
                  Hapus ({selectedIndices.length})
                </Button>
              )}
              <Button
                onClick={resetMigration}
                variant="outline"
                className="flex gap-2 border border-slate-200 hover:bg-slate-50"
                disabled={isImporting}
              >
                <RefreshCw size={16} />
                Ulangi
              </Button>
              <Button
                onClick={triggerImport}
                disabled={errorRowsCount > 0 || isImporting || rows.length === 0}
                className="flex gap-2 bg-blue-600 text-white shadow-lg shadow-blue-500/20"
              >
                {isImporting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Mengimpor...
                  </>
                ) : (
                  <>
                    Eksekusi Impor
                    <ArrowRight size={16} />
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Inline Edit Form Overlay / Modal */}
          {editIndex !== null && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-lg shadow-2xl space-y-4 animate-in fade-in duration-200">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <Edit2 size={18} className="text-blue-600" />
                  Edit Baris {editIndex + 1}
                </h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="field full col-span-2">
                    <label className="text-sm font-semibold">Nama *</label>
                    <input
                      type="text"
                      className="mt-1"
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label className="text-sm font-semibold">Peran</label>
                    <input
                      type="text"
                      className="mt-1"
                      value={editForm.role}
                      onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label className="text-sm font-semibold">Status</label>
                    <select
                      className="mt-1"
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="ON_LEAVE">ON_LEAVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="text-sm font-semibold">Kehadiran (0-100)</label>
                    <input
                      type="number"
                      className="mt-1"
                      min={0}
                      max={100}
                      value={editForm.attendance}
                      onChange={(e) => setEditForm({ ...editForm, attendance: Number(e.target.value) })}
                    />
                  </div>
                  <div className="field">
                    <label className="text-sm font-semibold">Aktif Terakhir</label>
                    <input
                      type="date"
                      className="mt-1"
                      value={editForm.lastActive}
                      onChange={(e) => setEditForm({ ...editForm, lastActive: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button variant="outline" onClick={() => setEditIndex(null)}>Batal</Button>
                  <Button onClick={handleSaveEdit}>Simpan & Validasi</Button>
                </div>
              </div>
            </div>
          )}

          {/* Preview Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {rows.length === 0 ? (
              <div className="p-16 flex flex-col items-center justify-center text-center space-y-3 animate-in fade-in duration-200">
                <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-400">
                  <Database size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">Tidak ada data untuk ditampilkan</h3>
                  <p className="text-sm text-slate-400 max-w-sm mt-1">
                    Seluruh baris data telah dihapus dari tinjauan. Silakan ulangi pengunggahan jika ingin mencoba lagi.
                  </p>
                </div>
                <Button
                  onClick={resetMigration}
                  variant="outline"
                  className="flex gap-2 border border-slate-200 hover:bg-slate-50 mt-2 font-semibold shadow-sm"
                >
                  <RefreshCw size={16} />
                  Unggah Ulang File
                </Button>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                   <thead className="bg-slate-50/75 border-b border-slate-200">
                    <tr>
                      <th className="w-10 text-center">
                        <input
                          type="checkbox"
                          checked={rows.length > 0 && selectedIndices.length === rows.length}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIndices(rows.map((_, idx) => idx));
                            } else {
                              setSelectedIndices([]);
                            }
                          }}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer w-4 h-4"
                        />
                      </th>
                      <th className="w-12 text-center">No</th>
                      <th className="w-16 text-center">Status</th>
                      <th>Nama Volunteer</th>
                      <th>Peran</th>
                      <th>Status Peran</th>
                      <th className="text-center">Kehadiran</th>
                      <th>Aktif Terakhir</th>
                      <th>Aksi Duplikat</th>
                      <th className="w-28 text-center">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row, idx) => {
                      const isError = row.errors.length > 0;
                      const isWarning = row.warnings.length > 0;
                      
                      return (
                        <tr 
                          key={idx} 
                          className={`transition-colors ${
                            isError ? "bg-red-50/30" : isWarning ? "bg-amber-50/20" : "hover:bg-slate-50/30"
                          }`}
                        >
                          <td className="text-center">
                            <input
                              type="checkbox"
                              checked={selectedIndices.includes(idx)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedIndices([...selectedIndices, idx]);
                                } else {
                                  setSelectedIndices(selectedIndices.filter((i) => i !== idx));
                                }
                              }}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer w-4 h-4"
                            />
                          </td>
                          <td className="text-center font-medium text-slate-400 text-sm">{idx + 1}</td>
                          <td className="text-center">
                            <div className="flex justify-center">
                              {isError ? (
                                <span title={row.errors.join("\n")}>
                                  <XCircle className="text-red-500" size={18} />
                                </span>
                              ) : isWarning ? (
                                <span title={row.warnings.join("\n")}>
                                  <AlertTriangle className="text-amber-500" size={18} />
                                </span>
                              ) : (
                                <CheckCircle2 className="text-emerald-500" size={18} />
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="font-semibold text-slate-800 text-sm">{row.name}</div>
                            {isError && (
                              <div className="text-[11px] text-red-600 mt-0.5 space-y-0.5">
                                {row.errors.map((e, i) => <div key={i}>• {e}</div>)}
                              </div>
                            )}
                            {isWarning && (
                              <div className="text-[11px] text-amber-700 mt-0.5 space-y-0.5">
                                {row.warnings.map((w, i) => <div key={i}>• {w}</div>)}
                              </div>
                            )}
                          </td>
                          <td className="text-sm text-slate-600">{row.role || "-"}</td>
                          <td>
                            <Badge variant={row.status === "ACTIVE" ? "success" : row.status === "ON_LEAVE" ? "warning" : "danger"}>
                              {row.status}
                            </Badge>
                          </td>
                          <td className="text-center text-sm font-semibold text-slate-700">{row.attendance}%</td>
                          <td className="text-sm text-slate-500">{row.lastActive || "-"}</td>
                          <td>
                            {row.isDuplicate ? (
                              <select
                                value={row.action}
                                onChange={(e) => handleActionChange(idx, e.target.value as any)}
                                className="!py-1.5 !px-2 text-xs border-slate-200 rounded-lg w-32 focus:ring-1 focus:ring-blue-500 bg-amber-50/50"
                              >
                                <option value="SKIP">Lewati (Skip)</option>
                                <option value="UPDATE">Perbarui (Update)</option>
                                <option value="CREATE">Buat Baru</option>
                              </select>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Baru</span>
                            )}
                          </td>
                          <td className="text-center">
                            <div className="flex justify-center gap-1.5">
                              <button
                                onClick={() => handleEditRow(idx)}
                                className="p-1.5 rounded-lg border border-slate-100 hover:border-slate-300 hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-all cursor-pointer inline-flex items-center gap-1 text-xs font-semibold"
                              >
                                <Edit2 size={12} />
                                Edit
                              </button>
                              <button
                                onClick={() => {
                                  if (confirm("Apakah Anda yakin ingin menghapus baris data volunteer ini dari pratinjau?")) {
                                    handleDeleteRow(idx);
                                  }
                                }}
                                className="p-1.5 rounded-lg border border-slate-100 hover:border-red-200 hover:bg-red-50 text-slate-500 hover:text-red-600 transition-all cursor-pointer inline-flex items-center gap-1 text-xs font-semibold"
                              >
                                <Trash2 size={12} />
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Result */}
      {step === 3 && importResult && (
        <div className="max-w-xl mx-auto card bg-white border-slate-200 p-8 rounded-2xl shadow-lg space-y-6 text-center">
          <div className="flex justify-center">
            {importResult.success ? (
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center animate-bounce">
                <CheckCircle2 size={40} />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                <XCircle size={40} />
              </div>
            )}
          </div>

          <div>
            <h3 className="text-2xl font-bold text-slate-800">
              {importResult.success ? "Migrasi Data Selesai!" : "Migrasi Data Gagal"}
            </h3>
            <p className="text-slate-500 mt-2">
              {importResult.success 
                ? "Proses migrasi data volunteer massal telah berhasil dieksekusi."
                : "Terjadi kesalahan sistem saat memproses migrasi data."
              }
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 bg-slate-50 rounded-xl p-4 text-sm font-semibold border border-slate-100">
            <div className="text-center">
              <div className="text-2xl text-emerald-600 font-bold">{importResult.createdCount}</div>
              <div className="text-xs text-slate-400 capitalize mt-1">Dibuat Baru</div>
            </div>
            <div className="text-center border-x border-slate-200">
              <div className="text-2xl text-blue-600 font-bold">{importResult.updatedCount}</div>
              <div className="text-xs text-slate-400 capitalize mt-1">Diperbarui</div>
            </div>
            <div className="text-center">
              <div className="text-2xl text-slate-500 font-bold">{importResult.skippedCount}</div>
              <div className="text-xs text-slate-400 capitalize mt-1">Dilewati</div>
            </div>
          </div>

          {importResult.errors.length > 0 && (
            <div className="text-left bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700 space-y-1">
              <h4 className="font-bold flex items-center gap-1.5 mb-1.5">
                <XCircle size={14} />
                Detail Error:
              </h4>
              {importResult.errors.map((e, idx) => (
                <div key={idx}>• {e}</div>
              ))}
            </div>
          )}

          <div className="flex gap-3 justify-center pt-4 border-t border-slate-100">
            {importResult.success ? (
              <Link href="/volunteers" className="w-full">
                <Button className="w-full bg-blue-600 text-white font-bold py-2.5">
                  Kembali ke Database Volunteer
                </Button>
              </Link>
            ) : (
              <Button onClick={resetMigration} className="w-full bg-blue-600 text-white font-bold py-2.5">
                Coba Lagi
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
