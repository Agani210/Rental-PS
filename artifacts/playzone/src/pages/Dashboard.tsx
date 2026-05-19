import { useGetDashboardStats, getGetDashboardStatsQueryKey } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/format";
import { Users, MonitorSmartphone, TrendingUp, PlayCircle, CheckCircle, Wrench } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

function StatCard({ label, value, icon: Icon, color, sub }: {
  label: string; value: string | number; icon: React.ElementType; color: string; sub?: string;
}) {
  return (
    <div className="bg-card border border-card-border rounded-xl p-5" data-testid={`stat-${label}`}>
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm text-muted-foreground uppercase tracking-wider">{label}</p>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="text-3xl font-bold text-foreground">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading } = useGetDashboardStats({
    query: {
      queryKey: getGetDashboardStatsQueryKey(),
      refetchInterval: 30000,
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Ikhtisar operasional Spawn Arena</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Member"
          value={stats?.totalMembers ?? 0}
          icon={Users}
          color="bg-primary/10 text-primary"
        />
        <StatCard
          label="Sesi Aktif"
          value={stats?.activeSessionsCount ?? 0}
          icon={PlayCircle}
          color="bg-green-400/10 text-green-400"
        />
        <StatCard
          label="Pendapatan Hari Ini"
          value={formatRupiah(stats?.todayRevenue ?? 0)}
          icon={TrendingUp}
          color="bg-yellow-400/10 text-yellow-400"
          sub={`${stats?.todaySessions ?? 0} sesi`}
        />
        <StatCard
          label="Pendapatan Bulan Ini"
          value={formatRupiah(stats?.monthRevenue ?? 0)}
          icon={TrendingUp}
          color="bg-purple-400/10 text-purple-400"
        />
        <StatCard
          label="Total Unit PS"
          value={stats?.totalPsUnits ?? 0}
          icon={MonitorSmartphone}
          color="bg-blue-400/10 text-blue-400"
        />
        <StatCard
          label="Unit Tersedia"
          value={stats?.availableUnits ?? 0}
          icon={CheckCircle}
          color="bg-green-400/10 text-green-400"
        />
        <StatCard
          label="Unit Terpakai"
          value={stats?.occupiedUnits ?? 0}
          icon={PlayCircle}
          color="bg-red-400/10 text-red-400"
        />
        <StatCard
          label="Maintenance"
          value={(stats?.totalPsUnits ?? 0) - (stats?.availableUnits ?? 0) - (stats?.occupiedUnits ?? 0)}
          icon={Wrench}
          color="bg-yellow-400/10 text-yellow-400"
        />
      </div>

      {/* Recent Sessions */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-4">Sesi Terbaru</h2>
        <div className="bg-card border border-card-border rounded-xl overflow-hidden">
          {(stats?.recentSessions || []).length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">Belum ada sesi</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-card-border text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="text-left p-4">Unit PS</th>
                  <th className="text-left p-4">Pemain</th>
                  <th className="text-left p-4">Waktu</th>
                  <th className="text-left p-4">Status</th>
                  <th className="text-right p-4">Tagihan</th>
                </tr>
              </thead>
              <tbody>
                {(stats?.recentSessions || []).map(session => (
                  <tr key={session.id} className="border-b border-card-border last:border-0" data-testid={`session-row-${session.id}`}>
                    <td className="p-4">
                      <div className="font-medium text-foreground">{session.psUnitName}</div>
                      <div className="text-xs text-muted-foreground">{session.psType}</div>
                    </td>
                    <td className="p-4 text-foreground text-sm">{session.memberName || session.guestName || "Tamu"}</td>
                    <td className="p-4 text-muted-foreground text-sm">
                      {new Date(session.startTime).toLocaleString("id-ID")}
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        session.status === "active" ? "text-green-400 border-green-400/30 bg-green-400/10" :
                        session.status === "completed" ? "text-blue-400 border-blue-400/30 bg-blue-400/10" :
                        "text-red-400 border-red-400/30 bg-red-400/10"
                      }`}>
                        {session.status === "active" ? "Aktif" : session.status === "completed" ? "Selesai" : "Dibatalkan"}
                      </span>
                    </td>
                    <td className="p-4 text-right font-semibold text-foreground">
                      {session.amount ? formatRupiah(session.amount) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
