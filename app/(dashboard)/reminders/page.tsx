"use client";

import { useState, useEffect, useMemo } from "react";
import { 
  format, 
  startOfWeek, 
  endOfWeek, 
  isSameDay, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  getDay, 
  isPast, 
  isToday,
  parseISO
} from "date-fns";
import { id as idLocale } from "date-fns/locale";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { 
  Plus, 
  Loader2, 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  ListTodo, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Trash2, 
  Edit3, 
  Bell, 
  AlertCircle,
  HelpCircle,
  MessageSquare,
  Mail,
  Send,
  SlidersHorizontal,
  Info
} from "lucide-react";

interface ReminderItem {
  id: string;
  title: string;
  frequency: string | null;
  channel: string | null;
  due_date: string | null;
  status: "OPEN" | "QUEUED" | "DONE";
  note: string | null;
  created_at: string;
  updated_at: string;
}

function parseTelegramChatIdFromNote(note: string | null) {
  if (!note) return "";
  const match = note.match(/(?:chat_id|chatId|telegram_chat_id)\s*[:=]\s*(-?\d+)/i);
  return match?.[1] ?? "";
}

function stripTelegramChatIdFromNote(note: string | null) {
  if (!note) return "";

  return note
    .replace(/(?:chat_id|chatId|telegram_chat_id)\s*[:=]\s*-?\d+/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function buildReminderNote(note: string, channel: string, telegramChatId: string) {
  const cleanNote = stripTelegramChatIdFromNote(note);
  if (channel !== "Telegram" || !telegramChatId.trim()) {
    return cleanNote;
  }

  return [cleanNote, `chat_id:${telegramChatId.trim()}`].filter(Boolean).join("\n");
}

export default function RemindersPage() {
  // Data State
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  
  // Calendar Navigation State
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedReminder, setSelectedReminder] = useState<ReminderItem | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    title: "",
    due_date: "",
    frequency: "Sekali",
    channel: "Sistem",
    status: "OPEN" as "OPEN" | "QUEUED" | "DONE",
    note: "",
    telegram_chat_id: "",
  });

  // Notification Toast State
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: "success" | "error";
  }>({
    isOpen: false,
    title: "",
    message: "",
    type: "success"
  });

  // Fetch Reminders
  const fetchReminders = async () => {
    setIsFetching(true);
    try {
      const response = await fetch("/api/reminders");
      if (response.ok) {
        const data = await response.json();
        setReminders(data);
      }
    } catch (error) {
      console.error("Failed to fetch reminders:", error);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchReminders();
  }, []);

  // Format YYYY-MM-DDTHH:MM for input field datetime-local
  const formatToDateTimeLocal = (dateString?: string | Date | null) => {
    if (!dateString) return "";
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return "";
    
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  // Setup Form for adding
  const openAddModal = (initialDate?: Date) => {
    setSelectedReminder(null);
    setIsEditMode(true);
    setFormData({
      title: "",
      due_date: initialDate ? formatToDateTimeLocal(initialDate) : formatToDateTimeLocal(new Date()),
      frequency: "Sekali",
      channel: "Sistem",
      status: "OPEN",
      note: "",
      telegram_chat_id: "",
    });
    setIsModalOpen(true);
  };

  // Setup Form for detail / edit
  const openDetailModal = (reminder: ReminderItem) => {
    setSelectedReminder(reminder);
    setIsEditMode(false);
    setFormData({
      title: reminder.title,
      due_date: formatToDateTimeLocal(reminder.due_date),
      frequency: reminder.frequency || "Sekali",
      channel: reminder.channel || "Sistem",
      status: reminder.status,
      note: stripTelegramChatIdFromNote(reminder.note),
      telegram_chat_id: parseTelegramChatIdFromNote(reminder.note),
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedReminder(null);
    setIsEditMode(false);
  };

  // Form Field Change handler
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSendTelegramTest = async () => {
    setIsSendingTest(true);
    try {
      const response = await fetch("/api/telegram/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title.trim() || "Tes Pengingat",
          due_date: formData.due_date ? new Date(formData.due_date).toISOString() : null,
          frequency: formData.frequency,
          note: formData.note,
          chat_id: formData.telegram_chat_id.trim() || null,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.details || "Gagal mengirim tes Telegram");
      }

      setAlertModal({
        isOpen: true,
        title: "Tes Telegram Berhasil",
        message: `Pesan tes dikirim ke chat ID ${payload.chatId}.`,
        type: "success"
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Gagal mengirim tes Telegram";
      setAlertModal({
        isOpen: true,
        title: "Tes Telegram Gagal",
        message,
        type: "error"
      });
    } finally {
      setIsSendingTest(false);
    }
  };

  // Submit Add / Edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    setIsLoading(true);
    try {
      const url = selectedReminder ? `/api/reminders/${selectedReminder.id}` : "/api/reminders";
      const method = selectedReminder ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          due_date: formData.due_date ? new Date(formData.due_date).toISOString() : null,
          frequency: formData.frequency,
          channel: formData.channel,
          status: formData.status,
          note: buildReminderNote(formData.note, formData.channel, formData.telegram_chat_id),
        }),
      });

      if (!response.ok) throw new Error("Gagal menyimpan pengingat");

      handleCloseModal();
      await fetchReminders();
      
      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Pengingat berhasil disimpan!",
        type: "success"
      });
    } catch (error: any) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error.message || "Terjadi kesalahan",
        type: "error"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Soft Delete Reminder
  const handleDelete = async () => {
    if (!selectedReminder) return;
    if (!confirm("Apakah Anda yakin ingin menghapus pengingat ini?")) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/reminders/${selectedReminder.id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Gagal menghapus pengingat");

      handleCloseModal();
      await fetchReminders();

      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Pengingat berhasil dihapus!",
        type: "success"
      });
    } catch (error: any) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error.message || "Gagal menghapus pengingat",
        type: "error"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Quick toggle checkbox status (OPEN <-> DONE)
  const toggleReminderStatus = async (reminder: ReminderItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const newStatus = reminder.status === "DONE" ? "OPEN" : "DONE";
    
    // Update local state immediately for snappy UX
    setReminders(prev => prev.map(r => r.id === reminder.id ? { ...r, status: newStatus } : r));

    try {
      const response = await fetch(`/api/reminders/${reminder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        throw new Error("Gagal memperbarui status");
      }
    } catch (error) {
      console.error(error);
      // Revert state on error
      setReminders(prev => prev.map(r => r.id === reminder.id ? { ...r, status: reminder.status } : r));
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: "Gagal memperbarui status di server.",
        type: "error"
      });
    }
  };

  // Filtered Reminders based on search and status selects
  const filteredReminders = useMemo(() => {
    return reminders.filter(reminder => {
      const matchesSearch = 
        reminder.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (reminder.note && reminder.note.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = 
        statusFilter === "ALL" || 
        reminder.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [reminders, searchQuery, statusFilter]);

  // Statistics calculation
  const stats = useMemo(() => {
    const total = reminders.length;
    const open = reminders.filter(r => r.status === "OPEN").length;
    const queued = reminders.filter(r => r.status === "QUEUED").length;
    const done = reminders.filter(r => r.status === "DONE").length;
    
    const now = new Date();
    const overdue = reminders.filter(r => 
      r.status !== "DONE" && 
      r.due_date && 
      new Date(r.due_date) < now
    ).length;

    return { total, open, queued, done, overdue };
  }, [reminders]);

  // Weekly Grouping Logic (for List View)
  const groupedReminders = useMemo(() => {
    const groups: { [key: string]: { label: string; items: ReminderItem[] } } = {};
    const noDateItems: ReminderItem[] = [];

    // Sort items by due date first
    const sorted = [...filteredReminders].sort((a, b) => {
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
    });

    sorted.forEach(item => {
      if (!item.due_date) {
        noDateItems.push(item);
        return;
      }

      const dateObj = new Date(item.due_date);
      const start = startOfWeek(dateObj, { weekStartsOn: 1 });
      const end = endOfWeek(dateObj, { weekStartsOn: 1 });
      
      const key = start.toISOString(); // Group key sorted chronologically

      if (!groups[key]) {
        // Format week range text: e.g. "8 Jun - 14 Jun 2026"
        const startDay = format(start, "d");
        const endDay = format(end, "d");
        const startMonth = format(start, "MMM", { locale: idLocale });
        const endMonth = format(end, "MMM", { locale: idLocale });
        const startYear = format(start, "yyyy");
        const endYear = format(end, "yyyy");

        let rangeText = "";
        if (startYear !== endYear) {
          rangeText = `${startDay} ${startMonth} ${startYear} - ${endDay} ${endMonth} ${endYear}`;
        } else if (startMonth !== endMonth) {
          rangeText = `${startDay} ${startMonth} - ${endDay} ${endMonth} ${startYear}`;
        } else {
          rangeText = `${startDay} - ${endDay} ${startMonth} ${startYear}`;
        }

        groups[key] = {
          label: rangeText,
          items: []
        };
      }

      groups[key].items.push(item);
    });

    // Sort week ranges chronologically
    const sortedKeys = Object.keys(groups).sort((a, b) => a.localeCompare(b));
    const finalGroups = sortedKeys.map(key => ({
      key,
      label: groups[key].label,
      items: groups[key].items
    }));

    return {
      weekly: finalGroups,
      noDate: noDateItems
    };
  }, [filteredReminders]);

  // Calendar Days Calculation (for Calendar View)
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    
    // Calendar start must align to Monday (weekStartsOn: 1)
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
    
    return days.map(day => {
      // Find reminders on this day
      const dayReminders = filteredReminders.filter(reminder => {
        if (!reminder.due_date) return false;
        return isSameDay(new Date(reminder.due_date), day);
      });

      return {
        date: day,
        isCurrentMonth: day.getMonth() === currentMonth.getMonth(),
        isToday: isToday(day),
        reminders: dayReminders
      };
    });
  }, [currentMonth, filteredReminders]);

  // Channel helper for icon and background styles
  const getChannelStyle = (channel: string | null) => {
    switch (channel) {
      case "WhatsApp":
        return {
          icon: <MessageSquare size={12} />,
          badgeVariant: "success" as const,
          label: "WhatsApp"
        };
      case "Telegram":
        return {
          icon: <Send size={12} />,
          badgeVariant: "info" as const,
          label: "Telegram"
        };
      case "Email":
        return {
          icon: <Mail size={12} />,
          badgeVariant: "primary" as const,
          label: "Email"
        };
      default:
        return {
          icon: <Bell size={12} />,
          badgeVariant: "secondary" as const,
          label: "Sistem"
        };
    }
  };

  // Format full date for readable display
  const formatReminderDate = (dateString: string | null) => {
    if (!dateString) return "N/A";
    const d = new Date(dateString);
    return format(d, "EEEE, d MMM yyyy 'pukul' HH:mm", { locale: idLocale });
  };

  return (
    <div className="space-y-6">
      
      {/* Header and Add Button */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">Pengingat</h2>
          <p className="text-slate-500">Kelola jadwal penting dan notifikasi otomatis sistem.</p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
          <Button
            onClick={() => openAddModal()}
            className="flex gap-2 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 transition-shadow shrink-0 w-full md:w-auto"
          >
            <Plus size={18} />
            Tambah Pengingat
          </Button>
        </div>
      </div>

      {/* Stats Summary Panel */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="card bg-white p-5 flex items-center justify-between border-slate-100 hover:shadow-md transition-shadow">
          <div className="space-y-1">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Total Pengingat</span>
            <span className="text-2xl font-black text-slate-800 tabular-nums">{stats.total}</span>
          </div>
          <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 border border-slate-100">
            <Bell size={18} />
          </div>
        </div>

        <div className="card bg-white p-5 flex items-center justify-between border-slate-100 hover:shadow-md transition-shadow">
          <div className="space-y-1">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Belum Selesai</span>
            <span className="text-2xl font-black text-blue-600 tabular-nums">{stats.open + stats.queued}</span>
          </div>
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-500 border border-blue-100">
            <Clock size={18} />
          </div>
        </div>

        <div className="card bg-white p-5 flex items-center justify-between border-slate-100 hover:shadow-md transition-shadow">
          <div className="space-y-1">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Selesai (Done)</span>
            <span className="text-2xl font-black text-emerald-600 tabular-nums">{stats.done}</span>
          </div>
          <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-500 border border-emerald-100">
            <CheckCircle2 size={18} />
          </div>
        </div>

        <div className="card bg-white p-5 flex items-center justify-between border-slate-100 hover:shadow-md transition-shadow">
          <div className="space-y-1">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Overdue</span>
            <span className="text-2xl font-black text-rose-600 tabular-nums">{stats.overdue}</span>
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${stats.overdue > 0 ? "bg-rose-50 text-rose-500 border-rose-100" : "bg-slate-50 text-slate-300 border-slate-100"}`}>
            <AlertCircle size={18} />
          </div>
        </div>

      </div>

      {/* Filter and View Toggles */}
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Cari judul atau catatan..."
              className="w-full !pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="relative">
            <select
              className="pl-3 pr-8 py-2 text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all bg-white"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Semua Status</option>
              <option value="OPEN">Belum Selesai (OPEN)</option>
              <option value="QUEUED">Antrean (QUEUED)</option>
              <option value="DONE">Selesai (DONE)</option>
            </select>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-2 border border-slate-200 p-1.5 rounded-xl bg-slate-50/50 shrink-0">
          <button
            onClick={() => setViewMode("list")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              viewMode === "list" 
                ? "bg-white text-blue-600 shadow-sm border border-slate-100" 
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <ListTodo size={14} />
            Daftar Mingguan
          </button>
          
          <button
            onClick={() => setViewMode("calendar")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              viewMode === "calendar" 
                ? "bg-white text-blue-600 shadow-sm border border-slate-100" 
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <CalendarIcon size={14} />
            Kalender Bulanan
          </button>
        </div>

      </div>

      {/* Main Content Areas */}
      {isFetching ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-20 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="animate-spin text-blue-500" size={40} />
          <p className="text-slate-400 font-medium">Memuat data pengingat...</p>
        </div>
      ) : filteredReminders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-20 flex flex-col items-center justify-center space-y-4 text-center">
          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
            <Bell size={32} />
          </div>
          <div>
            <p className="text-slate-800 font-semibold text-lg">Belum ada pengingat</p>
            <p className="text-slate-400 max-w-sm mt-1">
              {searchQuery || statusFilter !== "ALL" 
                ? "Tidak ada pengingat yang cocok dengan filter pencarian Anda." 
                : "Kelola pengingat operasional dengan membuat pengingat pertama Anda sekarang."}
            </p>
          </div>
          {(searchQuery || statusFilter !== "ALL") ? (
            <Button variant="outline" onClick={() => { setSearchQuery(""); setStatusFilter("ALL"); }}>
              Reset Filter
            </Button>
          ) : (
            <Button onClick={() => openAddModal()}>
              Tambah Pengingat Baru
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* 1. LIST VIEW (Grouped by Weekly Ranges) */}
          {viewMode === "list" && (
            <div className="space-y-8">
              
              {/* Render Weeks */}
              {groupedReminders.weekly.map((week) => (
                <div key={week.key} className="space-y-3">
                  
                  {/* Week Range Divider / Header */}
                  <div className="flex items-center gap-4">
                    <h3 className="text-sm font-bold text-slate-600 bg-slate-100/80 px-3 py-1 rounded-full border border-slate-200/50 flex items-center gap-1.5">
                      <CalendarIcon size={12} className="text-slate-400" />
                      {week.label}
                    </h3>
                    <div className="h-px bg-slate-200 flex-1" />
                    <span className="text-xs text-slate-400 font-semibold">{week.items.length} item</span>
                  </div>

                  {/* Week Cards List */}
                  <div className="grid gap-3">
                    {week.items.map((item) => {
                      const chInfo = getChannelStyle(item.channel);
                      const isItemOverdue = item.status !== "DONE" && item.due_date && new Date(item.due_date) < new Date();
                      
                      return (
                        <div 
                          key={item.id}
                          onClick={() => openDetailModal(item)}
                          className={`group card flex items-start gap-4 p-4 hover:shadow-md transition-all hover:translate-x-0.5 cursor-pointer bg-white border-l-4 ${
                            item.status === "DONE" 
                              ? "border-l-emerald-400 border-slate-100" 
                              : isItemOverdue 
                                ? "border-l-rose-500 border-slate-200 shadow-sm shadow-rose-500/5" 
                                : "border-l-blue-400 border-slate-100"
                          }`}
                        >
                          {/* Checkbox status quick complete */}
                          <div 
                            onClick={(e) => toggleReminderStatus(item, e)}
                            className="p-1 rounded-full hover:bg-slate-50 transition-colors cursor-pointer shrink-0 mt-0.5"
                          >
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                              item.status === "DONE" 
                                ? "border-emerald-500 bg-emerald-500 text-white" 
                                : isItemOverdue
                                  ? "border-rose-400 bg-rose-50/50 text-transparent"
                                  : "border-slate-300 text-transparent"
                            }`}>
                              ✓
                            </div>
                          </div>

                          {/* Detail fields */}
                          <div className="flex-1 space-y-1.5 text-left min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className={`font-bold text-sm text-slate-800 leading-snug group-hover:text-blue-600 transition-colors ${
                                item.status === "DONE" ? "line-through text-slate-400 font-medium" : ""
                              }`}>
                                {item.title}
                              </h4>
                            </div>

                            {item.note && (
                              <p className={`text-xs text-slate-500 line-clamp-2 leading-relaxed ${
                                item.status === "DONE" ? "text-slate-300" : ""
                              }`}>
                                {item.note}
                              </p>
                            )}

                            {/* Badges footer */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-[11px] text-slate-400">
                              
                              {/* Date timer */}
                              {item.due_date && (
                                <span className={`flex items-center gap-1 font-semibold ${
                                  item.status === "DONE" 
                                    ? "text-slate-300" 
                                    : isItemOverdue
                                      ? "text-rose-600"
                                      : isToday(new Date(item.due_date))
                                        ? "text-amber-600"
                                        : "text-slate-500"
                                }`}>
                                  <Clock size={12} />
                                  {formatReminderDate(item.due_date)}
                                  {isItemOverdue && " (Overdue)"}
                                </span>
                              )}

                              {/* Channel */}
                              <Badge 
                                variant={chInfo.badgeVariant} 
                                size="xs" 
                                className={`flex items-center gap-1 ${item.status === "DONE" ? "opacity-40" : ""}`}
                              >
                                {chInfo.icon}
                                {chInfo.label}
                              </Badge>

                              {/* Frequency */}
                              {item.frequency && (
                                <span className={`bg-slate-50 px-2 py-0.5 rounded border border-slate-100 text-[10px] ${item.status === "DONE" ? "opacity-40" : ""}`}>
                                  {item.frequency}
                                </span>
                              )}

                            </div>
                          </div>

                          {/* Action hover icon */}
                          <div className="text-slate-300 group-hover:text-slate-500 transition-colors shrink-0">
                            <Edit3 size={14} />
                          </div>

                        </div>
                      );
                    })}
                  </div>

                </div>
              ))}

              {/* Reminders with No Date */}
              {groupedReminders.noDate.length > 0 && (
                <div className="space-y-3">
                  
                  <div className="flex items-center gap-4">
                    <h3 className="text-sm font-bold text-slate-600 bg-slate-100/80 px-3 py-1 rounded-full border border-slate-200/50 flex items-center gap-1.5">
                      <HelpCircle size={12} className="text-slate-400" />
                      Tanpa Tenggat Waktu
                    </h3>
                    <div className="h-px bg-slate-200 flex-1" />
                    <span className="text-xs text-slate-400 font-semibold">{groupedReminders.noDate.length} item</span>
                  </div>

                  <div className="grid gap-3">
                    {groupedReminders.noDate.map((item) => {
                      const chInfo = getChannelStyle(item.channel);
                      
                      return (
                        <div 
                          key={item.id}
                          onClick={() => openDetailModal(item)}
                          className={`group card flex items-start gap-4 p-4 hover:shadow-md transition-all hover:translate-x-0.5 cursor-pointer bg-white border-l-4 ${
                            item.status === "DONE" 
                              ? "border-l-emerald-400 border-slate-100" 
                              : "border-l-slate-400 border-slate-100"
                          }`}
                        >
                          <div 
                            onClick={(e) => toggleReminderStatus(item, e)}
                            className="p-1 rounded-full hover:bg-slate-50 transition-colors cursor-pointer shrink-0 mt-0.5"
                          >
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                              item.status === "DONE" 
                                ? "border-emerald-500 bg-emerald-500 text-white" 
                                : "border-slate-300 text-transparent"
                            }`}>
                              ✓
                            </div>
                          </div>

                          <div className="flex-1 space-y-1.5 text-left min-w-0">
                            <h4 className={`font-bold text-sm text-slate-800 leading-snug group-hover:text-blue-600 transition-colors ${
                              item.status === "DONE" ? "line-through text-slate-400 font-medium" : ""
                            }`}>
                              {item.title}
                            </h4>

                            {item.note && (
                              <p className={`text-xs text-slate-500 line-clamp-2 leading-relaxed ${
                                item.status === "DONE" ? "text-slate-300" : ""
                              }`}>
                                {item.note}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-[11px] text-slate-400">
                              <Badge 
                                variant={chInfo.badgeVariant} 
                                size="xs" 
                                className={`flex items-center gap-1 ${item.status === "DONE" ? "opacity-40" : ""}`}
                              >
                                {chInfo.icon}
                                {chInfo.label}
                              </Badge>

                              {item.frequency && (
                                <span className={`bg-slate-50 px-2 py-0.5 rounded border border-slate-100 text-[10px] ${item.status === "DONE" ? "opacity-40" : ""}`}>
                                  {item.frequency}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-slate-300 group-hover:text-slate-500 transition-colors shrink-0">
                            <Edit3 size={14} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                </div>
              )}

            </div>
          )}

          {/* 2. CALENDAR VIEW (Monthly Grid) */}
          {viewMode === "calendar" && (
            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden p-6 space-y-6">
              
              {/* Calendar Month Selector */}
              <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl border border-slate-100 text-left">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold text-slate-800 capitalize">
                    {format(currentMonth, "MMMM yyyy", { locale: idLocale })}
                  </h3>
                  <p className="text-xs text-slate-400 font-semibold">Tampilan distribusi agenda pengingat</p>
                </div>
                
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                    className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center border border-slate-200 transition-colors"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  
                  <button
                    onClick={() => setCurrentMonth(new Date())}
                    className="px-4 h-10 rounded-xl bg-white hover:bg-slate-100 text-slate-600 font-semibold text-xs border border-slate-200 transition-colors"
                  >
                    Hari Ini
                  </button>

                  <button 
                    onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                    className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center border border-slate-200 transition-colors"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>

              {/* Days of week header */}
              <div className="grid grid-cols-7 gap-3 text-center border-b border-slate-100 pb-2">
                {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((dayName) => (
                  <div key={dayName} className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    {dayName}
                  </div>
                ))}
              </div>

              {/* Grid Calendar Days */}
              <div className="grid grid-cols-7 gap-3">
                {calendarDays.map((day, dayIdx) => {
                  return (
                    <div
                      key={dayIdx}
                      onClick={() => openAddModal(day.date)}
                      className={`min-h-[140px] rounded-2xl border p-2 flex flex-col justify-between transition-all group/cell relative cursor-pointer ${
                        day.isCurrentMonth
                          ? day.isToday
                            ? "border-blue-500 bg-blue-50/10 shadow-sm"
                            : "border-slate-200 hover:border-blue-300 hover:bg-slate-50/30"
                          : "border-slate-100 bg-slate-50/30 text-slate-300 opacity-40"
                      }`}
                    >
                      {/* Cell Header */}
                      <div className="flex justify-between items-center mb-1">
                        <span className={`text-xs font-extrabold w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                          day.isToday 
                            ? "bg-blue-600 text-white shadow-sm" 
                            : day.isCurrentMonth 
                              ? "text-slate-800" 
                              : "text-slate-400"
                        }`}>
                          {format(day.date, "d")}
                        </span>
                        
                        {/* Plus hover shortcut */}
                        <span className="opacity-0 group-hover/cell:opacity-100 text-blue-500 transition-opacity p-0.5">
                          <Plus size={14} />
                        </span>
                      </div>

                      {/* Reminder lists inside cell */}
                      <div className="flex-1 flex flex-col justify-start gap-1 overflow-y-auto max-h-[85px] py-1 select-none">
                        {day.reminders.slice(0, 3).map((rem) => {
                          const isOverdue = rem.status !== "DONE" && rem.due_date && new Date(rem.due_date) < new Date();
                          
                          return (
                            <div
                              key={rem.id}
                              onClick={(e) => {
                                e.stopPropagation(); // Prevent opening add modal
                                openDetailModal(rem);
                              }}
                              className={`text-[10px] py-1 px-1.5 rounded-lg font-bold border truncate text-left transition-transform hover:scale-[1.02] ${
                                rem.status === "DONE"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-100 line-through"
                                  : isOverdue
                                    ? "bg-rose-50 text-rose-700 border-rose-100"
                                    : "bg-blue-50 text-blue-700 border-blue-100"
                              }`}
                              title={rem.title}
                            >
                              {rem.title}
                            </div>
                          );
                        })}
                        
                        {day.reminders.length > 3 && (
                          <div className="text-[9px] font-bold text-slate-400 px-1.5 py-0.5 text-center bg-slate-100 rounded-md">
                            + {day.reminders.length - 3} lagi
                          </div>
                        )}
                      </div>

                    </div>
                  );
                })}
              </div>

            </div>
          )}
        </>
      )}

      {/* Main Details / Add / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={selectedReminder ? "Detail Pengingat" : "Buat Pengingat Baru"}
        maxWidth="max-w-[480px]"
        headerActions={selectedReminder && (
          <div className="flex gap-2">
            {!isEditMode ? (
              <Button
                variant="outline"
                className="h-9 py-0 px-4 text-xs"
                onClick={() => setIsEditMode(true)}
              >
                Edit
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  className="h-9 py-0 px-4 text-xs"
                  onClick={() => {
                    setIsEditMode(false);
                    if (selectedReminder) {
                      setFormData({
                        title: selectedReminder.title,
                        due_date: formatToDateTimeLocal(selectedReminder.due_date),
                        frequency: selectedReminder.frequency || "Sekali",
                        channel: selectedReminder.channel || "Sistem",
                        status: selectedReminder.status,
                        note: stripTelegramChatIdFromNote(selectedReminder.note),
                        telegram_chat_id: parseTelegramChatIdFromNote(selectedReminder.note),
                      });
                    }
                  }}
                >
                  Batal
                </Button>
                <Button
                  className="h-9 py-0 px-4 text-xs"
                  onClick={() => {
                    const submitBtn = document.getElementById("submit-reminder-btn");
                    if (submitBtn) submitBtn.click();
                  }}
                >
                  Simpan
                </Button>
              </>
            )}
          </div>
        )}
      >
        <form className="space-y-4 text-left" onSubmit={handleSubmit}>
          
          {/* Judul */}
          <div className="field">
            <label className="text-sm font-semibold text-slate-700 block">Judul Pengingat</label>
            <input
              name="title"
              type="text"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              placeholder="Contoh: Beli baterai robotika"
              value={formData.title}
              onChange={handleChange}
              required
              disabled={!isEditMode}
            />
          </div>

          {/* Tanggal & Waktu */}
          <div className="field">
            <label className="text-sm font-semibold text-slate-700 block">Tenggat Waktu / Tanggal</label>
            <input
              name="due_date"
              type="datetime-local"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              value={formData.due_date}
              onChange={handleChange}
              disabled={!isEditMode}
            />
          </div>

          {/* Grid Frekuensi & Saluran */}
          <div className="grid grid-cols-2 gap-4">
            
            <div className="field">
              <label className="text-sm font-semibold text-slate-700 block">Frekuensi</label>
              <select
                name="frequency"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all bg-white disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                value={formData.frequency}
                onChange={handleChange}
                disabled={!isEditMode}
              >
                <option value="Sekali">Sekali (One-off)</option>
                <option value="Harian">Setiap Hari (Daily)</option>
                <option value="Mingguan">Setiap Minggu (Weekly)</option>
                <option value="Bulanan">Setiap Bulan (Monthly)</option>
              </select>
            </div>

            <div className="field">
              <label className="text-sm font-semibold text-slate-700 block">Saluran Notifikasi</label>
              <select
                name="channel"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all bg-white disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                value={formData.channel}
                onChange={handleChange}
                disabled={!isEditMode}
              >
                <option value="Sistem">Sistem internal</option>
                <option value="WhatsApp">WhatsApp Admin</option>
                <option value="Telegram">Telegram Channel</option>
                <option value="Email">Email Yayasan</option>
              </select>
            </div>

          </div>

          {formData.channel === "Telegram" && (
            <div className="field">
              <label className="text-sm font-semibold text-slate-700 block">Telegram Chat ID</label>
              <input
                name="telegram_chat_id"
                type="text"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                placeholder="Contoh: -1001234567890"
                value={formData.telegram_chat_id}
                onChange={handleChange}
                disabled={!isEditMode}
              />
              <p className="mt-1 text-xs text-slate-400">
                Kosongkan untuk memakai `TELEGRAM_CHAT_ID` default dari server.
              </p>
              <div className="mt-3 flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSendTelegramTest}
                  disabled={isSendingTest || isLoading || !isEditMode}
                  className="text-xs"
                >
                  {isSendingTest ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="animate-spin" size={14} />
                      <span>Mengirim tes...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Send size={14} />
                      <span>Send Test Telegram</span>
                    </div>
                  )}
                </Button>
                <span className="text-xs text-slate-400">
                  Mengirim pesan tes tanpa menunggu cron.
                </span>
              </div>
            </div>
          )}

          {/* Status */}
          <div className="field">
            <label className="text-sm font-semibold text-slate-700 block">Status</label>
            <select
              name="status"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all bg-white disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              value={formData.status}
              onChange={handleChange}
              disabled={!isEditMode}
            >
              <option value="OPEN">Belum Selesai (OPEN)</option>
              <option value="QUEUED">Antrean Kirim (QUEUED)</option>
              <option value="DONE">Selesai (DONE)</option>
            </select>
          </div>

          {/* Catatan / Notes */}
          <div className="field">
            <label className="text-sm font-semibold text-slate-700 block">Catatan Tambahan</label>
            <textarea
              name="note"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed h-24"
              placeholder="Catatan detail barang, kontak personal, atau keperluan lainnya..."
              value={formData.note}
              onChange={handleChange}
              disabled={!isEditMode}
            />
          </div>

          {/* Modal Buttons in Add Mode */}
          {!selectedReminder && (
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseModal}
                disabled={isLoading}
              >
                Batal
              </Button>
              
              <Button type="submit" disabled={isLoading} id="submit-reminder-btn">
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="animate-spin" size={16} />
                    <span>Menyimpan...</span>
                  </div>
                ) : "Buat Pengingat"}
              </Button>
            </div>
          )}

          {/* Delete Action button visible inside Modal during Edit Mode */}
          {selectedReminder && isEditMode && (
            <div className="flex justify-between items-center pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handleDelete}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:text-white rounded-xl hover:bg-rose-600 transition-colors font-bold text-xs bg-rose-50"
              >
                <Trash2 size={14} />
                Hapus
              </button>
              
              <button type="submit" id="submit-reminder-btn" className="hidden" />
            </div>
          )}
        </form>
      </Modal>

      {/* Alert Notification Modal */}
      <Modal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal(prev => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
      >
        <div className="text-center space-y-4">
          <div className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center ${
            alertModal.type === 'success' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
          }`}>
            {alertModal.type === 'success' ? (
              <CheckCircle2 size={24} />
            ) : (
              <XCircle size={24} />
            )}
          </div>
          
          <p className="text-slate-600 text-sm font-medium">{alertModal.message}</p>
          
          <div className="pt-2">
            <Button
              className="w-full"
              onClick={() => setAlertModal(prev => ({ ...prev, isOpen: false }))}
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  );
}
