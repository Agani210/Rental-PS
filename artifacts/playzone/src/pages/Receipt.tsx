import { useRoute, useLocation } from "wouter";
import { useGetReceipt, getGetReceiptQueryKey } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer, ArrowLeft, CheckCircle } from "lucide-react";

export default function Receipt() {
  const [match, params] = useRoute("/sessions/:id/receipt");
  const [, setLocation] = useLocation();
  const id = match ? Number(params?.id) : null;

  const { data: receipt, isLoading } = useGetReceipt(id!, {
    query: { enabled: !!id, queryKey: getGetReceiptQueryKey(id!) },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Struk tidak ditemukan</p>
          <Button onClick={() => setLocation("/sessions")}>Kembali ke Sesi</Button>
        </div>
      </div>
    );
  }

  const duration = receipt.durationMinutes;
  const hours = Math.floor(duration / 60);
  const mins = duration % 60;
  const durationStr = hours > 0 ? `${hours} jam ${mins} menit` : `${mins} menit`;
  const paymentLabels: Record<string, string> = { cash: "Tunai", transfer: "Transfer Bank", card: "Kartu" };

  return (
    <div className="min-h-screen bg-background text-foreground p-6 flex flex-col items-center">
      {/* Screen-only controls */}
      <div className="print:hidden w-full max-w-md mb-6 flex items-center justify-between">
        <Button variant="ghost" onClick={() => setLocation("/sessions")} data-testid="button-back">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Kembali
        </Button>
        <Button onClick={() => window.print()} data-testid="button-print">
          <Printer className="w-4 h-4 mr-2" />
          Cetak Struk
        </Button>
      </div>

      {/* Receipt */}
      <div className="w-full max-w-md bg-card border border-card-border rounded-2xl overflow-hidden print:border-0 print:shadow-none" data-testid="receipt-container">
        {/* Header */}
        <div className="bg-primary/10 border-b border-card-border p-6 text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center">
              <span className="text-background font-bold text-sm">SA</span>
            </div>
            <h1 className="text-2xl font-bold text-primary tracking-widest uppercase">SPAWN ARENA</h1>
          </div>
          <p className="text-muted-foreground text-sm">Rental PlayStation Center</p>
          <div className="mt-3 flex items-center justify-center gap-2 text-green-400">
            <CheckCircle className="w-4 h-4" />
            <span className="text-sm font-medium">Pembayaran Berhasil</span>
          </div>
        </div>

        {/* Receipt number */}
        <div className="px-6 py-3 border-b border-card-border flex items-center justify-between">
          <span className="text-muted-foreground text-xs uppercase tracking-wider">No. Struk</span>
          <span className="font-mono font-bold text-foreground" data-testid="receipt-number">{receipt.receiptNumber}</span>
        </div>

        {/* Session Info */}
        <div className="p-6 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Unit PS</span>
            <span className="text-foreground font-medium">{receipt.psUnitName} ({receipt.psType})</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Pemain</span>
            <span className="text-foreground font-medium" data-testid="receipt-player">{receipt.memberName || receipt.guestName || "Tamu"}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Mulai</span>
            <span className="text-foreground">{new Date(receipt.startTime).toLocaleString("id-ID")}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Selesai</span>
            <span className="text-foreground">{new Date(receipt.endTime).toLocaleString("id-ID")}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Durasi</span>
            <span className="text-foreground font-medium" data-testid="receipt-duration">{durationStr}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Tarif</span>
            <span className="text-foreground">{formatRupiah(receipt.hourlyRate)}/jam</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Pembayaran</span>
            <span className="text-foreground">{paymentLabels[receipt.paymentMethod] || receipt.paymentMethod}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Dilayani oleh</span>
            <span className="text-foreground">{receipt.employeeName}</span>
          </div>
        </div>

        {/* Total */}
        <div className="mx-6 mb-6 bg-primary/10 border border-primary/30 rounded-xl p-4 flex items-center justify-between">
          <span className="font-bold text-foreground uppercase tracking-wider">Total</span>
          <span className="text-2xl font-bold text-primary" data-testid="receipt-total">{formatRupiah(receipt.amount)}</span>
        </div>

        {/* Footer */}
        <div className="border-t border-card-border p-4 text-center text-xs text-muted-foreground">
          <p>Terima kasih telah bermain di SPAWN ARENA!</p>
          <p className="mt-1">Simpan struk ini sebagai bukti pembayaran</p>
        </div>
      </div>

      <style>{`
        @media print {
          body { background: white; color: black; }
          .print\\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
}
