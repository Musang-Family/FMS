"use client";

import { useState, useEffect, useMemo } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Plus, Loader2, Search, UserCog, Trash2, Pencil } from "lucide-react";

interface User {
  id: string;
  username: string;
  email: string | null;
  name: string | null;
  role: "ADMIN" | "OFFICER" | "PENGURUS" | "TEACHER";
  created_at: string;
}

const emptyForm = {
  username: "",
  name: "",
  email: "",
  role: "OFFICER" as "ADMIN" | "OFFICER" | "PENGURUS" | "TEACHER",
  password: "",
};

export default function UserManagement({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const [users, setUsers] = useState<User[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [alert, setAlert] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: "success" | "error";
  }>({ isOpen: false, title: "", message: "", type: "success" });

  const fetchUsers = async () => {
    setIsFetching(true);
    try {
      const res = await fetch("/api/users");
      if (res.ok) setUsers(await res.json());
    } catch (e) {
      console.error("Failed to fetch users:", e);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => void fetchUsers());
  }, []);

  const filtered = useMemo(() => {
    if (!searchQuery) return users;
    const q = searchQuery.toLowerCase();
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        (u.name ?? "").toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q),
    );
  }, [users, searchQuery]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setForm({
      username: u.username,
      name: u.name ?? "",
      email: u.email ?? "",
      role: u.role,
      password: "",
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditing(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const url = editing ? `/api/users/${editing.id}` : "/api/users";
      const method = editing ? "PATCH" : "POST";
      const payload: Record<string, unknown> = {
        name: form.name,
        email: form.email,
        role: form.role,
      };
      if (!editing) payload.username = form.username;
      if (form.password) payload.password = form.password;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan data");

      closeModal();
      await fetchUsers();
      setAlert({
        isOpen: true,
        title: "Sukses",
        message: editing ? "User diperbarui!" : "User baru ditambahkan!",
        type: "success",
      });
    } catch (err) {
      setAlert({
        isOpen: true,
        title: "Error",
        message: err instanceof Error ? err.message : "Gagal menyimpan data",
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (u: User) => {
    if (!confirm(`Hapus user "${u.username}"?`)) return;
    try {
      const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus user");
      await fetchUsers();
      setAlert({
        isOpen: true,
        title: "Sukses",
        message: "User berhasil dihapus!",
        type: "success",
      });
    } catch (err) {
      setAlert({
        isOpen: true,
        title: "Error",
        message: err instanceof Error ? err.message : "Gagal menghapus user",
        type: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-800">
            User Management
          </h2>
          <p className="text-slate-500">
            Kelola akun pengguna dan hak akses (admin / officer).
          </p>
        </div>
        <div className="flex w-full md:w-auto gap-3">
          <div className="relative flex-1 md:w-64">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              size={18}
            />
            <input
              type="text"
              placeholder="Cari user..."
              className="w-full !pl-12 pr-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button
            onClick={openAdd}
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
            <p className="text-slate-400 font-medium">Memuat data user...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-20 flex flex-col items-center justify-center space-y-4 text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
              <UserCog size={32} />
            </div>
            <div>
              <p className="text-slate-800 font-semibold text-lg">
                Belum ada user
              </p>
              <p className="text-slate-400 max-w-xs">
                Tambahkan akun pengguna untuk memberi akses ke aplikasi.
              </p>
            </div>
            <Button variant="outline" onClick={openAdd}>
              Tambah User Sekarang
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70">
                  <th className="pl-6 pr-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 w-16">
                    No
                  </th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    User
                  </th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Email
                  </th>
                  <th className="px-3 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                    Role
                  </th>
                  <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((u, i) => (
                  <tr key={u.id} className="hover:bg-slate-50/50">
                    <td className="pl-6 pr-3 py-4 text-sm text-slate-400">
                      {i + 1}
                    </td>
                    <td className="px-3 py-4">
                      <div className="font-semibold text-slate-800">
                        {u.name || u.username}
                        {u.id === currentUserId && (
                          <span className="ml-2 text-xs text-slate-400">
                            (Anda)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">
                        @{u.username}
                      </div>
                    </td>
                    <td className="px-3 py-4 text-sm text-slate-600">
                      {u.email || "—"}
                    </td>
                    <td className="px-3 py-4">
                      <Badge
                        variant={
                          u.role === "ADMIN" ? "secondary" : 
                          u.role === "PENGURUS" ? "warning" : 
                          u.role === "TEACHER" ? "info" : 
                          "success"
                        }
                        size="sm"
                      >
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEdit(u)}
                          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition-colors"
                          title="Edit"
                        >
                          <Pencil size={16} />
                        </button>
                        {u.id !== currentUserId && (
                          <button
                            onClick={() => handleDelete(u)}
                            className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
                            title="Hapus"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editing ? "Edit User" : "Tambah User"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium">Username</label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
              disabled={!!editing}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Nama</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Email (opsional)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Role</label>
            <select
              value={form.role}
              onChange={(e) =>
                setForm({
                  ...form,
                  role: e.target.value as "ADMIN" | "OFFICER" | "PENGURUS" | "TEACHER",
                })
              }
              className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="OFFICER">Officer</option>
              <option value="ADMIN">Admin</option>
              <option value="PENGURUS">Pengurus</option>
              <option value="TEACHER">Teacher</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium">
              Password{" "}
              {editing && (
                <span className="text-xs text-slate-400">
                  (kosongkan jika tidak diubah)
                </span>
              )}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!editing}
              minLength={6}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={closeModal}>
              Batal
            </Button>
            <Button type="submit" disabled={isLoading} className="flex gap-2">
              {isLoading && <Loader2 size={18} className="animate-spin" />}
              {editing ? "Simpan" : "Tambah"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={alert.isOpen}
        onClose={() => setAlert({ ...alert, isOpen: false })}
        title={alert.title}
      >
        <p className="text-slate-600">{alert.message}</p>
        <div className="flex justify-end mt-4">
          <Button onClick={() => setAlert({ ...alert, isOpen: false })}>
            OK
          </Button>
        </div>
      </Modal>
    </div>
  );
}
