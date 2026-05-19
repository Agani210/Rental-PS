import { useState } from "react";
import { useLocation } from "wouter";
import { useMemberLogout, useGetMemberMe, useGetMemberTopupHistory } from "@workspace/api-client-react";
import { useGetMemberOwnSessionHistory } from "@workspace/api-client-react";
import { useGetMemberReferralInfo } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LogOut, Wallet, Gift, History, TrendingUp, Star, User, Phone,
  MonitorSmartphone, ArrowDownCircle, ArrowUpCircle, Share2, Copy, Check, Users,
} from "lucide-react";

const BONUS_MILESTONE = 50000;
const BONUS_PER_MILESTONE = 5000;
const REFERRAL_MILESTONE = 5;
const REFERRAL_BONUS = 10000;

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
  if (type === "referral_bonus") return "Bonus Referral";
  return type;
}

function paymentLabel(method: string | null) {
  if (method === "saldo") return "Saldo";
  if (method === "bonus_saldo") return "Saldo Bonus";
  if (method === "cash") return "Tunai";
  return method ?? "—";
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="ml-1 p-1.5 rounded-lg border border-white/10 text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      title="Salin kode referral"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

type MainTab = "overview" | "referral";
type HistoryTab = "spending" | "topup";

export default function MemberPortal() {
  const [, setLocation] = useLocation();
  const [mainTab, setMainTab] = useState<MainTab>("overview");
  const [historyTab, setHistoryTab] = useState<HistoryTab>("spending");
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

  const { data: topupData, isLoading: topupLoading } = useGetMemberTopupHistory(member?.id ?? 0, {
    query: { enabled: !!member?.id },
  });

  const { data: sessionData, isLoading: sessionLoading } = useGetMemberOwnSessionHistory(member?.id ?? 0, {
    query: { enabled: !!member?.id },
  });

  const { data: referralInfo, isLoading: referralLoading } = useGetMemberReferralInfo(member?.id ?? 0, {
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

  const progressToNextBonus = member ? (Number(member.totalTopUp) % BONUS_MILESTONE) : 0;
  const progressPercent = Math.round((progressToNextBonus / BONUS_MILESTONE) * 100);
  const remainingForBonus = BONUS_MILESTONE - progressToNextBonus;

  const totalSpending = sessionData?.data.reduce((sum, s) => sum + (s.amount ?? 0), 0) ?? 0;
  const saldoSessions = sessionData?.data.filter(s => s.paymentMethod === "saldo" || s.paymentMethod === "bonus_saldo") ?? [];
  const totalSaldoUsed = saldoSessions.reduce((sum, s) => sum + (s.amount ?? 0), 0);

  // Referral info
  const memberExt = member as typeof member & { referralCode?: string | null; referralCount?: number };
  const ownReferralCode = memberExt?.referralCode ?? referralInfo?.referralCode ?? null;
  const referralCount = memberExt?.referralCount ?? referralInfo?.referralCount ?? 0;
  const countToNext = referralInfo?.countToNextBonus ?? (REFERRAL_MILESTONE - (referralCount % REFERRAL_MILESTONE || REFERRAL_MILESTONE));
  const referralProgressPercent = Math.round(((REFERRAL_MILESTONE - (referralInfo?.countToNextBonus ?? REFERRAL_MILESTONE)) / REFERRAL_MILESTONE) * 100);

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
              <div className="space-y-3"><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-28" /></div>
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
              {isLoading ? <Skeleton className="h-8 w-32" /> : (
                <p className="text-2xl font-bold text-foreground">{formatRupiah(member?.balance ?? 0)}</p>
              )}
            </div>
            <div className="bg-card/80 backdrop-blur border border-primary/20 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Gift className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground font-medium">Saldo Bonus</span>
              </div>
              {isLoading ? <Skeleton className="h-8 w-32" /> : (
                <p className="text-2xl font-bold text-primary">{formatRupiah(member?.bonusBalance ?? 0)}</p>
              )}
            </div>
          </div>

          {/* Main Tabs */}
          <div className="flex gap-1 p-1 bg-white/5 rounded-xl">
            <button
              onClick={() => setMainTab("overview")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors ${
                mainTab === "overview" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              Ringkasan
            </button>
            <button
              onClick={() => setMainTab("referral")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-colors ${
                mainTab === "referral" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Share2 className="w-4 h-4" />
              Referral
              {referralCount > 0 && (
                <span className="bg-cyan-400/20 text-cyan-400 text-xs px-1.5 py-0.5 rounded-full border border-cyan-400/30">
                  {referralCount}
                </span>
              )}
            </button>
          </div>

          {/* ── OVERVIEW TAB ── */}
          {mainTab === "overview" && (
            <>
              {/* Spending Summary */}
              {!isLoading && member && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-card/80 backdrop-blur border border-red-500/20 rounded-2xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <ArrowDownCircle className="w-4 h-4 text-red-400" />
                      <span className="text-sm text-muted-foreground font-medium">Total Pengeluaran</span>
                    </div>
                    {sessionLoading ? <Skeleton className="h-8 w-28" /> : (
                      <p className="text-xl font-bold text-red-400">{formatRupiah(totalSpending)}</p>
                    )}
                  </div>
                  <div className="bg-card/80 backdrop-blur border border-cyan-500/20 rounded-2xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <Wallet className="w-4 h-4 text-cyan-400" />
                      <span className="text-sm text-muted-foreground font-medium">Saldo Terpakai</span>
                    </div>
                    {sessionLoading ? <Skeleton className="h-8 w-28" /> : (
                      <p className="text-xl font-bold text-cyan-400">{formatRupiah(totalSaldoUsed)}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Bonus Progress */}
              {!isLoading && member && (
                <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium text-foreground">Progress Bonus Top Up</span>
                  </div>
                  <div className="flex items-center justify-between mb-2 text-sm">
                    <span className="text-muted-foreground">
                      {formatRupiah(progressToNextBonus)} / {formatRupiah(BONUS_MILESTONE)}
                    </span>
                    <span className="text-primary font-bold">+{formatRupiah(BONUS_PER_MILESTONE)}</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-2.5">
                    <div className="bg-primary h-2.5 rounded-full transition-all" style={{ width: `${progressPercent}%` }} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Top up {formatRupiah(remainingForBonus)} lagi untuk dapat bonus {formatRupiah(BONUS_PER_MILESTONE)}
                  </p>
                </div>
              )}

              {/* Transaction History */}
              <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <History className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium text-foreground">Riwayat Transaksi</span>
                </div>
                <div className="flex gap-1 p-1 bg-white/5 rounded-lg mb-4">
                  <button
                    onClick={() => setHistoryTab("spending")}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                      historyTab === "spending" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ArrowDownCircle className="w-3.5 h-3.5" />
                    Pengeluaran
                  </button>
                  <button
                    onClick={() => setHistoryTab("topup")}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                      historyTab === "topup" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ArrowUpCircle className="w-3.5 h-3.5" />
                    Top Up & Bonus
                  </button>
                </div>

                {historyTab === "spending" && (
                  <>
                    {sessionLoading ? (
                      <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
                    ) : !sessionData?.data.length ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <MonitorSmartphone className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="text-sm">Belum ada riwayat pengeluaran</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sessionData.data.map(s => {
                          const isSaldo = s.paymentMethod === "saldo" || s.paymentMethod === "bonus_saldo";
                          return (
                            <div key={s.id} className="flex items-start justify-between py-3 border-b border-white/5 last:border-0 gap-3">
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                                  <MonitorSmartphone className="w-4 h-4 text-primary" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-foreground">{s.psUnitName}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {new Date(s.startTime).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                                  </p>
                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs text-muted-foreground">{s.durationMinutes ?? 0} menit</span>
                                    <span className={`text-xs px-1.5 py-0.5 rounded-full border ${isSaldo ? "text-cyan-400 border-cyan-400/30 bg-cyan-400/10" : "text-muted-foreground border-white/10"}`}>
                                      {paymentLabel(s.paymentMethod)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                {s.amount !== null && (
                                  <p className={`text-sm font-bold ${isSaldo ? "text-red-400" : "text-foreground"}`}>
                                    {isSaldo ? "-" : ""}{formatRupiah(s.amount)}
                                  </p>
                                )}
                                <p className={`text-xs mt-0.5 ${s.status === "completed" ? "text-green-400" : "text-yellow-400"}`}>
                                  {s.status === "completed" ? "Selesai" : s.status}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {historyTab === "topup" && (
                  <>
                    {topupLoading ? (
                      <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>
                    ) : !topupData?.data.length ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
                        <p className="text-sm">Belum ada riwayat top up</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {topupData.data.map(h => (
                          <div key={h.id} className="flex items-start justify-between py-3 border-b border-white/5 last:border-0 gap-3">
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                h.type === "referral_bonus"
                                  ? "bg-cyan-400/10 border border-cyan-400/20"
                                  : "bg-green-400/10 border border-green-400/20"
                              }`}>
                                {h.type === "referral_bonus" ? (
                                  <Share2 className="w-4 h-4 text-cyan-400" />
                                ) : (
                                  <ArrowUpCircle className="w-4 h-4 text-green-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground">{typeLabel(h.type)}</p>
                                <p className="text-xs text-muted-foreground">
                                  {new Date(h.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                                  {h.employeeName && ` · ${h.employeeName}`}
                                </p>
                                {h.note && <p className="text-xs text-muted-foreground italic">{h.note}</p>}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              {h.amount > 0 && <p className="text-sm font-bold text-green-400">+{formatRupiah(h.amount)}</p>}
                              {h.bonusAmount > 0 && (
                                <p className={`text-xs font-medium ${h.type === "referral_bonus" ? "text-cyan-400" : "text-primary"}`}>
                                  +{formatRupiah(h.bonusAmount)} bonus
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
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
                      <p className="font-bold text-red-400">{formatRupiah(member.totalSpent)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total Sesi</p>
                      <p className="font-bold text-foreground">{member.totalSessions}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Saldo Terpakai</p>
                      <p className="font-bold text-cyan-400">{formatRupiah(totalSaldoUsed)}</p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── REFERRAL TAB ── */}
          {mainTab === "referral" && (
            <>
              {/* Referral Code Card */}
              <div className="bg-card/80 backdrop-blur border border-cyan-500/30 rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Share2 className="w-4 h-4 text-cyan-400" />
                  <span className="text-sm font-semibold text-foreground">Kode Referral Kamu</span>
                </div>
                {isLoading || referralLoading ? (
                  <Skeleton className="h-14 w-full" />
                ) : ownReferralCode ? (
                  <>
                    <div className="flex items-center justify-between bg-cyan-400/10 border border-cyan-400/30 rounded-xl px-5 py-4">
                      <span className="text-3xl font-bold tracking-[0.35em] font-mono text-cyan-400">
                        {ownReferralCode}
                      </span>
                      <CopyButton text={ownReferralCode} />
                    </div>
                    <p className="text-xs text-muted-foreground mt-3">
                      Bagikan kode ini ke teman. Setiap kamu berhasil mereferral kelipatan {REFERRAL_MILESTONE} member yang diaktifkan, kamu dapat bonus saldo {formatRupiah(REFERRAL_BONUS)}.
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">Kode referral belum tersedia</p>
                )}
              </div>

              {/* Referral Progress */}
              {!referralLoading && referralInfo && (
                <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium text-foreground">Progress Referral</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-cyan-400">{referralInfo.referralCount}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Member Direferral</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-primary">{formatRupiah(referralInfo.totalBonusEarned)}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Total Bonus</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-foreground">{referralInfo.countToNextBonus}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Lagi ke Bonus</p>
                    </div>
                  </div>
                  <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                    <span>{REFERRAL_MILESTONE - referralInfo.countToNextBonus} / {REFERRAL_MILESTONE} referral aktif</span>
                    <span className="text-primary font-medium">+{formatRupiah(REFERRAL_BONUS)}</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-2.5">
                    <div
                      className="bg-cyan-400 h-2.5 rounded-full transition-all"
                      style={{ width: `${Math.max(referralProgressPercent, 0)}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Referral {referralInfo.countToNextBonus} member lagi untuk dapat bonus {formatRupiah(REFERRAL_BONUS)}
                  </p>
                </div>
              )}

              {/* Referred Members List */}
              {!referralLoading && referralInfo && (
                <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium text-foreground">Member yang Direferral</span>
                    <span className="ml-auto text-xs text-muted-foreground">{referralInfo.referredMembers.length} orang</span>
                  </div>
                  {!referralInfo.referredMembers.length ? (
                    <div className="text-center py-6 text-muted-foreground">
                      <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p className="text-sm">Belum ada yang mendaftar pakai kode referralmu</p>
                      <p className="text-xs mt-1">Bagikan kode referralmu ke teman!</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {referralInfo.referredMembers.map(rm => (
                        <div key={rm.id} className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                              <User className="w-4 h-4 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-foreground">{rm.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(rm.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                              </p>
                            </div>
                          </div>
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                            rm.isActive
                              ? "text-green-400 border-green-400/30 bg-green-400/10"
                              : "text-orange-400 border-orange-400/30 bg-orange-400/10"
                          }`}>
                            {rm.isActive ? "Aktif" : "Menunggu Aktivasi"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Referral Bonus History */}
              {!referralLoading && referralInfo && referralInfo.bonusHistory.length > 0 && (
                <div className="bg-card/80 backdrop-blur border border-card-border rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Gift className="w-4 h-4 text-cyan-400" />
                    <span className="text-sm font-medium text-foreground">Riwayat Bonus Referral</span>
                  </div>
                  <div className="space-y-2">
                    {referralInfo.bonusHistory.map(b => (
                      <div key={b.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {new Date(b.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                          </p>
                          {b.note && <p className="text-xs text-muted-foreground italic">{b.note}</p>}
                        </div>
                        <p className="text-sm font-bold text-cyan-400">+{formatRupiah(b.bonusAmount)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
