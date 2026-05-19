import { useLocation } from "wouter";
import { useMemberLogout, useGetMemberMe, useGetMemberTopupHistory } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { LogOut, Wallet, Gift, History, TrendingUp, Star, User, Phone } from "lucide-react";

const BONUS_MILESTONE = 50000;
const BONUS_PER_MILESTONE = 5000;

function MembershipBadge({ type }: { type: string }) {
  const map: Record<string, { label: string; className: string }> = {
    regular: { label: "Regular", className: "bg-zinc-700 text-zinc-200" },
    premium: { label: "Premium", className: "bg-blue-700 text-blue-100" },
    vip: { label: "VIP", className: "bg-yellow-600 text-yellow-100" },
  };
  const m = map[type] ?? map.regular;
  return <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${m.className}`}>{m.label}</span>;
}

function typeLabel(type: string) {
  if (type === "topup") return "Top Up Saldo";
  if (type === "manual_bonus") return "Bonus Manual";
  return type;
}

export default function MemberPortal() {
  const [, setLocation] = useLocation();
  const hasToken = Boolean(localStorage.getItem("member_token"));

  const { data: member, isLoading } = useGetMemberMe({
    query: {
      enabled: hasToken,
      retry: false,
      onError: () => {
        localStorage.removeItem("member_token");
        setLocation("/member-login");
      },
    },
  });

  const { data: historyData, isLoading: historyLoading } = useGetMemberTopupHistory(member?.id ?? 0, {
    query: { enabled: !!member?.id },
  });

  const logoutMutation = useMemberLogout({
    mutation: {
      onSuccess: () => {
        localStorage.removeItem("member_token");
        setLocation("/member-login");
      },
    },
  });

  const bgStyle = {
    backgroundImage: "url('/spawn-arena-bg.png')",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    backgroundAttachment: "fixed",
  };

  if (!hasToken) {
    setLocation("/member-login");
    return null;
  }

  const progressToNextBonus = member
    ? (Number(member.totalTopUp) % BONUS_MILESTONE)
    : 0;
  const progressPercent = Math.round((progressToNextBonus / BONUS_MILESTONE) * 100);
  const remainingForBonus = BONUS_MILESTONE - progressToNextBonus;

  return (
    <div className="min-h-screen relative" style={bgStyle}>
      <div className="absolute inset-0 bg-black/80" />
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-primary flex items-center justify-center">
              <span className="text-background font-bold text-sm">SA</span>
            </div>
            <div>
              <h1 className="text-lg font-bold text-primary tracking-widest uppercase leading-none">SPAWN ARENA</h1>
              <p className="text-muted-foreground text-xs">Portal Member</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
            className="border-white/20 text-muted-foreground hover:text-foreground"
          >
            <LogOut className="w-4 h-4 mr-1" />
            Keluar
          </Button>
        </div>

        <div className="flex-1 p-4 md:p-8 max-w-2xl mx-auto w-full space-y-5">
          {/* Member Card */}
          <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-6">
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-28" />
              </div>
            ) : member ? (
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center">
                    <User className="w-7 h-7 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground">{member.name}</h2>
                    <div className="flex items-center gap-2 mt-1">
                      <Phone className="w-3 h-3 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">{member.phone}</span>
                    </div>
                    <div className="mt-2">
                      <MembershipBadge type={member.membershipType} />
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Total Sesi</p>
                  <p className="text-2xl font-bold text-primary">{member.totalSessions}</p>
                </div>
              </div>
            ) : null}
          </div>

          {/* Balance Cards */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Wallet className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground font-medium">Saldo</span>
              </div>
              {isLoading ? (
                <Skeleton className="h-8 w-32" />
              ) : (
                <p className="text-2xl font-bold text-foreground">{formatRupiah(member?.balance ?? 0)}</p>
              )}
            </div>

            <div className="bg-card/80 backdrop-blur border border-primary/20 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Gift className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground font-medium">Saldo Bonus</span>
              </div>
              {isLoading ? (
                <Skeleton className="h-8 w-32" />
              ) : (
                <p className="text-2xl font-bold text-primary">{formatRupiah(member?.bonusBalance ?? 0)}</p>
              )}
            </div>
          </div>

          {/* Bonus Progress */}
          {!isLoading && member && (
            <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-foreground">Progress Bonus</span>
              </div>
              <div className="flex items-center justify-between mb-2 text-sm">
                <span className="text-muted-foreground">
                  {formatRupiah(progressToNextBonus)} / {formatRupiah(BONUS_MILESTONE)}
                </span>
                <span className="text-primary font-bold">+{formatRupiah(BONUS_PER_MILESTONE)}</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-2.5">
                <div
                  className="bg-primary h-2.5 rounded-full transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {progressPercent === 0 && progressToNextBonus === 0 && Number(member.totalTopUp) > 0
                  ? `Selamat! Kamu baru mendapat bonus. Lanjutkan top up untuk bonus berikutnya.`
                  : `Top up ${formatRupiah(remainingForBonus)} lagi untuk dapat bonus ${formatRupiah(BONUS_PER_MILESTONE)}`}
              </p>
            </div>
          )}

          {/* Top-up History */}
          <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <History className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-foreground">Riwayat Saldo</span>
            </div>

            {historyLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : !historyData?.data.length ? (
              <div className="text-center py-8 text-muted-foreground">
                <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Belum ada riwayat transaksi</p>
              </div>
            ) : (
              <div className="space-y-2">
                {historyData.data.map((h) => (
                  <div key={h.id} className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-foreground">{typeLabel(h.type)}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(h.createdAt).toLocaleDateString("id-ID", {
                          day: "numeric", month: "short", year: "numeric",
                          hour: "2-digit", minute: "2-digit",
                        })}
                        {h.employeeName && ` · ${h.employeeName}`}
                      </p>
                      {h.note && <p className="text-xs text-muted-foreground italic">{h.note}</p>}
                    </div>
                    <div className="text-right">
                      {h.amount > 0 && (
                        <p className="text-sm font-bold text-green-400">+{formatRupiah(h.amount)}</p>
                      )}
                      {h.bonusAmount > 0 && (
                        <p className="text-xs font-medium text-primary">+{formatRupiah(h.bonusAmount)} bonus</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stats */}
          {!isLoading && member && (
            <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Star className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-foreground">Statistik</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Total Top Up</p>
                  <p className="font-bold text-foreground">{formatRupiah(member.totalTopUp)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Pengeluaran</p>
                  <p className="font-bold text-foreground">{formatRupiah(member.totalSpent)}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
