"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  format, 
  isSameDay, 
  addMonths, 
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight, Plus, UploadCloud, Trash2, CheckCircle2, AlertTriangle, Search, Wallet, FileText, Info } from "lucide-react";
import { 
  getBudgetsForMonth, 
  createBudgetHeaders,
  getBudgetDetails,
  createExpense,
  deleteExpense
} from "@/server/actions/budget";
import { getOrCreateBudgetFolder, uploadReceiptToDrive, scanReceiptTotal } from "@/server/actions/sheets";
import { generateDigitalNotaPdf, generateCombinedNotaPdf } from "@/server/actions/pdf";
import { id as idLocale } from "date-fns/locale";
import SearchableSelect from "@/components/ui/SearchableSelect";

export default function BudgetingPage() {
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [budgets, setBudgets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRange, setSelectedRange] = useState<{ start: Date; end: Date } | null>(null);

  const [activeBudget, setActiveBudget] = useState<any>(null);
  const [budgetDetails, setBudgetDetails] = useState<any[]>([]);
  const [monthFolderId, setMonthFolderId] = useState<string>("");
  const [selectedDetailId, setSelectedDetailId] = useState("");
  const [expenseForm, setExpenseForm] = useState({
    name: "",
    quantity: 0,
    perAmountPrice: 0,
    total: 0,
    receiptType: "DIGITAL",
    receipt: "",
    note: "",
    digitalFileBase64: "",
    digitalFileName: "",
    isChild: false,
  });
  const [showActualizeModal, setShowActualizeModal] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error" | "info";
    title: string;
    message: string;
  } | null>(null);

  const [showCombinedNotaModal, setShowCombinedNotaModal] = useState(false);
  const [selectedBudgetForCombined, setSelectedBudgetForCombined] = useState<any>(null);
  const [paperReceiptFiles, setPaperReceiptFiles] = useState<{ name: string; base64: string }[]>([]);
  const [generatingCombinedPdf, setGeneratingCombinedPdf] = useState(false);
  const [scanningReceipt, setScanningReceipt] = useState(false);

  const downloadBase64Pdf = (base64Data: string, filename: string) => {
    const linkSource = `data:application/pdf;base64,${base64Data}`;
    const downloadLink = document.createElement("a");
    downloadLink.href = linkSource;
    downloadLink.download = filename;
    downloadLink.click();
  };

  const getNotaFileName = (budget: any) => {
    const start = new Date(budget.start_date);
    const end = new Date(budget.end_date);
    let dateRangeStr = "";
    if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
      dateRangeStr = `${format(start, "d")} - ${format(end, "d MMMM yyyy", { locale: idLocale })}`;
    } else if (start.getFullYear() === end.getFullYear()) {
      dateRangeStr = `${format(start, "d MMMM", { locale: idLocale })} - ${format(end, "d MMMM yyyy", { locale: idLocale })}`;
    } else {
      dateRangeStr = `${format(start, "d MMMM yyyy", { locale: idLocale })} - ${format(end, "d MMMM yyyy", { locale: idLocale })}`;
    }
    return `Nota ${dateRangeStr}.pdf`;
  };

  const handleDownloadDigitalOnly = async (budget: any) => {
    setLoading(true);
    const res = await generateDigitalNotaPdf(budget.id);
    
    if (res.success && res.pdfBase64) {
      const filename = `Digital_${getNotaFileName(budget)}`;
      downloadBase64Pdf(res.pdfBase64, filename);
      setNotification({
        type: "success",
        title: "Download Berhasil",
        message: "Semua nota digital berhasil digenerate dan didownload!"
      });
    } else {
      setNotification({
        type: "error",
        title: "Gagal Mengambil Nota Digital",
        message: res.error || "Gagal menggabungkan nota digital."
      });
    }
    setLoading(false);
  };

  const handlePaperReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setPaperReceiptFiles((prev) => [...prev, { name: file.name, base64 }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removePaperReceipt = (index: number) => {
    setPaperReceiptFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleDownloadCombined = async () => {
    if (!selectedBudgetForCombined) return;
    setGeneratingCombinedPdf(true);
    setLoading(true);

    const base64List = paperReceiptFiles.map(f => f.base64);
    const res = await generateCombinedNotaPdf(selectedBudgetForCombined.id, base64List);
    
    if (res.success && res.pdfBase64) {
      const filename = getNotaFileName(selectedBudgetForCombined);
      downloadBase64Pdf(res.pdfBase64, filename);
      setShowCombinedNotaModal(false);
      setPaperReceiptFiles([]);
      setNotification({
        type: "success",
        title: "Download Berhasil",
        message: "Nota gabungan (digital + paper) berhasil digenerate dan didownload!"
      });
    } else {
      setNotification({
        type: "error",
        title: "Gagal Menggabungkan Nota",
        message: res.error || "Gagal menggabungkan nota digital dan paper."
      });
    }

    setGeneratingCombinedPdf(false);
    setLoading(false);
  };

  const formatRupiah = (value: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const parseRupiah = (value: string) => {
    const clean = value.replace(/[^0-9]/g, "");
    return parseInt(clean) || 0;
  };

  const openActualizeModal = async (budget: any) => {
    setActiveBudget(budget);
    setLoading(true);
    
    // Fetch details
    const resDetails = await getBudgetDetails(budget.id);
    if (resDetails.success && resDetails.data) {
      setBudgetDetails(resDetails.data);
      
      // Auto select today's detail
      const today = new Date();
      const todayStr = today.getFullYear() + "-" + 
                       String(today.getMonth() + 1).padStart(2, "0") + "-" + 
                       String(today.getDate()).padStart(2, "0");
                       
      const match = resDetails.data.find((d: any) => {
        if (!d.date) return false;
        const dDate = new Date(d.date);
        const dStr = dDate.getFullYear() + "-" + 
                     String(dDate.getMonth() + 1).padStart(2, "0") + "-" + 
                     String(dDate.getDate()).padStart(2, "0");
        return dStr === todayStr;
      });

      const defaultDetailId = match ? match.id : (resDetails.data[0]?.id || "");
      setSelectedDetailId(defaultDetailId);

      const defaultDetail = resDetails.data.find((d: any) => d.id === defaultDetailId);
      const defaultPrice = defaultDetail ? (defaultDetail.per_quantity_price || 0) : 0;

      // Resolve month folder ID
      const resFolder = await getOrCreateBudgetFolder(budget.id);
      if (resFolder && 'success' in resFolder && resFolder.success && resFolder.folderId) {
        setMonthFolderId(resFolder.folderId);
      } else {
        console.warn("Folder ID not resolved:", resFolder);
        setMonthFolderId("");
      }

      setExpenseForm({
        name: "",
        quantity: 0,
        perAmountPrice: defaultPrice,
        total: 0,
        receiptType: "DIGITAL",
        receipt: "",
        note: "",
        digitalFileBase64: "",
        digitalFileName: "",
        isChild: false,
      });
    }
    
    setLoading(false);
    setShowActualizeModal(true);
  };

  const getAllExpenses = () => {
    const list: any[] = [];
    budgetDetails.forEach((detail: any) => {
      if (detail.expenses && detail.expenses.length > 0) {
        detail.expenses.forEach((expense: any) => {
          list.push({
            ...expense,
            detailName: detail.name,
          });
        });
      }
    });
    return list;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      setExpenseForm(prev => ({
        ...prev,
        digitalFileBase64: base64,
        digitalFileName: file.name
      }));

      // Trigger OCR Scan!
      setScanningReceipt(true);
      try {
        const scanRes = await scanReceiptTotal(base64);
        if (scanRes.success && scanRes.total && scanRes.total > 0) {
          setExpenseForm(prev => {
            const qty = prev.quantity || 1;
            const total = scanRes.total || 0;
            return {
              ...prev,
              quantity: qty,
              perAmountPrice: Math.round(total / qty),
              total: total
            };
          });
          setNotification({
            type: "success",
            title: "Deteksi Total Nota Berhasil",
            message: `Sistem mendeteksi total pengeluaran sebesar ${formatRupiah(scanRes.total)}. Nilai total dan harga satuan telah diisi secara otomatis!`
          });
        }
      } catch (err) {
        console.error("Gagal melakukan scan resi:", err);
      } finally {
        setScanningReceipt(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearFile = () => {
    setExpenseForm(prev => ({
      ...prev,
      digitalFileBase64: "",
      digitalFileName: ""
    }));
  };

  const handleAddExpense = async () => {
    if (!selectedDetailId || expenseForm.total <= 0) return;

    if (expenseForm.isChild) {
      if (!expenseForm.name || !expenseForm.name.trim()) {
        setNotification({
          type: "error",
          title: "Nama Kebutuhan Diperlukan",
          message: "Nama Kebutuhan (Realisasi) tidak boleh kosong jika disimpan sebagai sub-item."
        });
        return;
      }
      if (!expenseForm.note || !expenseForm.note.trim()) {
        setNotification({
          type: "error",
          title: "Catatan Diperlukan",
          message: "Catatan / Keterangan tidak boleh kosong jika disimpan sebagai sub-item."
        });
        return;
      }
    }

    setLoading(true);

    let finalReceipt = expenseForm.receipt;

    // Handle digital receipt file upload to Google Drive
    if (expenseForm.receiptType === "DIGITAL") {
      if (!expenseForm.digitalFileBase64) {
        setNotification({
          type: "error",
          title: "File Bukti Diperlukan",
          message: "Harap pilih atau unggah file bukti digital terlebih dahulu."
        });
        setLoading(false);
        return;
      }
      if (!monthFolderId) {
        setNotification({
          type: "error",
          title: "Konfigurasi Drive Hilang",
          message: "FOLDER_ID Google Drive belum terkonfigurasi pada server."
        });
        setLoading(false);
        return;
      }
      
      const uploadRes = await uploadReceiptToDrive(
        expenseForm.digitalFileBase64,
        expenseForm.digitalFileName,
        monthFolderId
      );

      if (uploadRes && 'success' in uploadRes && uploadRes.success && uploadRes.viewLink) {
        finalReceipt = uploadRes.viewLink;
      } else {
        setNotification({
          type: "error",
          title: "Gagal Upload Drive",
          message: (uploadRes && 'error' in uploadRes ? uploadRes.error : "") || "Gagal mengupload file bukti ke Google Drive"
        });
        setLoading(false);
        return;
      }
    }

    const res = await createExpense({
      budgetDetailId: selectedDetailId,
      name: expenseForm.name,
      quantity: expenseForm.quantity,
      perAmountPrice: expenseForm.perAmountPrice,
      total: expenseForm.total,
      receiptType: expenseForm.receiptType as any,
      receipt: finalReceipt,
      note: expenseForm.note,
      isChild: expenseForm.isChild,
    });

    if (res.success) {
      setExpenseForm({
        name: "",
        quantity: 0,
        perAmountPrice: 0,
        total: 0,
        receiptType: "DIGITAL",
        receipt: "",
        note: "",
        digitalFileBase64: "",
        digitalFileName: "",
        isChild: false,
      });
      
      // Refresh details
      if (activeBudget) {
        const refreshRes = await getBudgetDetails(activeBudget.id);
        if (refreshRes.success && refreshRes.data) {
          setBudgetDetails(refreshRes.data);
        }
      }
      
      setNotification({
        type: "success",
        title: "Realisasi Berhasil",
        message: "Pengeluaran realisasi berhasil dicatat dan disimpan ke Google Drive!"
      });
    } else {
      setNotification({
        type: "error",
        title: "Gagal Mencatat",
        message: res.error || "Gagal mencatat realisasi pengeluaran."
      });
    }
    setLoading(false);
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus realisasi ini?")) return;
    setLoading(true);
    const res = await deleteExpense(expenseId);
    if (res.success) {
      if (activeBudget) {
        const refreshRes = await getBudgetDetails(activeBudget.id);
        if (refreshRes.success && refreshRes.data) {
          setBudgetDetails(refreshRes.data);
        }
      }
      setNotification({
        type: "success",
        title: "Realisasi Dihapus",
        message: "Pengeluaran realisasi berhasil dihapus secara permanen!"
      });
    } else {
      setNotification({
        type: "error",
        title: "Gagal Menghapus",
        message: res.error || "Gagal menghapus realisasi pengeluaran."
      });
    }
    setLoading(false);
  };



  useEffect(() => {
    fetchBudgets();
  }, [currentDate]);

  const fetchBudgets = async () => {
    setLoading(true);
    const res = await getBudgetsForMonth(currentDate);
    if (res.success && res.data) {
      setBudgets(res.data);
    }
    setLoading(false);
  };

  const handleDoubleClick = (budget: any) => {
    router.push(`/budgeting/${budget.id}`);
  };

  const nextMonth = () => {
    setCurrentDate(addMonths(currentDate, 1));
    setSelectedRange(null);
  };
  const prevMonth = () => {
    setCurrentDate(subMonths(currentDate, 1));
    setSelectedRange(null);
  };

  const handleGenerate = async () => {
    setLoading(true);
    const res = await createBudgetHeaders(currentDate);
    if (res.success) {
      fetchBudgets();
    } else {
      setNotification({
        type: "error",
        title: "Gagal Generate",
        message: res.error || "Gagal melakukan generate headers budgeting."
      });
    }
    setLoading(false);
  };



  const totalMonthBudget = budgets.reduce((sum, b) => sum + (b.total || 0), 0);
  const finalizedWeeksCount = budgets.filter((b) => b.status === "DONE").length;

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-800">Keuangan & Budgeting</h2>
          <p className="text-sm text-slate-500 font-semibold mt-1">Kelola dan pantau realisasi serta dokumen pertanggungjawaban anggaran.</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={handleGenerate} 
            className="btn accent flex items-center gap-2 shadow-sm rounded-xl"
            disabled={budgets.length > 0 || loading}
          >
            {loading ? "Loading..." : "Generate Budgeting"}
          </button>
          <button className="btn primary flex items-center gap-2 shadow-md rounded-xl">
            <Plus size={16} />
            Tambah Transaksi
          </button>
        </div>
      </div>

      {/* Monthly Statistics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card bg-white p-5 flex items-center justify-between border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition duration-200">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Total Anggaran Bulan Ini</span>
            <span className="text-2xl font-extrabold text-slate-800 tracking-tight block">
              {formatRupiah(totalMonthBudget)}
            </span>
          </div>
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center border border-blue-100 shadow-sm group-hover:scale-105 transition-transform">
            <Wallet size={24} />
          </div>
        </div>

        <div className="card bg-white p-5 flex items-center justify-between border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition duration-200">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Pekan Terfinalisasi</span>
            <span className="text-2xl font-extrabold text-slate-800 tracking-tight block">
              {finalizedWeeksCount} dari {budgets.length} Pekan
            </span>
          </div>
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border border-emerald-100 shadow-sm group-hover:scale-105 transition-transform">
            <CheckCircle2 size={24} />
          </div>
        </div>

        <div className="card bg-white p-5 flex items-center justify-between border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition duration-200">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Rata-Rata Pekanan</span>
            <span className="text-2xl font-extrabold text-slate-800 tracking-tight block">
              {budgets.length > 0 ? formatRupiah(Math.round(totalMonthBudget / budgets.length)) : "Rp 0"}
            </span>
          </div>
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center border border-amber-100 shadow-sm group-hover:scale-105 transition-transform">
            <FileText size={24} />
          </div>
        </div>
      </div>

      {/* Month Navigator Header */}
      <div className="card bg-white/70 backdrop-blur-md border border-slate-200/60 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-slate-100 text-slate-700 rounded-2xl flex items-center justify-center shadow-sm">
            <svg className="w-6 h-6 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Periode Aktif</span>
            <h3 className="text-xl font-extrabold text-slate-800 tracking-tight">
              {format(currentDate, "MMMM yyyy")}
            </h3>
          </div>
        </div>
        <div className="flex gap-2.5">
          <button onClick={prevMonth} className="btn ghost hover:bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex items-center justify-center transition">
            <ChevronLeft size={22} className="text-slate-600" />
          </button>
          <button onClick={nextMonth} className="btn ghost hover:bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex items-center justify-center transition">
            <ChevronRight size={22} className="text-slate-600" />
          </button>
        </div>
      </div>

      {/* Weekly Budgets Section */}
      {budgets.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-6 bg-blue-600 rounded-full" />
            <h3 className="text-lg font-extrabold text-slate-800">Daftar Anggaran Mingguan</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {budgets.map((budget, index) => {
              const budgetStart = new Date(budget.start_date);
              const budgetEnd = new Date(budget.end_date);
              const isSelected = selectedRange && 
                isSameDay(selectedRange.start, budgetStart) && 
                isSameDay(selectedRange.end, budgetEnd);

              const isDone = budget.status === 'DONE';

              return (
                <div 
                  key={budget.id} 
                  onClick={() => setSelectedRange({ start: budgetStart, end: budgetEnd })}
                  className={`bg-white rounded-3xl border transition-all duration-300 overflow-hidden flex flex-col justify-between hover:shadow-md cursor-pointer ${
                    isSelected 
                      ? "border-blue-500 ring-4 ring-blue-500/10 shadow-sm" 
                      : "border-slate-100 shadow-sm"
                  }`}
                >
                  {/* Card Top / Info */}
                  <div className="p-6 space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Range {index + 1}</span>
                        <h4 className="text-lg font-extrabold text-slate-800 mt-1 leading-snug">
                          {format(budgetStart, "d")} - {format(budgetEnd, "d MMMM yyyy", { locale: idLocale })}
                        </h4>
                      </div>
                      <span className={`px-3 py-1 text-xs font-bold rounded-full border shadow-sm tracking-wide ${
                        !isDone 
                          ? 'bg-amber-50 text-amber-600 border-amber-100' 
                          : 'bg-emerald-50 text-emerald-600 border-emerald-100'
                      }`}>
                        {budget.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-bold text-slate-500 bg-slate-50/50 p-3 rounded-2xl border border-slate-100/50">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-500" />
                        <span>
                          {format(budgetStart, "EEEE", { locale: idLocale })} - {format(budgetEnd, "EEEE", { locale: idLocale })}
                        </span>
                      </div>
                      <div className="w-px h-3 bg-slate-200" />
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-violet-500" />
                        <span>Total: {formatRupiah(budget.total)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom / Actions */}
                  <div className="p-4 bg-slate-50/80 border-t border-slate-100/50 flex flex-wrap gap-2 justify-end">
                    {!isDone ? (
                      <button 
                        onClick={(e) => { e.stopPropagation(); router.push(`/budgeting/${budget.id}`); }}
                        className="bg-blue-600 hover:bg-blue-700 text-white transition-all px-4 py-2 text-xs font-bold rounded-xl shadow-md w-full text-center"
                      >
                        Set Detail Anggaran
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 w-full">
                        <button 
                          onClick={(e) => { e.stopPropagation(); router.push(`/budgeting/${budget.id}`); }}
                          className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition px-3 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          See Detail
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); openActualizeModal(budget); }}
                          className="bg-emerald-600 text-white hover:bg-emerald-700 transition px-3 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                          </svg>
                          Actualize
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleDownloadDigitalOnly(budget); }}
                          className="bg-indigo-50 border border-indigo-100 text-indigo-700 hover:bg-indigo-100/70 transition px-3 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm"
                          disabled={loading}
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          Digital Nota
                        </button>
                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setSelectedBudgetForCombined(budget); 
                            setPaperReceiptFiles([]); 
                            setShowCombinedNotaModal(true); 
                          }}
                          className="bg-violet-600 text-white hover:bg-violet-700 transition px-3 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm"
                          disabled={loading}
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Combined Nota
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showActualizeModal && (() => {
        const selectedDetail = budgetDetails.find((d: any) => d.id === selectedDetailId);
        const budgetedAmount = selectedDetail ? (selectedDetail.total || 0) : 0;
        const realizedAmount = selectedDetail && selectedDetail.expenses 
          ? selectedDetail.expenses.reduce((sum: number, exp: any) => sum + (exp.total || 0), 0) 
          : 0;
        const remainingBudget = budgetedAmount - realizedAmount;
        const progressPercent = budgetedAmount > 0 ? Math.min(100, (realizedAmount / budgetedAmount) * 100) : 0;

        const overallBudgeted = budgetDetails.reduce((sum: number, d: any) => sum + (d.total || 0), 0);
        const overallRealized = budgetDetails.reduce((sum: number, d: any) => {
          const itemExpensesSum = d.expenses ? d.expenses.reduce((s: number, e: any) => s + (e.total || 0), 0) : 0;
          return sum + itemExpensesSum;
        }, 0);
        const overallRemaining = overallBudgeted - overallRealized;
        const overallProgressPercent = overallBudgeted > 0 ? Math.min(100, (overallRealized / overallBudgeted) * 100) : 0;

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-100">
              {/* Header */}
              <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div className="text-left flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 border border-blue-100 shadow-sm shrink-0">
                    <Wallet size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">Actualize / Realisasi Pengeluaran</h3>
                    <p className="text-xs text-slate-500 font-semibold">Catat pengeluaran riil untuk budgeting periode ini</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowActualizeModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 flex items-center justify-center transition"
                >
                  ✕
                </button>
              </div>

              {/* Scrollable Body Container */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1 text-left bg-slate-50/20">
                
                {/* Upper Split Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  
                  {/* Left Column: Form Realisasi (7 cols) */}
                  <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                      <FileText size={16} className="text-blue-500" />
                      <h4 className="font-bold text-slate-700 text-sm">Form Realisasi Pengeluaran</h4>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      {/* Budget Detail Searchable Select */}
                      <div className="space-y-1 col-span-2">
                        <label className="text-xs font-bold text-slate-600 block">Item Budget Detail</label>
                        <SearchableSelect
                          options={budgetDetails.map((detail: any) => ({
                            id: detail.id,
                            name: `${detail.name} ${detail.detail ? `(${detail.detail})` : ""} - ${formatRupiah(detail.total)}`
                          }))}
                          value={selectedDetailId}
                          onChange={(newDetailId) => {
                            setSelectedDetailId(newDetailId);
                            
                            const selectedDetail = budgetDetails.find((d: any) => d.id === newDetailId);
                            const selectedPrice = selectedDetail ? (selectedDetail.per_quantity_price || 0) : 0;
                            
                            setExpenseForm(prev => ({
                              ...prev,
                              perAmountPrice: selectedPrice,
                              total: prev.quantity * selectedPrice
                            }));
                          }}
                          placeholder="Pilih atau cari item budget detail"
                        />
                      </div>

                      {/* Nama Kebutuhan Realisasi */}
                      <div className="space-y-1 col-span-2">
                        <label className="text-xs font-bold text-slate-600 block">
                          Nama Kebutuhan (Realisasi) {expenseForm.isChild && <span className="text-red-500">*</span>}
                        </label>
                        <input
                          type="text"
                          value={expenseForm.name}
                          onChange={(e) => setExpenseForm({ ...expenseForm, name: e.target.value })}
                          placeholder={expenseForm.isChild ? "Masukkan nama kebutuhan (wajib)" : "Sama dengan detail item jika dikosongkan"}
                          className="border rounded-xl p-2 text-sm w-full bg-[#fbfdff] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
                        />
                      </div>

                      {/* Receipt Type */}
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600 block">Jenis Bukti</label>
                        <select
                          value={expenseForm.receiptType}
                          onChange={(e) => setExpenseForm({ ...expenseForm, receiptType: e.target.value, receipt: "", digitalFileBase64: "", digitalFileName: "" })}
                          className="border rounded-xl p-2 text-sm w-full bg-[#fbfdff] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                        >
                          <option value="DIGITAL">DIGITAL (Simpan ke Drive)</option>
                          <option value="PAPER">PAPER (Kertas / Manual)</option>
                        </select>
                      </div>

                      {/* Upload / Receipt Ref */}
                      <div className="space-y-1">
                        {expenseForm.receiptType === "DIGITAL" ? (
                          <>
                            <label className="text-xs font-bold text-slate-600 block">Berkas Bukti</label>
                            <div className="flex flex-col gap-1">
                              {scanningReceipt ? (
                                <div className="border border-dashed border-blue-200 bg-blue-50/20 rounded-xl p-2.5 flex items-center justify-center gap-2 text-center text-xs font-semibold text-blue-600 animate-pulse">
                                  <svg className="animate-spin h-4 w-4 text-blue-500" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                  </svg>
                                  <span>Membaca / Scan Nota...</span>
                                </div>
                              ) : !expenseForm.digitalFileName ? (
                                <label className="group border border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/10 rounded-xl p-2.5 transition flex flex-col items-center justify-center cursor-pointer text-center">
                                  <div className="flex items-center gap-2">
                                    <UploadCloud size={18} className="text-slate-400 group-hover:text-blue-500 transition-colors" />
                                    <span className="text-xs font-bold text-slate-600 group-hover:text-blue-600 transition-colors">Pilih Berkas Bukti</span>
                                  </div>
                                  <input
                                    type="file"
                                    onChange={handleFileUpload}
                                    className="hidden"
                                    accept="image/*,application/pdf"
                                  />
                                </label>
                              ) : (
                                <div className="flex items-center justify-between border border-emerald-100 bg-emerald-50/40 rounded-xl p-2 text-xs text-emerald-800">
                                  <span className="font-semibold truncate max-w-[170px] flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                    {expenseForm.digitalFileName}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={handleClearFile}
                                    className="text-emerald-600 hover:text-emerald-800 font-bold px-1.5"
                                    title="Hapus file"
                                  >
                                    ✕
                                  </button>
                                </div>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <label className="text-xs font-bold text-slate-600 block">No Nota / Referensi</label>
                            <input
                              type="text"
                              value={expenseForm.receipt}
                              onChange={(e) => setExpenseForm({ ...expenseForm, receipt: e.target.value })}
                              placeholder="Contoh: NOTA-12390"
                              className="border rounded-xl p-2 text-sm w-full bg-[#fbfdff] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
                            />
                          </>
                        )}
                      </div>

                      {/* Kuantitas */}
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600 block">Kuantitas</label>
                        <input
                          type="number"
                          value={expenseForm.quantity || ""}
                          onChange={(e) => {
                            const qty = parseInt(e.target.value) || 0;
                            setExpenseForm(prev => ({
                              ...prev,
                              quantity: qty,
                              total: qty * prev.perAmountPrice
                            }));
                          }}
                          placeholder="0"
                          className="border rounded-xl p-2 text-sm w-full bg-[#fbfdff] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
                        />
                      </div>

                      {/* Harga Satuan */}
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600 block">Harga Satuan</label>
                        <input
                          type="text"
                          value={formatRupiah(expenseForm.perAmountPrice)}
                          onChange={(e) => {
                            const price = parseRupiah(e.target.value);
                            setExpenseForm(prev => ({
                              ...prev,
                              perAmountPrice: price,
                              total: prev.quantity * price
                            }));
                          }}
                          placeholder="Rp 0"
                          className="border rounded-xl p-2 text-sm w-full bg-[#fbfdff] text-right font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
                        />
                      </div>

                      {/* Total */}
                      <div className="space-y-1 col-span-2">
                        <label className="text-xs font-bold text-slate-600 block">Jumlah Total (Rp)</label>
                        <input
                          type="text"
                          value={formatRupiah(expenseForm.total)}
                          onChange={(e) => {
                            const totalVal = parseRupiah(e.target.value);
                            setExpenseForm(prev => ({
                              ...prev,
                              total: totalVal
                            }));
                          }}
                          placeholder="Rp 0"
                          className="border rounded-xl p-2.5 text-sm w-full bg-[#fbfdff] text-right font-bold text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                        />
                      </div>

                      {/* Note */}
                      <div className="space-y-1 col-span-2">
                        <label className="text-xs font-bold text-slate-600 block">
                          Catatan / Keterangan {expenseForm.isChild && <span className="text-red-500">*</span>}
                        </label>
                        <textarea
                          value={expenseForm.note}
                          onChange={(e) => setExpenseForm({ ...expenseForm, note: e.target.value })}
                          placeholder={expenseForm.isChild ? "Keterangan tambahan pengeluaran (wajib)" : "Keterangan tambahan pengeluaran..."}
                          className="border rounded-xl p-2 text-sm w-full bg-[#fbfdff] h-16 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
                        />
                      </div>

                      {/* Checkbox isChild */}
                      <div className="col-span-2 flex items-center gap-2 pt-1">
                        <input
                          type="checkbox"
                          id="isChild"
                          checked={expenseForm.isChild}
                          onChange={(e) => setExpenseForm({ ...expenseForm, isChild: e.target.checked })}
                          className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500/20 cursor-pointer"
                        />
                        <label htmlFor="isChild" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                          Tambahkan sebagai sub-item (Child Expense / Baris Baru)
                        </label>
                      </div>

                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        onClick={handleAddExpense}
                        disabled={loading || !selectedDetailId || expenseForm.total <= 0 || (expenseForm.isChild && (!expenseForm.name || !expenseForm.name.trim() || !expenseForm.note || !expenseForm.note.trim()))}
                        className="bg-blue-600 hover:bg-blue-700 text-white transition-all px-6 py-2.5 rounded-xl font-bold text-sm shadow-md disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed w-full md:w-auto"
                      >
                        {loading ? "Menyimpan..." : "Catat Realisasi"}
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Live Trackers (5 cols) */}
                  <div className="lg:col-span-5 space-y-4">
                    
                    {/* Live Progress Card */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="font-bold text-slate-700 text-xs uppercase tracking-wider">Item Budget Tracker</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${progressPercent > 100 ? "bg-rose-100 text-rose-700" : progressPercent >= 85 ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}>
                          {progressPercent.toFixed(0)}%
                        </span>
                      </div>

                      {selectedDetail ? (
                        <div className="space-y-4 text-left">
                          <div>
                            <span className="text-xs font-bold text-slate-700">{selectedDetail.name}</span>
                            {selectedDetail.detail && (
                              <p className="text-[10px] text-slate-400 mt-0.5 font-semibold leading-relaxed">
                                {selectedDetail.detail}
                              </p>
                            )}
                          </div>

                          {/* Progress bar container */}
                          <div className="space-y-1.5">
                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-50">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${remainingBudget < 0 ? "bg-rose-500" : progressPercent >= 85 ? "bg-amber-500" : "bg-blue-600"}`}
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                            
                            {/* Warning or success description */}
                            {remainingBudget < 0 ? (
                              <div className="flex items-center gap-1 text-[11px] font-bold text-rose-600">
                                <AlertTriangle size={12} className="shrink-0" />
                                <span>Melebihi anggaran {formatRupiah(Math.abs(remainingBudget))}</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                                <CheckCircle2 size={12} className="shrink-0" />
                                <span>Anggaran aman! Sisa {formatRupiah(remainingBudget)}</span>
                              </div>
                            )}
                          </div>

                          {/* Detail metrics breakdown */}
                          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100">
                            <div>
                              <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Anggaran</span>
                              <span className="text-xs font-bold text-slate-700">{formatRupiah(budgetedAmount)}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Realisasi</span>
                              <span className="text-xs font-bold text-slate-700">{formatRupiah(realizedAmount)}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Sisa</span>
                              <span className={`text-xs font-bold ${remainingBudget < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                                {formatRupiah(remainingBudget)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="py-6 flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                          <Info size={24} className="text-slate-400" />
                          <span className="text-xs text-slate-500 font-semibold px-4">Pilih Item Budget Detail untuk melihat visualisasi dan sisa dana.</span>
                        </div>
                      )}
                    </div>

                    {/* Overall Budget Summary Card */}
                    <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-lg border border-slate-800 space-y-3">
                      <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Periode Ini</span>
                        <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-emerald-400 font-bold">
                          {overallProgressPercent.toFixed(0)}% Terpakai
                        </span>
                      </div>

                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2 text-left">
                          <div>
                            <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider">Anggaran</span>
                            <span className="text-xs font-bold text-slate-100">{formatRupiah(overallBudgeted)}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider">Realisasi</span>
                            <span className="text-xs font-bold text-slate-100">{formatRupiah(overallRealized)}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider">Sisa</span>
                            <span className={`text-xs font-bold ${overallRemaining < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                              {formatRupiah(overallRemaining)}
                            </span>
                          </div>
                        </div>

                        {/* Overall bar */}
                        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden border border-slate-800/50">
                          <div 
                            className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                            style={{ width: `${overallProgressPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Lower Full Width Row: Registered expenses table */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <CheckCircle2 size={16} className="text-blue-500" />
                    <h4 className="font-bold text-slate-700 text-sm">Daftar Pengeluaran Terdaftar</h4>
                  </div>

                  <div className="border border-slate-100 rounded-xl overflow-hidden bg-white shadow-inner">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 uppercase font-semibold text-[10px] tracking-wider border-b border-slate-100">
                          <th className="p-3">Item Budget</th>
                          <th className="p-3">Jenis Bukti</th>
                          <th className="p-3">Nota / Bukti</th>
                          <th className="p-3 text-right">Kuantitas</th>
                          <th className="p-3 text-right">Harga Satuan</th>
                          <th className="p-3 text-right">Total</th>
                          <th className="p-3">Catatan</th>
                          <th className="p-3 text-center w-16">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {getAllExpenses().length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-8 text-center text-slate-400 italic font-medium">
                              Belum ada realisasi pengeluaran dicatat untuk budgeting ini.
                            </td>
                          </tr>
                        ) : (
                          getAllExpenses().map((expense: any) => (
                            <tr key={expense.id} className="border-b border-slate-100 hover:bg-slate-50/50 text-slate-700 transition-colors">
                              <td className="p-3 font-semibold text-slate-800">
                                <div>{expense.detailName}</div>
                                {expense.name && (
                                  <div className="text-[10px] text-slate-400 font-medium mt-0.5 bg-slate-50 px-1.5 py-0.5 rounded inline-block border border-slate-100">
                                    Child: {expense.name}
                                  </div>
                                )}
                              </td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${expense.receipt_type === "DIGITAL" ? "bg-purple-50 text-purple-700 border border-purple-100" : "bg-amber-50 text-amber-700 border border-amber-100"}`}>
                                  {expense.receipt_type}
                                </span>
                              </td>
                              <td className="p-3">
                                {expense.receipt_type === "DIGITAL" && expense.receipt ? (
                                  <a 
                                    href={expense.receipt} 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    className="text-blue-600 hover:text-blue-800 underline font-bold truncate max-w-[150px] inline-block transition"
                                  >
                                    Buka File Bukti
                                  </a>
                                ) : (
                                  <span className="font-semibold text-slate-600">{expense.receipt || "-"}</span>
                                )}
                              </td>
                              <td className="p-3 text-right font-medium text-slate-600">{expense.quantity}</td>
                              <td className="p-3 text-right font-semibold text-slate-700">{formatRupiah(expense.per_amount_price)}</td>
                              <td className="p-3 text-right font-bold text-slate-900">{formatRupiah(expense.total)}</td>
                              <td className="p-3 text-slate-500 max-w-[150px] truncate font-medium" title={expense.note}>
                                {expense.note || "-"}
                              </td>
                              <td className="p-3 text-center">
                                <button
                                  onClick={() => handleDeleteExpense(expense.id)}
                                  disabled={loading}
                                  className="text-rose-500 hover:text-rose-700 hover:bg-rose-50/50 p-1.5 rounded-lg transition shrink-0"
                                  title="Hapus realisasi"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

              {/* Footer */}
              <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
                <button
                  onClick={() => setShowActualizeModal(false)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 transition-all px-6 py-2 rounded-xl font-bold text-sm shadow-sm"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Combined Nota Modal */}
      {showCombinedNotaModal && selectedBudgetForCombined && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-100">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div className="text-left flex items-center gap-3">
                <div className="w-10 h-10 bg-violet-50 rounded-xl flex items-center justify-center text-violet-600 border border-violet-100 shadow-sm shrink-0">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Dapatkan Nota Gabungan</h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    {format(new Date(selectedBudgetForCombined.start_date), "d")} - {format(new Date(selectedBudgetForCombined.end_date), "d MMMM yyyy", { locale: idLocale })}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => { setShowCombinedNotaModal(false); setPaperReceiptFiles([]); }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 flex items-center justify-center transition"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 text-left">
              <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex gap-3 text-amber-800">
                <Info size={18} className="shrink-0 mt-0.5" />
                <p className="text-xs font-medium leading-relaxed">
                  Unggah berkas foto/scan nota kertas (paper) Anda di bawah. Sistem akan menggabungkannya secara otomatis bersama dengan seluruh bukti nota digital yang sudah dicatat dalam periode ini menjadi satu file PDF.
                </p>
              </div>

              {/* Upload Dropzone */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 block">Unggah Nota Kertas (Bisa lebih dari 1)</label>
                <label className="group border-2 border-dashed border-slate-200 hover:border-violet-400 hover:bg-violet-50/10 rounded-2xl p-6 transition flex flex-col items-center justify-center cursor-pointer text-center">
                  <UploadCloud size={32} className="text-slate-400 group-hover:text-violet-500 transition-colors mb-2" />
                  <span className="text-sm font-bold text-slate-700 group-hover:text-violet-700 transition-colors">Pilih File Foto/Scan Nota</span>
                  <span className="text-xs text-slate-400 mt-1">Mendukung JPEG dan PNG</span>
                  <input
                    type="file"
                    multiple
                    onChange={handlePaperReceiptUpload}
                    className="hidden"
                    accept="image/png, image/jpeg, image/jpg"
                  />
                </label>
              </div>

              {/* Previews List */}
              {paperReceiptFiles.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 block">Daftar Nota Kertas ({paperReceiptFiles.length})</label>
                  <div className="max-h-48 overflow-y-auto border border-slate-100 rounded-xl divide-y divide-slate-50">
                    {paperReceiptFiles.map((file, idx) => (
                      <div key={idx} className="p-3 flex items-center justify-between hover:bg-slate-50 transition">
                        <div className="flex items-center gap-3 min-w-0">
                          {file.base64.startsWith("data:image") && (
                            <img 
                              src={file.base64} 
                              alt={file.name} 
                              className="w-10 h-10 object-cover rounded-lg border border-slate-200 shrink-0"
                            />
                          )}
                          <span className="text-xs font-semibold text-slate-700 truncate">{file.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removePaperReceipt(idx)}
                          className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-lg transition"
                          title="Hapus"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
              <button
                onClick={() => { setShowCombinedNotaModal(false); setPaperReceiptFiles([]); }}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 transition-all px-5 py-2 rounded-xl font-bold text-sm shadow-sm"
                disabled={generatingCombinedPdf}
              >
                Batal
              </button>
              <button
                onClick={handleDownloadCombined}
                className="bg-violet-600 hover:bg-violet-700 text-white transition-all px-5 py-2 rounded-xl font-bold text-sm shadow-md disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none flex items-center gap-2"
                disabled={generatingCombinedPdf}
              >
                {generatingCombinedPdf ? "Menggabungkan..." : "Download PDF Gabungan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Notification Modal */}
      {notification && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-2xl w-full max-w-sm transform scale-100 transition-all duration-300 flex flex-col items-center text-center space-y-4">
            
            {/* SVG Icon */}
            {notification.type === "success" ? (
              <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center border border-emerald-100 text-emerald-500 animate-bounce">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            ) : (
              <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center border border-rose-100 text-rose-500 animate-bounce">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
            )}

            {/* Typography */}
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-slate-800">{notification.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{notification.message}</p>
            </div>

            {/* Action button */}
            <button
              onClick={() => setNotification(null)}
              className={`w-full py-2.5 px-4 rounded-xl font-semibold text-sm transition-all duration-200 shadow-md hover:shadow-lg focus:outline-none ${
                notification.type === "success"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white focus:ring-2 focus:ring-emerald-500"
                  : "bg-rose-600 hover:bg-rose-700 text-white focus:ring-2 focus:ring-rose-500"
              }`}
            >
              Tutup
            </button>

          </div>
        </div>
      )}

    </div>
  );
}
