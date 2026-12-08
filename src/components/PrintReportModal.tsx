import React, { useRef, useState } from 'react';
import { Printer, Download, X, FileText, Loader2, GraduationCap, DollarSign } from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { DateRangeSummary, ProgramConfig, DayOverride } from '../types';
import { getSessionsForDate, parseDateKey, formatTurkishDateKey, getMonthNameFromDateKey, isCanceledOrRescheduled, getSessionFee } from '../utils/dateUtils';
import { MONTH_NAMES_TR, getTherapyIcon } from '../data/initialData';

interface PrintReportModalProps {
  summary: DateRangeSummary;
  config: ProgramConfig;
  overrides: Record<string, DayOverride>;
  onClose: () => void;
}

export const PrintReportModal: React.FC<PrintReportModalProps> = ({
  summary,
  config,
  overrides,
  onClose,
}) => {
  const reportRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  // Default to teacher report (no prices) as requested
  const [includePrices, setIncludePrices] = useState<boolean>(false);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    setIsGeneratingPdf(true);

    let iframe: HTMLIFrameElement | null = null;

    try {
      const origElement = reportRef.current;

      // Collect and sanitize all stylesheets to replace oklch/color-mix CSS functions
      const styleContents = Array.from(document.querySelectorAll('style'))
        .map((s) => s.textContent || '')
        .join('\n')
        .replace(/oklch\([^)]+\)/gi, '#1e293b')
        .replace(/oklab\([^)]+\)/gi, '#1e293b')
        .replace(/color-mix\([^)]+\)/gi, '#1e293b');

      // Create temporary iframe for clean CSS rendering
      iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.top = '-9999px';
      iframe.style.left = '-9999px';
      iframe.style.width = '920px';
      iframe.style.height = '1400px';
      iframe.style.border = 'none';
      iframe.style.visibility = 'hidden';
      document.body.appendChild(iframe);

      const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDoc) throw new Error('Iframe oluşturulamadı');

      iframeDoc.open();
      iframeDoc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <style>
              ${styleContents}
              body {
                background-color: #ffffff !important;
                color: #0f172a !important;
                margin: 0 !important;
                padding: 16px !important;
                width: 900px !important;
                box-sizing: border-box !important;
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
              }
              .print-page-area {
                width: 100% !important;
                max-width: 100% !important;
                box-shadow: none !important;
                border: none !important;
                background-color: #ffffff !important;
              }
              table {
                border-collapse: collapse !important;
                width: 100% !important;
                border: 1px solid #cbd5e1 !important;
              }
              th {
                border: 1px solid #cbd5e1 !important;
                background-color: #f8fafc !important;
                color: #1e293b !important;
                font-weight: 700 !important;
                font-size: 11px !important;
                padding: 6px 8px !important;
                text-align: left !important;
              }
              td {
                border: 1px solid #cbd5e1 !important;
                padding: 6px 8px !important;
                font-size: 11px !important;
                vertical-align: middle !important;
              }
            </style>
          </head>
          <body>
            <div id="pdf-content-wrapper">
              ${origElement.outerHTML}
            </div>
          </body>
        </html>
      `);
      iframeDoc.close();

      // Wait 150ms for fonts and layout to compute
      await new Promise((resolve) => setTimeout(resolve, 150));

      const targetWrapper = iframeDoc.getElementById('pdf-content-wrapper') || iframeDoc.body;

      const canvas = await html2canvas(targetWrapper, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 920,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pdfWidth = pdf.internal.pageSize.getWidth(); // 210 mm
      const pdfHeight = pdf.internal.pageSize.getHeight(); // 297 mm
      const margin = 5; // 5mm margin
      const usableWidth = pdfWidth - margin * 2; // 200mm
      const usableHeight = pdfHeight - margin * 2; // 287mm

      const imgWidth = usableWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      const scale = Math.min(1, usableHeight / imgHeight);
      const finalWidth = imgWidth * scale;
      const finalHeight = imgHeight * scale;
      const xPos = (pdfWidth - finalWidth) / 2;
      const yPos = margin;

      pdf.addImage(imgData, 'JPEG', xPos, yPos, finalWidth, finalHeight);

      // Safe Turkish filename clean up
      const cleanName = (config.childName || 'Ogrenci')
        .replace(/[^a-zA-Z0-9çĞıİöŞşüÇĞIİÖŞÜ\s_-]/g, '')
        .replace(/\s+/g, '_');

      const reportTypePrefix = includePrices ? 'Mali_Rapor' : 'Ogretmen_Seans_Raporu';
      const fileName = `${cleanName}_${reportTypePrefix}_${summary.startDate}_${summary.endDate}.pdf`;

      try {
        pdf.save(fileName);
      } catch (saveErr) {
        const blob = pdf.output('blob');
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      }
    } catch (err) {
      console.error('PDF indirme hatası:', err);
      alert('PDF indirilirken bir sorun oluştu. Lütfen "Yazdır" butonunu kullanmayı deneyin.');
    } finally {
      if (iframe && iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
      setIsGeneratingPdf(false);
    }
  };

  // Generate session rows for report
  const start = parseDateKey(summary.startDate);
  const end = parseDateKey(summary.endDate);

  const reportRows: Array<{
    dateStr: string;
    formattedDate: string;
    time: string;
    type: string;
    isMakeup: boolean;
    originalDateStr?: string;
    makeupDetail?: string;
    therapyType: string;
    status: string;
    fee: number;
    note: string;
  }> = [];

  const cur = new Date(start);
  while (cur <= end) {
    const { sessions, isOffDay } = getSessionsForDate(cur, config, overrides);
    if (!isOffDay) {
      const d = cur.getDate();
      const m = cur.getMonth();
      const y = cur.getFullYear();
      const formattedDate = `${d} ${MONTH_NAMES_TR[m]} ${y}`;

      sessions.forEach((s) => {
        const isMakeup =
          s.type === 'telafi' ||
          !!s.isMakeupForSessionId ||
          !!s.originalDateStr ||
          (!!s.note && s.note.toLowerCase().includes('telafi'));

        let origDate = s.originalDateStr || '';
        if (!origDate && s.isMakeupForSessionId) {
          const mMatch = s.isMakeupForSessionId.match(/(\d{4}-\d{2}-\d{2})/);
          if (mMatch) origDate = mMatch[1];
        }
        if (!origDate && s.note) {
          const mMatch = s.note.match(/(\d{4}-\d{2}-\d{2})/);
          if (mMatch) origDate = mMatch[1];
        }

        let makeupDetail = '';
        if (isMakeup) {
          if (origDate) {
            makeupDetail = `${formatTurkishDateKey(origDate)} Telafisi`;
          } else if (s.note) {
            makeupDetail = s.note;
          } else {
            makeupDetail = 'Telafi Seansı';
          }
        }
        
        let typeLabel = s.type === 'raporlu' ? 'Raporlu' : s.type === 'ozel' ? 'Özel Seans' : '🔄 Telafi';
        if (isMakeup) {
          typeLabel = '🔄 Telafi';
        }

        reportRows.push({
          dateStr: `${y}-${m + 1}-${d}`,
          formattedDate,
          time: s.time,
          type: typeLabel,
          isMakeup,
          originalDateStr: origDate || undefined,
          makeupDetail: makeupDetail || undefined,
          therapyType: s.therapyType || '-',
          status:
            s.status === 'katildi'
              ? '✅ Katıldı'
              : s.status === 'gelmedi'
              ? '⚠️ Gelmedi'
              : s.status === 'ogretmen_izin'
              ? '👩‍🏫 Öğretmen İzinli'
              : s.status === 'hastalik'
              ? '🤒 Hastalık İzni'
              : s.status === 'kar_tatili'
              ? '❄️ Kar Tatili'
              : s.status === 'ertelendi'
              ? '🔁 Ertelendi'
              : s.status === 'veli_izin'
              ? '📝 Veli İzni'
              : s.status === 'kurum_kapali'
              ? '🏛️ Kurum Kapalı'
              : s.status === 'iptal'
              ? '❌ İptal'
              : s.status === 'telafi'
              ? '🔄 Telafi Edilecek'
              : '⏳ Bekliyor',
          fee: !isMakeup && s.type === 'ozel' && !isCanceledOrRescheduled(s.status) ? getSessionFee(`${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, s, config) : 0,
          note: s.note || '',
        });
      });
    }
    cur.setDate(cur.getDate() + 1);
  }

  const attendedCount = reportRows.filter((r) => r.status.includes('Katıldı')).length;
  const makeupRows = reportRows.filter((r) => r.isMakeup);

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 z-50 overflow-y-auto print-modal-overlay">
      <div className="bg-white text-slate-900 rounded-2xl max-w-6xl w-full max-h-[94vh] flex flex-col my-auto shadow-2xl overflow-hidden border border-slate-300 print-modal-content">
        {/* Top Header Controls (Hidden when printing) */}
        <div className="bg-slate-900 text-white p-3.5 sm:p-4 flex flex-col gap-3 print:hidden border-b border-slate-800 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-blue-600 rounded-lg">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 tracking-wider">
                  Doküman Çıktısı
                </div>
                <h3 className="font-bold text-sm sm:text-base">Rapor Yazdırma Paneli</h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Mobile-Only PDF Download Button (Hidden on Desktop/Web) */}
              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={isGeneratingPdf}
                className="flex sm:hidden px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl transition items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                title="Telefona PDF olarak indir"
              >
                {isGeneratingPdf ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>İndiriliyor...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF İndir</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 sm:px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 shadow-xs cursor-pointer"
                title="Doğrudan yazıcıya gönderin veya PDF olarak kaydetmek için tarayıcı yazdır menüsünü kullanın"
              >
                <Printer className="w-4 h-4" />
                <span>Yazdır</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-white rounded-xl transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Report Mode Switcher: Teacher (No Price) vs Financial (With Price) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-800 text-xs">
            <div className="flex items-center bg-slate-800 p-1 rounded-xl border border-slate-700 gap-1">
              <button
                type="button"
                onClick={() => setIncludePrices(false)}
                className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  !includePrices
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Öğretmen Raporu (Fiyatsız)</span>
              </button>

              <button
                type="button"
                onClick={() => setIncludePrices(true)}
                className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  includePrices
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Mali Rapor (Fiyatlı)</span>
              </button>
            </div>

            <span className="text-[11px] text-slate-400">
              {!includePrices
                ? '🎓 Öğretmene gönderilecek dökümde fiyat bilgisi yer almaz.'
                : '💳 Fiyat ve tahsilat bilgileri dahil edilmiştir.'}
            </span>
          </div>
        </div>

        {/* Printable Paper Area (A4 layout with ruler margins, 12pt typography, equal row heights, vertically centered) */}
        <div className="overflow-y-auto flex-1 bg-slate-100 p-3 sm:p-6 md:p-8 flex justify-center print-scroll-container">
          <div
            ref={reportRef}
            data-print-area="true"
            className="p-6 sm:p-8 space-y-4 print:p-0 print-page-area bg-white shadow-md rounded-xl border border-slate-200 w-full max-w-5xl text-slate-900"
            style={{ fontSize: '12px', lineHeight: '1.4' }}
          >
          <div className="space-y-3">
            {/* Document Header */}
            <div className="border-b-2 border-slate-800 pb-2 flex flex-col sm:flex-row justify-between items-start gap-1">
              <div>
                <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                  {includePrices
                    ? 'REHABİLİTASYON TAKİP VE ÜCRET FORMU'
                    : 'REHABİLİTASYON VE SEANS TAKİP FORMU'}
                </h1>
                <p className="text-[12px] text-slate-600 mt-0.5 font-medium">
                  Öğrenci Adı: <span className="font-bold text-slate-900">{config.childName}</span>
                </p>
              </div>
              <div className="text-left sm:text-right text-[12px] text-slate-500">
                <p>
                  Rapor Tarihi:{' '}
                  <span className="font-bold text-slate-800">
                    {new Date().toLocaleDateString('tr-TR')}
                  </span>
                </p>
                <p>
                  Tarih Aralığı:{' '}
                  <span className="font-bold text-slate-800">
                    {summary.startDate} — {summary.endDate}
                  </span>
                </p>
              </div>
            </div>

            {/* Metric Overview Cards */}
            <div
              className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2 rounded-xl border text-[12px]"
              style={{ backgroundColor: '#f8fafc', borderColor: '#cbd5e1', color: '#0f172a' }}
            >
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider block" style={{ color: '#64748b' }}>
                  Raporlu Seanslar
                </span>
                <div className="text-sm font-black" style={{ color: '#047857' }}>
                  {summary.raporluCount} Seans ({summary.raporluHours} Saat)
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider block" style={{ color: '#64748b' }}>
                  {includePrices ? 'Özel Ücretli Seanslar' : 'Özel Seanslar'}
                </span>
                <div className="text-sm font-black" style={{ color: '#1d4ed8' }}>
                  {summary.ozelCount} Seans ({summary.ozelHours} Saat)
                </div>
              </div>

              {includePrices ? (
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider block" style={{ color: '#64748b' }}>
                    Aylık Hesaplanan Ücret
                  </span>
                  <div className="text-sm font-black" style={{ color: '#b45309' }}>
                    {summary.totalFee.toLocaleString('tr-TR')} TL
                  </div>
                  <div className="text-[11px] font-bold flex items-center gap-1.5 mt-0.5" style={{ color: '#475569' }}>
                    <span style={{ color: '#047857' }}>Ödendi: {summary.paidTotalFee.toLocaleString('tr-TR')} TL</span>
                    <span>|</span>
                    <span style={{ color: '#b45309' }}>Kalan: {summary.pendingTotalFee.toLocaleString('tr-TR')} TL</span>
                  </div>
                </div>
              ) : (
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider block" style={{ color: '#64748b' }}>
                    Toplam Seans & Katılım
                  </span>
                  <div className="text-sm font-black" style={{ color: '#0f172a' }}>
                    {reportRows.length} Seans ({summary.totalHours} Saat)
                  </div>
                  <div className="text-[11px] font-bold flex items-center gap-1.5 mt-0.5" style={{ color: '#047857' }}>
                    <span>Katılım Sağlanan: {attendedCount} Seans</span>
                  </div>
                </div>
              )}
            </div>

            {/* Monthly Payment Record Details Banner in Print (Only in Financial Mode) */}
            {includePrices && summary.monthlyPaymentRecord && (
              <div className="p-2 rounded-lg border text-[12px] space-y-0.5" style={{ backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534' }}>
                <div className="font-extrabold flex items-center justify-between">
                  <span>
                    💳 Aylık Ödeme Bilgisi ({summary.monthlyPaymentRecord.status === 'odendi' ? '✅ Tam Ödendi' : summary.monthlyPaymentRecord.status === 'kismi' ? '⚠️ Kısmi Ödendi' : '⏳ Ödeme Bekliyor'})
                  </span>
                  {summary.monthlyPaymentRecord.paymentDate && (
                    <span>Ödeme Tarihi: {summary.monthlyPaymentRecord.paymentDate}</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-[11px]">
                  {summary.monthlyPaymentRecord.paymentMethod && (
                    <span>
                      Yöntem:{' '}
                      <strong>
                        {summary.monthlyPaymentRecord.paymentMethod === 'eft'
                          ? 'Havale / EFT'
                          : summary.monthlyPaymentRecord.paymentMethod === 'elden'
                          ? 'Elden (Nakit)'
                          : summary.monthlyPaymentRecord.paymentMethod === 'kredi_karti'
                          ? 'Kredi Kartı'
                          : 'Diğer'}
                      </strong>
                    </span>
                  )}
                  {summary.monthlyPaymentRecord.note && (
                    <span>Not/Dekont: <strong>{summary.monthlyPaymentRecord.note}</strong></span>
                  )}
                </div>
              </div>
            )}

            {/* Makeup Lessons & Details Banner in Print & Web */}
            {(makeupRows.length > 0 || (summary.crossMonthMakeups && summary.crossMonthMakeups.length > 0)) && (
              <div className="p-2.5 rounded-lg border text-[11.5px] space-y-1" style={{ backgroundColor: '#faf5ff', borderColor: '#d8b4fe', color: '#581c87' }}>
                <div className="font-extrabold flex items-center justify-between" style={{ color: '#6b21a8' }}>
                  <span className="flex items-center gap-1.5">
                    🔄 Telafi Edilen Seans Detayları ({makeupRows.length > 0 ? makeupRows.length : summary.crossMonthMakeups?.length} Ders):
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-200">
                    Raporlu Seans Telafisi
                  </span>
                </div>
                <div className="space-y-1 pl-1 pt-0.5">
                  {makeupRows.length > 0 ? (
                    makeupRows.map((item, idx) => (
                      <div key={idx} className="text-[11px] leading-tight flex items-start gap-1">
                        <span className="text-purple-600 font-bold">•</span>
                        <div>
                          <strong>{item.formattedDate} ({item.time})</strong> tarihindeki <strong>{item.therapyType}</strong> seansı —{' '}
                          <strong style={{ color: '#7e22ce' }}>
                            {item.originalDateStr
                              ? `${formatTurkishDateKey(item.originalDateStr)} (${getMonthNameFromDateKey(item.originalDateStr)} Ayı) iptal edilen dersinin telafisidir.`
                              : item.makeupDetail || 'İptal edilen seansın telafisidir.'}
                          </strong>
                          {item.note && !item.originalDateStr && <span style={{ color: '#64748b' }}> — Not: {item.note}</span>}
                          <span className="ml-1 text-[10px] font-bold" style={{ color: item.status.includes('Katıldı') ? '#047857' : '#b45309' }}>
                            [{item.status}]
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    summary.crossMonthMakeups?.map((item, idx) => (
                      <div key={idx} className="text-[11px] leading-tight flex items-start gap-1">
                        <span className="text-purple-600 font-bold">•</span>
                        <div>
                          <strong>{formatTurkishDateKey(item.makeupDateStr)}</strong> tarihindeki ders,{' '}
                          <strong style={{ color: '#7e22ce' }}>
                            {item.originalDateStr ? `${formatTurkishDateKey(item.originalDateStr)} (${getMonthNameFromDateKey(item.originalDateStr)} Ayı) iptal edilen dersinin telafisidir.` : 'iptal edilen dersin telafisidir.'}
                          </strong> ({item.therapyType || 'Seans'})
                          {item.note && <span style={{ color: '#64748b' }}> — "{item.note}"</span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Table of Sessions (Expanded Telafi column, Standard 1px Clean Borders, Vertically Centered Cells) */}
            <div className="w-full">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-[12px] font-bold" style={{ color: '#0f172a' }}>
                  Seans Listesi ve Detayları ({reportRows.length} Seans)
                </h2>
              </div>
              <div className="w-full overflow-x-auto border border-slate-300 rounded-lg">
                <table
                  className="w-full text-left border-collapse"
                  style={{
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontSize: '11px',
                    tableLayout: 'fixed',
                    width: '100%',
                    borderCollapse: 'collapse',
                    border: '1px solid #cbd5e1',
                  }}
                >
                  <colgroup>
                    {includePrices ? (
                      <>
                        <col style={{ width: '14%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '34%' }} />
                        <col style={{ width: '22%' }} />
                        <col style={{ width: '11%' }} />
                        <col style={{ width: '11%' }} />
                      </>
                    ) : (
                      <>
                        <col style={{ width: '14%' }} />
                        <col style={{ width: '8%' }} />
                        <col style={{ width: '38%' }} />
                        <col style={{ width: '26%' }} />
                        <col style={{ width: '14%' }} />
                      </>
                    )}
                  </colgroup>
                  <thead>
                    <tr
                      className="font-bold"
                      style={{
                        backgroundColor: '#f8fafc',
                        color: '#1e293b',
                        fontSize: '11px',
                        verticalAlign: 'middle',
                        textAlign: 'left',
                      }}
                    >
                      <th className="px-2 py-2 text-left align-middle" style={{ verticalAlign: 'middle', textAlign: 'left', padding: '6px 8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#1e293b' }}>
                        Tarih
                      </th>
                      <th className="px-2 py-2 text-left align-middle" style={{ verticalAlign: 'middle', textAlign: 'left', padding: '6px 8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#1e293b' }}>
                        Saat
                      </th>
                      <th className="px-2 py-2 text-left align-middle" style={{ verticalAlign: 'middle', textAlign: 'left', padding: '6px 8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#1e293b' }}>
                        Seans Tipi & Telafi Bilgisi
                      </th>
                      <th className="px-2 py-2 text-left align-middle" style={{ verticalAlign: 'middle', textAlign: 'left', padding: '6px 8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#1e293b' }}>
                        Terapi Türü
                      </th>
                      <th className="px-2 py-2 text-left align-middle" style={{ verticalAlign: 'middle', textAlign: 'left', padding: '6px 8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#1e293b' }}>
                        Devam Durumu
                      </th>
                      {includePrices && (
                        <th className="px-2 py-2 text-left align-middle" style={{ verticalAlign: 'middle', textAlign: 'left', padding: '6px 8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#1e293b' }}>
                          Tutar
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {reportRows.map((row, idx) => (
                      <tr
                        key={idx}
                        style={{
                          backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                          verticalAlign: 'middle',
                          textAlign: 'left',
                        }}
                      >
                        <td
                          className="font-medium text-left align-middle"
                          style={{ color: '#0f172a', verticalAlign: 'middle', textAlign: 'left', fontSize: '11px', padding: '6px 8px', border: '1px solid #cbd5e1' }}
                        >
                          {row.formattedDate}
                        </td>
                        <td
                          className="font-bold text-left align-middle"
                          style={{ color: '#0f172a', verticalAlign: 'middle', textAlign: 'left', fontSize: '11px', padding: '6px 8px', border: '1px solid #cbd5e1' }}
                        >
                          {row.time}
                        </td>
                        <td
                          className="text-left align-middle"
                          style={{ verticalAlign: 'middle', textAlign: 'left', fontSize: '11px', padding: '6px 8px', border: '1px solid #cbd5e1' }}
                        >
                          <div className="flex flex-col justify-center gap-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className="px-1.5 py-0.5 rounded text-[9.5px] font-bold inline-flex items-center gap-1 leading-none shrink-0"
                                style={
                                  row.isMakeup
                                    ? { backgroundColor: '#f3e8ff', color: '#6b21a8', border: '1px solid #d8b4fe' }
                                    : row.type.includes('Raporlu')
                                    ? { backgroundColor: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0' }
                                    : { backgroundColor: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' }
                                }
                              >
                                {row.type}
                              </span>
                              {row.isMakeup && (
                                <span className="text-[10px] font-bold text-purple-900 leading-snug">
                                  {row.originalDateStr
                                    ? `${formatTurkishDateKey(row.originalDateStr)} Telafisi`
                                    : row.makeupDetail || ''}
                                </span>
                              )}
                            </div>
                            {!row.isMakeup && row.note && (
                              <span className="text-[9.5px] text-slate-500 leading-tight">
                                {row.note}
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className="text-left align-middle"
                          style={{ color: '#334155', verticalAlign: 'middle', textAlign: 'left', fontSize: '11px', padding: '6px 8px', border: '1px solid #cbd5e1' }}
                        >
                          <div className="flex items-center gap-1.5 leading-snug">
                            <span className="text-[11px] shrink-0">{getTherapyIcon(row.therapyType)}</span>
                            <span className="font-medium break-words">{row.therapyType}</span>
                          </div>
                        </td>
                        <td
                          className="font-semibold text-left align-middle"
                          style={{ color: '#0f172a', verticalAlign: 'middle', textAlign: 'left', fontSize: '11px', padding: '6px 8px', border: '1px solid #cbd5e1' }}
                        >
                          {row.status}
                        </td>
                        {includePrices && (
                          <td
                            className="font-bold text-left align-middle"
                            style={{ color: '#0f172a', verticalAlign: 'middle', textAlign: 'left', fontSize: '11px', padding: '6px 8px', border: '1px solid #cbd5e1' }}
                          >
                            {row.fee > 0 ? `${row.fee.toLocaleString('tr-TR')} TL` : '-'}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Signatures Footer */}
          <div
            data-signatures-footer="true"
            className="pt-3 mt-1.5 border-t border-slate-200 grid grid-cols-2 gap-6 text-[12px] text-slate-600"
            style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}
          >
            <div>
              <p className="font-bold text-slate-800">Veli İmzası:</p>
              <div className="h-6 border-b border-dashed border-slate-400 mt-1"></div>
            </div>
            <div className="text-right">
              <p className="font-bold text-slate-800">
                {includePrices ? 'Rehabilitasyon Merkezi Onayı:' : 'Eğitmen / Terapist İmzası:'}
              </p>
              <div className="h-6 border-b border-dashed border-slate-400 mt-1"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Bar (Visible ONLY on mobile screens < 640px, completely hidden on Desktop/Web) */}
      <div className="bg-slate-900 border-t border-slate-800 p-3 flex sm:hidden items-center justify-between gap-2.5 shrink-0 print:hidden">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>Kapat</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPDF}
          disabled={isGeneratingPdf}
          className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
        >
          {isGeneratingPdf ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Hazırlanıyor...</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>PDF İndir</span>
            </>
          )}
        </button>
      </div>
    </div>
  </div>
  );
};

