import { jsPDF } from 'jspdf';
import type { RevenueForecastPayload } from '../components/dashboard/RevenueForecastWidget';

export interface AnalyticsPdfReportInput {
  companyName?: string;
  userRole?: string;
  rangeLabel: string;
  kpis: {
    totalRevenue?: number;
    avgDealValue?: number;
    winRate?: number;
    wonDeals?: number;
    lostDeals?: number;
    conversionRate?: number;
    convertedLeads?: number;
    totalLeads?: number;
    targetAchievementPct?: number;
    targetAmount?: number;
    openPipelineValue?: number;
  };
  forecast?: RevenueForecastPayload | null;
  monthlySeries?: Array<{ month: string; revenue: number; pipeline: number; dealsClosed?: number }>;
  leadsBySource?: Array<{ source: string; count: number; percentage: number }>;
  dealsPipeline?: Array<{ stage: string; count: number; value: number }>;
  chartContainerEl?: HTMLElement | null;
}

function formatPdfInr(amount: number): string {
  const num = Math.round(Number(amount || 0));
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  return `${sign}INR ${abs.toLocaleString('en-IN')}`;
}

function formatPdfCompactInr(amount: number): string {
  const abs = Math.abs(Number(amount || 0));
  const sign = Number(amount || 0) < 0 ? '-' : '';
  if (abs >= 10_000_000) return `${sign}INR ${(abs / 10_000_000).toFixed(2)} Cr`;
  if (abs >= 100_000) return `${sign}INR ${(abs / 100_000).toFixed(2)} L`;
  return formatPdfInr(amount);
}

