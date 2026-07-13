"use client";

import { useState, useEffect, useMemo } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Plus, Loader2, MapPin, ExternalLink, Search, ChevronLeft, ChevronRight, Users, CheckCircle2, XCircle } from "lucide-react";

interface LocationItem {
  id: string;
  name: string;
  maps_url: string | null;
  children_min: number | null;
  children_max: number | null;
  created_at: string;
}

export default function LocationPage() {
  const [items, setItems] = useState<LocationItem[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<LocationItem | null>(null);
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
    maps_url: "",
    children_min: "",
    children_max: ""
  });

  const fetchItems = async () => {
    setIsFetching(true);
    try {
      const response = await fetch("/api/location");
      if (response.ok) {
        const data = await response.json();
        setItems(data);
      }
    } catch (error) {
      console.error("Failed to fetch locations:", error);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const filteredItems = useMemo(() => {
    setCurrentPage(1); // Reset to first page on search
    if (!searchQuery) return items;
    return items.filter(item =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [items, searchQuery]);

  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);

  const defaultFormData = {
    name: "",
    maps_url: "",
    children_min: "",
    children_max: ""
  };

  const openAddModal = () => {
    setSelectedItem(null);
    setIsEditMode(true);
    setFormData(defaultFormData);
    setIsModalOpen(true);
  };

  const openDetailModal = (item: LocationItem) => {
    setSelectedItem(item);
    setIsEditMode(false);
    setFormData({
      name: item.name,
      maps_url: item.maps_url || "",
      children_min: item.children_min?.toString() || "",
      children_max: item.children_max?.toString() || ""
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedItem(null);
    setIsEditMode(false);
    setFormData(defaultFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const url = selectedItem ? `/api/location/${selectedItem.id}` : "/api/location";
      const method = selectedItem ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error("Gagal menyimpan data");

      // Success
      handleCloseModal();
      await fetchItems(); // Refresh the list
      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Lokasi berhasil disimpan!",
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">Lokasi</h2>
          <p className="text-slate-500">Kelola titik lokasi pengajaran dan kegiatan SciFun.</p>
        </div>
        <div className="flex w-full md:w-auto gap-3">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Cari lokasi..."
              className="w-full !pl-12 pr-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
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
            <p className="text-slate-400 font-medium">Memuat data lokasi...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-20 flex flex-col items-center justify-center space-y-4 text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
              <MapPin size={32} />
            </div>
            <div>
              <p className="text-slate-800 font-semibold text-lg">Belum ada data</p>
              <p className="text-slate-400 max-w-xs">Mulai kelola lokasi dengan menambahkan lokasi pertama Anda.</p>
            </div>
            <Button variant="outline" onClick={openAddModal}>
              Tambah Lokasi Sekarang
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100">
                    <th className="!pl-16 pr-4 py-4 text-sm font-medium text-slate-500 w-28">No</th>
                    <th className="px-6 py-4 text-sm font-medium text-slate-500">Nama Lokasi</th>
                    <th className="px-6 py-4 text-sm font-medium text-slate-500">Google Maps</th>
                    <th className="px-6 py-4 text-sm font-medium text-slate-500 text-center">Kapasitas Anak</th>
                    <th className="px-6 py-4 text-sm font-medium text-slate-500 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {paginatedItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                        Tidak ada lokasi yang cocok dengan pencarian "{searchQuery}"
                      </td>
                    </tr>
                  ) : (
                    paginatedItems.map((item, index) => {
                      const globalIndex = (currentPage - 1) * itemsPerPage + index;

                      return (
                        <tr key={item.id} className="group hover:bg-slate-50/80 transition-colors">
                          <td className="!pl-16 pr-4 py-4 text-sm text-slate-400 font-medium">
                            {globalIndex + 1}
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-800">{item.name}</div>
                          </td>
                          <td className="px-6 py-4">
                            {item.maps_url ? (
                              <a
                                href={item.maps_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-blue-500 hover:underline flex items-center gap-1.5"
                              >
                                <ExternalLink size={14} /> Buka Peta
                              </a>
                            ) : (
                              <span className="text-slate-400 text-sm italic">Tidak ada link</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-2 text-slate-700">
                              <Users size={14} className="text-slate-400" />
                              <span className="font-medium">
                                {item.children_min ?? 0} - {item.children_max ?? '∞'}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => openDetailModal(item)}
                              className="text-slate-400 hover:text-blue-600 transition-colors p-2 rounded-lg hover:bg-blue-50 font-medium text-sm"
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
            {filteredItems.length > 0 && (
              <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-4">
                  <span className="text-sm text-slate-500">
                    Menampilkan <span className="font-semibold text-slate-700">{(currentPage - 1) * itemsPerPage + 1}</span> - <span className="font-semibold text-slate-700">{Math.min(currentPage * itemsPerPage, filteredItems.length)}</span> dari <span className="font-semibold text-slate-700">{filteredItems.length}</span> lokasi
                  </span>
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
        title={selectedItem ? "Detail Lokasi" : "Tambah Lokasi Baru"}
        headerActions={selectedItem && (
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
                    if (selectedItem) {
                      setFormData({
                        name: selectedItem.name,
                        maps_url: selectedItem.maps_url || "",
                        children_min: selectedItem.children_min?.toString() || "",
                        children_max: selectedItem.children_max?.toString() || ""
                      });
                    }
                  }}
                >
                  Batal
                </Button>
                <Button
                  className="h-9 py-0 px-4 text-xs"
                  onClick={() => {
                    const submitBtn = document.getElementById('submit-location-btn');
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
            <label className="text-sm font-semibold text-slate-700 mb-1 block">Nama Lokasi</label>
            <input
              name="name"
              type="text"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:!bg-slate-200 disabled:!border-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
              placeholder="Contoh: Sanggar Belajar A"
              value={formData.name}
              onChange={handleChange}
              required
              disabled={!isEditMode}
            />
          </div>

          <div className="field">
            <label className="text-sm font-semibold text-slate-700 mb-1 block">Google Maps URL (Opsional)</label>
            <input
              name="maps_url"
              type="url"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:!bg-slate-200 disabled:!border-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
              placeholder="https://maps.app.goo.gl/..."
              value={formData.maps_url}
              onChange={handleChange}
              disabled={!isEditMode}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="field">
              <label className="text-sm font-semibold text-slate-700 mb-1 block">Minimal Anak</label>
              <input
                name="children_min"
                type="number"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:!bg-slate-200 disabled:!border-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
                value={formData.children_min}
                onChange={handleChange}
                min="0"
                disabled={!isEditMode}
              />
            </div>
            <div className="field">
              <label className="text-sm font-semibold text-slate-700 mb-1 block">Maksimal Anak</label>
              <input
                name="children_max"
                type="number"
                className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all disabled:!bg-slate-200 disabled:!border-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
                value={formData.children_max}
                onChange={handleChange}
                min="0"
                disabled={!isEditMode}
              />
            </div>
          </div>

          {!selectedItem && (
            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseModal}
                disabled={isLoading}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isLoading} id="submit-location-btn">
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="animate-spin" size={16} />
                    <span>Menyimpan...</span>
                  </div>
                ) : "Simpan Lokasi"}
              </Button>
            </div>
          )}
          {selectedItem && (
            <button type="submit" id="submit-location-btn" className="hidden" />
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
