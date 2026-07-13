"use client";

import { useState, useEffect, useMemo } from "react";
import {
  format,
  startOfWeek,
  endOfWeek,
  getISOWeek,
  getISOWeekYear,
  addWeeks,
  subWeeks,
  isToday,
} from "date-fns";
import { id as idLocale } from "date-fns/locale";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import {
  Plus,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Trash2,
  CheckCircle2,
  XCircle,
  Edit3,
  Clock,
  User as UserIcon,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertTriangle,
} from "lucide-react";

interface User {
  id: string;
  email: string;
  name: string | null;
  role: string;
}

interface TaskItem {
  id: string;
  title: string;
  owner_id: string;
  owner: User;
  week: string | null;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  due_date: string | null;
  carry_over: boolean;
  created_at: string;
}

export default function TasksPage() {
  // State
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [currentWeekDate, setCurrentWeekDate] = useState<Date>(new Date());
  const [isFetching, setIsFetching] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    title: "",
    owner_id: "",
    due_date: "",
    week: "",
    status: "TODO" as "TODO" | "IN_PROGRESS" | "DONE",
    carry_over: false,
  });

  // Alert State
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: "success" | "error";
  }>({
    isOpen: false,
    title: "",
    message: "",
    type: "success",
  });

  // Fetch Users & Tasks
  const fetchData = async () => {
    setIsFetching(true);
    try {
      const [tasksRes, usersRes] = await Promise.all([
        fetch("/api/tasks"),
        fetch("/api/users"),
      ]);

      if (tasksRes.ok && usersRes.ok) {
        const tasksData = await tasksRes.json();
        const usersData = await usersRes.json();
        setTasks(tasksData);
        setUsers(usersData);
      }
    } catch (error) {
      console.error("Failed to fetch tasks/users data:", error);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Format Helper for ISO Week (e.g. 2026-W24)
  const getISOWeekStr = (date: Date) => {
    const year = getISOWeekYear(date);
    const week = String(getISOWeek(date)).padStart(2, "0");
    return `${year}-W${week}`;
  };

  const selectedWeekStr = useMemo(() => {
    return getISOWeekStr(currentWeekDate);
  }, [currentWeekDate]);

  // Date Formatting for Week Range Header (e.g. "8 Jun - 14 Jun 2026")
  const weekRangeLabel = useMemo(() => {
    const start = startOfWeek(currentWeekDate, { weekStartsOn: 1 });
    const end = endOfWeek(currentWeekDate, { weekStartsOn: 1 });

    const startDay = format(start, "d");
    const endDay = format(end, "d");
    const startMonth = format(start, "MMM", { locale: idLocale });
    const endMonth = format(end, "MMM", { locale: idLocale });
    const startYear = format(start, "yyyy");
    const endYear = format(end, "yyyy");

    if (startYear !== endYear) {
      return `${startDay} ${startMonth} ${startYear} - ${endDay} ${endMonth} ${endYear}`;
    } else if (startMonth !== endMonth) {
      return `${startDay} ${startMonth} - ${endDay} ${endMonth} ${startYear}`;
    } else {
      return `${startDay} - ${endDay} ${startMonth} ${startYear}`;
    }
  }, [currentWeekDate]);

  // Format Date for datetime-local input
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

  // Format Date for card display
  const formatCardDate = (dateString: string | null) => {
    if (!dateString) return "";
    const d = new Date(dateString);
    return format(d, "d MMM yyyy, HH:mm", { locale: idLocale });
  };

  // Initials and Color Helpers for User Avatar
  const getInitials = (name?: string | null) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getAvatarColor = (name?: string | null) => {
    if (!name) return "bg-slate-200 text-slate-700";
    const colors = [
      "bg-rose-100 text-rose-700",
      "bg-orange-100 text-orange-700",
      "bg-amber-100 text-amber-700",
      "bg-emerald-100 text-emerald-700",
      "bg-teal-100 text-teal-700",
      "bg-blue-100 text-blue-700",
      "bg-indigo-100 text-indigo-700",
      "bg-purple-100 text-purple-700",
      "bg-fuchsia-100 text-fuchsia-700",
      "bg-sky-100 text-sky-700",
    ];
    let sum = 0;
    for (let i = 0; i < name.length; i++) {
      sum += name.charCodeAt(i);
    }
    return colors[sum % colors.length];
  };

  // Form setups
  const openAddModal = (status: "TODO" | "IN_PROGRESS" | "DONE" = "TODO") => {
    setSelectedTask(null);
    setIsEditMode(true);
    setFormData({
      title: "",
      owner_id: users[0]?.id || "",
      due_date: formatToDateTimeLocal(new Date()),
      week: selectedWeekStr,
      status,
      carry_over: false,
    });
    setIsModalOpen(true);
  };

  const openDetailModal = (task: TaskItem) => {
    setSelectedTask(task);
    setIsEditMode(false);
    setFormData({
      title: task.title,
      owner_id: task.owner_id,
      due_date: formatToDateTimeLocal(task.due_date),
      week: task.week || "",
      status: task.status,
      carry_over: task.carry_over,
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedTask(null);
    setIsEditMode(false);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleDueDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setFormData((prev) => {
      const updated = { ...prev, due_date: value };
      if (value) {
        const d = new Date(value);
        if (!isNaN(d.getTime())) {
          updated.week = getISOWeekStr(d);
        }
      }
      return updated;
    });
  };

  // Submit Add / Edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.owner_id) return;

    setIsLoading(true);
    try {
      const url = selectedTask ? `/api/tasks/${selectedTask.id}` : "/api/tasks";
      const method = selectedTask ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          owner_id: formData.owner_id,
          due_date: formData.due_date ? new Date(formData.due_date).toISOString() : null,
          week: formData.week || null,
          status: formData.status,
          carry_over: formData.carry_over,
        }),
      });

      if (!response.ok) throw new Error("Gagal menyimpan tugas");

      handleCloseModal();
      await fetchData();

      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Tugas berhasil disimpan!",
        type: "success",
      });
    } catch (error: any) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error.message || "Terjadi kesalahan",
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Delete Task
  const handleDelete = async () => {
    if (!selectedTask) return;
    if (!confirm("Apakah Anda yakin ingin menghapus tugas ini?")) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/tasks/${selectedTask.id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Gagal menghapus tugas");

      handleCloseModal();
      await fetchData();

      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Tugas berhasil dihapus!",
        type: "success",
      });
    } catch (error: any) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error.message || "Gagal menghapus tugas",
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Quick Move Task Status
  const handleQuickMove = async (
    task: TaskItem,
    newStatus: "TODO" | "IN_PROGRESS" | "DONE",
    e: React.MouseEvent
  ) => {
    e.stopPropagation();

    // Optimistic Update
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t))
    );

    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) throw new Error("Gagal memindahkan tugas");
    } catch (error) {
      console.error(error);
      // Revert State
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: task.status } : t))
      );
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: "Gagal memindahkan tugas di server.",
        type: "error",
      });
    }
  };

  // Filtering Logic
  // Displays:
  // 1. Tasks scheduled in this week.
  // 2. Carry over tasks from past weeks that are NOT finished (status !== 'DONE').
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const isCurrentWeek = task.week === selectedWeekStr;
      const isCarryOverPast =
        task.week && task.week < selectedWeekStr && task.status !== "DONE";

      return isCurrentWeek || isCarryOverPast;
    });
  }, [tasks, selectedWeekStr]);

  // Grouped Tasks for columns
  const todoTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === "TODO"),
    [filteredTasks]
  );
  const inProgressTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === "IN_PROGRESS"),
    [filteredTasks]
  );
  const doneTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === "DONE"),
    [filteredTasks]
  );

  return (
    <div className="space-y-6">
      {/* Header Actions Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">
            Tugas & Carry Over
          </h2>
          <p className="text-slate-500">
            Kelola pembagian tugas operasional yayasan secara real-time.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
          <Button
            onClick={() => openAddModal()}
            className="flex gap-2 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 transition-shadow shrink-0 w-full md:w-auto justify-center"
          >
            <Plus size={18} />
            Tambah Tugas
          </Button>
        </div>
      </div>

      {/* Week Navigation Header */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between sm:justify-start gap-4">
          <div className="flex items-center bg-slate-50 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setCurrentWeekDate((d) => subWeeks(d, 1))}
              className="p-2 hover:bg-slate-200 rounded-lg transition-colors text-slate-600"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="px-4 py-1.5 text-center min-w-[150px]">
              <span className="block text-[10px] uppercase font-bold text-slate-400 leading-none">
                ISO Week {getISOWeek(currentWeekDate)}
              </span>
              <span className="font-bold text-slate-700 text-sm leading-tight block mt-0.5">
                {selectedWeekStr}
              </span>
            </div>
            <button
              onClick={() => setCurrentWeekDate((d) => addWeeks(d, 1))}
              className="p-2 hover:bg-slate-200 rounded-lg transition-colors text-slate-600"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <span className="text-sm font-semibold text-slate-500">
            {weekRangeLabel}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 bg-rose-500 rounded-full"></span>
            Carry-over Aktif:
          </div>
          <span className="text-sm font-bold text-rose-600">
            {filteredTasks.filter((t) => t.week && t.week < selectedWeekStr).length}
          </span>
        </div>
      </div>

      {/* Main Kanban Content */}
      {isFetching ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-20 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="animate-spin text-blue-500" size={40} />
          <p className="text-slate-400 font-medium">Memuat data papan tugas...</p>
        </div>
      ) : (
        <div className="grid kanban-board">
          {/* TODO COLUMN */}
          <div className="kanban-column flex flex-col h-full min-h-[500px]">
            <div className="flex items-center justify-between mb-4 px-1 shrink-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-700 text-sm tracking-wide uppercase">
                  Belum Dikerjakan
                </h3>
                <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md text-xs font-bold">
                  {todoTasks.length}
                </span>
              </div>
              <button
                onClick={() => openAddModal("TODO")}
                className="text-blue-500 hover:bg-blue-50 p-1.5 rounded-lg transition-colors"
                title="Tambah tugas baru di kolom ini"
              >
                <Plus size={16} />
              </button>
            </div>
            
            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {todoTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  selectedWeekStr={selectedWeekStr}
                  getInitials={getInitials}
                  getAvatarColor={getAvatarColor}
                  formatCardDate={formatCardDate}
                  onOpenDetail={openDetailModal}
                  onQuickMove={handleQuickMove}
                />
              ))}
              {todoTasks.length === 0 && (
                <div className="h-32 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-slate-400 text-xs">
                  Tidak ada tugas.
                </div>
              )}
            </div>
          </div>

          {/* IN PROGRESS COLUMN */}
          <div className="kanban-column flex flex-col h-full min-h-[500px]">
            <div className="flex items-center justify-between mb-4 px-1 shrink-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-700 text-sm tracking-wide uppercase">
                  Sedang Dikerjakan
                </h3>
                <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md text-xs font-bold">
                  {inProgressTasks.length}
                </span>
              </div>
              <button
                onClick={() => openAddModal("IN_PROGRESS")}
                className="text-blue-500 hover:bg-blue-50 p-1.5 rounded-lg transition-colors"
                title="Tambah tugas baru di kolom ini"
              >
                <Plus size={16} />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {inProgressTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  selectedWeekStr={selectedWeekStr}
                  getInitials={getInitials}
                  getAvatarColor={getAvatarColor}
                  formatCardDate={formatCardDate}
                  onOpenDetail={openDetailModal}
                  onQuickMove={handleQuickMove}
                />
              ))}
              {inProgressTasks.length === 0 && (
                <div className="h-32 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-slate-400 text-xs">
                  Tidak ada tugas sedang dikerjakan.
                </div>
              )}
            </div>
          </div>

          {/* DONE COLUMN */}
          <div className="kanban-column flex flex-col h-full min-h-[500px]">
            <div className="flex items-center justify-between mb-4 px-1 shrink-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-700 text-sm tracking-wide uppercase">
                  Selesai
                </h3>
                <span className="bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-md text-xs font-bold">
                  {doneTasks.length}
                </span>
              </div>
              <button
                onClick={() => openAddModal("DONE")}
                className="text-blue-500 hover:bg-blue-50 p-1.5 rounded-lg transition-colors"
                title="Tambah tugas baru di kolom ini"
              >
                <Plus size={16} />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {doneTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  selectedWeekStr={selectedWeekStr}
                  getInitials={getInitials}
                  getAvatarColor={getAvatarColor}
                  formatCardDate={formatCardDate}
                  onOpenDetail={openDetailModal}
                  onQuickMove={handleQuickMove}
                />
              ))}
              {doneTasks.length === 0 && (
                <div className="h-32 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-slate-400 text-xs">
                  Tidak ada tugas selesai.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Task Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={selectedTask ? "Detail / Edit Tugas" : "Tambah Tugas Baru"}
        headerActions={
          selectedTask && (
            <div className="flex gap-2">
              {!isEditMode ? (
                <>
                  <Button
                    variant="outline"
                    className="h-9 py-0 px-4 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-50 border-rose-200 cursor-pointer"
                    onClick={handleDelete}
                  >
                    <Trash2 size={14} className="mr-1" />
                    Hapus
                  </Button>
                  <Button
                    variant="outline"
                    className="h-9 py-0 px-4 text-xs cursor-pointer"
                    onClick={() => setIsEditMode(true)}
                  >
                    Edit
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    className="h-9 py-0 px-4 text-xs cursor-pointer"
                    onClick={() => {
                      setIsEditMode(false);
                      if (selectedTask) {
                        setFormData({
                          title: selectedTask.title,
                          owner_id: selectedTask.owner_id,
                          due_date: formatToDateTimeLocal(selectedTask.due_date),
                          week: selectedTask.week || "",
                          status: selectedTask.status,
                          carry_over: selectedTask.carry_over,
                        });
                      }
                    }}
                  >
                    Batal
                  </Button>
                  <Button
                    className="h-9 py-0 px-4 text-xs cursor-pointer"
                    onClick={() => {
                      const btn = document.getElementById("submit-task-btn");
                      if (btn) btn.click();
                    }}
                  >
                    Simpan
                  </Button>
                </>
              )}
            </div>
          )
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit}>
          {/* Title */}
          <div className="field">
            <label className="text-sm font-semibold text-slate-700 mb-1 block">
              Judul Tugas
            </label>
            <input
              name="title"
              type="text"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
              placeholder="Masukkan judul tugas..."
              value={formData.title}
              onChange={handleChange}
              required
              disabled={selectedTask ? !isEditMode : false}
            />
          </div>

          {/* Owner (Assignee) */}
          <div className="field">
            <label className="text-sm font-semibold text-slate-700 mb-1 block">
              Penanggung Jawab (Owner)
            </label>
            <select
              name="owner_id"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all bg-white disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
              value={formData.owner_id}
              onChange={handleChange}
              required
              disabled={selectedTask ? !isEditMode : false}
            >
              <option value="" disabled>
                Pilih Penanggung Jawab...
              </option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.email})
                </option>
              ))}
            </select>
          </div>

          {/* Due Date & Week */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="field">
              <label className="text-sm font-semibold text-slate-700 mb-1 block">
                Tenggat Waktu (Due Date)
              </label>
              <input
                name="due_date"
                type="datetime-local"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                value={formData.due_date}
                onChange={handleDueDateChange}
                disabled={selectedTask ? !isEditMode : false}
              />
            </div>

            <div className="field">
              <label className="text-sm font-semibold text-slate-700 mb-1 block">
                ISO Week (Auto-generated)
              </label>
              <input
                name="week"
                type="text"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                placeholder="Format: YYYY-Www (e.g. 2026-W24)"
                value={formData.week}
                onChange={handleChange}
                disabled={selectedTask ? !isEditMode : false}
              />
            </div>
          </div>

          {/* Status & Carry Over */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-2">
            <div className="field">
              <label className="text-sm font-semibold text-slate-700 mb-1 block">
                Status
              </label>
              <select
                name="status"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all bg-white disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                value={formData.status}
                onChange={handleChange}
                disabled={selectedTask ? !isEditMode : false}
              >
                <option value="TODO">Belum Dikerjakan</option>
                <option value="IN_PROGRESS">Sedang Dikerjakan</option>
                <option value="DONE">Selesai</option>
              </select>
            </div>

            <div className="flex items-center h-full pt-6">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  name="carry_over"
                  type="checkbox"
                  className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  checked={formData.carry_over}
                  onChange={handleChange}
                  disabled={selectedTask ? !isEditMode : false}
                />
                <span className="text-sm font-semibold text-slate-700">
                  Tugas Carry-over (Bawaan)
                </span>
              </label>
            </div>
          </div>

          {/* Modal Actions for adding */}
          {!selectedTask && (
            <div className="flex justify-end gap-3 pt-6 border-t border-slate-100 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseModal}
                disabled={isLoading}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isLoading} id="submit-task-btn">
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="animate-spin" size={16} />
                    <span>Menyimpan...</span>
                  </div>
                ) : (
                  "Simpan Tugas"
                )}
              </Button>
            </div>
          )}
          {selectedTask && (
            <button type="submit" id="submit-task-btn" className="hidden" />
          )}
        </form>
      </Modal>

      {/* Alert Modal */}
      <Modal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
      >
        <div className="text-center space-y-4">
          <div
            className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center ${
              alertModal.type === "success"
                ? "bg-green-100 text-green-600"
                : "bg-red-100 text-red-600"
            }`}
          >
            {alertModal.type === "success" ? (
              <CheckCircle2 size={24} />
            ) : (
              <XCircle size={24} />
            )}
          </div>
          <p className="text-slate-600">{alertModal.message}</p>
          <div className="pt-4">
            <Button
              className="w-full"
              onClick={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
            >
              OK
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

interface TaskCardProps {
  task: TaskItem;
  selectedWeekStr: string;
  getInitials: (name?: string | null) => string;
  getAvatarColor: (name?: string | null) => string;
  formatCardDate: (dateString: string | null) => string;
  onOpenDetail: (task: TaskItem) => void;
  onQuickMove: (
    task: TaskItem,
    newStatus: "TODO" | "IN_PROGRESS" | "DONE",
    e: React.MouseEvent
  ) => void;
}

function TaskCard({
  task,
  selectedWeekStr,
  getInitials,
  getAvatarColor,
  formatCardDate,
  onOpenDetail,
  onQuickMove,
}: TaskCardProps) {
  const isCarryOver = task.week && task.week < selectedWeekStr;

  return (
    <div
      onClick={() => onOpenDetail(task)}
      className={`group relative card p-4 hover:shadow-md transition-all hover:translate-y-[-2px] cursor-pointer bg-white border border-slate-200 rounded-2xl flex flex-col justify-between gap-4 ${
        isCarryOver ? "ring-2 ring-rose-500/20 border-rose-200" : ""
      }`}
    >
      {/* Title & Badges */}
      <div>
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex flex-wrap gap-1">
            {isCarryOver && (
              <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-100 text-rose-600 text-[9px] font-extrabold uppercase tracking-wide flex items-center gap-0.5">
                <AlertTriangle size={10} />
                Carry Over
              </span>
            )}
            {task.carry_over && !isCarryOver && (
              <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-100 text-amber-600 text-[9px] font-extrabold uppercase tracking-wide">
                Bawaan
              </span>
            )}
            {task.week && (
              <span className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-100 text-slate-500 text-[9px] font-bold tabular-nums">
                {task.week}
              </span>
            )}
          </div>
          
          <button 
            className="text-slate-300 group-hover:text-slate-500 transition-colors p-0.5 hover:bg-slate-50 rounded"
            title="Edit tugas"
          >
            <Edit3 size={12} />
          </button>
        </div>

        <h4 className="font-bold text-slate-800 text-sm leading-snug break-words">
          {task.title}
        </h4>
      </div>

      {/* Footer Info */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-50 shrink-0">
        {/* Assignee Avatar */}
        <div 
          className="flex items-center gap-2 min-w-0" 
          title={`PJ: ${task.owner?.name || "N/A"}`}
        >
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${getAvatarColor(
              task.owner?.name
            )}`}
          >
            {getInitials(task.owner?.name)}
          </div>
          <span className="text-[11px] text-slate-500 font-semibold truncate">
            {task.owner?.name || "N/A"}
          </span>
        </div>

        {/* Due date */}
        {task.due_date && (
          <div className="text-[10px] text-slate-400 font-semibold flex items-center gap-0.5">
            <Clock size={11} />
            <span className="tabular-nums">{formatCardDate(task.due_date)}</span>
          </div>
        )}
      </div>

      {/* Quick Move Trigger Buttons (Hover only) */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 backdrop-blur-sm p-1.5 rounded-xl border border-slate-200 shadow-lg z-10">
        {task.status !== "TODO" && (
          <button
            onClick={(e) => onQuickMove(task, "TODO", e)}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-700 transition-colors"
            title="Pindahkan ke Belum Dikerjakan"
          >
            <ArrowLeft size={13} />
          </button>
        )}
        {task.status !== "IN_PROGRESS" && (
          <button
            onClick={(e) => onQuickMove(task, "IN_PROGRESS", e)}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-blue-600 transition-colors"
            title="Pindahkan ke Sedang Dikerjakan"
          >
            {task.status === "TODO" ? <ArrowRight size={13} /> : <ArrowLeft size={13} />}
          </button>
        )}
        {task.status !== "DONE" && (
          <button
            onClick={(e) => onQuickMove(task, "DONE", e)}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-emerald-600 transition-colors"
            title="Pindahkan ke Selesai"
          >
            <Check size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
