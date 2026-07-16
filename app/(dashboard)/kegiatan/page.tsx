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
  isToday
} from "date-fns";
import { id as idLocale } from "date-fns/locale";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import SearchableSelect from "@/components/ui/SearchableSelect";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Trash2, 
  Edit3, 
  MapPin,
  BookOpen,
  Users,
  FileText,
  SlidersHorizontal,
  Info
} from "lucide-react";

type ActivityStatus = "DRAFT" | "SCHEDULED" | "IN_PROGRESS" | "DONE" | "CANCELLED";

interface ActivityItem {
  id: string;
  title: string;
  date: string;
  status: ActivityStatus;
  location_id: string;
  location: { id: string; name: string };
  material_id: string;
  material: { id: string; name: string };
  notes: string | null;
  activity_volunteer: {
    volunteer: { id: string; name: string };
  }[];
  created_at: string;
  updated_at: string;
}

interface LocationItem {
  id: string;
  name: string;
}

interface MaterialItem {
  id: string;
  name: string;
}

interface VolunteerItem {
  id: string;
  name: string;
  role: string | null;
  status: string;
}

export default function KegiatanPage() {
  // Data State
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerItem[]>([]);
  
  const [isFetching, setIsFetching] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  
  // Calendar Navigation State
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<ActivityItem | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    title: "",
    date: "",
    status: "DRAFT" as ActivityStatus,
    location_id: "",
    material_id: "",
    notes: ""
  });
  const [selectedVolunteerIds, setSelectedVolunteerIds] = useState<string[]>([]);
  const [volunteersSearch, setVolunteersSearch] = useState("");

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

  // Fetch all required data
  const fetchAllData = async () => {
    setIsFetching(true);
    try {
      const [actRes, locRes, matRes, volRes] = await Promise.all([
        fetch("/api/kegiatan"),
        fetch("/api/location"),
        fetch("/api/materi"),
        fetch("/api/volunteers")
      ]);

      if (actRes.ok) setActivities(await actRes.json());
      if (locRes.ok) setLocations(await locRes.json());
      if (matRes.ok) setMaterials(await matRes.json());
      if (volRes.ok) setVolunteers(await volRes.json());
    } catch (error) {
      console.error("Failed to fetch activities data:", error);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchAllData();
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
    setSelectedActivity(null);
    setIsEditMode(true);
    
    let initialDateTimeStr = "";
    if (initialDate) {
      const d = new Date(initialDate);
      d.setHours(9, 0, 0, 0); // Default to 9:00 AM
      initialDateTimeStr = formatToDateTimeLocal(d);
    } else {
      const d = new Date();
      d.setHours(9, 0, 0, 0);
      initialDateTimeStr = formatToDateTimeLocal(d);
    }

    setFormData({
      title: "",
      date: initialDateTimeStr,
      status: "DRAFT",
      location_id: "",
      material_id: "",
      notes: ""
    });
    setSelectedVolunteerIds([]);
    setVolunteersSearch("");
    setIsModalOpen(true);
  };

  // Setup Form for detail / edit
  const openDetailModal = (activity: ActivityItem) => {
    setSelectedActivity(activity);
    setIsEditMode(false);
    setFormData({
      title: activity.title,
      date: formatToDateTimeLocal(activity.date),
      status: activity.status,
      location_id: activity.location_id,
      material_id: activity.material_id,
      notes: activity.notes || ""
    });
    setSelectedVolunteerIds(
      activity.activity_volunteer.map((v) => v.volunteer.id)
    );
    setVolunteersSearch("");
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedActivity(null);
    setIsEditMode(false);
  };

  // Form Field Change handler
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const getEffectiveActivityStatus = (status: ActivityStatus, dateString: string) => {
    if (status === "DONE" || status === "CANCELLED" || status === "DRAFT") {
      return status;
    }

    const sessionDate = new Date(dateString);
    if (isNaN(sessionDate.getTime())) {
      return status;
    }

    return sessionDate <= new Date() ? "IN_PROGRESS" : "SCHEDULED";
  };

  const effectiveFormStatus = getEffectiveActivityStatus(formData.status, formData.date);
  const isVolunteerAssignmentEnabled = effectiveFormStatus === "DONE";

  const workflowActions = useMemo(() => {
    switch (effectiveFormStatus) {
      case "DRAFT":
        return [
          { status: "SCHEDULED" as ActivityStatus, label: "Jadwalkan", tone: "primary" as const },
          { status: "CANCELLED" as ActivityStatus, label: "Batalkan", tone: "danger" as const },
        ];
      case "SCHEDULED":
        return [
          { status: "CANCELLED" as ActivityStatus, label: "Batalkan", tone: "danger" as const },
        ];
      case "IN_PROGRESS":
        return [
          { status: "DONE" as ActivityStatus, label: "Tandai Selesai", tone: "success" as const },
          { status: "CANCELLED" as ActivityStatus, label: "Batalkan", tone: "danger" as const },
        ];
      default:
        return [];
    }
  }, [effectiveFormStatus]);

  // Submit Add / Edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.date || !formData.location_id || !formData.material_id) {
      setAlertModal({
        isOpen: true,
        title: "Peringatan",
        message: "Mohon isi semua field wajib (Judul, Tanggal, Lokasi, dan Materi).",
        type: "error"
      });
      return;
    }

    setIsLoading(true);
    try {
      const url = selectedActivity ? `/api/kegiatan/${selectedActivity.id}` : "/api/kegiatan";
      const method = selectedActivity ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          date: new Date(formData.date).toISOString(),
          status: formData.status,
          location_id: formData.location_id,
          material_id: formData.material_id,
          notes: formData.notes,
          volunteer_ids: isVolunteerAssignmentEnabled ? selectedVolunteerIds : undefined
        }),
      });

      if (!response.ok) throw new Error("Gagal menyimpan kegiatan");

      handleCloseModal();
      await fetchAllData();
      
      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Kegiatan berhasil disimpan!",
        type: "success"
      });
    } catch (error: unknown) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error instanceof Error ? error.message : "Terjadi kesalahan",
        type: "error"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Soft Delete Activity
  const handleDelete = async () => {
    if (!selectedActivity) return;
    if (!confirm("Apakah Anda yakin ingin menghapus kegiatan ini?")) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/kegiatan/${selectedActivity.id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Gagal menghapus kegiatan");

      handleCloseModal();
      await fetchAllData();

      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Kegiatan berhasil dihapus!",
        type: "success"
      });
    } catch (error: unknown) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error instanceof Error ? error.message : "Gagal menghapus kegiatan",
        type: "error"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Filtered Activities based on search and status selects
  const filteredActivities = useMemo(() => {
    return activities.filter(act => {
      const matchesSearch = 
        act.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (act.notes && act.notes.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (act.location && act.location.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (act.material && act.material.name.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = 
        statusFilter === "ALL" || 
        getEffectiveActivityStatus(act.status, act.date) === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [activities, searchQuery, statusFilter]);

  // Statistics calculation
  const stats = useMemo(() => {
    const total = activities.length;
    const scheduled = activities.filter(a => getEffectiveActivityStatus(a.status, a.date) === "SCHEDULED").length;
    const progress = activities.filter(a => getEffectiveActivityStatus(a.status, a.date) === "IN_PROGRESS").length;
    const done = activities.filter(a => getEffectiveActivityStatus(a.status, a.date) === "DONE").length;
    return { total, scheduled, progress, done };
  }, [activities]);

  // Calendar Days Calculation (for Calendar View)
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    
    // Calendar start must align to Monday (weekStartsOn: 1)
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
    
    return days.map(day => {
      const dayActivities = filteredActivities.filter(activity => {
        return isSameDay(new Date(activity.date), day);
      });

      return {
        date: day,
        isCurrentMonth: day.getMonth() === currentMonth.getMonth(),
        isToday: isToday(day),
        activities: dayActivities
      };
    });
  }, [currentMonth, filteredActivities]);

  // Get status details (labels, color variants)
  const getStatusDetails = (status: string) => {
    switch (status) {
      case "DRAFT":
        return {
          label: "Draft",
          badgeVariant: "secondary" as const,
          pillClass: "bg-slate-50 text-slate-700 border-slate-200"
        };
      case "SCHEDULED":
        return {
          label: "Terjadwal",
          badgeVariant: "primary" as const,
          pillClass: "bg-blue-50 text-blue-700 border-blue-100"
        };
      case "IN_PROGRESS":
        return {
          label: "Berlangsung",
          badgeVariant: "warning" as const,
          pillClass: "bg-amber-50 text-amber-700 border-amber-100"
        };
      case "DONE":
        return {
          label: "Selesai",
          badgeVariant: "success" as const,
          pillClass: "bg-emerald-50 text-emerald-700 border-emerald-100"
        };
      case "CANCELLED":
        return {
          label: "Dibatalkan",
          badgeVariant: "danger" as const,
          pillClass: "bg-rose-50 text-rose-700 border-rose-100"
        };
      default:
        return {
          label: status,
          badgeVariant: "secondary" as const,
          pillClass: "bg-slate-50 text-slate-700 border-slate-200"
        };
    }
  };

  // Format full date for readable display
  const formatActivityDate = (dateString: string | null) => {
    if (!dateString) return "N/A";
    const d = new Date(dateString);
    return format(d, "EEEE, d MMM yyyy 'pukul' HH:mm", { locale: idLocale });
  };

  // Filter volunteers based on search
  const filteredVolunteers = useMemo(() => {
    return volunteers.filter(v =>
      v.name.toLowerCase().includes(volunteersSearch.toLowerCase())
    );
  }, [volunteers, volunteersSearch]);

  return (
    <div className="space-y-6">
      
      {/* Header and Add Button */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">Jadwal Kegiatan</h2>
          <p className="text-slate-500">Kelola jadwal belajar mengajar, lokasi, dan penugasan volunteer.</p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
          <Button
            onClick={() => openAddModal()}
            className="flex gap-2 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 transition-shadow shrink-0 w-full md:w-auto"
          >
            <Plus size={18} />
            Tambah Kegiatan
          </Button>
        </div>
      </div>

      {/* Stats Summary Panel */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="card bg-white p-5 flex items-center justify-between border-slate-100 hover:shadow-md transition-shadow">
          <div className="space-y-1">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Total Sesi</span>
            <span className="text-2xl font-black text-slate-800 tabular-nums">{stats.total}</span>
          </div>
          <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 border border-slate-100">
            <CalendarIcon size={18} />
          </div>
        </div>

        <div className="card bg-white p-5 flex items-center justify-between border-slate-100 hover:shadow-md transition-shadow">
          <div className="space-y-1">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Terjadwal</span>
            <span className="text-2xl font-black text-blue-600 tabular-nums">{stats.scheduled}</span>
          </div>
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-500 border border-blue-100">
            <Clock size={18} />
          </div>
        </div>

        <div className="card bg-white p-5 flex items-center justify-between border-slate-100 hover:shadow-md transition-shadow">
          <div className="space-y-1">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Berlangsung</span>
            <span className="text-2xl font-black text-amber-600 tabular-nums">{stats.progress}</span>
          </div>
          <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500 border border-amber-100">
            <SlidersHorizontal size={18} />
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

      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        
        {/* Search & Status Filters */}
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Cari judul, lokasi, materi..."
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
              <option value="DRAFT">Draft</option>
              <option value="SCHEDULED">Terjadwal</option>
              <option value="IN_PROGRESS">Berlangsung</option>
              <option value="DONE">Selesai</option>
              <option value="CANCELLED">Dibatalkan</option>
            </select>
          </div>
        </div>

      </div>

      {/* Main Content Area */}
      {isFetching ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-20 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="animate-spin text-blue-500" size={40} />
          <p className="text-slate-400 font-medium">Memuat jadwal kegiatan...</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden p-3 sm:p-6 space-y-4 sm:space-y-6">

          {/* Calendar Month Selector */}
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 bg-slate-50 p-3 sm:p-4 rounded-2xl border border-slate-100 text-left">
            <div className="space-y-1">
              <h3 className="text-lg sm:text-xl font-bold text-slate-800 capitalize">
                {format(currentMonth, "MMMM yyyy", { locale: idLocale })}
              </h3>
              <p className="hidden sm:block text-xs text-slate-400 font-semibold">Tampilan distribusi kegiatan mengajar bulanan</p>
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center border border-slate-200 transition-colors cursor-pointer"
              >
                <ChevronLeft size={18} />
              </button>
              
              <button
                onClick={() => setCurrentMonth(new Date())}
                className="px-4 h-10 rounded-xl bg-white hover:bg-slate-100 text-slate-600 font-semibold text-xs border border-slate-200 transition-colors cursor-pointer"
              >
                Hari Ini
              </button>

              <button 
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center border border-slate-200 transition-colors cursor-pointer"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {/* Days of week header */}
          <div className="grid grid-cols-7 gap-1 sm:gap-3 text-center border-b border-slate-100 pb-2">
            {[
              { full: "Senin", short: "Sn" },
              { full: "Selasa", short: "Sl" },
              { full: "Rabu", short: "Rb" },
              { full: "Kamis", short: "Km" },
              { full: "Jumat", short: "Jm" },
              { full: "Sabtu", short: "Sb" },
              { full: "Minggu", short: "Mg" },
            ].map((dayName) => (
              <div key={dayName.full} className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wide sm:tracking-wider truncate">
                <span className="sm:hidden">{dayName.short}</span>
                <span className="hidden sm:inline">{dayName.full}</span>
              </div>
            ))}
          </div>

          {/* Grid Calendar Days */}
          <div className="grid grid-cols-7 gap-1 sm:gap-3">
            {calendarDays.map((day, dayIdx) => {
              return (
                <div
                  key={dayIdx}
                  onClick={() => openAddModal(day.date)}
                  className={`min-h-[80px] sm:min-h-[140px] rounded-lg sm:rounded-2xl border p-1 sm:p-2 flex flex-col justify-between transition-all group/cell relative cursor-pointer ${
                    day.isCurrentMonth
                      ? day.isToday
                        ? "border-blue-500 bg-blue-50/10 shadow-sm"
                        : "border-slate-200 hover:border-blue-300 hover:bg-slate-50/30"
                      : "border-slate-100 bg-slate-50/30 text-slate-300 opacity-45"
                  }`}
                >
                  {/* Cell Header */}
                  <div className="flex justify-between items-center mb-0.5 sm:mb-1">
                    <span className={`text-[11px] sm:text-xs font-extrabold w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center transition-colors ${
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

                  {/* Activity list inside cell */}
                  <div className="flex-1 flex flex-col justify-start gap-0.5 sm:gap-1 overflow-y-auto max-h-[48px] sm:max-h-[85px] py-0.5 sm:py-1 select-none">
                    {day.activities.slice(0, 3).map((act) => {
                      const effectiveStatus = getEffectiveActivityStatus(act.status, act.date);
                      const effectiveStat = getStatusDetails(effectiveStatus);
                      
                      return (
                        <div
                          key={act.id}
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent opening add modal
                            openDetailModal(act);
                          }}
                          className={`text-[9px] sm:text-[10px] leading-tight py-0.5 sm:py-1 px-1 sm:px-1.5 rounded-md sm:rounded-lg font-bold border truncate text-left transition-transform hover:scale-[1.02] ${effectiveStat.pillClass}`}
                          title={`${act.title} @ ${act.location?.name || "Lokasi"}`}
                        >
                          {act.title}
                        </div>
                      );
                    })}
                    
                    {day.activities.length > 3 && (
                      <div className="text-[9px] font-bold text-slate-400 px-1.5 py-0.5 text-center bg-slate-100 rounded-md">
                        + {day.activities.length - 3} lagi
                      </div>
                    )}
                  </div>

                </div>
              );
            })}
          </div>

        </div>
      )}

      {/* Main Details / Add / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={selectedActivity ? (isEditMode ? "Edit Kegiatan" : "Detail Kegiatan") : "Tambah Kegiatan"}
        maxWidth="max-w-[520px]"
        headerActions={selectedActivity && (
          <div className="flex gap-2">
            {!isEditMode ? (
              <Button
                variant="outline"
                className="h-9 py-0 px-4 text-xs"
                onClick={() => setIsEditMode(true)}
              >
                <Edit3 size={14} className="mr-1.5" />
                Edit
              </Button>
            ) : (
              <Button
                variant="outline"
                className="h-9 py-0 px-4 text-xs"
                onClick={() => setIsEditMode(false)}
              >
                Detail
              </Button>
            )}
          </div>
        )}
      >
        {!isEditMode && selectedActivity ? (
          /* READ-ONLY DETAIL VIEW */
          <div className="space-y-6 text-left">
            <div>
              <h4 className="text-xl font-bold text-slate-800 leading-snug">{selectedActivity.title}</h4>
              <div className="mt-2 flex items-center gap-2">
                <Badge variant={getStatusDetails(getEffectiveActivityStatus(selectedActivity.status, selectedActivity.date)).badgeVariant} size="sm">
                  {getStatusDetails(getEffectiveActivityStatus(selectedActivity.status, selectedActivity.date)).label}
                </Badge>
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-4 text-sm text-slate-600">
              
              {/* Date */}
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-slate-50 text-slate-400 shrink-0">
                  <Clock size={16} />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Waktu Sesi</span>
                  <span className="font-semibold text-slate-700">{formatActivityDate(selectedActivity.date)}</span>
                </div>
              </div>

              {/* Location */}
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-slate-50 text-slate-400 shrink-0">
                  <MapPin size={16} />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Lokasi</span>
                  <span className="font-semibold text-slate-700">{selectedActivity.location?.name || "N/A"}</span>
                </div>
              </div>

              {/* Material */}
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-slate-50 text-slate-400 shrink-0">
                  <BookOpen size={16} />
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Modul Materi</span>
                  <span className="font-semibold text-slate-700">{selectedActivity.material?.name || "N/A"}</span>
                </div>
              </div>

              {/* Volunteers list */}
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-slate-50 text-slate-400 shrink-0">
                  <Users size={16} />
                </div>
                <div className="w-full">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block mb-1">Volunteer Ditugaskan</span>
                  {selectedActivity.activity_volunteer && selectedActivity.activity_volunteer.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {selectedActivity.activity_volunteer.map((v, i) => (
                        <Badge key={i} variant="primary" className="font-bold">
                          {v.volunteer.name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400 italic text-xs">Belum ada volunteer yang ditugaskan</span>
                  )}
                </div>
              </div>

              {/* Notes */}
              {selectedActivity.notes && (
                <div className="flex items-start gap-3 border-t border-slate-100 pt-4">
                  <div className="p-1.5 rounded-lg bg-slate-50 text-slate-400 shrink-0">
                    <FileText size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Catatan Sesi</span>
                    <p className="text-slate-600 mt-1 whitespace-pre-wrap leading-relaxed text-xs">{selectedActivity.notes}</p>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Actions */}
            <div className="flex justify-between items-center pt-6 border-t border-slate-100">
              <Button
                variant="outline"
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                onClick={handleDelete}
                disabled={isLoading}
              >
                <Trash2 size={16} className="mr-1.5" />
                Hapus Kegiatan
              </Button>
              <Button onClick={handleCloseModal}>
                Tutup
              </Button>
            </div>
          </div>
        ) : (
          /* EDITABLE FORM VIEW */
          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            
            {/* Title */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Judul Kegiatan *</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="Contoh: Mengajar Matematika Dasar"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                required
              />
            </div>

            {/* Date Time */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tanggal & Waktu Sesi *</label>
              <input
                type="datetime-local"
                name="date"
                value={formData.date}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                required
              />
            </div>

            {/* Location Select (SearchableSelect) */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Lokasi Pengajaran *</label>
              <SearchableSelect
                options={locations.map(l => ({ id: l.id, name: l.name }))}
                value={formData.location_id}
                onChange={(val) => setFormData(prev => ({ ...prev, location_id: val }))}
                placeholder="Pilih lokasi..."
                searchPlaceholder="Cari lokasi..."
              />
            </div>

            {/* Material Select (SearchableSelect) */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Modul Materi *</label>
              <SearchableSelect
                options={materials.map(m => ({ id: m.id, name: m.name }))}
                value={formData.material_id}
                onChange={(val) => setFormData(prev => ({ ...prev, material_id: val }))}
                placeholder="Pilih modul materi..."
                searchPlaceholder="Cari materi..."
              />
            </div>

            {/* Status Workflow */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Workflow Kegiatan</label>
                  <p className="text-xs text-slate-400 mt-1">Draft - Terjadwal - Berlangsung otomatis sesuai waktu - Selesai / Dibatalkan.</p>
                </div>
                <Badge variant={getStatusDetails(effectiveFormStatus).badgeVariant} size="sm">
                  {getStatusDetails(effectiveFormStatus).label}
                </Badge>
              </div>

              <div className="grid grid-cols-5 gap-2 text-center text-[11px] font-bold">
                {(["DRAFT", "SCHEDULED", "IN_PROGRESS", "DONE", "CANCELLED"] as ActivityStatus[]).map((step) => {
                  const isActive = effectiveFormStatus === step;
                  const details = getStatusDetails(step);
                  return (
                    <div
                      key={step}
                      className={`rounded-xl border px-2 py-2 transition-colors ${
                        isActive ? details.pillClass : "border-slate-200 bg-white text-slate-400"
                      }`}
                    >
                      {details.label}
                    </div>
                  );
                })}
              </div>

              {workflowActions.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {workflowActions.map((action) => (
                    <Button
                      key={action.status}
                      type="button"
                      variant={action.tone === "primary" ? "primary" : "outline"}
                      className={
                        action.tone === "danger"
                          ? "border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          : action.tone === "success"
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                            : ""
                      }
                      onClick={() => setFormData(prev => ({ ...prev, status: action.status }))}
                    >
                      {action.label}
                    </Button>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-start gap-2">
                  <Info size={14} className="shrink-0 mt-0.5 text-slate-400" />
                  <span>Status ini sudah final dan tidak punya langkah lanjutan di workflow.</span>
                </div>
              )}
            </div>

            {/* Volunteers Checklist (with Search) */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Volunteer Ditugaskan</label>
              {!isVolunteerAssignmentEnabled && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                  <Info size={14} className="shrink-0 mt-0.5" />
                  <span>Volunteer baru bisa ditugaskan setelah kegiatan masuk status Selesai. Saat ini status efektifnya {getStatusDetails(effectiveFormStatus).label}.</span>
                </div>
              )}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input
                  type="text"
                  placeholder="Cari volunteer..."
                  value={volunteersSearch}
                  onChange={(e) => setVolunteersSearch(e.target.value)}
                  disabled={!isVolunteerAssignmentEnabled}
                  className="w-full !pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                />
              </div>
              <div className={`border border-slate-200 rounded-xl p-3 max-h-36 overflow-y-auto space-y-1 ${isVolunteerAssignmentEnabled ? "bg-[#fbfdff]" : "bg-slate-50"}`}>
                {filteredVolunteers.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-2">Volunteer tidak ditemukan</p>
                ) : (
                  filteredVolunteers.map(v => {
                    const isSelected = selectedVolunteerIds.includes(v.id);
                    return (
                      <label
                        key={v.id}
                        className={`flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer text-xs ${
                          isSelected ? "bg-blue-50/50 font-bold text-blue-700" : "text-slate-600"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={!isVolunteerAssignmentEnabled}
                          onChange={() => {
                            if (isSelected) {
                              setSelectedVolunteerIds(prev => prev.filter(id => id !== v.id));
                            } else {
                              setSelectedVolunteerIds(prev => [...prev, v.id]);
                            }
                          }}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                        />
                        <span>{v.name}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1 pt-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Catatan Tambahan</label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                placeholder="Catatan mengenai logistik, perlengkapan, atau panduan volunteer..."
                rows={3}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all resize-none"
              />
            </div>

            {/* Actions footer */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseModal}
                disabled={isLoading}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isLoading}
                className="min-w-[100px] flex items-center justify-center"
              >
                {isLoading ? (
                  <Loader2 className="animate-spin text-white" size={16} />
                ) : (
                  "Simpan"
                )}
              </Button>
            </div>

          </form>
        )}
      </Modal>

      {/* Alert Notification Toast/Modal */}
      <Modal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal(prev => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        maxWidth="max-w-[400px]"
      >
        <div className="text-center space-y-4">
          <div className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center ${
            alertModal.type === 'success' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
          }`}>
            {alertModal.type === 'success' ? (
              <CheckCircle2 size={24} />
            ) : (
              <XCircle size={24} />
            )}
          </div>
          <p className="text-slate-600 font-medium text-sm">{alertModal.message}</p>
          <div className="pt-4">
            <Button
              className="w-full"
              onClick={() => setAlertModal(prev => ({ ...prev, isOpen: false }))}
            >
              OK
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  );
}
