import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Printer, Wallet } from 'lucide-react';
import { AppState } from '../state/useAppState';
import { MonthlyPaymentRecord, PaymentMethod, PaymentStatus } from '../types';
import { calculateRangeSummary, formatDateKey, formatTurkishDateKey, getSessionsForDate, isCanceledOrRescheduled, MAX_RAPORLU_HOURS_PER_MONTH } from '../utils/dateUtils';
import { MONTH_NAMES_TR, DAY_NAMES_TR } from '../data/initialData';
import { Button, Card, Empty, Field, IconButton, Pill, SectionTitle, Segmented, Sheet, inputClass } from '../ui/kit';
import { STATUS_META, TYPE_META, displayStatus, formatMoney, sessionTypeOf, Tone } from '../ui/meta';

interface Props {
  app: AppState;
  requireLogin: (reason: string) => void;
}

const PAY_META: Record<PaymentStatus, { label: string; tone: Tone }> = {
  odendi: { label: 'Ödendi', tone: 'primary' },
  kismi: { label: 'Kısmi ödendi', tone: 'sun' },
  bekliyor: { label: 'Ödenmedi', tone: 'peach' },
};

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'eft', label: 'Havale / EFT' },
  { value: 'elden', label: 'Elden' },
  { value: 'kredi_karti', label: 'Kredi kartı' },
  { value: 'diger', label: 'Diğer' },
];

const monthRange = (y: number, m: number) => [formatDateKey(new Date(y, m, 1)), formatDateKey(new Date(y, m + 1, 0))] as const;

