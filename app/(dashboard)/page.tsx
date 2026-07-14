import prisma from "@/lib/db";
import Link from "next/link";
import {
  Calendar,
  BookOpen,
  Users,
  Package,
  Wallet,
  Bell,
  CheckSquare,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Info,
  Clock,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const now = new Date();

  // 1. Fetch current budget and weekly spend
  let currentBudget = await prisma.budget.findFirst({
    where: {
      start_date: { lte: now },
      end_date: { gte: now },
    },
    include: {
      budget_details: {
        include: {
          expenses: true,
        },
      },
    },
  });

  // Fallback to the latest budget in the database
  if (!currentBudget) {
    currentBudget = await prisma.budget.findFirst({
      orderBy: {
        end_date: "desc",
      },
      include: {
        budget_details: {
          include: {
            expenses: true,
          },
        },
      },
    });
  }

  const totalBudget = currentBudget ? currentBudget.total : 0;
  const totalSpend = currentBudget
    ? currentBudget.budget_details.reduce(
        (sum, detail) =>
          sum + detail.expenses.reduce((esum, exp) => esum + exp.total, 0),
        0
      )
    : 0;
  const budgetDelta = totalSpend - totalBudget;

  // 2. Fetch volunteers and check inactivity
  const volunteers = await prisma.volunteer.findMany({
    where: { deleted_at: null },
  });
  const activeVolunteersCount = volunteers.filter((v) => v.status === "ACTIVE").length;

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const inactiveVolunteersCount = volunteers.filter(
    (v) => v.status === "ACTIVE" && (!v.last_active || new Date(v.last_active) < thirtyDaysAgo)
  ).length;

  // 3. Fetch inventory and check low stock
  const inventories = await prisma.inventory.findMany({
    where: { deleted_at: null },
  });
  const totalStockUnits = inventories.reduce((sum, item) => sum + item.current_quantity, 0);
  const lowStockItems = inventories.filter(
    (item) => item.current_quantity <= (item.reminder_threshold ?? 0)
  );
  const restockCount = lowStockItems.length;

  // 4. Fetch activities
  const allActivities = await prisma.activity.findMany({
    where: { deleted_at: null },
    include: {
      location: true,
      material: true,
      activity_volunteer: {
        include: {
          volunteer: true,
        },
      },
    },
  });

  // Active activities
  const activeActivitiesCount = allActivities.filter(
    (act) => act.status === "SCHEDULED" || act.status === "IN_PROGRESS"
  ).length;

  // Upcoming activities (sorted by date)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const upcomingActivities = allActivities
    .filter((act) => new Date(act.date) >= startOfToday)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 5);

  // 5. Fetch tasks and calculate completion
  const tasks = await prisma.task.findMany({
    where: { deleted_at: null },
  });
  const tasksDone = tasks.filter((t) => t.status === "DONE").length;
  const tasksCompletion = tasks.length
    ? Math.round((tasksDone / tasks.length) * 100)
    : 0;

  const urgentTasks = tasks
    .filter((t) => t.status !== "DONE")
    .sort((a, b) => {
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
    })
    .slice(0, 5);

  // 6. Fetch reminders
  const reminders = await prisma.reminder.findMany({
    where: { deleted_at: null, status: { not: "DONE" } },
    orderBy: { due_date: "asc" },
    take: 4,
  });

  // 7. Find schedule material conflicts
  // A conflict exists when the same material is scheduled at the same location on the same day
  const conflictGroups: { [key: string]: typeof allActivities } = {};
  allActivities.forEach((act) => {
    if (act.status !== "CANCELLED") {
      const dateStr = new Date(act.date).toISOString().split("T")[0];
      const key = `${dateStr}_${act.location_id}_${act.material_id}`;
      if (!conflictGroups[key]) conflictGroups[key] = [];
      conflictGroups[key].push(act);
    }
  });

  const conflictsList: { material: string; location: string; date: Date }[] = [];
  Object.values(conflictGroups).forEach((group) => {
    if (group.length > 1) {
      conflictsList.push({
        material: group[0].material.name,
        location: group[0].location.name,
        date: new Date(group[0].date),
      });
    }
  });

  // 8. Compile operational alerts
  const alerts: { tone: "warn" | "bad"; title: string; detail: string }[] = [];

  // Add stock alerts
  lowStockItems.slice(0, 2).forEach((item) => {
    alerts.push({
      tone: "warn",
      title: `${item.name} butuh restock`,
      detail: `Stok tersisa ${item.current_quantity} unit (batas: ${item.reminder_threshold ?? 0}). Lokasi: ${item.location || "Utama"}.`,
    });
  });

  // Add inactive volunteer alerts
  volunteers
    .filter((v) => v.status === "ACTIVE" && (!v.last_active || new Date(v.last_active) < thirtyDaysAgo))
    .slice(0, 2)
    .forEach((v) => {
      const days = v.last_active
        ? Math.floor((now.getTime() - new Date(v.last_active).getTime()) / (24 * 60 * 60 * 1000))
        : null;
      alerts.push({
        tone: "bad",
        title: `${v.name} tidak aktif`,
        detail: `Tidak aktif selama ${days !== null ? `${days} hari` : "selamanya"}. Perlu follow-up kehadiran.`,
      });
    });

  // Add material conflict alerts
  conflictsList.slice(0, 2).forEach((c) => {
    const formattedDate = c.date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    alerts.push({
      tone: "warn",
      title: `Konflik Materi di ${c.location}`,
      detail: `Materi "${c.material}" dijadwalkan ganda pada tanggal ${formattedDate}.`,
    });
  });

  // Formatting helper
  const formatRupiah = (value: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatDate = (dateString: string | Date) => {
    return new Date(dateString).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="topbar-card">
        <div>
          <h2 className="page-title">Overview</h2>
          <p className="muted">Selamat datang di SciFun Foundation Management System.</p>
        </div>
        <div className="topbar-actions">
          <Link href="/kegiatan" className="btn primary flex items-center gap-1.5 text-sm">
            Buat Kegiatan
          </Link>
          <Link href="/budgeting" className="btn ghost flex items-center gap-1.5 text-sm bg-white">
            Catat Pengeluaran
          </Link>
        </div>
      </header>

      {/* Grid Content */}
      <div className="grid dashboard-grid">
        
        {/* Hero Banner */}
        <section className="card hero-banner span-12 rounded-3xl overflow-hidden shadow-premium">
          <div className="space-y-4">
            <span className="pill bg-white/10 text-white border border-white/20 text-xs font-semibold">
              Operational Pulse
            </span>
            <h3 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-tight">
              Pusat Kendali Operasional Yayasan SciFun
            </h3>
            <p className="text-white/80 max-w-xl text-sm leading-relaxed">
              Pantau jadwal pengajaran, manajemen volunteer, stok barang robotics, laporan keuangan, dan
              eksekusi task mingguan secara real-time dari satu dashboard terintegrasi.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/kegiatan" className="btn bg-white text-primary hover:bg-slate-50 transition px-5 py-2.5 rounded-xl font-bold text-sm shadow-sm">
                Buka Kalender
              </Link>
              <Link href="/budgeting" className="btn bg-primary-soft/10 text-white border border-white/20 hover:bg-white/10 transition px-5 py-2.5 rounded-xl font-bold text-sm">
                Tinjau Keuangan
              </Link>
            </div>
          </div>
          <div className="hero-stats grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 md:mt-0">
            <div className="hero-stat flex flex-col justify-between p-4 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-sm">
              <span className="text-xs text-white/70 font-semibold uppercase tracking-wider">Kegiatan Mendatang</span>
              <span className="text-3xl font-black mt-2">{upcomingActivities.length}</span>
            </div>
            <div className="hero-stat flex flex-col justify-between p-4 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-sm">
              <span className="text-xs text-white/70 font-semibold uppercase tracking-wider">Penyelesaian Task</span>
              <div>
                <span className="text-3xl font-black mt-2 block">{tasksCompletion}%</span>
                <div className="w-full bg-white/20 h-1.5 rounded-full mt-2 overflow-hidden">
                  <div className="bg-white h-full transition-all duration-500" style={{ width: `${tasksCompletion}%` }} />
                </div>
              </div>
            </div>
            <div className="hero-stat flex flex-col justify-between p-4 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-sm">
              <span className="text-xs text-white/70 font-semibold uppercase tracking-wider">Pengeluaran Minggu Ini</span>
              <span className="text-xl font-black mt-2 truncate" title={formatRupiah(totalSpend)}>
                {formatRupiah(totalSpend)}
              </span>
            </div>
          </div>
        </section>

        {/* Metric Cards */}
        <div className="card metric-card hover:translate-y-[-2px] transition-all duration-300">
          <p className="metric-label">Kegiatan Aktif</p>
          <p className="metric-value text-slate-800">{activeActivitiesCount}</p>
          <div className={`metric-trend text-xs font-semibold ${conflictsList.length > 0 ? "warn bg-warn-soft" : "good bg-good-soft"}`}>
            {conflictsList.length > 0 ? `${conflictsList.length} konflik jadwal` : "Semua jadwal aman"}
          </div>
        </div>

        <div className="card metric-card hover:translate-y-[-2px] transition-all duration-300">
          <p className="metric-label">Volunteer Aktif</p>
          <p className="metric-value text-slate-800">{activeVolunteersCount}</p>
          <div className={`metric-trend text-xs font-semibold ${inactiveVolunteersCount > 0 ? "warn bg-warn-soft" : "good bg-good-soft"}`}>
            {inactiveVolunteersCount > 0 ? `${inactiveVolunteersCount} butuh follow-up` : "Semua volunteer aktif"}
          </div>
        </div>

        <div className="card metric-card hover:translate-y-[-2px] transition-all duration-300">
          <p className="metric-label">Stok Unit Inventaris</p>
          <p className="metric-value text-slate-800">{totalStockUnits}</p>
          <div className={`metric-trend text-xs font-semibold ${restockCount > 0 ? "warn bg-warn-soft" : "good bg-good-soft"}`}>
            {restockCount > 0 ? `${restockCount} item di bawah batas` : "Ketersediaan aman"}
          </div>
        </div>

        <div className="card metric-card hover:translate-y-[-2px] transition-all duration-300">
          <p className="metric-label">Sisa Anggaran Mingguan</p>
          <p className={`metric-value ${budgetDelta > 0 ? "text-rose-600" : "text-emerald-600"}`}>
            {formatRupiah(Math.abs(budgetDelta))}
          </p>
          <div className={`metric-trend text-xs font-semibold ${budgetDelta > 0 ? "bad bg-bad-soft" : "good bg-good-soft"}`}>
            {budgetDelta > 0 ? "Melebihi anggaran" : "Anggaran tersedia"}
          </div>
        </div>

        {/* Quick Actions (span-7) */}
        <section className="card span-7">
          <div className="section-head mb-4">
            <div>
              <h3 className="section-title text-slate-800 font-bold">Menu Pintasan</h3>
              <p className="text-xs text-slate-400">Pintasan navigasi cepat ke form pengisian data operasional.</p>
            </div>
          </div>
          <div className="quick-grid grid grid-cols-2 md:grid-cols-3 gap-3">
            <Link href="/kegiatan" className="quick-action group flex flex-col p-4 rounded-2xl border border-slate-100 hover:border-blue-100 bg-white hover:bg-blue-50/10 hover:shadow-sm transition-all duration-200 text-left">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Calendar size={18} />
              </div>
              <h4 className="font-bold text-slate-700 text-xs mb-1">Jadwalkan Sesi</h4>
              <p className="text-[10px] text-slate-400 leading-tight">Buat kegiatan mengajar baru & cek konflik.</p>
            </Link>

            <Link href="/materi" className="quick-action group flex flex-col p-4 rounded-2xl border border-slate-100 hover:border-indigo-100 bg-white hover:bg-indigo-50/10 hover:shadow-sm transition-all duration-200 text-left">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <BookOpen size={18} />
              </div>
              <h4 className="font-bold text-slate-700 text-xs mb-1">Kelola Materi</h4>
              <p className="text-[10px] text-slate-400 leading-tight">Distribusi materi & cek riwayat di lokasi.</p>
            </Link>

            <Link href="/volunteers" className="quick-action group flex flex-col p-4 rounded-2xl border border-slate-100 hover:border-emerald-100 bg-white hover:bg-emerald-50/10 hover:shadow-sm transition-all duration-200 text-left">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Users size={18} />
              </div>
              <h4 className="font-bold text-slate-700 text-xs mb-1">Registrasi Relawan</h4>
              <p className="text-[10px] text-slate-400 leading-tight">Registrasi volunteer baru & set status cuti.</p>
            </Link>

            <Link href="/inventory" className="quick-action group flex flex-col p-4 rounded-2xl border border-slate-100 hover:border-amber-100 bg-white hover:bg-amber-50/10 hover:shadow-sm transition-all duration-200 text-left">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Package size={18} />
              </div>
              <h4 className="font-bold text-slate-700 text-xs mb-1">Stok & Logistik</h4>
              <p className="text-[10px] text-slate-400 leading-tight">Catat stok masuk/keluar sensor & robot.</p>
            </Link>

            <Link href="/budgeting" className="quick-action group flex flex-col p-4 rounded-2xl border border-slate-100 hover:border-teal-100 bg-white hover:bg-teal-50/10 hover:shadow-sm transition-all duration-200 text-left">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Wallet size={18} />
              </div>
              <h4 className="font-bold text-slate-700 text-xs mb-1">Realisasi Keuangan</h4>
              <p className="text-[10px] text-slate-400 leading-tight">Unggah bukti pengeluaran ke Google Drive.</p>
            </Link>

            <Link href="/reminders" className="quick-action group flex flex-col p-4 rounded-2xl border border-slate-100 hover:border-rose-100 bg-white hover:bg-rose-50/10 hover:shadow-sm transition-all duration-200 text-left">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Bell size={18} />
              </div>
              <h4 className="font-bold text-slate-700 text-xs mb-1">Pemberitahuan</h4>
              <p className="text-[10px] text-slate-400 leading-tight">Atur notifikasi pengingat & integrasi Telegram.</p>
            </Link>
          </div>
        </section>

        {/* Operational Alerts (span-5) */}
        <section className="card span-5 flex flex-col justify-between">
          <div className="section-head mb-4">
            <div>
              <h3 className="section-title text-slate-800 font-bold">Peringatan Operasional</h3>
              <p className="text-xs text-slate-400">Notifikasi otomatis berdasarkan kondisi database terkini.</p>
            </div>
          </div>
          <div className="alerts flex-1 space-y-3 overflow-y-auto max-h-[260px] pr-1">
            {alerts.length > 0 ? (
              alerts.map((alert, idx) => (
                <div key={idx} className="alert flex items-start gap-3 p-3 bg-slate-50 border border-slate-100 rounded-2xl text-left">
                  <div className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center ${alert.tone === 'bad' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'}`}>
                    <AlertTriangle size={16} />
                  </div>
                  <div>
                    <h5 className="font-bold text-slate-800 text-xs">{alert.title}</h5>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">{alert.detail}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="alert flex flex-col items-center justify-center text-center p-8 bg-emerald-50/20 border border-dashed border-emerald-100 rounded-2xl h-full">
                <CheckCircle2 size={32} className="text-emerald-500 mb-2" />
                <h5 className="font-bold text-emerald-800 text-sm">Sistem Kondusif</h5>
                <p className="text-xs text-emerald-600 mt-1 max-w-[200px]">Semua indikator operasional dalam keadaan normal.</p>
              </div>
            )}
          </div>
        </section>

        {/* Upcoming Schedule (span-8) */}
        <section className="card span-8">
          <div className="section-head mb-4 flex justify-between items-center">
            <div>
              <h3 className="section-title text-slate-800 font-bold">Jadwal Mengajar Terdekat</h3>
              <p className="text-xs text-slate-400">Jadwal kegiatan pengajaran yang diurutkan berdasarkan tanggal terdekat.</p>
            </div>
            <Link href="/kegiatan" className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
              Lihat Semua <ChevronRight size={14} />
            </Link>
          </div>
          <div className="table-wrap rounded-2xl border border-slate-100 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-4 py-3 text-xs font-bold text-slate-500">Kegiatan / Materi</th>
                  <th className="px-4 py-3 text-xs font-bold text-slate-500">Tanggal</th>
                  <th className="px-4 py-3 text-xs font-bold text-slate-500">Lokasi</th>
                  <th className="px-4 py-3 text-xs font-bold text-slate-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {upcomingActivities.length > 0 ? (
                  upcomingActivities.map((act) => (
                    <tr key={act.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-700 text-xs">{act.title}</div>
                        <div className="text-[10px] text-slate-400 font-medium mt-0.5">{act.material.name}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {formatDate(act.date)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 max-w-[140px] truncate" title={act.location.name}>
                        {act.location.name}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`pill text-[10px] font-bold py-1 px-2.5 rounded-full ${
                          act.status === "DONE" ? "good bg-good-soft" :
                          act.status === "SCHEDULED" ? "warn bg-warn-soft" :
                          act.status === "IN_PROGRESS" ? "primary bg-primary-soft" :
                          "bg-slate-100 text-slate-600"
                        }`}>
                          {act.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400 text-xs">
                      Tidak ada jadwal mengajar terdekat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Reminder Queue (span-4) */}
        <section className="card span-4 flex flex-col justify-between">
          <div className="section-head mb-4 flex justify-between items-center">
            <div>
              <h3 className="section-title text-slate-800 font-bold">Pengingat Operasional</h3>
              <p className="text-xs text-slate-400">Antrean notifikasi pengingat admin.</p>
            </div>
            <Link href="/reminders" className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-0.5">
              Kelola <ChevronRight size={14} />
            </Link>
          </div>
          <div className="list flex-1 space-y-3 overflow-y-auto max-h-[280px] pr-1">
            {reminders.length > 0 ? (
              reminders.map((rem) => (
                <div key={rem.id} className="list-item flex flex-col gap-2 p-3.5 bg-slate-50/50 hover:bg-slate-50 border border-slate-100 rounded-2xl text-left transition-colors">
                  <div className="flex justify-between items-start gap-2">
                    <h4 className="font-bold text-slate-800 text-xs leading-snug">{rem.title}</h4>
                    <span className={`pill text-[9px] font-semibold py-0.5 px-2 rounded-full shrink-0 ${rem.status === 'QUEUED' ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'}`}>
                      {rem.status}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">{rem.note || "Tidak ada detail catatan."}</p>
                  <div className="flex justify-between items-center pt-1 mt-1 border-t border-slate-100 text-[9px] text-slate-400 font-semibold uppercase tracking-wider">
                    <span className="flex items-center gap-1">
                      <Clock size={12} /> {rem.due_date ? formatDate(rem.due_date) : "N/A"}
                    </span>
                    <span>via {rem.channel || "Sistem"}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-8 bg-slate-50/20 border border-dashed border-slate-200 rounded-2xl h-full">
                <Info size={24} className="text-slate-400 mb-2" />
                <h5 className="font-bold text-slate-600 text-xs">Antrean Kosong</h5>
                <p className="text-[10px] text-slate-400 mt-1 max-w-[150px]">Tidak ada pengingat aktif hari ini.</p>
              </div>
            )}
          </div>
        </section>

      </div>
    </div>
  );
}
