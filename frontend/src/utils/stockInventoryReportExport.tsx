import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Company } from '@/types/company';
import { StockCategoryLabels } from '@/types/stock';
import { reportLayoutService } from '@/services/reportLayoutService';
import { resolveCompanyLogoUrl } from '@/utils/companyLogo';
import type {
  StockReportGenerateOptions,
  StockReportRow,
  StockReportType,
} from '@/utils/stockInventoryReportGenerator';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PORTRAIT_WIDTH_PX = 800;
const LANDSCAPE_WIDTH_PX = 1122;

export function stockInventoryReportTitle(type: StockReportType): string {
  switch (type) {
    case 'by_items':
      return 'RELATÓRIO DE ESTOQUE POR ITENS';
    case 'physical_check':
      return 'CONFERÊNCIA FÍSICA DE ESTOQUE';
    case 'by_location':
      return 'RELATÓRIO DE ESTOQUE POR LOCALIZAÇÃO';
    case 'critical':
      return 'ESTOQUE CRÍTICO (BAIXO / ZERADO)';
    default:
      return 'RELATÓRIO DE ESTOQUE';
  }
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatCompanyAddressLine(company?: Company | null): string {
  if (!company) {
    return 'CNPJ: 43.576.260/0001-12 • Rua Marte, 526 - Jardim Riacho das Pedras - Contagem/MG - 32241-250';
  }
  const parts: string[] = [];
  if (company.cnpj) parts.push(`CNPJ: ${company.cnpj}`);
  const addr = [
    company.address,
    company.neighborhood,
    company.city && company.state ? `${company.city}/${company.state}` : company.city || company.state,
    company.zipCode,
  ]
    .filter(Boolean)
    .join(' - ');
  if (addr) parts.push(addr);
  return parts.join(' • ');
}

/** Colunas > 4 → paisagem (padrão do sistema). */
export function resolveStockReportOrientation(
  options: StockReportGenerateOptions
): 'portrait' | 'landscape' {
  if (options.reportType === 'physical_check') return 'landscape';
  return 'portrait';
}

async function waitForContainerImages(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          img.onload = () => resolve();
          img.onerror = () => resolve();
        })
    )
  );
}

export interface ExecutiveStockReportLayoutProps {
  title: string;
  subtitle?: string;
  badgeText?: string;
  highlightText?: string;
  company?: Company | null;
  children: React.ReactNode;
}

/**
 * Novo modelo executivo padronizado do Módulo de Estoque:
 * - Cabeçalho Dark Navy (#0f172a) com logo, razão social, CNPJ/endereço, título vermelho (#f87171) e badge dourado (#fbbf24)
 * - Barra degradê 3 cores (Vermelho → Laranja → Ouro)
 * - Sem imagem de onda antiga
 */
