import { useGetPsAvailability, getGetPsAvailabilityQueryKey, useGetActiveSessions, getGetActiveSessionsQueryKey } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/format";
import { useState, useEffect } from "react";

function elapsed(startTime: string) {
  const now = new Date();
  const start = new Date(startTime);
  const diff = Math.floor((now.getTime() - start.getTime()) / 1000);
  const h = Math.floor(diff / 3600).toString().padStart(2, "0");
  const m = Math.floor((diff % 3600) / 60).toString().padStart(2, "0");
  const s = (diff % 60).toString().padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export default function PublicBoard() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const { data: availability } = useGetPsAvailability({
    query: {
      queryKey: getGetPsAvailabilityQueryKey(),
      refetchInterval: 5000,
    },
  });

  const { data: activeSessions } = useGetActiveSessions({
    query: {
      queryKey: getGetActiveSessionsQueryKey(),
      refetchInterval: 10000,
    },
  });

  const activeMap = new Map((activeSessions || []).map(s => [s.psUnitId, s]));

  return (
    <div className="min-h-screen bg-background text-foreground p-6" style={{ fontFamily: "monospace" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded bg-primary flex items-center justify-center">
            <span className="text-background font-bold text-lg">PZ</span>
          </div>
          <div>
            <h1 className="text-3xl font-bold text-primary tracking-widest uppercase">PlayZone</h1>
            <p className="text-muted-foreground text-sm tracking-wider">Rental PlayStation Center</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-primary font-mono text-2xl font-bold" data-testid="clock">
            {new Date().toLocaleTimeString("id-ID")}
          </div>
          <div className="text-muted-foreground text-sm">
            {new Date().toLocaleDateString("id-ID", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </div>
        </div>
      </div>

      {/* Availability Summary */}
      {availability && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-card border border-card-border rounded-lg p-4 text-center">
            <div className="text-4xl font-bold text-green-400" data-testid="available-count">{availability.available}</div>
            <div className="text-muted-foreground text-sm mt-1 uppercase tracking-wider">Tersedia</div>
          </div>
          <div className="bg-card border border-card-border rounded-lg p-4 text-center">
            <div className="text-4xl font-bold text-red-400" data-testid="occupied-count">{availability.occupied}</div>
            <div className="text-muted-foreground text-sm mt-1 uppercase tracking-wider">Terpakai</div>
          </div>
          <div className="bg-card border border-card-border rounded-lg p-4 text-center">
            <div className="text-4xl font-bold text-yellow-400" data-testid="maintenance-count">{availability.maintenance}</div>
            <div className="text-muted-foreground text-sm mt-1 uppercase tracking-wider">Maintenance</div>
          </div>
        </div>
      )}

      {/* PS Units Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-10">
        {(availability?.units || []).map(unit => {
          const session = activeMap.get(unit.id);
          const statusColor =
            unit.status === "available" ? "border-green-400 shadow-green-400/20" :
            unit.status === "occupied" ? "border-red-400 shadow-red-400/20" :
            "border-yellow-400 shadow-yellow-400/20";
          const statusBg =
            unit.status === "available" ? "bg-green-400/10" :
            unit.status === "occupied" ? "bg-red-400/10" :
            "bg-yellow-400/10";
          const statusText =
            unit.status === "available" ? "text-green-400" :
            unit.status === "occupied" ? "text-red-400" :
            "text-yellow-400";
          const statusLabel =
            unit.status === "available" ? "TERSEDIA" :
            unit.status === "occupied" ? "DIPAKAI" :
            "MAINTENANCE";

          return (
            <div
              key={unit.id}
              data-testid={`ps-unit-card-${unit.id}`}
              className={`bg-card border-2 rounded-xl p-4 shadow-lg transition-all ${statusColor} ${statusBg}`}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="font-bold text-foreground text-lg leading-tight">{unit.name}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{unit.psType}</div>
                </div>
                <span className={`text-xs font-bold px-2 py-1 rounded-full border ${statusText} border-current`}>
                  {statusLabel}
                </span>
              </div>

              <div className="text-sm text-muted-foreground mb-3">
                {formatRupiah(unit.hourlyRate)}/jam
              </div>

              {unit.status === "occupied" && session && (
                <div className="mt-3 pt-3 border-t border-card-border space-y-1">
                  <div className="text-xs text-muted-foreground">{session.memberName || session.guestName || "Tamu"}</div>
                  <div className="text-primary font-mono font-bold text-lg" data-testid={`timer-${unit.id}`}>
                    {elapsed(session.startTime)}
                  </div>
                  <div className="text-red-300 font-semibold text-sm">
                    {formatRupiah(session.currentAmount)}
                  </div>
                </div>
              )}

              {unit.status === "available" && (
                <div className="mt-3 pt-3 border-t border-card-border">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    <span className="text-green-400 text-xs font-medium">Siap digunakan</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Billing Table */}
      {(activeSessions || []).length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-foreground mb-4 uppercase tracking-wider">Billing Aktif</h2>
          <div className="bg-card border border-card-border rounded-xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-card-border text-muted-foreground text-xs uppercase tracking-wider">
                  <th className="text-left p-4">Unit</th>
                  <th className="text-left p-4">Pemain</th>
                  <th className="text-left p-4">Mulai</th>
                  <th className="text-right p-4">Durasi</th>
                  <th className="text-right p-4">Tagihan</th>
                </tr>
              </thead>
              <tbody>
                {(activeSessions || []).map(session => (
                  <tr key={session.id} className="border-b border-card-border last:border-0" data-testid={`billing-row-${session.id}`}>
                    <td className="p-4">
                      <div className="font-medium text-foreground">{session.psUnitName}</div>
                      <div className="text-xs text-muted-foreground">{session.psType}</div>
                    </td>
                    <td className="p-4 text-foreground">{session.memberName || session.guestName || "Tamu"}</td>
                    <td className="p-4 text-muted-foreground text-sm">
                      {new Date(session.startTime).toLocaleTimeString("id-ID")}
                    </td>
                    <td className="p-4 text-right">
                      <span className="font-mono text-primary font-bold" data-testid={`elapsed-${session.id}`}>
                        {elapsed(session.startTime)}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <span className="text-red-300 font-bold" data-testid={`amount-${session.id}`}>
                        {formatRupiah(session.currentAmount)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-8 text-center text-muted-foreground text-xs tracking-wider">
        Tampilan diperbarui otomatis setiap 5 detik
      </div>
    </div>
  );
}
