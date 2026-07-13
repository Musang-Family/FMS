"use client";
 
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Plus, Loader2, Search, BookOpen, ExternalLink, Trash2, Edit2, CheckCircle2, XCircle, Users, Package } from "lucide-react";

interface Material {
  id: string;
  name: string;
  type: "SCIENCE" | "MATH" | "ENGLISH" | "SELF_CARE" | "OTHER";
  status: "READY_TO_USE" | "ON_PROGRESS";
  material_link: string | null;
  created_at: string;
  material_volunteer?: {
    volunteer_id: string;
    volunteer: {
      id: string;
      name: string;
    }
  }[];
  material_needs?: {
    id: string;
    inventory_id: string;
    quantity: number;
    type: string;
    inventory: {
      id: string;
      name: string;
      current_quantity: number;
      type: string;
    }
  }[];
}

export default function MateriPage() {
  const router = useRouter();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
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

  const fetchMaterials = async () => {
    setIsFetching(true);
    try {
      const response = await fetch("/api/materi");
      if (response.ok) {
        const data = await response.json();
        setMaterials(data);
      }
    } catch (error) {
      console.error("Failed to fetch materials:", error);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchMaterials();
  }, []);

  const filteredMaterials = useMemo(() => {
    if (!searchQuery) return materials;
    return materials.filter(m =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.type.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [materials, searchQuery]);

  const handleDelete = async (material: Material) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus materi "${material.name}"?`)) return;

    try {
      const response = await fetch(`/api/materi/${material.id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Gagal menghapus materi");

      await fetchMaterials();
      setAlertModal({
        isOpen: true,
        title: "Sukses",
        message: "Materi berhasil dihapus!",
        type: "success"
      });
    } catch (error: any) {
      setAlertModal({
        isOpen: true,
        title: "Error",
        message: error.message,
        type: "error"
      });
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'SCIENCE': return 'primary';
      case 'MATH': return 'success';
      case 'ENGLISH': return 'info';
      case 'SELF_CARE': return 'warning';
      default: return 'secondary';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">Katalog Materi</h2>
          <p className="text-slate-500">Katalog modul pembelajaran dan materi edukasi SciFun.</p>
        </div>
        <div className="flex w-full md:w-auto gap-3">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Cari materi..."
              className="w-full !pl-12 pr-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button
            onClick={() => router.push("/materi/new")}
            className="flex gap-2 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 transition-shadow shrink-0"
          >
            <Plus size={18} />
            Tambah
          </Button>
        </div>
      </div>

      {isFetching ? (
        <div className="p-20 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="animate-spin text-blue-500" size={40} />
          <p className="text-slate-400 font-medium">Memuat katalog materi...</p>
        </div>
      ) : filteredMaterials.length === 0 ? (
        <div className="p-20 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center space-y-4 text-center">
          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
            <BookOpen size={32} />
          </div>
          <div>
            <p className="text-slate-800 font-semibold text-lg">Belum ada materi</p>
            <p className="text-slate-400 max-w-xs">Mulai isi katalog dengan menambahkan materi pembelajaran pertama Anda.</p>
          </div>
          <Button variant="outline" onClick={() => router.push("/materi/new")}>
            Tambah Materi Sekarang
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMaterials.map((material) => (
            <div 
              key={material.id} 
              className="group bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all p-6 relative flex flex-col justify-between"
            >
              <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => router.push(`/materi/${material.id}`)}
                  className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Edit2 size={16} />
                </button>
                <button 
                  onClick={() => handleDelete(material)}
                  className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div>
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-xl bg-slate-50 text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-500 transition-colors`}>
                    <BookOpen size={24} />
                  </div>
                </div>
                
                <h3 className="text-lg font-bold text-slate-800 mb-2 group-hover:text-blue-600 transition-colors">
                  {material.name}
                </h3>
                
                <div className="flex flex-wrap gap-2 mb-4">
                  <Badge variant={getTypeColor(material.type)} size="sm">
                    {material.type.replace("_", " ")}
                  </Badge>
                  <Badge variant={material.status === 'READY_TO_USE' ? 'success' : 'warning'} size="sm">
                    {material.status === 'READY_TO_USE' ? 'Siap Pakai' : 'Sedang Dibuat'}
                  </Badge>
                </div>

                {material.material_volunteer?.[0]?.volunteer && (
                  <div className="text-sm text-slate-600 flex items-center gap-1.5 mb-2">
                    <Users size={14} className="text-slate-400" />
                    <span className="font-medium">PIC: {material.material_volunteer[0].volunteer.name}</span>
                  </div>
                )}

                {material.material_needs && material.material_needs.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <span className="text-xs font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
                      <Package size={12} className="text-slate-400" /> Kebutuhan Alat & Bahan:
                    </span>
                    <ul className="space-y-1.5">
                      {material.material_needs.map((need) => (
                        <li key={need.id} className="text-xs text-slate-600 flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1 rounded-lg">
                          <span className="truncate font-medium text-slate-700">{need.inventory?.name || "Alat/Bahan"}</span>
                          <span className="text-slate-400 shrink-0 font-medium bg-white px-1.5 py-0.5 rounded border border-slate-100 text-[10px]">
                            {need.quantity}x {need.type === 'PER_PERSON' ? 'Per Anak' : 'Per Klp'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-50 mt-4 flex items-center justify-between">
                {material.material_link ? (
                  <a 
                    href={material.material_link} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-blue-500 hover:text-blue-600 flex items-center gap-1.5"
                  >
                    <ExternalLink size={14} />
                    Lihat Materi
                  </a>
                ) : (
                  <span className="text-sm text-slate-400 italic">Link belum tersedia</span>
                )}
                <span className="text-[10px] text-slate-300 font-medium uppercase tracking-wider">
                  {new Date(material.created_at).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}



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
