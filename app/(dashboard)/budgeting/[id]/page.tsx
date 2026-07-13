"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { format, addDays } from "date-fns";
import { 
  ChevronLeft, 
  Plus, 
  Trash2, 
  UploadCloud, 
  FileText, 
  Info,
  Edit3,
  Save,
  X,
  FileSpreadsheet,
  Download,
  Calendar,
  Sparkles,
  TrendingUp,
  Coins
} from "lucide-react";
import { getBudgetDetails, saveBudgetDetails, getBudget, getLocations } from "@/server/actions/budget";
import { exportBudgetToSheets, exportActualizationToSheets } from "@/server/actions/sheets";
import { generateDigitalNotaPdf, generateCombinedNotaPdf } from "@/server/actions/pdf";
import { id as idLocale } from "date-fns/locale";
import SearchableSelect from "@/components/ui/SearchableSelect";

const formatRupiah = (amount: number) => {
  if (amount === 0) return "Rp 0";
  return "Rp " + amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

const parseRupiah = (text: string) => {
  return parseFloat(text.replace(/[^0-9]/g, "")) || 0;
};

const getFieldStyle = (isReadOnlyField: boolean, alignRight: boolean = false) => {
  const alignClass = alignRight ? "text-right" : "text-left";
  if (isReadOnlyField) {
    return `border border-transparent bg-transparent text-slate-700 px-2 py-2 text-sm w-full focus:outline-none cursor-default font-semibold transition-all ${alignClass}`;
  }
  return `border border-slate-200 bg-[#fbfdff] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 rounded-xl p-2 text-sm w-full text-slate-800 transition-all font-semibold outline-none ${alignClass}`;
};

const readOnlySelectStyle = {
  backgroundColor: 'transparent',
  borderColor: 'transparent',
  color: '#334155',
  paddingLeft: '0px',
  paddingRight: '0px',
  opacity: 1,
  cursor: 'default'
};

const getSelectClass = (isReadOnlySelect: boolean) => {
  if (isReadOnlySelect) {
    return "border border-transparent bg-transparent text-slate-700 px-2 py-1.5 text-xs w-full focus:outline-none cursor-default font-semibold transition-all appearance-none pointer-events-none";
  }
  return "border border-slate-200 bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-500/15 rounded-xl p-2 text-xs w-full text-slate-800 font-semibold focus:outline-none transition-all cursor-pointer";
};

const getFormattedDateRange = (budgetData: any) => {
  if (!budgetData) return "";
  const start = new Date(budgetData.start_date);
  const end = new Date(budgetData.end_date);
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${format(start, "d")} - ${format(end, "d MMMM yyyy", { locale: idLocale })}`;
  } else if (start.getFullYear() === end.getFullYear()) {
    return `${format(start, "d MMMM", { locale: idLocale })} - ${format(end, "d MMMM yyyy", { locale: idLocale })}`;
  } else {
    return `${format(start, "d MMMM yyyy", { locale: idLocale })} - ${format(end, "d MMMM yyyy", { locale: idLocale })}`;
  }
};

export default function BudgetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const id = resolvedParams.id;
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [budget, setBudget] = useState<any>(null);
  const [budgetDetails, setBudgetDetails] = useState<any[]>([]);
  
  const [workshopEventsCount, setWorkshopEventsCount] = useState(0);
  const [workshopLocations, setWorkshopLocations] = useState<string[]>([]);
  const [eventDates, setEventDates] = useState<string[]>([]);
  const [validEventDates, setValidEventDates] = useState<Date[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [showPopup, setShowPopup] = useState(false);
  const [popupMessage, setPopupMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [isEditable, setIsEditable] = useState(false);

  const [showCombinedNotaModal, setShowCombinedNotaModal] = useState(false);
  const [paperReceiptFiles, setPaperReceiptFiles] = useState<{ name: string; base64: string }[]>([]);
  const [generatingCombinedPdf, setGeneratingCombinedPdf] = useState(false);

  const downloadBase64Pdf = (base64Data: string, filename: string) => {
    const linkSource = `data:application/pdf;base64,${base64Data}`;
    const downloadLink = document.createElement("a");
    downloadLink.href = linkSource;
    downloadLink.download = filename;
    downloadLink.click();
  };

  const getNotaFileName = (budgetData: any) => {
    if (!budgetData) return "Nota.pdf";
    const start = new Date(budgetData.start_date);
    const end = new Date(budgetData.end_date);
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

  const handleDownloadDigitalOnly = async () => {
    if (!budget) return;
    setLoading(true);
    const res = await generateDigitalNotaPdf(id);
    
    if (res.success && res.pdfBase64) {
      const filename = `Digital_${getNotaFileName(budget)}`;
      downloadBase64Pdf(res.pdfBase64, filename);
      setPopupMessage("Semua nota digital berhasil digenerate dan didownload!");
      setIsSuccess(true);
      setShowPopup(true);
    } else {
      setPopupMessage(res.error || "Gagal menggabungkan nota digital.");
      setIsSuccess(false);
      setShowPopup(true);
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
    if (!budget) return;
    setGeneratingCombinedPdf(true);
    setLoading(true);

    const base64List = paperReceiptFiles.map(f => f.base64);
    const res = await generateCombinedNotaPdf(id, base64List);
    
    if (res.success && res.pdfBase64) {
      const filename = getNotaFileName(budget);
      downloadBase64Pdf(res.pdfBase64, filename);
      setShowCombinedNotaModal(false);
      setPaperReceiptFiles([]);
      setPopupMessage("Nota gabungan (digital + paper) berhasil digenerate dan didownload!");
      setIsSuccess(true);
      setShowPopup(true);
    } else {
      setPopupMessage(res.error || "Gagal menggabungkan nota digital dan paper.");
      setIsSuccess(false);
      setShowPopup(true);
    }

    setGeneratingCombinedPdf(false);
    setLoading(false);
  };
  const [formRows, setFormRows] = useState([
    { kebutuhan: "Roti", uraian: "Konsumsi anak-anak program worshop", kuantitas: 200, hargaSatuan: 2500, jumlah: 500000 },
    { kebutuhan: "Susu", uraian: "Konsumsi anak-anak program worshop", kuantitas: 8, hargaSatuan: 118000, jumlah: 944000 },
    { kebutuhan: "Snack", uraian: "Konsumsi anak-anak program worshop", kuantitas: 4, hargaSatuan: 103000, jumlah: 412000 },
    
    { kebutuhan: "Pisang Senin", uraian: "Konsumsi anak-anak program regular", kuantitas: 3, hargaSatuan: 20000, jumlah: 60000 },
    { kebutuhan: "Pisang Rabu", uraian: "Konsumsi anak-anak program regular", kuantitas: 3, hargaSatuan: 20000, jumlah: 60000 },
    { kebutuhan: "Pisang Kamis", uraian: "Konsumsi anak-anak program regular", kuantitas: 3, hargaSatuan: 20000, jumlah: 60000 },
    { kebutuhan: "Pisang Jumat", uraian: "Konsumsi anak-anak program regular", kuantitas: 4, hargaSatuan: 20000, jumlah: 80000 },
    
    { kebutuhan: "Telur Senin", uraian: "Konsumsi anak-anak program regular", kuantitas: 0, hargaSatuan: 0, jumlah: 70000 },
    { kebutuhan: "Telur Rabu", uraian: "Konsumsi anak-anak program regular", kuantitas: 0, hargaSatuan: 0, jumlah: 70000 },
    { kebutuhan: "Telur Kamis", uraian: "Konsumsi anak-anak program regular", kuantitas: 0, hargaSatuan: 0, jumlah: 70000 },
    { kebutuhan: "Telur Jumat", uraian: "Konsumsi anak-anak program regular", kuantitas: 0, hargaSatuan: 0, jumlah: 80000 },
    
    { kebutuhan: "Properti Workshop", uraian: "Kebutuhan workshop event", kuantitas: 0, hargaSatuan: 0, jumlah: 500000 },
    { kebutuhan: "Gocar", uraian: "Kebutuhan transportasi kegiatan", kuantitas: 0, hargaSatuan: 0, jumlah: 750000 },
  ]);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    setLoading(true);
    
    let calculatedDates: Date[] = [];
    const budgetRes = await getBudget(id);
    if (budgetRes.success && budgetRes.data) {
      setBudget(budgetRes.data);
      const start = new Date(budgetRes.data.start_date);
      const end = new Date(budgetRes.data.end_date);
      
      let cur = start;
      while (cur <= end) {
        const day = cur.getDay();
        if (day === 6 || day === 0) { // 6 = Saturday, 0 = Sunday
          calculatedDates.push(new Date(cur));
        }
        cur = addDays(cur, 1);
      }
      setValidEventDates(calculatedDates);
    }

    const locRes = await getLocations();
    if (locRes.success && locRes.data) {
      setLocations(locRes.data);
    }

    const res = await getBudgetDetails(id);
    if (res.success && res.data) {
      setBudgetDetails(res.data);
      
      if (res.data.length > 0) {
        const generalDetails = res.data.filter((detail: any) => !detail.name.startsWith("Workshop Event"));
        const savedRows = generalDetails.map((detail: any) => ({
          kebutuhan: detail.name,
          uraian: detail.detail || "",
          kuantitas: detail.quantity || 0,
          hargaSatuan: detail.per_quantity_price || 0,
          jumlah: detail.total || 0,
        }));
        setFormRows(savedRows);
        
        const eventDetails = res.data.filter((detail: any) => detail.name.startsWith("Workshop Event"));
        setWorkshopEventsCount(eventDetails.length);
        setWorkshopLocations(eventDetails.map((d: any) => d.location_id || ""));
        setEventDates(eventDetails.map((d: any) => d.date ? new Date(d.date).toISOString() : ""));
      } else {
        // No details in DB yet. Initialize default values (4 events)
        setWorkshopEventsCount(4);
        setWorkshopLocations(Array(4).fill(""));
        
        const saturdays = calculatedDates.filter(d => d.getDay() === 6);
        const sundays = calculatedDates.filter(d => d.getDay() === 0);
        const defaultSat = saturdays[0] ? saturdays[0].toISOString() : "";
        const defaultSun = sundays[0] ? sundays[0].toISOString() : "";
        
        const newDates = Array(4).fill("");
        newDates[0] = defaultSat;
        newDates[1] = defaultSat;
        newDates[2] = defaultSun;
        newDates[3] = defaultSun;
        setEventDates(newDates);
      }
    }
    setLoading(false);
  };

  const handleSave = async () => {
    const detailsToSave = [
      ...formRows.map((row) => ({
        name: row.kebutuhan,
        detail: row.uraian,
        quantity: row.kuantitas,
        per_quantity_price: row.hargaSatuan,
        total: row.jumlah,
      })),
      ...workshopLocations.map((loc, idx) => ({
        name: `Workshop Event ${idx + 1}`,
        detail: "",
        quantity: 1,
        per_quantity_price: 75000,
        total: 75000,
        location_id: loc,
        date: eventDates[idx] || null,
      })),
    ];

    setLoading(true);
    const res = await saveBudgetDetails(id, detailsToSave);
    if ('success' in res && res.success) {
      setPopupMessage("Detail berhasil disimpan!");
      setIsSuccess(true);
      setShowPopup(true);
    } else {
      setPopupMessage(('error' in res ? res.error : "") || "Gagal menyimpan detail");
      setIsSuccess(false);
      setShowPopup(true);
    }
    setLoading(false);
  };

  const handleExport = async () => {
    setLoading(true);
    const res = await exportBudgetToSheets(id);
    if (res.success) {
      setPopupMessage("Data berhasil diexport ke Google Sheet!");
      setIsSuccess(true);
      setShowPopup(true);
    } else {
      setPopupMessage(res.error || "Gagal export data");
      setIsSuccess(false);
      setShowPopup(true);
    }
    setLoading(false);
  };

  const handleExportActualization = async () => {
    setLoading(true);
    const res = await exportActualizationToSheets(id);
    if (res.success) {
      setPopupMessage("Realisasi berhasil diexport ke Google Sheet!");
      setIsSuccess(true);
      setShowPopup(true);
    } else {
      setPopupMessage(res.error || "Gagal export realisasi");
      setIsSuccess(false);
      setShowPopup(true);
    }
    setLoading(false);
  };

  const addRow = () => {
    setFormRows([...formRows, { kebutuhan: "", uraian: "", kuantitas: 0, hargaSatuan: 0, jumlah: 0 }]);
  };

  const deleteRow = (idx: number) => {
    const newRows = [...formRows];
    newRows.splice(idx, 1);
    setFormRows(newRows);
  };

  const generalTotal = formRows.reduce((sum, row) => sum + row.jumlah, 0);
  const eventsTotal = workshopEventsCount * 75000;
  const grandTotal = generalTotal + eventsTotal;

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-6">
      {/* Detail Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 text-left">
          <button 
            onClick={() => router.push("/budgeting")} 
            className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 flex items-center justify-center transition shadow-sm hover:shadow active:scale-95 shrink-0"
          >
            <ChevronLeft size={20} className="text-slate-600" />
          </button>
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-800">Detail Budgeting</h2>
            {budget && (
              <p className="text-sm font-bold text-slate-500 mt-0.5">
                Periode: {getFormattedDateRange(budget)}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-slate-555">
              <span className="text-[10px] font-bold font-mono bg-slate-100 border border-slate-200/50 px-2.5 py-0.5 rounded-lg text-slate-600">ID: {id}</span>
              <span className="h-3.5 w-px bg-slate-350"></span>
              <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1.5">
                STATUS: 
                <span className={`px-2.5 py-0.5 text-[10px] font-extrabold rounded-lg border uppercase tracking-wider ${
                  budget?.status === "DONE" 
                    ? "bg-emerald-50 text-emerald-600 border-emerald-100" 
                    : "bg-amber-50 text-amber-600 border-amber-100"
                }`}>
                  {budget?.status}
                </span>
              </span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {budget?.status === "DONE" && !isEditable ? (
            <button 
              onClick={() => setIsEditable(true)} 
              className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-md hover:shadow-lg active:scale-95 transition-all text-sm cursor-pointer"
            >
              <Edit3 size={16} />
              Edit Anggaran
            </button>
          ) : (
            <>
              <button 
                onClick={() => { if(budget?.status === "DONE") setIsEditable(false); else router.push("/budgeting"); }} 
                className="flex items-center gap-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold px-4 py-2.5 rounded-xl active:scale-95 transition-all text-sm shadow-sm cursor-pointer"
              >
                <X size={16} />
                Batal
              </button>
              <button 
                onClick={handleSave} 
                className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-md hover:shadow-lg active:scale-95 transition-all text-sm disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-1.5 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Simpan Anggaran
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* 1. Ringkasan Anggaran Card */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm hover:shadow-md transition duration-200 text-left">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Stats Breakdown */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-5 bg-blue-600 rounded-full" />
              <h4 className="font-extrabold text-xs uppercase tracking-widest text-slate-400">Ringkasan Anggaran Pekan Ini</h4>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Stat 1: General Budget */}
              <div className="bg-slate-50/50 border border-slate-100 rounded-2xl p-4 flex flex-col justify-between hover:bg-slate-50 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">General Budget</span>
                  <div className="w-7 h-7 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
                    <Coins size={14} />
                  </div>
                </div>
                <span className="text-lg font-extrabold text-slate-800">{formatRupiah(generalTotal)}</span>
              </div>

              {/* Stat 2: Workshop Event */}
              <div className="bg-slate-50/50 border border-slate-100 rounded-2xl p-4 flex flex-col justify-between hover:bg-slate-50 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Workshop Event</span>
                  <div className="w-7 h-7 bg-violet-50 text-violet-600 rounded-lg flex items-center justify-center">
                    <Calendar size={14} />
                  </div>
                </div>
                <span className="text-lg font-extrabold text-slate-800">{formatRupiah(eventsTotal)}</span>
              </div>

              {/* Stat 3: Total Budget (Highlighted) */}
              <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/80 border border-blue-100 rounded-2xl p-4 flex flex-col justify-between hover:from-blue-50 hover:to-indigo-50 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] text-blue-700 font-bold uppercase tracking-wider">Total Anggaran</span>
                  <div className="w-7 h-7 bg-blue-600 text-white rounded-lg flex items-center justify-center shadow-sm">
                    <TrendingUp size={14} />
                  </div>
                </div>
                <span className="text-xl font-black text-blue-700">{formatRupiah(grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Action Buttons Column */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-4 border-t lg:border-t-0 lg:border-l border-slate-100 pt-6 lg:pt-0 lg:pl-8">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-indigo-500 animate-pulse" />
              <h4 className="font-extrabold text-xs uppercase tracking-widest text-slate-400">Export & Aksi Dokumen Center</h4>
            </div>
            
            {budget?.status === "DONE" ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button 
                  onClick={handleExport} 
                  className="bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-250/80 hover:border-emerald-300 transition-all px-3 py-2.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                  disabled={loading}
                >
                  <FileSpreadsheet size={14} />
                  Export Budget
                </button>
                <button 
                  onClick={handleExportActualization} 
                  className="bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-255/80 hover:border-emerald-300 transition-all px-3 py-2.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                  disabled={loading}
                >
                  <FileSpreadsheet size={14} />
                  Export Realisasi
                </button>
                <button 
                  onClick={handleDownloadDigitalOnly} 
                  className="bg-indigo-600 hover:bg-indigo-700 text-white transition-all px-3 py-2.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-md hover:shadow-lg active:scale-95 cursor-pointer"
                  disabled={loading}
                >
                  <Download size={14} />
                  Get Digital Nota
                </button>
                <button 
                  onClick={() => { setPaperReceiptFiles([]); setShowCombinedNotaModal(true); }} 
                  className="bg-violet-600 hover:bg-violet-700 text-white transition-all px-3 py-2.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-md hover:shadow-lg active:scale-95 cursor-pointer"
                  disabled={loading}
                >
                  <UploadCloud size={14} />
                  Get Combined
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-100 rounded-xl p-3 text-slate-500">
                <Info size={16} className="shrink-0 text-slate-400" />
                <p className="text-[11px] font-medium leading-relaxed">
                  Selesaikan / Finalisasi anggaran untuk mengeksport data ke Google Sheets atau mengunduh nota gabungan.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Workshop Event Configuration Card (Middle) */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm hover:shadow-md transition duration-200 text-left">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-5 bg-violet-600 rounded-full" />
            <h4 className="font-extrabold text-slate-800">Workshop Event</h4>
          </div>
          {validEventDates.length > 0 && (
            <span className="text-[10px] font-bold bg-violet-50 text-violet-700 px-2.5 py-1 rounded-lg border border-violet-100 uppercase tracking-wider flex items-center gap-1">
              <Calendar size={10} />
              Konfigurasi Event
            </span>
          )}
        </div>

        {validEventDates.length === 0 ? (
          <div className="flex items-center gap-2.5 bg-rose-50 border border-rose-100 text-rose-800 rounded-2xl p-4 mt-4">
            <Info size={16} className="shrink-0" />
            <p className="text-xs font-semibold leading-relaxed">Tidak ada hari Sabtu/Minggu di periode ini. Event tidak dapat diisi.</p>
          </div>
        ) : (
          <div className="space-y-4 mt-4">
            <div className="flex items-center gap-4 bg-slate-50/50 p-3 rounded-2xl border border-slate-100 max-w-xs">
              <label className="text-xs font-bold text-slate-600 block shrink-0">Jumlah Event (Max 4):</label>
              <select 
                value={workshopEventsCount} 
                onChange={(e) => {
                  const count = parseInt(e.target.value);
                  setWorkshopEventsCount(count);
                  setWorkshopLocations(Array(count).fill(""));
                  
                  const newDates = Array(count).fill("");
                  const saturdays = validEventDates.filter(d => d.getDay() === 6);
                  const sundays = validEventDates.filter(d => d.getDay() === 0);
                  const defaultSat = saturdays[0] ? saturdays[0].toISOString() : "";
                  const defaultSun = sundays[0] ? sundays[0].toISOString() : "";
                  
                  const half = Math.ceil(count / 2);
                  for (let i = 0; i < count; i++) {
                    if (i < half) {
                      newDates[i] = defaultSat;
                    } else {
                      newDates[i] = defaultSun;
                    }
                  }
                  setEventDates(newDates);
                }}
                className={getSelectClass(budget?.status === "DONE" && !isEditable) + " w-20"}
                disabled={budget?.status === "DONE" && !isEditable}
                style={(budget?.status === "DONE" && !isEditable) ? readOnlySelectStyle : {}}
              >
                {[0, 1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {workshopLocations.map((loc, idx) => (
                <div key={idx} className="space-y-3 p-4 border border-slate-150/70 rounded-2xl bg-slate-50/20 hover:border-slate-350 transition duration-200">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-extrabold text-slate-600 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-violet-500 rounded-full" />
                      Workshop Event {idx + 1}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Per Pekan</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">LOKASI</label>
                      <SearchableSelect
                        options={locations}
                        value={loc}
                        onChange={(val) => {
                          const newLocs = [...workshopLocations];
                          newLocs[idx] = val;
                          setWorkshopLocations(newLocs);
                        }}
                        placeholder="Pilih Lokasi"
                        disabled={budget?.status === "DONE" && !isEditable}
                        style={(budget?.status === "DONE" && !isEditable) ? readOnlySelectStyle : {}}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">TANGGAL</label>
                      <select
                        value={eventDates[idx] || ""}
                        onChange={(e) => {
                          const newDates = [...eventDates];
                          newDates[idx] = e.target.value;
                          setEventDates(newDates);
                        }}
                        className={getSelectClass(budget?.status === "DONE" && !isEditable)}
                        disabled={budget?.status === "DONE" && !isEditable}
                      >
                        <option value="">Pilih Tanggal</option>
                        {validEventDates.map((date) => (
                          <option key={date.toISOString()} value={date.toISOString()}>
                            {format(date, "EEEE, d MMM", { locale: idLocale })}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3. General Budget Table Card (Bottom) */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm hover:shadow-md transition duration-200 text-left">
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-5 bg-blue-600 rounded-full" />
            <h4 className="font-extrabold text-slate-800">General Budget</h4>
          </div>
          <button 
            onClick={addRow} 
            className="bg-blue-50 text-blue-600 hover:bg-blue-100 hover:scale-102 hover:shadow-sm active:scale-98 transition px-4 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 border border-blue-100 shadow-sm cursor-pointer"
            disabled={(budget?.status === "DONE" && !isEditable)}
          >
            <Plus size={14} /> Add Row
          </button>
        </div>
        
        {/* Table Header */}
        <div className="grid grid-cols-12 gap-3 font-bold text-xs text-slate-400 uppercase tracking-wider py-3 border-b border-slate-100/50 px-2">
          <div className="col-span-3">Kebutuhan</div>
          <div className="col-span-3">Uraian</div>
          <div className="col-span-2 text-right">Kuantitas</div>
          <div className="col-span-2 text-right">Harga Satuan</div>
          <div className="col-span-2 text-right">Jumlah</div>
        </div>

        {/* Table Rows */}
        <div className="space-y-2 mt-3">
          {formRows.map((row, idx) => {
            const isKebutuhanReadOnly = (idx < 14 && !isEditable) || (budget?.status === "DONE" && !isEditable);
            const isUraianReadOnly = budget?.status === "DONE" && !isEditable;
            const isKuantitasReadOnly = ((idx >= 7 && idx <= 10) && !isEditable) || (budget?.status === "DONE" && !isEditable);
            const isHargaReadOnly = ((idx >= 7 && idx <= 10) && !isEditable) || (budget?.status === "DONE" && !isEditable);
            const isJumlahReadOnly = (!!(row.kuantitas && row.hargaSatuan) && !(idx >= 7 && idx <= 10) && !isEditable) || (budget?.status === "DONE" && !isEditable);

            return (
              <div key={idx} className="grid grid-cols-12 gap-2.5 items-center text-sm hover:bg-slate-50/60 p-1.5 rounded-2xl transition-colors">
                <div className="col-span-3">
                  <input 
                    type="text" 
                    value={row.kebutuhan} 
                    onChange={(e) => {
                      const newRows = [...formRows];
                      newRows[idx].kebutuhan = e.target.value;
                      setFormRows(newRows);
                    }}
                    className={getFieldStyle(isKebutuhanReadOnly)}
                    placeholder="Kebutuhan"
                    readOnly={isKebutuhanReadOnly}
                  />
                </div>
                <div className="col-span-3">
                  <input 
                    type="text" 
                    value={row.uraian} 
                    onChange={(e) => {
                      const newRows = [...formRows];
                      newRows[idx].uraian = e.target.value;
                      setFormRows(newRows);
                    }}
                    className={getFieldStyle(isUraianReadOnly)}
                    placeholder="Detail"
                    readOnly={isUraianReadOnly}
                  />
                </div>
                <div className="col-span-2">
                  <input 
                    type="number" 
                    value={row.kuantitas || ""} 
                    onChange={(e) => {
                      const newRows = [...formRows];
                      newRows[idx].kuantitas = parseFloat(e.target.value) || 0;
                      if (newRows[idx].kuantitas && newRows[idx].hargaSatuan) {
                        newRows[idx].jumlah = newRows[idx].kuantitas * newRows[idx].hargaSatuan;
                      }
                      setFormRows(newRows);
                    }}
                    className={getFieldStyle(isKuantitasReadOnly, true)}
                    placeholder="0"
                    readOnly={isKuantitasReadOnly}
                  />
                </div>
                <div className="col-span-2">
                  <input 
                    type="text" 
                    value={formatRupiah(row.hargaSatuan)} 
                    onChange={(e) => {
                      const val = parseRupiah(e.target.value);
                      const newRows = [...formRows];
                      newRows[idx].hargaSatuan = val;
                      if (newRows[idx].kuantitas && newRows[idx].hargaSatuan) {
                        newRows[idx].jumlah = newRows[idx].kuantitas * newRows[idx].hargaSatuan;
                      }
                      setFormRows(newRows);
                    }}
                    className={getFieldStyle(isHargaReadOnly, true)}
                    placeholder="Rp 0"
                    readOnly={isHargaReadOnly}
                  />
                </div>
                <div className="col-span-2 flex items-center gap-1.5">
                  <input 
                    type="text" 
                    value={formatRupiah(row.jumlah)} 
                    onChange={(e) => {
                      const val = parseRupiah(e.target.value);
                      const newRows = [...formRows];
                      if ((!newRows[idx].kuantitas && !newRows[idx].hargaSatuan) || (idx >= 7 && idx <= 10)) {
                        newRows[idx].jumlah = val;
                        setFormRows(newRows);
                      }
                    }}
                    className={`${getFieldStyle(isJumlahReadOnly, true)} font-bold text-slate-800`}
                    placeholder="Rp 0"
                    readOnly={isJumlahReadOnly}
                  />
                  {!(budget?.status === "DONE" && !isEditable) && (
                    <button onClick={() => deleteRow(idx)} className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded-xl transition shrink-0 active:scale-90 cursor-pointer">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Combined Nota Modal */}
      {showCombinedNotaModal && budget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[28px] shadow-2xl max-w-xl w-full flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-200">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div className="text-left flex items-center gap-3">
                <div className="w-10 h-10 bg-violet-50 text-violet-600 rounded-xl flex items-center justify-center border border-violet-100 shadow-sm shrink-0">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Dapatkan Nota Gabungan</h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    {format(new Date(budget.start_date), "d")} - {format(new Date(budget.end_date), "d MMMM yyyy", { locale: idLocale })}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => { setShowCombinedNotaModal(false); setPaperReceiptFiles([]); }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 text-left">
              <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 flex gap-3 text-amber-800">
                <Info size={18} className="shrink-0 mt-0.5" />
                <p className="text-xs font-semibold leading-relaxed">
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
                          className="text-rose-500 hover:text-rose-700 p-1.5 hover:bg-rose-50 rounded-lg transition cursor-pointer"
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
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2 shrink-0">
              <button
                onClick={() => { setShowCombinedNotaModal(false); setPaperReceiptFiles([]); }}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 transition-all px-5 py-2.5 rounded-xl font-bold text-sm shadow-sm cursor-pointer"
                disabled={generatingCombinedPdf}
              >
                Batal
              </button>
              <button
                onClick={handleDownloadCombined}
                className="bg-violet-600 hover:bg-violet-700 text-white transition-all px-5 py-2.5 rounded-xl font-bold text-sm shadow-md disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none flex items-center gap-2 cursor-pointer"
                disabled={generatingCombinedPdf}
              >
                {generatingCombinedPdf ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-1.5 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Menggabungkan...
                  </>
                ) : (
                  <>
                    <Download size={14} />
                    Download PDF Gabungan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success/Error Toast Dialog */}
      {showPopup && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white p-6 rounded-3xl shadow-2xl max-w-sm w-full text-center space-y-4 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto ${isSuccess ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-rose-50 text-rose-600 border border-rose-100"}`}>
              {isSuccess ? (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </div>
            <div>
              <h4 className={`text-lg font-bold text-slate-800`}>
                {isSuccess ? "Berhasil" : "Gagal"}
              </h4>
              <p className="text-xs text-slate-500 font-semibold mt-1 leading-normal">{popupMessage}</p>
            </div>
            <button 
              onClick={() => {
                setShowPopup(false);
                if (isSuccess) {
                  router.push("/budgeting");
                }
              }} 
              className={`w-full py-2.5 rounded-xl font-bold text-sm transition-all shadow-md active:scale-98 cursor-pointer ${
                isSuccess 
                  ? "bg-slate-800 hover:bg-slate-700 text-white" 
                  : "bg-rose-600 hover:bg-rose-700 text-white"
              }`}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
