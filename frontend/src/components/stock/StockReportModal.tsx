import React, { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  FileText,
  Download,
  Filter,
  CheckCircle2,
  LayoutDashboard,
  ClipboardList,
  MapPin,
  AlertTriangle,
  Package,
  CalendarClock,
  Sparkles,
  Warehouse,
  Building2,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { isConnectionError, getServerUnavailableMessage, isServerUnavailableError } from '@/utils/connectionError';
import { stockService } from '@/services/stockService';
import { companyService } from '@/services/companyService';
import { Company } from '@/types/company';
import { resolveCompanyLogoUrl } from '@/utils/companyLogo';
import { StockCategory, StockCategoryLabels, type StockItem, type StorageShelf } from '@/types/stock';
import {
  buildStockReportRows,
  generateStockInventoryReport,
  matchesStockCategory,
  type StockReportFilters,
  type StockReportSortBy,
  type StockReportType,
  type StockReportExportFormat,
} from '@/utils/stockInventoryReportGenerator';

interface StockReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ReportTypeConfig {
  id: StockReportType;
  title: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}

const reportTypes: ReportTypeConfig[] = [
  {
    id: 'by_items',
    title: 'Por Itens',
    description: 'Itens com subitens (tamanhos/variações) em ordem alfabética — ideal para inventário detalhado',
    icon: <ClipboardList className="w-6 h-6" />,
    color: 'bg-blue-500/20 text-blue-400',
  },
  {
    id: 'physical_check',
    title: 'Conferência Física',
    description: 'Planilha para conferir estoque físico com localização, qtd. sistema e espaço para contagem',
    icon: <Warehouse className="w-6 h-6" />,
    color: 'bg-orange-500/20 text-orange-400',
  },
  {
    id: 'by_location',
    title: 'Por Localização',
    description: 'Organização do estoque por prateleira/andar para percorrer o almoxarifado com eficiência',
    icon: <MapPin className="w-6 h-6" />,
    color: 'bg-purple-500/20 text-purple-400',
  },
  {
    id: 'critical',
    title: 'Estoque Crítico',
    description: 'Itens abaixo do mínimo ou zerados, com localização para reposição rápida',
    icon: <AlertTriangle className="w-6 h-6" />,
    color: 'bg-red-500/20 text-red-400',
  },
];

const defaultFilters: StockReportFilters = {
  sortBy: 'alphabetical',
  category: 'all',
  shelfId: undefined,
  onlyActive: true,
  includeZeroStock: true,
  onlyLowStock: false,
  groupByLocation: true,
};

const StockReportModal: React.FC<StockReportModalProps> = ({ isOpen, onClose }) => {
  const { toast } = useToast();
  const [selectedReportType, setSelectedReportType] = useState<StockReportType>('by_items');
  const [currentStep, setCurrentStep] = useState<'type' | 'filters' | 'export'>('type');
  const [loading, setLoading] = useState(false);
  const [exportFormat, setExportFormat] = useState<StockReportExportFormat>('pdf');
  const [filters, setFilters] = useState<StockReportFilters>(defaultFilters);
  const [shelves, setShelves] = useState<StorageShelf[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);
  const [previewItems, setPreviewItems] = useState<StockItem[]>([]);
  const shelvesLoadedRef = React.useRef(false);
  const companiesLoadedRef = React.useRef(false);
  const itemsLoadedRef = React.useRef(false);

  const selectedCompanies = useMemo(
    () => companies.filter((c) => selectedCompanyIds.includes(String(c.id))),
    [companies, selectedCompanyIds]
  );
  const primaryCompany = selectedCompanies[0] || null;
  const selectedLogoUrl = resolveCompanyLogoUrl(primaryCompany);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: previewItems.length };
    for (const cat of Object.values(StockCategory)) {
      counts[cat] = previewItems.filter((item) => matchesStockCategory(item, cat)).length;
    }
    return counts;
  }, [previewItems]);

  const matchingRowCount = useMemo(() => {
    if (previewItems.length === 0) return null;
    const rows = buildStockReportRows(previewItems, new Map(), selectedReportType, filters);
    return rows.filter((r) => !r.isGroupHeader).length;
  }, [previewItems, selectedReportType, filters]);

  // Carrega itens para exibir contagem por categoria e prévia de filtros
  useEffect(() => {
    if (!isOpen || itemsLoadedRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await stockService.getAllItems().catch(() => []);
        if (cancelled) return;
        setPreviewItems(list || []);
        itemsLoadedRef.current = true;
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Shelves só no passo de filtros
  useEffect(() => {
    if (!isOpen || currentStep !== 'filters' || shelvesLoadedRef.current) return;

    let cancelled = false;
    (async () => {
      try {
        const shelfList = await stockService.getAllShelves().catch(() => []);
        if (cancelled) return;
        setShelves(shelfList || []);
        shelvesLoadedRef.current = true;
      } catch (err) {
        console.error('Erro ao carregar prateleiras do relatório de estoque:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, currentStep]);

  // Empresas no passo de exportação (logo no cabeçalho)
  useEffect(() => {
    if (!isOpen || currentStep !== 'export' || companiesLoadedRef.current) return;

    let cancelled = false;
    (async () => {
      try {
        const list = await companyService.getAllCompanies().catch(() => []);
        if (cancelled) return;
        const active = (list || []).filter((c) => !c.status || c.status === 'ACTIVE');
        const resolved = active.length ? active : list || [];
        setCompanies(resolved);
        if (selectedCompanyIds.length === 0 && resolved.length > 0) {
          setSelectedCompanyIds([String(resolved[0].id)]);
        }
        companiesLoadedRef.current = true;
      } catch (err) {
        console.error('Erro ao carregar empresas:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, currentStep]);

  const handleClose = () => {
    setCurrentStep('type');
    setSelectedReportType('by_items');
    setFilters(defaultFilters);
    setExportFormat('pdf');
    if (shelves.length === 0) shelvesLoadedRef.current = false;
    if (companies.length === 0) companiesLoadedRef.current = false;
    itemsLoadedRef.current = false;
    onClose();
  };

  const toggleCompanySelection = (companyId: string) => {
    setSelectedCompanyIds((prev) =>
      prev.includes(companyId) ? prev.filter((id) => id !== companyId) : [...prev, companyId]
    );
  };

  const handleNextStep = () => {
    if (currentStep === 'type') setCurrentStep('filters');
    else if (currentStep === 'filters') setCurrentStep('export');
  };

  const handlePreviousStep = () => {
    if (currentStep === 'filters') setCurrentStep('type');
    else if (currentStep === 'export') setCurrentStep('filters');
  };

  const selectedReportConfig = useMemo(
    () => reportTypes.find((t) => t.id === selectedReportType),
    [selectedReportType]
  );

  const handleExport = async () => {
    setLoading(true);
    try {
      let targetCompanies = selectedCompanies;
      if (targetCompanies.length === 0) {
        const list = companies.length > 0 ? companies : await companyService.getAllCompanies().catch(() => []);
        const active = (list || []).filter((c) => !c.status || c.status === 'ACTIVE');
        const resolved = active.length ? active : list || [];
        if (resolved.length > 0) {
          setCompanies(resolved);
          setSelectedCompanyIds([String(resolved[0].id)]);
          targetCompanies = [resolved[0]];
        }
      }

      const activeItems =
        previewItems.length > 0
          ? await stockService.getAllItems().catch(() => previewItems)
          : await stockService.getAllItems();
      let items = activeItems;
      if (!filters.onlyActive) {
        const inactiveRes = await stockService.searchItems({ active: false }, 0, 1000).catch(() => ({ content: [], totalElements: 0 }));
        const mapById = new Map<string, StockItem>();
        for (const it of activeItems) mapById.set(it.id, it);
        for (const it of inactiveRes.content || []) mapById.set(it.id, it);
        items = Array.from(mapById.values());
      }

      const movementsResult = await stockService
        .searchMovements({}, 0, 2000)
        .catch(() => ({ content: [], totalElements: 0 }));

      const companiesToRun: (Company | null)[] = targetCompanies.length > 0 ? targetCompanies : [null];
      let lastRowCount = 0;

      for (let i = 0; i < companiesToRun.length; i++) {
        const comp = companiesToRun[i];
        const suffix = companiesToRun.length > 1 ? (comp?.sigla || comp?.name || String(i + 1)) : (comp?.sigla || undefined);
        const result = await generateStockInventoryReport(items, movementsResult.content || [], {
          reportType: selectedReportType,
          filters,
          format: exportFormat,
          companyName: comp?.name || comp?.sigla || '',
          filenameSuffix: suffix,
          company: comp,
        });
        lastRowCount = result.rowCount;
        if (i < companiesToRun.length - 1) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }

      const companyNamesLabel = targetCompanies
        .map((c) => c.sigla || c.name)
        .filter(Boolean)
        .join(', ');

      toast({
        title: lastRowCount > 0 ? 'Relatório gerado!' : 'Relatório gerado (sem itens no filtro)',
        description:
          lastRowCount > 0
            ? `${companiesToRun.length} arquivo(s) em ${exportFormat.toUpperCase()} com ${lastRowCount} item(ns)${companyNamesLabel ? ` · ${companyNamesLabel}` : ''}.`
            : `Nenhum item encontrado na categoria/filtros selecionados (${companyNamesLabel || 'Geral'}). O arquivo foi gerado mesmo assim.`,
      });
      handleClose();
    } catch (error) {
      console.error('Erro ao gerar relatório de estoque:', error);
      const isServerDown = isConnectionError(error) || isServerUnavailableError(error);
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Não foi possível gerar o relatório. Tente novamente.';
      toast({
        title: isServerDown ? 'Servidor indisponível' : 'Erro',
        description: isServerDown ? getServerUnavailableMessage(error) : message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const sortOptions: { id: StockReportSortBy; label: string; hint: string; icon: React.ReactNode }[] = [
    {
      id: 'alphabetical',
      label: 'Ordem alfabética',
      hint: 'Item e subitem A → Z',
      icon: <Package className="w-4 h-4" />,
    },
    {
      id: 'last_registered',
      label: 'Último cadastrado',
      hint: 'Mais recentes no cadastro primeiro',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'last_movement',
      label: 'Última movimentação',
      hint: 'Itens movimentados recentemente primeiro',
      icon: <CalendarClock className="w-4 h-4" />,
    },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="bg-seguranca-graphite text-seguranca-lightgray border-gray-700 sm:max-w-4xl max-h-[95vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-seguranca-red/20 rounded-xl flex items-center justify-center shadow-inner">
              <FileText className="w-6 h-6 text-seguranca-red" />
            </div>
            <div>
              <DialogTitle className="text-2xl font-bold text-white tracking-tight">
                Relatórios de Estoque
              </DialogTitle>
              <DialogDescription className="text-gray-400 mt-1">
                Gere inventários por itens/subitens, localização e conferência física do almoxarifado.
              </DialogDescription>
            </div>
          </div>

          <div className="flex items-center gap-4 mt-8 px-2">
            {[
              { id: 'type', label: 'Tipo', icon: LayoutDashboard },
              { id: 'filters', label: 'Filtros', icon: Filter },
              { id: 'export', label: 'Exportar', icon: Download },
            ].map((step, idx) => {
              const Icon = step.icon;
              const isActive = currentStep === step.id;
              return (
                <React.Fragment key={step.id}>
                  <div
                    className={`flex items-center gap-2 transition-all duration-300 ${
                      isActive ? 'text-seguranca-red scale-105' : 'text-gray-500'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 ${
                        isActive ? 'border-seguranca-red bg-seguranca-red/10' : 'border-gray-700'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <span className="font-bold uppercase text-[10px] tracking-widest flex items-center gap-1">
                      <Icon className="w-3 h-3 hidden sm:inline" />
                      {step.label}
                    </span>
                  </div>
                  {idx < 2 && <div className="h-[2px] flex-1 bg-gray-700" />}
                </React.Fragment>
              );
            })}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-gray-600">
          {currentStep === 'type' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
              {reportTypes.map((type) => (
                <Card
                  key={type.id}
                  className={`relative cursor-pointer transition-all duration-200 hover:border-seguranca-red/50 ${
                    selectedReportType === type.id
                      ? 'ring-2 ring-seguranca-red bg-seguranca-red/5 border-seguranca-red/30'
                      : 'bg-seguranca-black border-gray-700 hover:bg-gray-800'
                  }`}
                  onClick={() => {
                    setSelectedReportType(type.id);
                    if (type.id === 'physical_check' || type.id === 'by_location') {
                      setFilters((prev) => ({ ...prev, groupByLocation: true, sortBy: 'alphabetical' }));
                    }
                  }}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      <div className={`p-3 rounded-lg shadow-sm ${type.color}`}>{type.icon}</div>
                      <div className="flex-1">
                        <h4 className="font-bold text-white mb-1">{type.title}</h4>
                        <p className="text-sm text-gray-400 leading-tight">{type.description}</p>
                      </div>
                      {selectedReportType === type.id && (
                        <CheckCircle2 className="w-5 h-5 text-seguranca-red shrink-0" />
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {currentStep === 'filters' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="p-4 bg-seguranca-black rounded-xl border border-gray-700 space-y-4">
                <h4 className="text-sm font-bold text-seguranca-red uppercase tracking-wider flex items-center gap-2">
                  <CalendarClock className="w-4 h-4" /> Ordenação
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {sortOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFilters({ ...filters, sortBy: opt.id })}
                      className={`text-left p-3 rounded-xl border-2 transition-all ${
                        filters.sortBy === opt.id
                          ? 'border-seguranca-red bg-seguranca-red/10'
                          : 'border-gray-700 bg-seguranca-graphite hover:border-gray-600'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1">
                        {opt.icon}
                        {opt.label}
                      </div>
                      <p className="text-[11px] text-gray-400">{opt.hint}</p>
                    </button>
                  ))}
                </div>
                {(selectedReportType === 'by_location' || selectedReportType === 'physical_check') && (
                  <p className="text-[11px] text-gray-500">
                    Na conferência por localização, o agrupamento por prateleira tem prioridade; a ordenação
                    alfabética vale dentro de cada local.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 bg-seguranca-black rounded-xl border border-gray-700 space-y-4">
                  <h4 className="text-sm font-bold text-seguranca-red uppercase tracking-wider flex items-center gap-2">
                    <Package className="w-4 h-4" /> Escopo
                  </h4>
                  <div className="space-y-2">
                    <Label className="text-xs text-gray-400">Categoria</Label>
                    <Select
                      value={filters.category || 'all'}
                      onValueChange={(v) =>
                        setFilters({
                          ...filters,
                          category: v === 'all' ? 'all' : (v as StockCategory),
                        })
                      }
                    >
                      <SelectTrigger className="bg-seguranca-graphite border-gray-700 text-white">
                        <SelectValue placeholder="Todas" />
                      </SelectTrigger>
                      <SelectContent className="bg-seguranca-graphite border-gray-700">
                        <SelectItem value="all">
                          Todas as categorias{previewItems.length > 0 ? ` (${categoryCounts.all})` : ''}
                        </SelectItem>
                        {Object.values(StockCategory).map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {StockCategoryLabels[cat]}
                            {previewItems.length > 0 ? ` (${categoryCounts[cat] ?? 0})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs text-gray-400">Localização (prateleira)</Label>
                    <Select
                      value={filters.shelfId || 'all'}
                      onValueChange={(v) =>
                        setFilters({ ...filters, shelfId: v === 'all' ? undefined : v })
                      }
                    >
                      <SelectTrigger className="bg-seguranca-graphite border-gray-700 text-white">
                        <SelectValue placeholder="Todas" />
                      </SelectTrigger>
                      <SelectContent className="bg-seguranca-graphite border-gray-700 max-h-[260px]">
                        <SelectItem value="all">Todas as localizações</SelectItem>
                        {shelves.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.identification || s.id}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="p-4 bg-seguranca-black rounded-xl border border-gray-700 space-y-4">
                  <h4 className="text-sm font-bold text-seguranca-red uppercase tracking-wider flex items-center gap-2">
                    <MapPin className="w-4 h-4" /> Opções de conferência
                  </h4>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm text-white">Somente ativos</p>
                      <p className="text-[11px] text-gray-500">Ignora itens inativos no cadastro</p>
                    </div>
                    <Switch
                      checked={filters.onlyActive}
                      onCheckedChange={(v) => setFilters({ ...filters, onlyActive: v })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-sm font-medium text-white">Filtro de Quantidade / Estoque Zerado</Label>
                    <Select
                      value={
                        filters.onlyZeroStock || filters.zeroStockFilter === 'zero'
                          ? 'zero'
                          : filters.zeroStockFilter === 'non_zero' || !filters.includeZeroStock
                            ? 'non_zero'
                            : 'all'
                      }
                      onValueChange={(v) => {
                        if (v === 'zero') {
                          setFilters({
                            ...filters,
                            zeroStockFilter: 'zero',
                            onlyZeroStock: true,
                            includeZeroStock: true,
                          });
                        } else if (v === 'non_zero') {
                          setFilters({
                            ...filters,
                            zeroStockFilter: 'non_zero',
                            onlyZeroStock: false,
                            includeZeroStock: false,
                          });
                        } else {
                          setFilters({
                            ...filters,
                            zeroStockFilter: 'all',
                            onlyZeroStock: false,
                            includeZeroStock: true,
                          });
                        }
                      }}
                    >
                      <SelectTrigger className="bg-seguranca-graphite border-gray-600 text-white">
                        <SelectValue placeholder="Selecione o filtro de zerados" />
                      </SelectTrigger>
                      <SelectContent className="bg-seguranca-graphite border-gray-600 text-white">
                        <SelectItem value="all">Todos os itens (com e sem estoque)</SelectItem>
                        <SelectItem value="zero">Somente itens ZERADOS (quantidade = 0)</SelectItem>
                        <SelectItem value="non_zero">Somente itens COM ESTOQUE (quantidade &gt; 0)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm text-white">Somente estoque baixo</p>
                      <p className="text-[11px] text-gray-500">Abaixo do mínimo cadastrado</p>
                    </div>
                    <Switch
                      checked={filters.onlyLowStock}
                      onCheckedChange={(v) => setFilters({ ...filters, onlyLowStock: v })}
                    />
                  </div>

                  {(selectedReportType === 'physical_check' || selectedReportType === 'by_location') && (
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-700">
                      <div>
                        <p className="text-sm text-white">Agrupar por localização</p>
                        <p className="text-[11px] text-gray-500">
                          Organiza o papel por prateleira para conferência física eficiente
                        </p>
                      </div>
                      <Switch
                        checked={filters.groupByLocation}
                        onCheckedChange={(v) => setFilters({ ...filters, groupByLocation: v })}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {currentStep === 'export' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              {/* Empresa(s) → seleção única ou múltipla */}
              <div className="bg-seguranca-black rounded-xl border border-gray-700 p-5 space-y-4">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-seguranca-yellow" />
                      Empresa(s) do relatório
                    </h3>
                    <p className="text-xs text-gray-400 mt-1">
                      Selecione uma ou mais empresas. Será gerado um relatório por empresa selecionada com o logo oficial no cabeçalho.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedCompanyIds(companies.map((c) => String(c.id)))}
                      className="h-7 text-xs border-gray-600 text-gray-300 hover:bg-gray-800"
                    >
                      Selecionar todas
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedCompanyIds([])}
                      className="h-7 text-xs border-gray-600 text-gray-300 hover:bg-gray-800"
                    >
                      Limpar
                    </Button>
                    <div className="w-24 h-14 rounded-lg bg-[#111827] border border-gray-600 flex items-center justify-center overflow-hidden shrink-0">
                      {selectedLogoUrl ? (
                        <img
                          src={selectedLogoUrl}
                          alt={primaryCompany?.name || 'Logo'}
                          className="max-w-full max-h-full object-contain p-1.5"
                        />
                      ) : (
                        <span className="text-[10px] text-seguranca-yellow font-bold uppercase text-center px-1 leading-tight">
                          {primaryCompany?.sigla || primaryCompany?.name || 'Sem logo'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {companies.length === 0 ? (
                    <p className="text-xs text-gray-400">Nenhuma empresa cadastrada</p>
                  ) : (
                    companies.map((c) => {
                      const idStr = String(c.id);
                      const checked = selectedCompanyIds.includes(idStr);
                      return (
                        <div
                          key={idStr}
                          onClick={() => toggleCompanySelection(idStr)}
                          className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                            checked
                              ? 'border-seguranca-red bg-seguranca-red/10 text-white'
                              : 'border-gray-700 bg-seguranca-graphite/60 text-gray-300 hover:border-gray-500'
                          }`}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleCompanySelection(idStr)}
                            className="border-gray-500 data-[state=checked]:bg-seguranca-red data-[state=checked]:border-seguranca-red"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold truncate">
                              {c.sigla ? `${c.sigla} — ${c.name}` : c.name}
                            </p>
                            {(c.cnpj || c.city) && (
                              <p className="text-[11px] text-gray-400 truncate">
                                {[c.cnpj ? `CNPJ ${c.cnpj}` : null, c.city].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white">Formato do Arquivo</h3>
                  <div className="grid grid-cols-1 gap-3">
                    <button
                      type="button"
                      onClick={() => setExportFormat('pdf')}
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 transition-all ${
                        exportFormat === 'pdf'
                          ? 'border-seguranca-red bg-seguranca-red/10'
                          : 'border-gray-700 bg-seguranca-black hover:border-gray-600'
                      }`}
                    >
                      <div className="w-12 h-12 bg-red-500/20 rounded-lg flex items-center justify-center">
                        <FileText className="w-6 h-6 text-red-400" />
                      </div>
                      <div className="text-left">
                        <span className="block font-bold text-white">Documento PDF</span>
                        <span className="text-xs text-gray-400">Ideal para imprimir e conferir no almoxarifado</span>
                      </div>
                      {exportFormat === 'pdf' && (
                        <CheckCircle2 className="w-5 h-5 text-seguranca-red ml-auto" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setExportFormat('excel')}
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 transition-all ${
                        exportFormat === 'excel'
                          ? 'border-seguranca-red bg-seguranca-red/10'
                          : 'border-gray-700 bg-seguranca-black hover:border-gray-600'
                      }`}
                    >
                      <div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center">
                        <Download className="w-6 h-6 text-green-400" />
                      </div>
                      <div className="text-left">
                        <span className="block font-bold text-white">Planilha Excel</span>
                        <span className="text-xs text-gray-400">
                          Colunas de Qtd Física / Diferença para digitar a contagem
                        </span>
                      </div>
                      {exportFormat === 'excel' && (
                        <CheckCircle2 className="w-5 h-5 text-seguranca-red ml-auto" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="bg-seguranca-black rounded-xl border border-gray-700 p-6 space-y-4">
                  <h3 className="text-lg font-bold text-white border-b border-gray-700 pb-2">
                    Resumo da Configuração
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-gray-400 text-sm">Empresa(s)</span>
                      <span className="text-white text-sm font-medium truncate max-w-[180px]">
                        {selectedCompanies.length > 0
                          ? selectedCompanies.map((c) => c.sigla || c.name).join(', ')
                          : 'Padrão'}
                      </span>
                    </div>
                    {matchingRowCount !== null && (
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-gray-400 text-sm">Itens no filtro</span>
                        <Badge
                          variant="outline"
                          className={
                            matchingRowCount > 0
                              ? 'text-emerald-400 border-emerald-500/40'
                              : 'text-amber-400 border-amber-500/40'
                          }
                        >
                          {matchingRowCount} item(ns)
                        </Badge>
                      </div>
                    )}
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-gray-400 text-sm">Tipo</span>
                      <Badge variant="outline" className="text-seguranca-red border-seguranca-red/30">
                        {selectedReportConfig?.title}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-gray-400 text-sm">Ordenação</span>
                      <span className="text-white text-sm font-medium">
                        {sortOptions.find((o) => o.id === filters.sortBy)?.label}
                      </span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-gray-400 text-sm">Categoria</span>
                      <span className="text-white text-sm">
                        {filters.category && filters.category !== 'all'
                          ? StockCategoryLabels[filters.category]
                          : 'Todas'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-gray-400 text-sm">Localização</span>
                      <span className="text-white text-sm truncate max-w-[180px]">
                        {filters.shelfId
                          ? shelves.find((s) => s.id === filters.shelfId)?.identification || 'Filtrada'
                          : 'Todas'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-gray-400 text-sm">Formato</span>
                      <span className="text-white text-sm uppercase font-semibold">{exportFormat}</span>
                    </div>
                  </div>
                  <div className="pt-4 mt-2 border-t border-gray-700">
                    <p className="text-[10px] text-gray-500 leading-relaxed">
                      Cabeçalho com logo da empresa e rodapé centralizado no padrão oficial
                      (nome, endereço, telefone/e-mail e CNPJ sob a linha do template).
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 bg-seguranca-black/50 border-t border-gray-700 flex justify-between items-center">
          <Button
            variant="ghost"
            onClick={currentStep === 'type' ? handleClose : handlePreviousStep}
            className="text-gray-400 hover:text-white"
          >
            {currentStep === 'type' ? 'Cancelar' : 'Voltar'}
          </Button>

          <div className="flex gap-3">
            {currentStep !== 'export' ? (
              <Button
                onClick={handleNextStep}
                className="bg-seguranca-red hover:bg-seguranca-red/80 px-8 font-bold"
              >
                Próximo Passo
              </Button>
            ) : (
              <Button
                onClick={handleExport}
                disabled={loading}
                className="bg-seguranca-red hover:bg-seguranca-red/80 px-8 font-bold min-w-[160px]"
              >
                {loading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Gerando...
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Download className="w-4 h-4" />
                    Gerar e Baixar
                  </div>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default StockReportModal;
