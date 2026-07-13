"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import SearchableSelect from "@/components/ui/SearchableSelect";
import Modal from "@/components/ui/Modal";
import { ArrowLeft, BookOpen, Package, Plus, Trash2, Loader2, CheckCircle2, XCircle } from "lucide-react";

interface MaterialNeedInput {
  inventory_id: string;
  quantity: number;
  type: "PER_PERSON" | "PER_GROUP";
}

interface InventoryItem {
  id: string;
  name: string;
  current_quantity: number;
  type: string;
}

export default function NewMaterialPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [volunteers, setVolunteers] = useState<{ id: string; name: string }[]>([]);
  const [inventories, setInventories] = useState<InventoryItem[]>([]);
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

  const [formData, setFormData] = useState<{
    name: string;
    type: string;
    status: string;
    material_link: string;
    volunteer_id: string;
    material_needs: MaterialNeedInput[];
  }>({
    name: "",
    type: "SCIENCE",
    status: "READY_TO_USE",
    material_link: "",
    volunteer_id: "",
    material_needs: []
  });

  const fetchVolunteers = async () => {
    try {
      const response = await fetch("/api/volunteers");
      if (response.ok) {
        const data = await response.json();
        setVolunteers(data);
      }
    } catch (error) {
      console.error("Failed to fetch volunteers:", error);
    }
  };

  const fetchInventories = async () => {
    try {
      const response = await fetch("/api/inventory");
      if (response.ok) {
        const data = await response.json();
        setInventories(data);
      }
    } catch (error) {
      console.error("Failed to fetch inventories:", error);
    }
  };

  useEffect(() => {
    fetchVolunteers();
    fetchInventories();
  }, []);

  const handleAddNeed = () => {
    setFormData(prev => ({
      ...prev,
      material_needs: [
        ...prev.material_needs,
        { inventory_id: "", quantity: 1, type: "PER_PERSON" }
      ]
    }));
  };

  const handleRemoveNeed = (index: number) => {
    setFormData(prev => ({
      ...prev,
      material_needs: prev.material_needs.filter((_, i) => i !== index)
    }));
  };

  const handleNeedChange = (index: number, field: keyof MaterialNeedInput, value: any) => {
    setFormData(prev => {
      const updated = [...prev.material_needs];
      updated[index] = {
        ...updated[index],
        [field]: value
      };
      return { ...prev, material_needs: updated };
    });
  };

  const inventoryOptions = useMemo(() => {
    return inventories.map(item => ({
      id: item.id,
      name: item.name
    }));
  }, [inventories]);

  const inventoryMap = useMemo(() => {
    return new Map(inventories.map(item => [item.id, item]));
  }, [inventories]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch("/api/materi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error("Gagal menambahkan materi baru");

      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Materi baru berhasil ditambahkan!",
        type: "success"
      });
    } catch (error: any) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error.message,
        type: "error"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAlertClose = () => {
    setAlertModal(prev => ({ ...prev, isOpen: false }));
    if (alertModal.type === "success") {
      router.push("/materi");
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
          <span className="cursor-pointer hover:text-slate-600 transition-colors" onClick={() => router.push("/materi")}>Katalog Materi</span>
          <span>/</span>
          <span className="text-slate-600">Tambah Baru</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/materi")}
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all text-slate-600 shrink-0 shadow-sm cursor-pointer"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-800">Tambah Materi Baru</h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Buat materi edukasi baru beserta kebutuhan alat dan bahannya.</p>
          </div>
        </div>
      </div>

      {/* Main Form Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Upper Section: Info Umum */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <BookOpen size={18} className="text-blue-500" />
            <h4 className="font-bold text-slate-700 text-sm">Informasi Umum</h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="field lg:col-span-2">
              <label className="text-xs font-bold text-slate-600 mb-1.5 block">Nama Materi</label>
              <input
                name="name"
                type="text"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm bg-slate-50/20"
                placeholder="Contoh: Pengenalan Robotika Dasar"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="field">
              <label className="text-xs font-bold text-slate-600 mb-1.5 block">Penanggung Jawab (Volunteer)</label>
              <select
                name="volunteer_id"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all appearance-none bg-white text-sm cursor-pointer"
                value={formData.volunteer_id}
                onChange={handleChange}
              >
                <option value="">Pilih Volunteer...</option>
                {volunteers.map(v => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="text-xs font-bold text-slate-600 mb-1.5 block">Tipe Materi</label>
              <select
                name="type"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all appearance-none bg-white text-sm cursor-pointer"
                value={formData.type}
                onChange={handleChange}
              >
                <option value="SCIENCE">Science</option>
                <option value="MATH">Math</option>
                <option value="ENGLISH">English</option>
                <option value="SELF_CARE">Self Care</option>
                <option value="OTHER">Lainnya</option>
              </select>
            </div>

            <div className="field">
              <label className="text-xs font-bold text-slate-600 mb-1.5 block">Status</label>
              <select
                name="status"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all appearance-none bg-white text-sm cursor-pointer"
                value={formData.status}
                onChange={handleChange}
              >
                <option value="READY_TO_USE">Siap Pakai</option>
                <option value="ON_PROGRESS">Dalam Proses</option>
              </select>
            </div>

            <div className="field">
              <label className="text-xs font-bold text-slate-600 mb-1.5 block">Link Materi (Google Drive/Lainnya)</label>
              <input
                name="material_link"
                type="url"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-sm bg-slate-50/20"
                placeholder="https://drive.google.com/..."
                value={formData.material_link}
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        {/* Lower Section: Kebutuhan Alat & Bahan (Full Width) */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <label className="text-sm font-bold text-slate-700 flex items-center gap-1.5">
                <Package size={18} className="text-blue-500" /> Kebutuhan Alat & Bahan
              </label>
              <p className="text-xs text-slate-500">
                Tambahkan perlengkapan yang dibutuhkan untuk menjalankan materi ini. Pilih item, tentukan jumlah, lalu set kebutuhan per anak atau per kelompok.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <div className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-500">
                {formData.material_needs.length} item
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddNeed}
                className="flex items-center gap-1 py-1.5 px-3 text-xs rounded-lg border-slate-200 text-blue-600 hover:bg-blue-50 hover:border-blue-100 shrink-0"
              >
                <Plus size={14} /> Tambah Item
              </Button>
            </div>
          </div>

          {formData.material_needs.length === 0 ? (
            <div className="text-center p-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <p className="text-xs text-slate-400 font-semibold">Belum ada alat/bahan yang ditambahkan.</p>
              <button
                type="button"
                onClick={handleAddNeed}
                className="mt-1.5 text-xs font-bold text-blue-500 hover:text-blue-600 cursor-pointer"
              >
                Tambah sekarang
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="hidden rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 lg:grid lg:grid-cols-[minmax(0,1.5fr)_140px_180px_56px] lg:items-center lg:gap-3">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Alat / Bahan</div>
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Jumlah</div>
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Tipe Kebutuhan</div>
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 text-center">Hapus</div>
              </div>

              <div className="space-y-3 pr-1">
                {formData.material_needs.map((need, index) => {
                  const selectedInventory = inventoryMap.get(need.inventory_id);

                  return (
                    <div
                      key={index}
                      className="relative rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-slate-50/50 to-blue-50/40 p-4 shadow-sm"
                    >
                      <div className="mb-3 flex items-center justify-between gap-3 lg:hidden">
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 min-w-7 items-center justify-center rounded-full bg-blue-100 px-2 text-[11px] font-bold text-blue-700">
                            {index + 1}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-700">Item {index + 1}</p>
                            <p className="text-[11px] text-slate-500">Atur alat atau bahan yang dibutuhkan</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveNeed(index)}
                          className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                          aria-label={`Hapus item ${index + 1}`}
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>

                      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_140px_180px_56px] lg:items-start">
                        <div className="space-y-2">
                          <div className="hidden lg:flex lg:items-center lg:gap-2">
                            <div className="flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-100 px-2 text-[10px] font-bold text-blue-700">
                              {index + 1}
                            </div>
                            <span className="text-xs font-semibold text-slate-500">Item {index + 1}</span>
                          </div>
                          <div>
                            <label className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 block mb-1.5 lg:sr-only">Pilih Alat/Bahan</label>
                            <SearchableSelect
                              options={inventoryOptions}
                              value={need.inventory_id}
                              onChange={(val) => handleNeedChange(index, "inventory_id", val)}
                              placeholder="Pilih alat atau bahan..."
                              searchPlaceholder="Cari stok..."
                              emptyMessage="Item tidak ditemukan"
                            />
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-[11px] text-slate-500">
                            {selectedInventory ? (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span className="font-semibold text-slate-700">{selectedInventory.name}</span>
                                <span>Stok tersedia: <span className="font-bold text-slate-700">{selectedInventory.current_quantity}</span></span>
                                <span>Kategori: <span className="font-semibold text-slate-600">{selectedInventory.type}</span></span>
                              </div>
                            ) : (
                              <span>Pilih item inventaris untuk melihat stok dan kategorinya.</span>
                            )}
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 block mb-1.5">Jumlah</label>
                          <input
                            type="number"
                            min="1"
                            placeholder="0"
                            value={need.quantity || ""}
                            onChange={(e) => handleNeedChange(index, "quantity", parseInt(e.target.value) || 0)}
                            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm bg-white"
                            required
                          />
                          <p className="mt-1.5 text-[11px] text-slate-400">Masukkan angka kebutuhan.</p>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 block mb-1.5">Tipe Kebutuhan</label>
                          <select
                            value={need.type}
                            onChange={(e) => handleNeedChange(index, "type", e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm bg-white cursor-pointer"
                          >
                            <option value="PER_PERSON">Per Anak</option>
                            <option value="PER_GROUP">Per Kelompok</option>
                          </select>
                          <p className="mt-1.5 text-[11px] text-slate-400">
                            {need.type === "PER_PERSON" ? "Jumlah dihitung untuk setiap anak." : "Jumlah dipakai bersama per kelompok."}
                          </p>
                        </div>
                        <div className="hidden lg:flex lg:justify-center lg:pt-7">
                          <button
                            type="button"
                            onClick={() => handleRemoveNeed(index)}
                            className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                            aria-label={`Hapus item ${index + 1}`}
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-[11px] text-blue-900">
                Gunakan <span className="font-bold">Per Anak</span> untuk kebutuhan individual, dan <span className="font-bold">Per Kelompok</span> untuk alat yang dipakai bersama.
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/materi")}
            disabled={isLoading}
          >
            Batal
          </Button>
          <Button type="submit" disabled={isLoading} className="shadow-lg shadow-blue-500/10 hover:shadow-blue-500/20 transition-all">
            {isLoading ? (
              <div className="flex items-center gap-2">
                <Loader2 className="animate-spin" size={16} />
                <span>Menyimpan...</span>
              </div>
            ) : "Simpan Materi"}
          </Button>
        </div>
      </form>

      {/* Alert Modal */}
      <Modal
        isOpen={alertModal.isOpen}
        onClose={handleAlertClose}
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
          <p className="text-slate-600 text-sm">{alertModal.message}</p>
          <div className="pt-4">
            <Button
              className="w-full"
              onClick={handleAlertClose}
            >
              OK
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
