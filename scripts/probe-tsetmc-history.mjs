// Node 18+. Diagnostic only: successful retrieval is not price-basis attestation.
const id = process.argv[2] || '46348559193224090';
if (!/^\d+$/.test(id)) throw new Error('Invalid instrument ID');
const url = `https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceDailyList/${id}/100`;
try {
  const response = await fetch(url, {signal: AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json();
  const rows = payload.closingPriceDaily;
  if (!Array.isArray(rows) || rows.length < 60) throw new Error('Insufficient history');
  const dates = new Set();
  for (const row of rows) {
    const date = String(row.dEven);
    if (!/^\d{8}$/.test(date) || dates.has(date) || !Number.isFinite(Number(row.pClosing)) || Number(row.pClosing) <= 0) throw new Error('Invalid or duplicate history row');
    dates.add(date);
  }
  console.log(JSON.stringify({instrument:id, rows:rows.length, connectivity:'PASS', priceBasis:'UNKNOWN_NOT_ATTESTED'}));
} catch (error) {
  console.error(JSON.stringify({instrument:id, connectivity:'FAIL', error:error.message, cause:error.cause?.code}));
  process.exitCode = 1;
}