export const ExecutiveStockReportLayout: React.FC<ExecutiveStockReportLayoutProps> = ({
  title,
  subtitle = 'ALMOXARIFADO',
  badgeText = 'ESTOQUE',
  highlightText,
  company,
  children,
}) => {
  const logoSrc = resolveCompanyLogoUrl(company) || '/promover-logo.png';
  const companyName = (company?.name || 'PROMOVER VIGILÂNCIA PATRIMONIAL LTDA').toUpperCase();
  const addressLine = formatCompanyAddressLine(company);

  return (
    <div
      data-report-body
      className="bg-white text-[#1e293b]"
      style={{ fontFamily: 'Inter, Helvetica, Arial, sans-serif', padding: '4px 6px' }}
    >
      {/* Banner Executivo Dark Navy */}
      <div
        style={{
          backgroundColor: '#0f172a',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 60%' }}>
          <img
            src={logoSrc}
            alt={companyName}
            crossOrigin="anonymous"
            style={{ maxHeight: '44px', maxWidth: '72px', objectFit: 'contain', flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '12px',
                letterSpacing: '0.02em',
                lineHeight: 1.25,
              }}
            >
              {companyName}
            </div>
            {addressLine && (
              <div
                style={{
                  color: '#cbd5e1',
                  fontSize: '8.5px',
                  marginTop: '3px',
                  lineHeight: 1.35,
                }}
              >
                {addressLine}
              </div>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div
            style={{
              color: '#f87171',
              fontWeight: 800,
              fontSize: '14px',
              letterSpacing: '0.01em',
              lineHeight: 1.2,
            }}
          >
            {title.toUpperCase()}
          </div>
          {subtitle && (
            <div
              style={{
                color: '#f87171',
                fontWeight: 700,
                fontSize: '11px',
                marginTop: '2px',
              }}
            >
              {subtitle.toUpperCase()}
            </div>
          )}
          <div style={{ marginTop: '5px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
            {badgeText && (
              <span
                style={{
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '8.5px',
                  padding: '2px 7px',
                  borderRadius: '3px',
                }}
              >
                {badgeText.toUpperCase()}
              </span>
            )}
            {highlightText && (
              <span style={{ color: '#fbbf24', fontWeight: 700, fontSize: '9px' }}>
                {highlightText}
              </span>
            )}
          </div>
          <div style={{ color: '#94a3b8', fontSize: '8px', marginTop: '4px' }}>
            Data de Emissão: {formatDateTime(new Date().toISOString())}
          </div>
        </div>
      </div>

      {/* Barra degradê 3 cores: Vermelho → Laranja → Ouro */}
      <div style={{ display: 'flex', height: '3.5px', marginTop: '4px', marginBottom: '12px' }}>
        <div style={{ width: '40%', backgroundColor: '#dc2626' }} />
        <div style={{ width: '35%', backgroundColor: '#f97316' }} />
        <div style={{ width: '25%', backgroundColor: '#eab308' }} />
      </div>

      {children}
    </div>
  );
};

interface StockInventoryReportPrintableProps {
  rows: StockReportRow[];
  options: StockReportGenerateOptions;
  sortLabel: string;
}

export const StockInventoryReportPrintable: React.FC<StockInventoryReportPrintableProps> = ({
  rows,
  options,
  sortLabel,
}) => {
  const isPhysical = options.reportType === 'physical_check';
  const dataRows = rows.filter((r) => !r.isGroupHeader);
  const totalQty = dataRows.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const categoryName =
    options.filters.category && options.filters.category !== 'all'
      ? StockCategoryLabels[options.filters.category]
      : 'Todas as categorias';

  return (
    <div style={{ fontSize: '10px', color: '#1e293b' }}>
      {/* Seção 1: Identificação e Filtros */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
        <span style={{ width: '4px', height: '14px', backgroundColor: '#dc2626', display: 'inline-block' }} />
        <span style={{ color: '#dc2626', fontWeight: 800, fontSize: '10px', letterSpacing: '0.03em' }}>
          IDENTIFICAÇÃO E FILTROS DO RELATÓRIO
        </span>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '14px', fontSize: '9.5px' }}>
        <tbody>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', padding: '4px 8px', fontWeight: 700, color: '#475569', width: '16%' }}>
              TIPO:
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', fontWeight: 600, width: '34%' }}>
              {stockInventoryReportTitle(options.reportType)}
            </td>
            <td style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', padding: '4px 8px', fontWeight: 700, color: '#475569', width: '18%' }}>
              TOTAL DE ITENS:
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', fontWeight: 700, width: '32%' }}>
              {dataRows.length}
            </td>
          </tr>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', padding: '4px 8px', fontWeight: 700, color: '#475569' }}>
              CATEGORIA:
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px' }}>
              {categoryName}
            </td>
            <td style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', padding: '4px 8px', fontWeight: 700, color: '#475569' }}>
              QUANTIDADE TOTAL:
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px', fontWeight: 700 }}>
              {totalQty}
            </td>
          </tr>
          <tr>
            <td style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', padding: '4px 8px', fontWeight: 700, color: '#475569' }}>
              ORDENAÇÃO:
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px' }}>
              {sortLabel}
            </td>
            <td style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', padding: '4px 8px', fontWeight: 700, color: '#475569' }}>
              ESCOPO:
            </td>
            <td style={{ border: '1px solid #cbd5e1', padding: '4px 8px' }}>
              {options.filters.onlyActive ? 'Somente ativos' : 'Ativos e inativos'}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Seção 2: Detalhamento dos Itens */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
        <span style={{ width: '4px', height: '14px', backgroundColor: '#dc2626', display: 'inline-block' }} />
        <span style={{ color: '#dc2626', fontWeight: 800, fontSize: '10px', letterSpacing: '0.03em' }}>
          DETALHAMENTO DOS MATERIAIS EM ESTOQUE
        </span>
      </div>

      {isPhysical && (
        <p style={{ fontSize: '9px', color: '#475569', fontStyle: 'italic', margin: '0 0 6px 0' }}>
          Preencha a coluna &quot;Físico&quot; na conferência. Diferença = Físico − Sistema.
        </p>
      )}

      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: '9.5px' }}>
        <thead>
          <tr style={{ backgroundColor: '#916b3a', color: '#ffffff' }}>
            {isPhysical ? (
              <>
                <th style={{ border: '1px solid #916b3a', padding: '6px 8px', textAlign: 'left', fontWeight: 700, width: '18%' }}>
                  Código
                </th>
                <th style={{ border: '1px solid #916b3a', padding: '6px 8px', textAlign: 'left', fontWeight: 700, width: '46%' }}>
                  Item / Material
                </th>
                <th style={{ border: '1px solid #916b3a', padding: '6px 8px', textAlign: 'center', fontWeight: 700, width: '18%' }}>
                  Sist.
                </th>
                <th style={{ border: '1px solid #916b3a', padding: '6px 8px', textAlign: 'center', fontWeight: 700, width: '18%' }}>
                  Físico
                </th>
              </>
            ) : (
              <>
                <th style={{ border: '1px solid #916b3a', padding: '6px 8px', textAlign: 'left', fontWeight: 700, width: '20%' }}>
                  Código
                </th>
                <th style={{ border: '1px solid #916b3a', padding: '6px 8px', textAlign: 'left', fontWeight: 700, width: '58%' }}>
                  Item / Material
                </th>
                <th style={{ border: '1px solid #916b3a', padding: '6px 8px', textAlign: 'center', fontWeight: 700, width: '22%' }}>
                  Qtd / Mín
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td
                colSpan={isPhysical ? 4 : 3}
                style={{
                  border: '1px solid #e2e8f0',
                  padding: '18px 10px',
                  textAlign: 'center',
                  color: '#64748b',
                  fontStyle: 'italic',
                }}
              >
                Nenhum item encontrado com os filtros selecionados.
              </td>
            </tr>
          )}
          {rows.map((row, idx) => {
            if (row.isGroupHeader) {
              return (
                <tr key={`g-${idx}`}>
                  <td
                    colSpan={isPhysical ? 4 : 3}
                    style={{
                      border: '1px solid #cbd5e1',
                      padding: '5px 8px',
                      backgroundColor: '#1e293b',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '9px',
                      textTransform: 'uppercase',
                    }}
                  >
                    {row.groupLabel || row.itemName}
                  </td>
                </tr>
              );
            }

            const cleanItemName = (name: string, sub: string) => {
              if (!name) return '—';
              const n = name.trim();
              if (!sub || sub === '—') return n;
              const s = sub.trim();
              const nLower = n.toLowerCase();
              const sLower = s.toLowerCase();
              if (
                nLower.endsWith(sLower) ||
                nLower.endsWith(` ${sLower}`) ||
                nLower.endsWith(`-${sLower}`) ||
                nLower.endsWith(` - ${sLower}`) ||
                nLower.endsWith(` (${sLower})`)
              ) {
                return n;
              }
              return `${n} — ${s}`;
            };

            const itemLabel = cleanItemName(row.itemName, row.subItem);

            return (
              <tr
                key={row.id || `r-${idx}`}
                style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}
              >
                <td
                  style={{
                    border: '1px solid #e2e8f0',
                    padding: '5px 8px',
                    verticalAlign: 'top',
                    fontFamily: 'monospace',
                    fontSize: '9px',
                    wordBreak: 'break-word',
                  }}
                >
                  {row.code || '—'}
                </td>
                <td
                  style={{
                    border: '1px solid #e2e8f0',
                    padding: '5px 8px',
                    verticalAlign: 'top',
                    wordBreak: 'break-word',
                  }}
                >
                  <div style={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.3 }}>{itemLabel}</div>
                  {row.category && row.category !== '—' && (
                    <div style={{ fontSize: '8.5px', color: '#64748b', marginTop: '2px' }}>{row.category}</div>
                  )}
                </td>
                {isPhysical ? (
                  <>
                    <td style={{ border: '1px solid #e2e8f0', padding: '5px 8px', textAlign: 'center', fontWeight: 600, verticalAlign: 'top' }}>
                      {row.quantity}
                    </td>
                    <td style={{ border: '1px solid #e2e8f0', padding: '5px 8px', textAlign: 'center', color: '#94a3b8', verticalAlign: 'top' }}>
                      ______
                    </td>
                  </>
                ) : (
                  <td style={{ border: '1px solid #e2e8f0', padding: '5px 8px', textAlign: 'center', verticalAlign: 'top' }}>
                    <span style={{ fontWeight: 700, color: '#0f172a' }}>{row.quantity}</span>
                    <span style={{ color: '#94a3b8' }}> / </span>
                    <span>{row.minimum}</span>
                    {row.lastMovementAt && (
                      <div style={{ fontSize: '8px', color: '#64748b', marginTop: '2px' }}>
                        Mov.: {formatDate(row.lastMovementAt)}
                      </div>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
          {/* Linha de Totais */}
          <tr style={{ backgroundColor: '#f1f5f9', fontWeight: 700 }}>
            <td
              colSpan={isPhysical ? 2 : 2}
              style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left', color: '#0f172a' }}
            >
              TOTAL DE ITENS: {dataRows.length}
            </td>
            <td
              colSpan={isPhysical ? 2 : 1}
              style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'right', color: '#0f172a' }}
            >
              QUANTIDADE TOTAL: {totalQty}
            </td>
          </tr>
        </tbody>
      </table>

      {isPhysical && (
        <div style={{ marginTop: '18px', fontSize: '9.5px', color: '#334155' }}>
          <p style={{ margin: '0 0 14px 0' }}>
            Observações: _______________________________________________________________________________
          </p>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '28px', gap: '32px' }}>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ borderTop: '1px solid #64748b', paddingTop: '4px', fontWeight: 600 }}>
                Assinatura do Conferente
              </div>
              <div style={{ fontSize: '8.5px', color: '#64748b', marginTop: '2px' }}>Data: ___/___/______</div>
            </div>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ borderTop: '1px solid #64748b', paddingTop: '4px', fontWeight: 600 }}>
                Responsável pelo Almoxarifado
              </div>
              <div style={{ fontSize: '8.5px', color: '#64748b', marginTop: '2px' }}>Data: ___/___/______</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export interface GenerateStockInventoryPremiumPdfParams {
  rows: StockReportRow[];
  options: StockReportGenerateOptions;
  sortLabel: string;
  company?: Company | null;
  orientation?: 'portrait' | 'landscape';
}

/**
 * Gera PDF do Módulo de Estoque no novo modelo executivo (Dark Navy + barra degradê + tabela bronze).
 */
export async function generateStockInventoryPremiumPDF(
  params: GenerateStockInventoryPremiumPdfParams
): Promise<void> {
  if (typeof document === 'undefined') {
    throw new TypeError('Geração de PDF disponível apenas no navegador.');
  }

  const { rows, options, sortLabel, company } = params;
  const title = stockInventoryReportTitle(options.reportType);
  const orientation = params.orientation ?? resolveStockReportOrientation(options);
  const isLandscape = orientation === 'landscape';
  const widthPx = isLandscape ? LANDSCAPE_WIDTH_PX : PORTRAIT_WIDTH_PX;
  const minHeightPx = isLandscape ? 750 : 1100;

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.left = '0';
  container.style.width = `${widthPx}px`;
  container.style.minHeight = `${minHeightPx}px`;
  container.style.backgroundColor = '#ffffff';
  container.style.zIndex = '99999';
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  const root = createRoot(container);

  try {
    const companyForTemplate: Company | undefined = company
      ? company
      : options.company
        ? options.company
        : options.companyName
          ? ({ name: options.companyName } as Company)
          : undefined;

    const categoryBadge =
      options.filters.category && options.filters.category !== 'all'
        ? StockCategoryLabels[options.filters.category]
        : 'TODAS AS CATEGORIAS';

    flushSync(() => {
      root.render(
        <ExecutiveStockReportLayout
          title={title}
          subtitle="ALMOXARIFADO"
          badgeText="ESTOQUE"
          highlightText={categoryBadge}
          company={companyForTemplate}
        >
          <StockInventoryReportPrintable rows={rows} options={options} sortLabel={sortLabel} />
        </ExecutiveStockReportLayout>
      );
    });

    await waitForContainerImages(container);
    await sleep(400);

    const safeSuffix = options.filenameSuffix
      ? `-${options.filenameSuffix.replace(/[^a-zA-Z0-9_-]+/g, '')}`
      : '';
    const filename = `relatorio-estoque-${options.reportType}${safeSuffix}-${new Date().toISOString().slice(0, 10)}.pdf`;

    await reportLayoutService.generatePremiumPDF(container, {
      title,
      filename,
      company: companyForTemplate,
      elementHasFullLayout: true,
      executiveLayout: true,
      orientation,
    });
  } finally {
    try {
      root.unmount();
    } catch {
      // ignore
    }
    container.remove();
  }
}