export const PaymentsScreen: React.FC<Props> = ({ app, requireLogin }) => {
  const today = new Date();
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [editing, setEditing] = useState(false);
  const monthKey = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}`;
  const [start, end] = monthRange(ym.y, ym.m);
  const summary = useMemo(() => calculateRangeSummary(start, end, app.config, app.overrides, app.payments), [start, end, app.config, app.overrides, app.payments]);

  const history = useMemo(() => {
    const list: { key: string; label: string; total: number; rec?: MonthlyPaymentRecord; pending: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const [s, e] = monthRange(d.getFullYear(), d.getMonth());
      const sum = calculateRangeSummary(s, e, app.config, app.overrides, app.payments);
      const key = s.slice(0, 7);
      if (sum.totalFee === 0 && !app.payments[key]) continue;
      list.push({ key, label: `${MONTH_NAMES_TR[d.getMonth()]} ${d.getFullYear()}`, total: sum.totalFee, rec: app.payments[key], pending: sum.pendingTotalFee });
    }
    return list;
  }, [app.config, app.overrides, app.payments]);

  const shift = (d: number) => setYm(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }));

  if (!app.authenticated) {
    return (
      <div className="anim-screen">
        <div className="px-1 pt-2 pb-4">
          <p className="text-sm font-bold text-muted">Ücret ve ödemeler</p>
          <h1 className="text-[28px] leading-tight font-black">Ödemeler</h1>
        </div>
        <Card>
          <Empty
            emoji="🔒"
            title="Bu bölüm velilere özel"
            text="Ödeme bilgilerini görmek için giriş yapın."
            action={
              <Button icon={<Lock className="w-4 h-4" />} onClick={() => requireLogin('Ödemeleri görmek için giriş yapın.')}>
                Giriş yap
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const rec = summary.monthlyPaymentRecord;
  const payStatus: PaymentStatus = rec?.status || (summary.totalFee === 0 ? 'odendi' : 'bekliyor');
  const pm = PAY_META[payStatus];

  return (
    <div className="anim-screen">
      <div className="no-print">
        <div className="flex items-center gap-2 px-1 pt-2 pb-4">
          <div className="flex-1">
            <p className="text-sm font-bold text-muted">Ödemeler · {ym.y}</p>
            <h1 className="text-[28px] leading-tight font-black">{MONTH_NAMES_TR[ym.m]}</h1>
          </div>
          <IconButton label="Önceki ay" onClick={() => shift(-1)} className="bg-card shadow-card">
            <ChevronLeft className="w-5 h-5" />
          </IconButton>
          <IconButton label="Sonraki ay" onClick={() => shift(1)} className="bg-card shadow-card">
            <ChevronRight className="w-5 h-5" />
          </IconButton>
        </div>

        {/* Ana kart */}
        <div className="rounded-3xl p-5 bg-ink text-canvas shadow-card relative overflow-hidden">
          <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/5" />
          <p className="text-xs font-extrabold uppercase tracking-wider opacity-70">Bu ayın ücreti</p>
          <p className="text-4xl font-black mt-1">{formatMoney(summary.totalFee)}</p>
          <p className="text-sm font-bold opacity-80 mt-1">
            {summary.ozelCount} özel ders × {formatMoney(app.config.sessionFee)}
          </p>
          <div className="flex items-center gap-2 mt-4">
            <span className="inline-flex items-center h-8 px-3 rounded-full bg-white/15 text-sm font-extrabold">{pm.label}</span>
            {summary.pendingTotalFee > 0 && <span className="text-sm font-bold opacity-80">{formatMoney(summary.pendingTotalFee)} kalan</span>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-3">
          <Button icon={<Wallet className="w-5 h-5" />} onClick={() => setEditing(true)}>
            Ödeme kaydet
          </Button>
          <Button variant="outline" icon={<Printer className="w-5 h-5" />} onClick={() => window.print()}>
            Rapor / PDF
          </Button>
        </div>

        <SectionTitle>Ay dökümü</SectionTitle>
        <Card pad={false} className="divide-y divide-line">
          <Row label="Raporlu ders (ücretsiz)" value={`${summary.raporluCount} / ${MAX_RAPORLU_HOURS_PER_MONTH}`} />
          <Row label="Özel ders (ücretli)" value={`${summary.ozelCount}`} />
          <Row label="İptal / gelinmeyen özel ders" value={`${summary.canceledOzelCount}`} />
          <Row label="Telafi dersi" value={`${summary.crossMonthMakeups?.length || 0}`} />
          {rec?.paidAmount ? <Row label="Ödenen" value={formatMoney(rec.paidAmount)} /> : null}
          {rec?.paymentDate ? <Row label="Ödeme tarihi" value={formatTurkishDateKey(rec.paymentDate)} /> : null}
          {rec?.note ? <Row label="Not" value={rec.note} /> : null}
        </Card>

        <SectionTitle>Son aylar</SectionTitle>
        {history.length === 0 ? (
          <Card>
            <p className="text-sm font-bold text-muted text-center py-3">Henüz ücretli ders yok.</p>
          </Card>
        ) : (
          <Card pad={false} className="divide-y divide-line">
            {history.map((h) => {
              const st: PaymentStatus = h.rec?.status || (h.total === 0 ? 'odendi' : 'bekliyor');
              return (
                <button
                  key={h.key}
                  type="button"
                  onClick={() => setYm({ y: Number(h.key.slice(0, 4)), m: Number(h.key.slice(5, 7)) - 1 })}
                  className="w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-card-2"
                >
                  <span className="flex-1 font-extrabold">{h.label}</span>
                  <span className="font-bold text-ink-2 tabular-nums">{formatMoney(h.total)}</span>
                  <Pill tone={PAY_META[st].tone}>{PAY_META[st].label}</Pill>
                </button>
              );
            })}
          </Card>
        )}
      </div>

      <PaymentSheet open={editing} onClose={() => setEditing(false)} monthKey={monthKey} total={summary.totalFee} existing={rec} app={app} />
      <PrintReport app={app} y={ym.y} m={ym.m} />
    </div>
  );
};

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center gap-3 px-4 py-3.5">
    <span className="flex-1 text-sm font-semibold text-ink-2">{label}</span>
    <span className="font-extrabold text-right">{value}</span>
  </div>
);

const PaymentSheet: React.FC<{ open: boolean; onClose: () => void; monthKey: string; total: number; existing?: MonthlyPaymentRecord; app: AppState }> = ({
  open,
  onClose,
  monthKey,
  total,
  existing,
  app,
}) => {
  const [status, setStatus] = useState<PaymentStatus>('odendi');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('eft');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [initFor, setInitFor] = useState('');

  if (open && initFor !== monthKey) {
    setInitFor(monthKey);
    setStatus(existing?.status || 'odendi');
    setAmount(String(existing?.paidAmount ?? total));
    setDate(existing?.paymentDate || formatDateKey(new Date()));
    setMethod(existing?.paymentMethod || 'eft');
    setNote(existing?.note || '');
  }
  if (!open && initFor) setInitFor('');

  const [y, m] = monthKey.split('-').map(Number);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Ödeme kaydı"
      subtitle={`${MONTH_NAMES_TR[m - 1]} ${y} · Hesaplanan ${formatMoney(total)}`}
      footer={
        <Button
          block
          size="lg"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const paid = status === 'bekliyor' ? 0 : Number(amount) || 0;
            const ok = await app.savePayment({
              monthKey,
              status,
              totalFeeCalculated: total,
              paidAmount: paid,
              paymentDate: status === 'bekliyor' ? undefined : date,
              paymentMethod: status === 'bekliyor' ? undefined : method,
              note: note || undefined,
            });
            setBusy(false);
            if (ok) onClose();
          }}
        >
          {busy ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
      }
    >
      <div className="space-y-4">
        <Segmented<PaymentStatus>
          value={status}
          onChange={(v) => {
            setStatus(v);
            if (v === 'odendi') setAmount(String(total));
          }}
          options={[
            { value: 'odendi', label: 'Ödendi' },
            { value: 'kismi', label: 'Kısmi' },
            { value: 'bekliyor', label: 'Ödenmedi' },
          ]}
        />
        {status !== 'bekliyor' && (
          <>
            <Field label="Ödenen tutar (₺)">
              <input type="number" inputMode="decimal" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tarih">
                <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Yöntem">
                <select className={inputClass} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                  {METHODS.map((x) => (
                    <option key={x.value} value={x.value}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </>
        )}
        <Field label="Not">
          <input className={inputClass} value={note} placeholder="Örn. Dekont no, açıklama" onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  );
};

/** Sadece yazdırırken görünen aylık rapor (tarayıcıdan "PDF olarak kaydet" de yapılabilir). */
const PrintReport: React.FC<{ app: AppState; y: number; m: number }> = ({ app, y, m }) => {
  const [start, end] = monthRange(y, m);
  const summary = calculateRangeSummary(start, end, app.config, app.overrides, app.payments);
  const rows: { date: Date; dateStr: string; time: string; therapy: string; type: string; status: string; fee: string }[] = [];
  const last = new Date(y, m + 1, 0).getDate();
  for (let d = 1; d <= last; d++) {
    const date = new Date(y, m, d);
    const dateStr = formatDateKey(date);
    const day = getSessionsForDate(date, app.config, app.overrides);
    if (day.isOffDay) continue;
    day.sessions.forEach((s) => {
      const t = sessionTypeOf(s);
      const paid = t === 'ozel' && !isCanceledOrRescheduled(s.status);
      rows.push({
        date,
        dateStr,
        time: s.time,
        therapy: s.therapyType || 'Özel Eğitim',
        type: TYPE_META[t].label,
        status: STATUS_META[displayStatus(dateStr, s)].label,
        fee: paid ? formatMoney(s.feeOverride ?? app.config.sessionFee) : '—',
      });
    });
  }

  return (
    <div className="print-only text-[11px] text-black">
      <h1 className="text-xl font-black">ReHa Takip — {MONTH_NAMES_TR[m]} {y} Seans Raporu</h1>
      <p className="mb-3">Öğrenci: {app.config.childName}</p>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b-2 border-black text-left">
            <th className="py-1">Tarih</th>
            <th>Saat</th>
            <th>Terapi</th>
            <th>Tür</th>
            <th>Durum</th>
            <th className="text-right">Ücret</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-gray-300">
              <td className="py-1">
                {r.date.getDate()} {MONTH_NAMES_TR[m]} {DAY_NAMES_TR[r.date.getDay()]}
              </td>
              <td>{r.time}</td>
              <td>{r.therapy}</td>
              <td>{r.type}</td>
              <td>{r.status}</td>
              <td className="text-right">{r.fee}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 space-y-0.5">
        <p>Raporlu ders: {summary.raporluCount} / {MAX_RAPORLU_HOURS_PER_MONTH}</p>
        <p>Özel (ücretli) ders: {summary.ozelCount}</p>
        <p>İptal / gelinmeyen özel ders: {summary.canceledOzelCount}</p>
        <p className="font-bold">Toplam ücret: {formatMoney(summary.totalFee)}</p>
        {summary.monthlyPaymentRecord && <p>Ödenen: {formatMoney(summary.paidTotalFee)} — Kalan: {formatMoney(summary.pendingTotalFee)}</p>}
      </div>
      <p className="mt-6 text-gray-500">Oluşturulma: {formatTurkishDateKey(formatDateKey(new Date()))}</p>
    </div>
  );
};
