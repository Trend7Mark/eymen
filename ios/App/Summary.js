const response = await fetch('./api/index.php?action=data', {
  credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000)
});
if (response.status === 401) return 'login';
if (!response.ok) throw Error();
const result = await response.json();
if (!result.ok || !result.authenticated || !result.data) throw Error();
const {monthlyPayments, documents} = result.data;
const payments = Object.entries(monthlyPayments ?? {})
  .filter(([month,p]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month) &&
    Number.isFinite(p?.totalFeeCalculated) && Number.isFinite(p?.paidAmount))
  .map(([month,p]) => ({month, total:p.totalFeeCalculated, paid:p.paidAmount}))
  .sort((a,b) => b.month.localeCompare(a.month));
const items = (documents?.main?.items ?? [])
  .filter(d => typeof d?.name === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.endDate))
  .map(({name,endDate}) => ({name,endDate}))
  .sort((a,b) => a.endDate.localeCompare(b.endDate));
return JSON.stringify({payments, items});
