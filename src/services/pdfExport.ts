import { Initiative } from './dataAdapter';
import { getTrackLabel, getTrackIcon } from '@/config/env';

// --- PDF Export using browser print ---

export function downloadPdfFromApi(pin: string, track: string): void {
  const url = `/api/export/pdf/${track}?pin=${encodeURIComponent(pin)}`;
  const a = document.createElement('a');
  a.href = url;
  a.download = `${track}.pdf`;
  a.click();
}

export function generatePdfFromInitiatives(
  track: string,
  initiatives: Initiative[]
): void {
  // Create a printable HTML document
  const trackName = getTrackLabel(track);
  const trackIcon = getTrackIcon(track);

  const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <title>Инициативы: ${trackName}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    body { font-family: "Helvetica Neue", Arial, sans-serif; color: #1a1a2e; }
    h1 { font-size: 20px; margin-bottom: 20px; color: #1a237e; border-bottom: 2px solid #1a237e; padding-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: left; font-size: 11px; }
    th { background: #1a237e; color: white; font-weight: 600; }
    tr:nth-child(even) { background: #f5f7fa; }
    .footer { margin-top: 24px; font-size: 12px; font-weight: 600; color: #333; }
    .source-badge { font-size: 10px; padding: 2px 6px; border-radius: 4px; }
    .source-online { background: #e3f2fd; color: #1565c0; }
    .source-offline { background: #e8f5e9; color: #2e7d32; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <h1>${trackIcon} ${trackName}</h1>
  <table>
    <thead>
      <tr>
        <th style="width:40px">№</th>
        <th>Инициатива</th>
        <th style="width:180px">Локация / Аудитория</th>
        <th style="width:120px">Срок</th>
        <th style="width:80px">Источник</th>
      </tr>
    </thead>
    <tbody>
      ${initiatives.map(i => `
      <tr>
        <td>${i.id}</td>
        <td>${escapeHtml(i.title)}</td>
        <td>${escapeHtml(i.location_audience)}</td>
        <td>${escapeHtml(i.target_year || '')}</td>
        <td><span class="source-badge ${i.source === 'online' ? 'source-online' : 'source-offline'}">${i.source === 'online' ? 'Онлайн' : 'Очно'}</span></td>
      </tr>
      `).join('')}
    </tbody>
  </table>
  <div class="footer">Итого: ${initiatives.length} инициатив</div>
  <script>window.onload = function() { window.print(); }<\/script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${track}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
