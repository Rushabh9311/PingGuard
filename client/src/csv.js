export function escapeCsvValue(value) {
  if (value == null) return '';
  const text = String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function generateCheckHistoryCsv(checks) {
  const headers = [
    'Timestamp',
    'Status',
    'HTTP status code',
    'Response time (ms)',
    'Error'
  ];
  const rows = (Array.isArray(checks) ? checks : []).map((check) => [
    check?.checkedAt ?? '',
    check?.status ?? '',
    check?.statusCode ?? '',
    check?.responseTimeMs ?? '',
    check?.error ?? ''
  ]);

  return [
    headers.map(escapeCsvValue).join(','),
    ...rows.map((row) => row.map(escapeCsvValue).join(','))
  ].join('\r\n');
}
