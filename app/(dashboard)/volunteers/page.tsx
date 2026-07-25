"use client";

import { useState, useEffect, useMemo } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import Link from "next/link";
import { Plus, Loader2, Search, ChevronLeft, ChevronRight, Users, Trash2, CheckCircle2, XCircle, Upload } from "lucide-react";

interface Volunteer {
  id: string;
  name: string;
  role: string | null;
  status: "ACTIVE" | "ON_LEAVE" | "INACTIVE";
  attendance: number | null;
  created_at: string;
}

export default function VolunteersPage() {
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedVolunteer, setSelectedVolunteer] = useState<Volunteer | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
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

  const [formData, setFormData] = useState({
    name: "",
    role: "",
    status: "ACTIVE",
    attendance: "0"
  });

  const fetchVolunteers = async () => {
    setIsFetching(true);
    try {
      const response = await fetch("/api/volunteers");
      if (response.ok) {
        const data = await response.json();
        setVolunteers(data);
      }
    } catch (error) {
      console.error("Failed to fetch volunteers:", error);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      void fetchVolunteers();
    });
  }, []);

  const filteredVolunteers = useMemo(() => {
    if (!searchQuery) return volunteers;
    return volunteers.filter(v =>
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.role && v.role.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [volunteers, searchQuery]);

  const paginatedVolunteers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredVolunteers.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredVolunteers, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredVolunteers.length / itemsPerPage);

  const getVolunteerInitials = (name: string) =>
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");

  const getStatusConfig = (status: Volunteer["status"]) => {
    switch (status) {
      case "ACTIVE":
        return {
          label: "Aktif",
          variant: "success" as const,
          textClass: "text-emerald-700",
        };
      case "ON_LEAVE":
        return {
          label: "Cuti",
          variant: "warning" as const,
          textClass: "text-amber-700",
        };
      default:
        return {
          label: "Tidak Aktif",
          variant: "danger" as const,
          textClass: "text-rose-700",
        };
    }
  };

  const defaultFormData = {
    name: "",
    role: "",
    status: "ACTIVE",
    attendance: "0"
  };

  const openAddModal = () => {
    setSelectedVolunteer(null);
    setIsEditMode(true);
    setFormData(defaultFormData);
    setIsModalOpen(true);
  };

  const openDetailModal = (volunteer: Volunteer) => {
    setSelectedVolunteer(volunteer);
    setIsEditMode(false);
    setFormData({
      name: volunteer.name,
      role: volunteer.role || "",
      status: volunteer.status,
      attendance: volunteer.attendance?.toString() || "0"
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedVolunteer(null);
    setIsEditMode(false);
    setFormData(defaultFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const url = selectedVolunteer ? `/api/volunteers/${selectedVolunteer.id}` : "/api/volunteers";
      const method = selectedVolunteer ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error("Gagal menyimpan data");

      handleCloseModal();
      await fetchVolunteers();
      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: selectedVolunteer ? "Data volunteer diperbarui!" : "Volunteer baru ditambahkan!",
        type: "success"
      });
    } catch (error: unknown) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error instanceof Error ? error.message : "Gagal menyimpan data",
        type: "error"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedVolunteer) return;
    if (!confirm(`Apakah Anda yakin ingin menghapus volunteer "${selectedVolunteer.name}"?`)) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/volunteers/${selectedVolunteer.id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Gagal menghapus volunteer");

      handleCloseModal();
      await fetchVolunteers();
      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Volunteer berhasil dihapus!",
        type: "success"
      });
    } catch (error: unknown) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error instanceof Error ? error.message : "Gagal menghapus volunteer",
        type: "error"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">Database Volunteer</h2>
          <p className="text-slate-500">Daftar relawan yang terdaftar di yayasan SciFun.</p>
        </div>
        <div className="flex w-full md:w-auto gap-3">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Cari volunteer..."
              className="w-full !pl-12 pr-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          <Link href="/volunteers/migrasi" className="shrink-0">
            <Button
              variant="outline"
              className="flex gap-2 border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <Upload size={18} />
              Migrasi Data
            </Button>
          </Link>
          <Button
            onClick={openAddModal}
            className="flex gap-2 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 transition-shadow shrink-0"
          >
            <Plus size={18} />
            Tambah
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {isFetching ? (
          <div className="p-20 flex flex-col items-center justify-center space-y-4">
            <Loader2 className="animate-spin text-blue-500" size={40} />
            <p className="text-slate-400 font-medium">Memuat data volunteer...</p>
          </div>
        ) : volunteers.length === 0 ? (
          <div className="p-20 flex flex-col items-center justify-center space-y-4 text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
              <Users size={32} />
            </div>
            <div>
              <p className="text-slate-800 font-semibold text-lg">Belum ada data</p>
              <p className="text-slate-400 max-w-xs">Mulai kelola database dengan menambahkan volunteer pertama Anda.</p>
            </div>
            <Button variant="outline" onClick={openAddModal}>
              Tambah Volunteer Sekarang
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-4 border-b border-slate-100 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] px-6 py-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  {filteredVolunteers.length} volunteer ditemukan
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Lihat status, peran, dan kehadiran workshop dalam satu tampilan yang lebih ringkas.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" size="sm">
                  Total {volunteers.length}
                </Badge>
                <Badge variant="success" size="sm">
                  Aktif {volunteers.filter(v => v.status === "ACTIVE").length}
                </Badge>
                <Badge variant="warning" size="sm">
                  Cuti {volunteers.filter(v => v.status === "ON_LEAVE").length}
                </Badge>
                <Badge variant="danger" size="sm">
                  Tidak Aktif {volunteers.filter(v => v.status === "INACTIVE").length}
                </Badge>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70">
                    <th className="pl-6 pr-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 w-20">No</th>
                    <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Volunteer</th>
                    <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Peran</th>
                    <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Status</th>
                    <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Kehadiran Workshop</th>
                    <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedVolunteers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center">
                        <div className="mx-auto max-w-md space-y-2">
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-300">
                            <Search size={18} />
                          </div>
                          <p className="text-sm font-semibold text-slate-700">Volunteer tidak ditemukan</p>
                          <p className="text-sm text-slate-400">
                            Tidak ada volunteer yang cocok dengan pencarian &quot;{searchQuery}&quot;.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedVolunteers.map((volunteer, index) => {
                      const globalIndex = (currentPage - 1) * itemsPerPage + index;
                      const statusConfig = getStatusConfig(volunteer.status);
                      const attendance = volunteer.attendance || 0;
                      return (
                        <tr key={volunteer.id} className="group transition-colors hover:bg-sky-50/40">
                          <td className="pl-6 pr-3 py-4 align-top">
                            <div className="text-sm font-semibold text-slate-400 tabular-nums">
                              {String(globalIndex + 1).padStart(2, "0")}
                            </div>
                          </td>
                          <td className="px-3 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-sky-100 bg-sky-50 text-sm font-bold text-sky-700">
                                {getVolunteerInitials(volunteer.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-800 truncate">{volunteer.name}</div>
                                <div className="mt-1 text-xs text-slate-400">
                                  Terdaftar {new Date(volunteer.created_at).toLocaleDateString("id-ID", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-4">
                            {volunteer.role ? (
                              <div className="inline-flex rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
                                {volunteer.role}
                              </div>
                            ) : (
                              <span className="text-sm italic text-slate-400">Belum diisi</span>
                            )}
                          </td>
                          <td className="px-3 py-4">
                            <Badge variant={statusConfig.variant} size="md" className="font-bold">
                              {statusConfig.label}
                            </Badge>
                          </td>
                          <td className="px-3 py-4">
                            <div className="min-w-[180px]">
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-lg font-black tabular-nums text-slate-800">
                                  {attendance}
                                </span>
                                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                  workshop
                                </span>
                              </div>
                              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${
                                    attendance >= 10
                                      ? "bg-emerald-500"
                                      : attendance >= 5
                                        ? "bg-blue-500"
                                        : "bg-amber-400"
                                  }`}
                                  style={{ width: `${Math.min(attendance * 10, 100)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right align-top">
                            <button
                              onClick={() => openDetailModal(volunteer)}
                              className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                            >
                              Detail
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {filteredVolunteers.length > 0 && (
              <div className="px-6 py-4 bg-slate-50/60 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <span className="text-sm text-slate-500">
                    Menampilkan <span className="font-semibold text-slate-700">{(currentPage - 1) * itemsPerPage + 1}</span> - <span className="font-semibold text-slate-700">{Math.min(currentPage * itemsPerPage, filteredVolunteers.length)}</span> dari <span className="font-semibold text-slate-700">{filteredVolunteers.length}</span> volunteer
                  </span>

                  <div className="flex items-center gap-2">
                    <label className="text-sm text-slate-500">Tampilkan:</label>
                    <select
                      className="text-sm border border-slate-200 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500/20"
                      value={itemsPerPage}
                      onChange={(e) => {
                        setItemsPerPage(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={100}>100</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="p-1 px-2 h-9"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => prev - 1)}
                  >
                    <ChevronLeft size={16} />
                  </Button>

                  <div className="flex items-center gap-1">
                    {[...Array(totalPages)].map((_, i) => {
                      const page = i + 1;
                      if (
                        page === 1 ||
                        page === totalPages ||
                        (page >= currentPage - 1 && page <= currentPage + 1)
                      ) {
                        return (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`w-9 h-9 rounded-lg text-sm font-medium transition-all ${currentPage === page
                                ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20'
                                : 'text-slate-600 hover:bg-slate-100'
                              }`}
                          >
                            {page}
                          </button>
                        );
                      } else if (
                        (page === 2 && currentPage > 3) ||
                        (page === totalPages - 1 && currentPage < totalPages - 2)
                      ) {
                        return <span key={page} className="px-1 text-slate-400">...</span>;
                      }
                      return null;
                    })}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="p-1 px-2 h-9"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => prev + 1)}
                  >
                    <ChevronRight size={16} />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={selectedVolunteer ? "Detail Volunteer" : "Tambah Volunteer Baru"}
        headerActions={selectedVolunteer && (
          <div className="flex gap-2">
            {!isEditMode ? (
              <>
                <Button
                  variant="outline"
                  className="h-9 py-0 px-4 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-50 border-rose-200"
                  onClick={handleDelete}
                >
                  <Trash2 size={14} className="mr-1" />
                  Hapus
                </Button>
                <Button
                  variant="outline"
                  className="h-9 py-0 px-4 text-xs"
                  onClick={() => setIsEditMode(true)}
                >
                  Edit
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  className="h-9 py-0 px-4 text-xs"
                  onClick={() => {
                    setIsEditMode(false);
                    if (selectedVolunteer) {
                      setFormData({
                        name: selectedVolunteer.name,
                        role: selectedVolunteer.role || "",
                        status: selectedVolunteer.status,
                        attendance: selectedVolunteer.attendance?.toString() || "0"
                      });
                    }
                  }}
                >
                  Batal
                </Button>
                <Button
                  className="h-9 py-0 px-4 text-xs"
                  onClick={() => {
                    const submitBtn = document.getElementById('submit-volunteer-btn');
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
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="field">
            <label className="text-sm font-semibold text-slate-700 mb-1 block">Nama Lengkap</label>
            <input
              name="name"
              type="text"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:!bg-slate-200 disabled:!border-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
              placeholder="Masukkan nama lengkap..."
              value={formData.name}
              onChange={handleChange}
              required
              disabled={!isEditMode}
            />
          </div>

          <div className="field">
            <label className="text-sm font-semibold text-slate-700 mb-1 block">Role / Jabatan</label>
            <input
              name="role"
              type="text"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:!bg-slate-200 disabled:!border-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
              placeholder="Contoh: Pengajar Matematika"
              value={formData.role}
              onChange={handleChange}
              disabled={!isEditMode}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="field">
              <label className="text-sm font-semibold text-slate-700 mb-1 block">Status</label>
              <select
                name="status"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all appearance-none bg-white disabled:!bg-slate-200 disabled:!border-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
                value={formData.status}
                onChange={handleChange}
                disabled={!isEditMode}
              >
                <option value="ACTIVE">Aktif</option>
                <option value="ON_LEAVE">Cuti</option>
                <option value="INACTIVE">Tidak Aktif</option>
              </select>
            </div>
            <div className="field">
              <label className="text-sm font-semibold text-slate-700 mb-1 block">Jumlah Kehadiran (Workshop)</label>
              <input
                name="attendance"
                type="number"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:!bg-slate-200 disabled:!border-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
                value={formData.attendance}
                onChange={handleChange}
                min="0"
                disabled={!isEditMode}
              />
            </div>
          </div>

          {!selectedVolunteer && (
            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseModal}
                disabled={isLoading}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isLoading} id="submit-volunteer-btn">
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="animate-spin" size={16} />
                    <span>Menyimpan...</span>
                  </div>
                ) : "Simpan Volunteer"}
              </Button>
            </div>
          )}
          {selectedVolunteer && (
            <button type="submit" id="submit-volunteer-btn" className="hidden" />
          )}
        </form>
      </Modal>

      {/* Alert Modal */}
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
          <p className="text-slate-600">{alertModal.message}</p>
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