async function captureRechartsSvgAsPng(
  containerEl: HTMLElement | null | undefined
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!containerEl || typeof window === 'undefined') return null;
  const svg = (containerEl.querySelector('svg.recharts-surface') ||
    containerEl.querySelector('svg')) as SVGSVGElement | null;
  if (!svg) return null;

  const rect = svg.getBoundingClientRect();
  const width = Math.max(600, Math.round(rect.width || 900));
  const height = Math.max(240, Math.round(rect.height || 320));

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  if (!clone.getAttribute('viewBox')) {
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  // Normalize dark-mode light text/grid colors onto crisp print-friendly slate colors
  const normalizeColorAttr = (el: Element, attr: string) => {
    const val = el.getAttribute(attr);
    if (!val) return;
    const lower = val.trim().toLowerCase();
    if (lower === '#94a3b8' || lower === '#cbd5e1' || lower === '#e2e8f0' || lower === '#f8fafc') {
      el.setAttribute(attr, attr === 'stroke' && el.tagName.toLowerCase() === 'line' ? '#CBD5E1' : '#334155');
    } else if (lower === '#1e293b') {
      el.setAttribute(attr, '#E2E8F0');
    }
  };

  clone.querySelectorAll('*').forEach((node) => {
    normalizeColorAttr(node, 'fill');
    normalizeColorAttr(node, 'stroke');
    const styleAttr = node.getAttribute('style');
    if (styleAttr && styleAttr.includes('font-family')) {
      node.setAttribute('style', `${styleAttr}; font-family: Helvetica, Arial, sans-serif;`);
    }
  });

  const serialized = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      const timer = window.setTimeout(() => reject(new Error('Chart capture timeout')), 3000);
      image.onload = () => {
        window.clearTimeout(timer);
        resolve(image);
      };
      image.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Chart image decode failed'));
      };
      image.src = blobUrl;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width,
      height,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export async function exportAnalyticsPdfReport(input: AnalyticsPdfReportInput): Promise<string> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 14;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 16) {
      doc.addPage();
      y = 16;
    }
  };

  // Branded Report Header Banner
  doc.setFillColor(99, 91, 219);
  doc.roundedRect(margin, y, contentWidth, 24, 2.5, 2.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`${input.companyName || 'SoSapient CRM'} — Predictive Revenue & Analytics Report`, margin + 5, y + 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const generatedStr = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  doc.text(
    `Generated: ${generatedStr}   |   Scope: ${input.userRole || 'Workspace'}   |   Range: ${input.rangeLabel}`,
    margin + 5,
    y + 17.5
  );
  y += 30;

  // Section 1: Executive Analytics Summary KPIs
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Executive Analytics Summary', margin, y);
  y += 4;

  const k = input.kpis || {};
  const kpiCards = [
    {
      label: 'Total Revenue',
      value: formatPdfInr(k.totalRevenue || 0),
      sub: `${k.wonDeals || 0} closed won deals`,
    },
    {
      label: 'Active Open Pipeline',
      value: formatPdfInr(k.openPipelineValue || 0),
      sub: 'Live opportunities',
    },
    {
      label: 'Average Deal Value',
      value: formatPdfInr(k.avgDealValue || 0),
      sub: 'Won value / won count',
    },
    {
      label: 'Deal Win Rate',
      value: `${Number(k.winRate || 0)}%`,
      sub: `${k.wonDeals || 0} won / ${(k.wonDeals || 0) + (k.lostDeals || 0)} closed`,
    },
    {
      label: 'Lead Conversion',
      value: `${Number(k.conversionRate || 0)}%`,
      sub: `${k.convertedLeads || 0} / ${k.totalLeads || 0} leads`,
    },
    {
      label: 'Target Attainment',
      value: `${Number(k.targetAchievementPct || 0)}%`,
      sub: `Quota ${formatPdfCompactInr(k.targetAmount || 0)}`,
    },
  ];

  const colGap = 3.5;
  const cardW = (contentWidth - colGap * 2) / 3;
  const cardH = 18;
  kpiCards.forEach((card, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = margin + col * (cardW + colGap);
    const cy = y + row * (cardH + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cy, cardW, cardH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 3, cy + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, x + 3, cy + 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(card.sub, x + 3, cy + 15.5);
  });
  y += cardH * 2 + 10;

  // Section 2: Predictive Revenue Forecasting Chart Snapshot
  ensureSpace(75);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Predictive Revenue Forecasting Chart', margin, y);
  y += 2.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Probability-weighted pipeline projection combined with historical closing momentum and quota benchmarks.',
    margin,
    y + 3
  );
  y += 6;

  const capturedChart = await captureRechartsSvgAsPng(input.chartContainerEl);
  if (capturedChart) {
    const aspect = capturedChart.height / capturedChart.width;
    const drawW = contentWidth;
    const drawH = Math.min(82, Math.max(48, drawW * aspect));
    ensureSpace(drawH + 6);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, y, drawW, drawH + 4, 1.5, 1.5, 'FD');
    doc.addImage(capturedChart.dataUrl, 'PNG', margin + 1.5, y + 2, drawW - 3, drawH);
    y += drawH + 9;
  } else {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 14, 1.5, 1.5, 'FD');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Forecast chart data summarized in the monthly projection schedule below.', margin + 4, y + 8.5);
    y += 18;
  }

  // Section 3: Monthly Forecast Milestones Table
  const milestones = input.forecast?.monthlyMilestones || [];
  if (milestones.length > 0) {
    ensureSpace(45);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(
      `Q3–Q4 Forecast Schedule (FY ${input.forecast?.fiscalYear || new Date().getFullYear()})`,
      margin,
      y
    );
    y += 4;

    const headers = ['Month', 'Quarter', 'Closed Won', 'Weighted Forecast', 'Best-Case', 'Quota Target'];
    const colWidths = [24, 20, 34, 38, 34, 32];

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);

    let cx = margin + 2;
    headers.forEach((h, idx) => {
      const align = idx >= 2 ? 'right' : 'left';
      const tx = align === 'right' ? cx + colWidths[idx] - 3 : cx;
      doc.text(h, tx, y + 4.7, { align });
      cx += colWidths[idx];
    });
    y += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    for (const m of milestones) {
      ensureSpace(7);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 6.5, margin + contentWidth, y + 6.5);
      doc.setTextColor(15, 23, 42);
      const rowVals = [
        m.label || m.month,
        m.quarter,
        formatPdfCompactInr(m.actualWon),
        formatPdfCompactInr(m.projectedTotal),
        formatPdfCompactInr(m.bestCaseTotal),
        formatPdfCompactInr(m.milestoneTarget),
      ];
      let rx = margin + 2;
      rowVals.forEach((val, idx) => {
        const align = idx >= 2 ? 'right' : 'left';
        const tx = align === 'right' ? rx + colWidths[idx] - 3 : rx;
        doc.text(String(val), tx, y + 4.5, { align });
        rx += colWidths[idx];
      });
      y += 6.8;
    }
    y += 5;
  }

  // Section 4: Lead Source & Pipeline Stage Summaries
  const sources = input.leadsBySource || [];
  const stages = input.dealsPipeline || [];

  if (sources.length > 0 || stages.length > 0) {
    ensureSpace(45);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Channel & Pipeline Breakdown', margin, y);
    y += 5;

    const halfW = (contentWidth - 6) / 2;
    const startY = y;

    // Left: Lead Sources
    if (sources.length > 0) {
      let sy = startY;
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, sy, halfW, 6.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Lead Source', margin + 2, sy + 4.5);
      doc.text('Leads', margin + halfW - 18, sy + 4.5, { align: 'right' });
      doc.text('Share', margin + halfW - 2, sy + 4.5, { align: 'right' });
      sy += 6.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      for (const s of sources.slice(0, 8)) {
        doc.setTextColor(15, 23, 42);
        doc.text(String(s.source || 'Other'), margin + 2, sy + 4.2);
        doc.text(String(s.count || 0), margin + halfW - 18, sy + 4.2, { align: 'right' });
        doc.text(`${s.percentage || 0}%`, margin + halfW - 2, sy + 4.2, { align: 'right' });
        doc.setDrawColor(241, 245, 249);
        doc.line(margin, sy + 6, margin + halfW, sy + 6);
        sy += 6.2;
      }
      y = Math.max(y, sy);
    }

    // Right: Pipeline Stages
    if (stages.length > 0) {
      let py = startY;
      const rightX = margin + halfW + 6;
      doc.setFillColor(241, 245, 249);
      doc.rect(rightX, py, halfW, 6.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Pipeline Stage', rightX + 2, py + 4.5);
      doc.text('Deals', rightX + halfW - 26, py + 4.5, { align: 'right' });
      doc.text('Value', rightX + halfW - 2, py + 4.5, { align: 'right' });
      py += 6.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      for (const st of stages.slice(0, 8)) {
        doc.setTextColor(15, 23, 42);
        doc.text(String(st.stage || ''), rightX + 2, py + 4.2);
        doc.text(String(st.count || 0), rightX + halfW - 26, py + 4.2, { align: 'right' });
        doc.text(formatPdfCompactInr(st.value || 0), rightX + halfW - 2, py + 4.2, { align: 'right' });
        doc.setDrawColor(241, 245, 249);
        doc.line(rightX, py + 6, rightX + halfW, py + 6);
        py += 6.2;
      }
      y = Math.max(y, py);
    }
  }

  // Page Footers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `${input.companyName || 'SoSapient CRM'} · Executive Analytics & Predictive Forecast Report`,
      margin,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }

  const fileName = `sosapient_predictive_forecast_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
  return fileName;
}
