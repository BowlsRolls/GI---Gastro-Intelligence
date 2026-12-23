/**
 * Hilfsfunktionen für deutsches Zahlen-, Währungs- und Datumsformat sowie CSV-Export
 */

export function formatGermanNumber(val: number | undefined | null, decimals = 2): string {
  if (val === undefined || val === null || isNaN(val)) return '0,00';
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

export function formatGermanCurrency(val: number | undefined | null): string {
  if (val === undefined || val === null || isNaN(val)) return '0,00 €';
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
  }).format(val);
}

export function formatGermanDate(dateStr: string | undefined | null): string {
  if (!dateStr) return '–';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function formatGermanDateTime(dateStr: string | undefined | null): string {
  if (!dateStr) return '–';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d) + ' Uhr';
  } catch {
    return dateStr;
  }
}

/**
 * Generiert eine echte, herunterladbare CSV-Datei mit UTF-8 BOM für Excel
 */
export function downloadCSV(filename: string, rows: string[][]) {
  const processCell = (cell: string | number | undefined | null) => {
    if (cell === undefined || cell === null) return '""';
    // CSV-Formel-Injection: Excel führt Zellen mit = + @ Tab CR oder "-…" als Formel aus; negative Zahlen bleiben unberührt
    const raw = String(cell);
    const str = (/^([=+@\t\r]|-(?![\d.,\s]*$))/.test(raw) ? `'${raw}` : raw).replace(/"/g, '""');
    return `"${str}"`;
  };

  const csvContent = '\uFEFF' + rows.map(r => r.map(processCell).join(';')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Löst das Drucken der aktuellen Ansicht aus
 */
export function triggerPrint() {
  window.print();
}
