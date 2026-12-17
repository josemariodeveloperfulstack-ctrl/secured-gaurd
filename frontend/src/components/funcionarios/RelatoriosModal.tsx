import React, { useState, useMemo, useDeferredValue, useRef, useEffect } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
    Download,
    Filter,
    FileSpreadsheet,
    FileText,
    Loader2,
    CheckCircle2,
    Briefcase,
    Building2,
    CalendarDays,
    UserCheck,
    Users,
    Stethoscope,
    Brain,
    ChevronDown,
    ChevronUp,
    RefreshCcw,
    Calendar,
    Shield,
    AlertCircle
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { employeeService, mapBankDataFromApi } from '@/services/employeeService';
import { Employee } from '@/types/employee';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { DatePicker } from '@/components/ui/date-picker';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";
import { formatDate as formatSystemDate } from '@/utils/formatters';
import { parseDateFromBackend } from '@/utils/dateUtils';

/** Colunas disponíveis para o relatório PDF (chave usada no backend, label exibido) */
const REPORT_COLUMNS: { key: string; label: string }[] = [
    { key: 'name', label: 'Nome' },
    { key: 'registrationNumber', label: 'Matrícula' },
    { key: 'position', label: 'Cargo' },
    { key: 'workPost', label: 'Setor de Trabalho' },
    { key: 'company', label: 'Empresa' },
    { key: 'status', label: 'Status' },
    { key: 'previousStatus', label: 'Status/Vínculo Anterior' },
    { key: 'cpf', label: 'CPF' },
    { key: 'rg', label: 'RG' },
    { key: 'birthDate', label: 'Data Nasc.' },
    { key: 'hireDate', label: 'Admissão' },
    { key: 'terminationDate', label: 'Data Rescisão' },
    { key: 'terminationReason', label: 'Motivo Demissão' },
    { key: 'email', label: 'E-mail' },
    { key: 'phone', label: 'Telefone' },
    { key: 'sexo', label: 'Gênero' },
    { key: 'maritalStatus', label: 'Estado Civil' },
    { key: 'salario', label: 'Salário' },
    { key: 'ctps', label: 'CTPS' },
    { key: 'pis', label: 'PIS' },
    { key: 'cbo', label: 'CBO' },
    { key: 'matriculaEsocial', label: 'Matr. eSocial' },
    { key: 'cnhNumber', label: 'CNH' },
    { key: 'cnhCategory', label: 'Categ. CNH' },
    { key: 'cnhExpirationDate', label: 'Validade CNH' },
    { key: 'exameMedicoVencimento', label: 'Próx. ASO' },
    { key: 'laudoPsicologicoData', label: 'Data Laudo Psicológico' },
    { key: 'laudoPsicologicoVencimento', label: 'Venc. Laudo Psicológico' },
    { key: 'laudoPsicologicoResultado', label: 'Res. Laudo Psicológico' },
    { key: 'proximasFeriasVencimento', label: 'Venc. Férias' },
    { key: 'address', label: 'Endereço' },
    { key: 'nationality', label: 'Nacionalidade' },
    { key: 'motherName', label: 'Nome Mãe' },
    { key: 'fatherName', label: 'Nome Pai' },
    { key: 'escalaTrabalho', label: 'Escala' },
    { key: 'horarioTrabalho', label: 'Horário' },
    { key: 'bankAccount', label: 'Conta Bancária' },
    { key: 'pixKey', label: 'Chave PIX' },
];

const DEFAULT_PDF_COLUMNS = ['name', 'registrationNumber', 'position', 'workPost', 'company', 'status', 'bankAccount', 'pixKey'];

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
    { value: 'ACTIVE', label: 'Ativos' },
    { value: 'INACTIVE', label: 'Inativos' },
    { value: 'VACATION', label: 'Em Férias' },
    { value: 'MATERNITY_LEAVE', label: 'Licença Maternidade' },
    { value: 'MEDICAL_CERTIFICATE', label: 'Atestado Médico' },
    { value: 'INSS_LEAVE', label: 'Afastamento INSS' },
    { value: 'TERMINATED', label: 'Demitidos' },
    { value: 'SUSPENDED', label: 'Suspensos' },
    { value: 'SUB_JUDICE', label: 'Sub Júdice' },
];

interface RelatoriosModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employees: Employee[];
    filterCompanies?: Array<{ id: string; name?: string; sigla?: string }>;
    filterWorkPosts?: Array<{ id: string; name: string }>;
    filterPositions?: Array<{ id: string; name: string }>;
    initialStatuses?: string[];
    initialCompanies?: string[];
    initialPositions?: string[];
    initialSectors?: string[];
    initialHireDateFrom?: string;
    initialHireDateTo?: string;
    initialTerminationDateFrom?: string;
    initialTerminationDateTo?: string;
}

export function RelatoriosModal({
    open,
    onOpenChange,
    employees,
    filterCompanies,
    filterWorkPosts,
    filterPositions,
    initialStatuses,
    initialCompanies,
    initialPositions,
    initialSectors,
    initialHireDateFrom,
    initialHireDateTo,
    initialTerminationDateFrom,
    initialTerminationDateTo
}: RelatoriosModalProps) {
    const { user } = useAuth();
    const [statusFilters, setStatusFilters] = useState<string[]>([]);
    const [asoFilter, setAsoFilter] = useState<string>('all');
    const [laudoFilter, setLaudoFilter] = useState<string>('all');
    const [companyFilters, setCompanyFilters] = useState<string[]>([]);
    const [workPostFilters, setWorkPostFilters] = useState<string[]>([]);
    const [positionFilters, setPositionFilters] = useState<string[]>([]);
    const [genderFilter, setGenderFilter] = useState<string>('all');
    const [terminationReasonFilter, setTerminationReasonFilter] = useState<string>('all');
    const [feriasFilter, setFeriasFilter] = useState<string>('all');

    // New Date Filters
    const [hireDateStart, setHireDateStart] = useState<Date | undefined>(undefined);
    const [hireDateEnd, setHireDateEnd] = useState<Date | undefined>(undefined);
    const [termDateStart, setTermDateStart] = useState<Date | undefined>(undefined);
    const [termDateEnd, setTermDateEnd] = useState<Date | undefined>(undefined);

    const [isGenerating, setIsGenerating] = useState(false);
    const [isFiltersOpen, setIsFiltersOpen] = useState(true);
    const [isColumnsOpen, setIsColumnsOpen] = useState(false);
    const [isOrganizationOpen, setIsOrganizationOpen] = useState(false);
    const [groupBy, setGroupBy] = useState<'FUNCIONARIO' | 'POSTO_TRABALHO'>('FUNCIONARIO');
    const [orderBy, setOrderBy] = useState<'FUNCIONARIO' | 'POSTO_TRABALHO'>('FUNCIONARIO');
    const [progress, setProgress] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);
    const cancelRef = useRef(false);

    // Colunas selecionadas para o PDF (Set para lookup rápido)
    const [selectedColumns, setSelectedColumns] = useState<Set<string>>(() => new Set(DEFAULT_PDF_COLUMNS));

    const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
    const [isLoadingAll, setIsLoadingAll] = useState(false);

    // Sincroniza filtros com os filtros da tela principal ao abrir e busca todos os funcionários
    useEffect(() => {
        if (open) {
            // Status inicial (suporta múltipla seleção)
            if (initialStatuses && initialStatuses.length > 0) {
                const valid = initialStatuses.filter(s => s && s !== 'all');
                setStatusFilters(valid);
            } else {
                setStatusFilters([]);
            }

            // Empresas iniciais
            if (initialCompanies && initialCompanies.length > 0) {
                const valid = initialCompanies.filter(c => c && c !== 'all');
                if (valid.length > 0) {
                    const mapped = valid.map(cId => {
                        const found = filterCompanies?.find(c => String(c.id) === String(cId));
                        return found ? (found.sigla || found.name || cId) : cId;
                    });
                    setCompanyFilters(mapped);
                } else {
                    setCompanyFilters([]);
                }
            } else {
                setCompanyFilters([]);
            }

            // Cargos iniciais
            if (initialPositions && initialPositions.length > 0) {
                const valid = initialPositions.filter(p => p && p !== 'all');
                if (valid.length > 0) {
                    const mapped = valid.map(pId => {
                        const found = filterPositions?.find(p => String(p.id) === String(pId));
                        return found ? found.name : pId;
                    });
                    setPositionFilters(mapped);
                } else {
                    setPositionFilters([]);
                }
            } else {
                setPositionFilters([]);
            }

            // Setores iniciais
            if (initialSectors && initialSectors.length > 0) {
                const valid = initialSectors.filter(s => s && s !== 'all');
                setWorkPostFilters(valid);
            } else {
                setWorkPostFilters([]);
            }

            // Intervalo de Admissão inicial
            if (initialHireDateFrom) {
                const parsed = parseDateFromBackend(initialHireDateFrom);
                setHireDateStart(parsed || undefined);
            } else {
                setHireDateStart(undefined);
            }
            if (initialHireDateTo) {
                const parsed = parseDateFromBackend(initialHireDateTo);
                setHireDateEnd(parsed || undefined);
            } else {
                setHireDateEnd(undefined);
            }

            // Intervalo de Rescisão inicial
            if (initialTerminationDateFrom) {
                const parsed = parseDateFromBackend(initialTerminationDateFrom);
                setTermDateStart(parsed || undefined);
            } else {
                setTermDateStart(undefined);
            }
            if (initialTerminationDateTo) {
                const parsed = parseDateFromBackend(initialTerminationDateTo);
                setTermDateEnd(parsed || undefined);
            } else {
                setTermDateEnd(undefined);
            }

            // Outros filtros
            setAsoFilter('all');
            setLaudoFilter('all');
            setGenderFilter('all');
            setTerminationReasonFilter('all');
            setFeriasFilter('all');

            const fetchAll = async () => {
                setIsLoadingAll(true);
                try {
                    // Fetch up to 10000 employees for the report
                    const data = await employeeService.fetchAllEmployeesForReport();
                    setAllEmployees(data);
                } catch (e) {
                    console.error('Erro ao buscar todos os funcionários para relatório:', e);
                } finally {
                    setIsLoadingAll(false);
                }
            };
            fetchAll();
        } else {
            // Clear when closed to save memory
            setAllEmployees([]);
        }
    }, [open]);

    // Optimized: Pre-process employees to have numeric timestamps for lightning-fast filtering
    const processedEmployees = useMemo(() => {
        const toLocalDayTime = (dateVal?: string | Date | null) => {
            if (!dateVal) return undefined;
            if (dateVal instanceof Date) {
                if (isNaN(dateVal.getTime())) return undefined;
                const d = new Date(dateVal);
                d.setHours(0, 0, 0, 0);
                return d.getTime();
            }
            const dateStr = String(dateVal).trim();
            if (dateStr.includes('/')) {
                const parts = dateStr.split('/');
                if (parts.length === 3) {
                    const d = parseInt(parts[0], 10);
                    const m = parseInt(parts[1], 10) - 1;
                    const y = parseInt(parts[2], 10);
                    const date = new Date(y, m, d, 12, 0, 0);
                    if (!isNaN(date.getTime())) {
                        date.setHours(0, 0, 0, 0);
                        return date.getTime();
                    }
                }
            }
            const parsed = parseDateFromBackend(dateStr);
            if (!parsed) return undefined;
            parsed.setHours(0, 0, 0, 0);
            return parsed.getTime();
        };

        const sourceList = allEmployees.length > 0 ? allEmployees : (employees || []);

        return sourceList.map(emp => {
            const hireTime = toLocalDayTime(emp.hireDate);
            const termTime = toLocalDayTime(emp.dataRescisao || emp.terminationDate);
            const asoTime = toLocalDayTime(emp.exameMedicoVencimento);
            const laudoVencTime = toLocalDayTime(emp.laudoPsicologicoVencimento);
            const feriasVencTime = toLocalDayTime(emp.proximasFeriasVencimento);

            return {
                ...emp,
                _hireTime: hireTime,
                _termTime: termTime,
                _asoTime: asoTime,
                _laudoVencTime: laudoVencTime,
                _feriasVencTime: feriasVencTime
            };
        });
    }, [allEmployees, employees]);

    const getCompanyLabel = (emp: Employee) =>
        emp.company?.sigla || emp.company?.name || emp.empresaNome || '';

    // Extract unique filter options from the employees list or use provided full lists
    const { companies, workPosts, positions } = useMemo(() => {
        const comps = new Set<string>();
        const posts = new Set<string>();
        const pos = new Set<string>();

        if (filterCompanies) {
            filterCompanies.forEach(c => {
                const label = c.sigla || c.name || '';
                if (label) comps.add(label);
            });
        }
        if (filterWorkPosts) {
            filterWorkPosts.forEach(wp => {
                if (wp.name) posts.add(wp.name);
            });
        }
        if (filterPositions) {
            filterPositions.forEach(p => {
                if (p.name) pos.add(p.name);
            });
        }

        const sourceList = allEmployees.length > 0 ? allEmployees : (employees || []);
        sourceList.forEach(emp => {
            const cName = getCompanyLabel(emp);
            if (cName) comps.add(cName);

            let wpName = typeof emp.workPost === 'string' ? emp.workPost : emp.workPost?.name;
            if (!wpName && emp.department?.name) {
                wpName = emp.department.name;
            }
            if (wpName) posts.add(wpName);

            const posName = typeof emp.position === 'string' ? emp.position : emp.position?.name;
            if (posName) pos.add(posName);
        });

        return {
            companies: Array.from(comps).sort(),
            workPosts: Array.from(posts).sort(),
            positions: Array.from(pos).sort(),
        };
    }, [allEmployees, employees, filterCompanies, filterWorkPosts, filterPositions]);

    // Use deferred value for filtering to keep UI responsive.
    // O objeto precisa ser memoizado: um literal novo a cada render faz o
    // useDeferredValue agendar outra atualização indefinidamente (loop de render).
    const currentFilters = useMemo(() => ({
        status: statusFilters,
        aso: asoFilter,
        laudo: laudoFilter,
        company: companyFilters,
        workPost: workPostFilters,
        position: positionFilters,
        gender: genderFilter,
        terminationReason: terminationReasonFilter,
        hireDateStart,
        hireDateEnd,
        termDateStart,
        termDateEnd,
        ferias: feriasFilter
    }), [
        statusFilters, asoFilter, laudoFilter, companyFilters, workPostFilters,
        positionFilters, genderFilter, terminationReasonFilter, hireDateStart,
        hireDateEnd, termDateStart, termDateEnd, feriasFilter
    ]);
    const deferredFilters = useDeferredValue(currentFilters);

    const normalizeStatus = (status?: string) => (status || '').toUpperCase().trim();

    const formatFilterDate = (date?: Date) =>
        date ? date.toLocaleDateString('pt-BR') : '';

    const getStatusLabel = (status: string) => {
        switch (status) {
            case 'ACTIVE': return 'Ativo';
            case 'INACTIVE': return 'Inativo';
            case 'VACATION': return 'Férias';
            case 'MATERNITY_LEAVE': return 'Licença Maternidade';
            case 'MEDICAL_CERTIFICATE': return 'Atestado';
            case 'INSS_LEAVE': return 'Afastamento INSS';
            case 'TERMINATED': return 'Demitido';
            case 'SUSPENDED': return 'Suspenso';
            case 'SUB_JUDICE': return 'Sub Júdice';
            default: return status || 'Desconhecido';
        }
    };

    const buildFilterSummary = (): string => {
        const parts: string[] = [];
        if (statusFilters.length > 0) {
            parts.push(`Status: ${statusFilters.map(getStatusLabel).join(', ')}`);
        }
        if (companyFilters.length > 0) parts.push(`Empresa: ${companyFilters.join(', ')}`);
        if (workPostFilters.length > 0) parts.push(`Setor: ${workPostFilters.join(', ')}`);
        if (positionFilters.length > 0) parts.push(`Cargo: ${positionFilters.join(', ')}`);
        if (genderFilter !== 'all') {
            const genderLabels: Record<string, string> = { M: 'Masculino', F: 'Feminino', OUTRO: 'Outro' };
            parts.push(`Gênero: ${genderLabels[genderFilter] || genderFilter}`);
        }
        if (asoFilter !== 'all') {
            const asoLabels: Record<string, string> = {
                valido: 'ASO válido',
                vencido: 'ASO vencido',
                sem_aso: 'Sem ASO informado',
            };
            parts.push(`ASO: ${asoLabels[asoFilter] || asoFilter}`);
        }
        if (laudoFilter !== 'all') {
            const laudoLabels: Record<string, string> = {
                valido: 'Laudo Psicológico válido',
                vencido: 'Laudo Psicológico vencido',
                sem_laudo: 'Sem Laudo informado',
            };
            parts.push(`Laudo Psicológico: ${laudoLabels[laudoFilter] || laudoFilter}`);
        }
        if (feriasFilter !== 'all') {
            parts.push(`Férias: ${feriasFilter === 'vencidas' ? 'Vencidas' : 'A vencer (90 dias)'}`);
        }
        if (hireDateStart || hireDateEnd) {
            const from = formatFilterDate(hireDateStart);
            const to = formatFilterDate(hireDateEnd);
            if (from && to) parts.push(`Admissão: ${from} a ${to}`);
            else if (from) parts.push(`Admissão a partir de ${from}`);
            else if (to) parts.push(`Admissão até ${to}`);
        }
        if (termDateStart || termDateEnd) {
            const from = formatFilterDate(termDateStart);
            const to = formatFilterDate(termDateEnd);
            if (from && to) parts.push(`Rescisão: ${from} a ${to}`);
            else if (from) parts.push(`Rescisão a partir de ${from}`);
            else if (to) parts.push(`Rescisão até ${to}`);
        }
        const isOnlyActiveStatus = statusFilters.length === 1 && statusFilters[0] === 'ACTIVE';
        if (terminationReasonFilter !== 'all' && !isOnlyActiveStatus) {
            parts.push(`Motivo demissão: ${terminationReasonFilter}`);
        }
        return parts.join(' | ');
    };

    // Handle Filtering with optimized logic using pre-calculated timestamps
    const filteredEmployees = useMemo(() => {
        const todayTime = new Date().setHours(0, 0, 0, 0);
        const in90Days = todayTime + 90 * 24 * 60 * 60 * 1000;

        // Pre-convert filter dates to timestamps once per memo update.
        // O DatePicker mantém a hora atual na data escolhida; sem normalizar,
        // admissões/rescisões do próprio dia inicial ficariam de fora do filtro.
        const hStart = deferredFilters.hireDateStart ? new Date(deferredFilters.hireDateStart).setHours(0, 0, 0, 0) : undefined;
        const hEnd = deferredFilters.hireDateEnd ? new Date(deferredFilters.hireDateEnd).setHours(23, 59, 59, 999) : undefined;
        const tStart = deferredFilters.termDateStart ? new Date(deferredFilters.termDateStart).setHours(0, 0, 0, 0) : undefined;
        const tEnd = deferredFilters.termDateEnd ? new Date(deferredFilters.termDateEnd).setHours(23, 59, 59, 999) : undefined;

        return processedEmployees.filter(emp => {
            // Status Filter (suporta múltipla seleção; vazio = todos)
            if (deferredFilters.status.length > 0 && !deferredFilters.status.includes(normalizeStatus(emp.status))) return false;

            // ASO Filter
            if (deferredFilters.aso !== 'all') {
                if (!emp._asoTime) {
                    return deferredFilters.aso === 'sem_aso';
                }

                const isExpired = emp._asoTime < todayTime;

                if (deferredFilters.aso === 'vencido' && !isExpired) return false;
                if (deferredFilters.aso === 'valido' && isExpired) return false;
                if (deferredFilters.aso === 'sem_aso') return false;
            }

            // Laudo Psicológico Filter
            if (deferredFilters.laudo !== 'all') {
                if (!emp._laudoVencTime) {
                    return deferredFilters.laudo === 'sem_laudo';
                }

                const isExpired = emp._laudoVencTime < todayTime;

                if (deferredFilters.laudo === 'vencido' && !isExpired) return false;
                if (deferredFilters.laudo === 'valido' && isExpired) return false;
                if (deferredFilters.laudo === 'sem_laudo') return false;
            }

            // Company Filter (insensível a maiúsculas, compara por sigla, nome ou ID)
            if (deferredFilters.company.length > 0) {
                const empSigla = (emp.company?.sigla || '').trim().toUpperCase();
                const empName = (emp.company?.name || emp.empresaNome || '').trim().toUpperCase();
                const empCompId = emp.company?.id ? String(emp.company.id).trim().toUpperCase() : '';

                const matches = deferredFilters.company.some(filterItem => {
                    const f = (filterItem || '').trim().toUpperCase();
                    if (!f) return false;
                    return (
                        (empCompId && f === empCompId) ||
                        (empSigla && f === empSigla) ||
                        (empName && f === empName) ||
                        (empSigla && (f.includes(empSigla) || empSigla.includes(f))) ||
                        (empName && (f.includes(empName) || empName.includes(f)))
                    );
                });
                if (!matches) return false;
            }

            // WorkPost Filter (insensível a maiúsculas)
            if (deferredFilters.workPost.length > 0) {
                let wpName = typeof emp.workPost === 'string' ? emp.workPost : emp.workPost?.name;
                if (!wpName && emp.department?.name) {
                    wpName = emp.department.name;
                }
                const cleanWp = (wpName || '').trim().toUpperCase();
                const matches = deferredFilters.workPost.some(filterItem => {
                    const f = (filterItem || '').trim().toUpperCase();
                    if (!f) return false;
                    return f === cleanWp || cleanWp.includes(f) || f.includes(cleanWp);
                });
                if (!matches) return false;
            }

            // Position Filter (insensível a maiúsculas)
            if (deferredFilters.position.length > 0) {
                const posName = (typeof emp.position === 'string' ? emp.position : emp.position?.name || '').trim().toUpperCase();
                const posId = (typeof emp.position === 'object' && emp.position?.id) ? String(emp.position.id).trim().toUpperCase() : '';
                const matches = deferredFilters.position.some(filterItem => {
                    const f = (filterItem || '').trim().toUpperCase();
                    if (!f) return false;
                    return f === posName || (posId && posId === f) || posName.includes(f) || f.includes(posName);
                });
                if (!matches) return false;
            }

            // Gender Filter
            if (deferredFilters.gender !== 'all') {
                const empGender = emp.sexo || emp.gender || '';
                if (empGender !== deferredFilters.gender && !empGender.startsWith(deferredFilters.gender.charAt(0))) return false;
            }

            // Motivo demissão: ignorar quando filtro de status é somente ativos
            const isOnlyActiveStatus = deferredFilters.status.length === 1 && deferredFilters.status[0] === 'ACTIVE';
            if (deferredFilters.terminationReason !== 'all' && !isOnlyActiveStatus) {
                if (emp.terminationReason !== deferredFilters.terminationReason) return false;
            }

            // Hire Date Range Filter
            if (hStart || hEnd) {
                if (!emp._hireTime) return false;
                if (hStart && emp._hireTime < hStart) return false;
                if (hEnd && emp._hireTime > hEnd) return false;
            }

            // Termination Date Range Filter
            if (tStart || tEnd) {
                if (!emp._termTime) return false;
                if (tStart && emp._termTime < tStart) return false;
                if (tEnd && emp._termTime > tEnd) return false;
            }

            // Férias: Férias Vencidas (data limite já passou) / A Vencer (data limite nos próximos 90 dias)
            if (deferredFilters.ferias !== 'all') {
                const ft = (emp as { _feriasVencTime?: number })._feriasVencTime;
                if (deferredFilters.ferias === 'vencidas') {
                    if (ft == null) return false;
                    if (ft >= todayTime) return false; // só quem já passou do prazo
                } else if (deferredFilters.ferias === 'a_vencer') {
                    if (ft == null) return false;
                    if (ft < todayTime || ft > in90Days) return false; // vence entre hoje e 90 dias
                }
            }

            return true;
        });
    }, [
        processedEmployees,
        deferredFilters
    ]);

    // Helper to process data in chunks and update progress
    const processDataInChunks = async <T, R>(items: T[], mapper: (item: T) => R, chunkSize: number = 100): Promise<R[]> => {
        const results: R[] = [];
        const total = items.length;

        for (let i = 0; i < total; i += chunkSize) {
            const chunk = items.slice(i, i + chunkSize);
            const chunkResults = chunk.map(mapper);
            results.push(...chunkResults);

            if (cancelRef.current) {
                throw new Error('Processo cancelado pelo usuário');
            }

            // Progress from 30% to 100%
            setProgress(30 + Math.round(((i + chunk.length) / total) * 70));
            // Let the UI breathe and show the progress modal
            await new Promise(resolve => setTimeout(resolve, 5));
        }

        return results;
    };

    const handleExportExcel = async () => {
        setIsGenerating(true);
        setIsProcessing(true);
        setProgress(0);
        cancelRef.current = false;

        try {
            await new Promise(resolve => setTimeout(resolve, 100)); // Small delay to allow UI to update

            // Obter os IDs dos funcionários filtrados
            const employeeIds = filteredEmployees.map(e => e.id);
            
            if (employeeIds.length === 0) {
                window.alert('Nenhum funcionário encontrado com os filtros atuais.');
                return;
            }

            // Buscar os dados completos do backend em chunks para evitar sobrecarga
            const fullEmployeesData: any[] = [];
            const chunkSize = 500;
            for (let i = 0; i < employeeIds.length; i += chunkSize) {
                if (cancelRef.current) throw new Error('Processo cancelado pelo usuário');
                const chunkIds = employeeIds.slice(i, i + chunkSize);
                const chunkData = await employeeService.getFullDataForExport(chunkIds);
                if (chunkData && chunkData.length > 0) {
                    fullEmployeesData.push(...chunkData);
                }
                setProgress(Math.round(((i + chunkIds.length) / employeeIds.length) * 30)); // First 30% is fetching data
            }

            if (fullEmployeesData.length === 0) {
                window.alert('Não foi possível carregar os dados dos funcionários.');
                return;
            }

            const columnsToUse = selectedColumns.size > 0 ? Array.from(selectedColumns) : DEFAULT_PDF_COLUMNS;

            // Ordenar dados antes de mapear
            fullEmployeesData.sort((a, b) => {
                let aPost = typeof a.workPost === 'string' ? a.workPost : (a.workPost?.name || a.department?.name || '');
                let bPost = typeof b.workPost === 'string' ? b.workPost : (b.workPost?.name || b.department?.name || '');
                aPost = String(aPost).trim() || 'Z_NÃO ALOCADO';
                bPost = String(bPost).trim() || 'Z_NÃO ALOCADO';

                const aName = (a.name || '').toLowerCase();
                const bName = (b.name || '').toLowerCase();

                if (orderBy === 'POSTO_TRABALHO') {
                    const postCompare = aPost.localeCompare(bPost);
                    if (postCompare !== 0) return postCompare;
                }
                
                return aName.localeCompare(bName);
            });

            let dataToExport = await processDataInChunks(fullEmployeesData, (emp) => {
                const formatReportDate = (dateStr?: string | null) =>
                    dateStr ? formatSystemDate(dateStr) : '';
                const getAddress = (addr: any) => {
                    if (!addr) return '';
                    if (typeof addr === 'string') return addr;
                    return `${addr.street || ''}, ${addr.number || ''} ${addr.complement ? `- ${addr.complement}` : ''} - ${addr.neighborhood || ''}, ${addr.city || ''}/${addr.state || ''} CEP: ${addr.zipCode || ''}`;
                };

                const row: any = {};
                
                if (columnsToUse.includes('name')) row['Nome'] = emp.name;
                if (columnsToUse.includes('registrationNumber')) row['Matrícula'] = emp.matricula || emp.registrationNumber || '';
                if (columnsToUse.includes('position')) row['Cargo'] = typeof emp.position === 'string' ? emp.position : emp.position?.name || '';
                if (columnsToUse.includes('workPost')) {
                    const wp = typeof emp.workPost === 'string' ? emp.workPost : (emp.workPost?.name || emp.department?.name || '');
                    row['Setor de Trabalho'] = wp && String(wp).trim() ? wp : 'Não alocado';
                }
                if (columnsToUse.includes('company')) row['Empresa'] = emp.company?.sigla || emp.company?.name || emp.empresaNome || '';
                if (columnsToUse.includes('status')) row['Status'] = getStatusLabel(emp.status);
                if (columnsToUse.includes('previousStatus')) {
                    const prevDateStr = emp.previousTerminationDate ? formatReportDate(emp.previousTerminationDate) : '';
                    const prevStatusLabel = emp.previousStatus === 'TERMINATED' ? 'Demitido' : (emp.previousStatus || '');
                    const prevParts = [
                        prevStatusLabel,
                        prevDateStr ? `em ${prevDateStr}` : '',
                        emp.previousWorkPostName ? `(${emp.previousWorkPostName})` : ''
                    ].filter(Boolean).join(' ');
                    row['Status/Vínculo Anterior'] = prevParts || 'Nenhum';
                }
                if (columnsToUse.includes('cpf')) row['CPF'] = emp.cpf || (emp as any).document || '';
                if (columnsToUse.includes('rg')) row['RG'] = emp.rg || '';
                if (columnsToUse.includes('birthDate')) row['Data Nasc.'] = formatReportDate(emp.birthDate);
                if (columnsToUse.includes('hireDate')) row['Admissão'] = formatReportDate(emp.hireDate);
                if (columnsToUse.includes('terminationDate')) row['Data Rescisão'] = formatReportDate(emp.dataRescisao || emp.terminationDate);
                if (columnsToUse.includes('terminationReason')) row['Motivo Demissão'] = emp.terminationReason || '';
                if (columnsToUse.includes('email')) row['E-mail'] = emp.email || '';
                if (columnsToUse.includes('phone')) row['Telefone'] = emp.phone || emp.telefoneContato || '';
                if (columnsToUse.includes('sexo')) row['Gênero'] = emp.sexo || emp.gender || '';
                if (columnsToUse.includes('maritalStatus')) row['Estado Civil'] = emp.maritalStatus || '';
                if (columnsToUse.includes('salario')) {
                    if (emp.salario !== null && emp.salario !== undefined && emp.salario !== '') {
                        const parsed = typeof emp.salario === 'number' ? emp.salario : parseFloat(String(emp.salario).replace(/\./g, '').replace(',', '.'));
                        row['Salário'] = !isNaN(parsed)
                            ? `R$ ${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(parsed)}`
                            : String(emp.salario);
                    } else {
                        row['Salário'] = '';
                    }
                }
                if (columnsToUse.includes('ctps')) row['CTPS'] = emp.ctps || '';
                if (columnsToUse.includes('pis')) row['PIS'] = emp.pis || '';
                if (columnsToUse.includes('cbo')) row['CBO'] = emp.cbo || '';
                if (columnsToUse.includes('matriculaEsocial')) row['Matr. eSocial'] = emp.matriculaEsocial || '';
                if (columnsToUse.includes('cnhNumber')) row['CNH'] = emp.cnh || emp.cnhNumber || '';
                if (columnsToUse.includes('cnhCategory')) row['Categ. CNH'] = emp.cnhCategory || '';
                if (columnsToUse.includes('cnhExpirationDate')) row['Validade CNH'] = formatReportDate(emp.cnhExpirationDate);
                if (columnsToUse.includes('exameMedicoVencimento')) row['Próx. ASO'] = formatReportDate(emp.exameMedicoVencimento);
                if (columnsToUse.includes('laudoPsicologicoData')) row['Data Laudo Psicológico'] = formatReportDate(emp.laudoPsicologicoData);
                if (columnsToUse.includes('laudoPsicologicoVencimento')) row['Venc. Laudo Psicológico'] = formatReportDate(emp.laudoPsicologicoVencimento);
                if (columnsToUse.includes('laudoPsicologicoResultado')) row['Res. Laudo Psicológico'] = emp.laudoPsicologicoResultado || '';
                if (columnsToUse.includes('proximasFeriasVencimento')) row['Venc. Férias'] = formatReportDate(emp.proximasFeriasVencimento);
                if (columnsToUse.includes('address')) row['Endereço'] = getAddress(emp.address);
                if (columnsToUse.includes('nationality')) row['Nacionalidade'] = emp.nationality || '';
                if (columnsToUse.includes('motherName')) row['Nome Mãe'] = emp.motherName || emp.nomeMae || '';
                if (columnsToUse.includes('fatherName')) row['Nome Pai'] = emp.fatherName || emp.nomePai || '';
                if (columnsToUse.includes('escalaTrabalho')) row['Escala'] = emp.escalaTrabalho || '';
                if (columnsToUse.includes('horarioTrabalho')) row['Horário'] = emp.horarioTrabalho || '';
                if (columnsToUse.includes('bankAccount')) {
                    // O backend devolve os dados bancários aninhados em bankData
                    // (EmployeeDTO.bankInfo). Campos "flat" vêm vazios do /export-full.
                    const bank = mapBankDataFromApi(emp);
                    const bName = bank.bank || emp.banco || emp.bankName || emp.bancoNome || '';
                    const ag = bank.agency || emp.agencia || emp.bankAgency || '';
                    const cc = bank.account || emp.contaCorrente || emp.conta || '';
                    const dig = bank.accountDigit || emp.contaDigito || '';
                    const fullAccount = cc ? (dig ? `${cc}-${dig}` : cc) : '';
                    row['Conta Bancária'] = [bName, ag ? `Ag: ${ag}` : '', fullAccount ? `Cc: ${fullAccount}` : ''].filter(Boolean).join(' | ') || (emp.dadosBancarios || '');
                }
                if (columnsToUse.includes('pixKey')) {
                    const bank = mapBankDataFromApi(emp);
                    const key = bank.chavePix || emp.pixKey || emp.chavePix || '';
                    const type = emp.tipoChavePix || '';
                    row['Chave PIX'] = type ? `${type}: ${key}` : key;
                }

                return row;
            }, 100);

            // Agrupamento para o Excel
            if (groupBy === 'POSTO_TRABALHO') {
                const groupedData: any[] = [];
                let currentGroup = '';
                
                dataToExport.forEach((row, index) => {
                    const emp = fullEmployeesData[index];
                    const wp = typeof emp.workPost === 'string' ? emp.workPost : (emp.workPost?.name || emp.department?.name || '');
                    const wpLabel = wp && String(wp).trim() ? String(wp).trim() : 'Não alocado';
                    
                    if (wpLabel !== currentGroup) {
                        currentGroup = wpLabel;
                        if (groupedData.length > 0) groupedData.push({});
                        // Inserir header da seção no Excel (usando a primeira chave do objeto row para aparecer na primeira coluna)
                        const firstKey = Object.keys(row)[0] || 'Agrupamento';
                        groupedData.push({ [firstKey]: `== SETOR DE TRABALHO: ${wpLabel} ==` });
                    }
                    groupedData.push(row);
                });
                dataToExport = groupedData;
            }

            const firstDataRow = dataToExport.find((r) => Object.keys(r).length > 0);
            const firstColKey = firstDataRow ? Object.keys(firstDataRow)[0] : 'Nome';
            const userName = (user?.name || '').trim();
            const userLogin = (user?.username || user?.email || '').trim();
            const userLabel =
                userName && userLogin && userName.toLowerCase() !== userLogin.toLowerCase()
                    ? `${userName} (${userLogin})`
                    : userName || userLogin || '—';
            const reportAtStr = new Date().toLocaleString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
            const filterSummary = buildFilterSummary();
            const excelMetaPrefix = [
                { [firstColKey]: `Usuário: ${userLabel}` },
                { [firstColKey]: `Data do relatório: ${reportAtStr}` },
                ...(filterSummary ? [{ [firstColKey]: `Filtros: ${filterSummary}` }] : []),
                { [firstColKey]: `Total de registros: ${filteredEmployees.length}` },
                { [firstColKey]: '' },
            ];

            const worksheet = XLSX.utils.json_to_sheet([...excelMetaPrefix, ...dataToExport]);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Funcionários");

            const companyTag =
                companyFilters.length === 1
                    ? `-${companyFilters[0].replace(/[/\\?%*:|"<>]/g, '_').slice(0, 40)}`
                    : companyFilters.length > 1
                        ? `-${companyFilters.length}-empresas`
                        : '';
            XLSX.writeFile(workbook, `relatorio-funcionarios${companyTag}-${new Date().toISOString().split('T')[0]}.xlsx`);
        } catch (error: any) {
            console.error('Erro ao gerar Excel:', error);
            if (error.message !== 'Processo cancelado pelo usuário') {
                // Aqui você poderia mostrar um toast de erro se tivesse um sistema de toasts
            }
        } finally {
            setIsProcessing(false);
            setIsGenerating(false);
            setProgress(0);
        }
    };

    const handleExportPDF = async () => {
        const employeeIds = filteredEmployees.map(e => e.id);
        if (employeeIds.length === 0) {
            window.alert('Nenhum funcionário encontrado com os filtros atuais.');
            return;
        }

        const companyId = resolvePdfCompanyId();

        setIsProcessing(true);
        setProgress(0);
        setIsGenerating(true);
        cancelRef.current = false;

        try {
            setProgress(30);
            const columnsToSend = selectedColumns.size > 0 ? Array.from(selectedColumns) : DEFAULT_PDF_COLUMNS;
            const blob = await employeeService.exportEmployeesReportPdf(
                companyId ?? undefined,
                employeeIds,
                columnsToSend,
                groupBy,
                orderBy,
                buildFilterSummary()
            );
            setProgress(80);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Relatorio_Funcionarios_${new Date().toISOString().split('T')[0]}.pdf`;
            a.click();
            URL.revokeObjectURL(url);
            setProgress(100);
        } catch (error: any) {
            console.error('Erro ao gerar PDF:', error);
            if (error.message !== 'Processo cancelado pelo usuário') {
                window.alert(error instanceof Error ? error.message : 'Erro ao gerar relatório PDF.');
            }
        } finally {
            setIsGenerating(false);
            setIsProcessing(false);
            setProgress(0);
        }
    };

    const resetFilters = () => {
        setStatusFilters([]);
        setAsoFilter('all');
        setLaudoFilter('all');
        setCompanyFilters([]);
        setWorkPostFilters([]);
        setPositionFilters([]);
        setGenderFilter('all');
        setTerminationReasonFilter('all');
        setFeriasFilter('all');
        setHireDateStart(undefined);
        setHireDateEnd(undefined);
        setTermDateStart(undefined);
        setTermDateEnd(undefined);
    };

    const toggleColumn = (key: string) => {
        setSelectedColumns(prev => {
            const next = new Set(prev);
            if (next.has(key)) {
                next.delete(key);
            } else {
                next.add(key);
            }
            return next;
        });
    };

    const selectAllColumns = () => setSelectedColumns(new Set(REPORT_COLUMNS.map(c => c.key)));
    const selectDefaultColumns = () => setSelectedColumns(new Set(DEFAULT_PDF_COLUMNS));

    const toggleArrayFilter = (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
        setter(prev => {
            if (prev.includes(value)) {
                return prev.filter(v => v !== value);
            }
            return [...prev, value];
        });
    };

    /** Evita que o Popover feche ao marcar/desmarcar (seleção múltipla) */
    const keepPopoverOpen = (e: React.PointerEvent) => {
        e.preventDefault();
    };

    /** Rótulo compacto nos botões: mostra nomes quando poucos itens */
    const multiSelectButtonLabel = (selected: string[], allLabel: string) => {
        if (selected.length === 0) return allLabel;
        if (selected.length === 1) {
            const t = selected[0];
            return t.length > 36 ? `${t.slice(0, 34)}…` : t;
        }
        return `${selected.length} selecionado(s)`;
    };

    /** Cabeçalho do PDF: uma empresa → logo dessa empresa; várias ou nenhuma filtro → padrão do backend (ex.: VIG) */
    const resolvePdfCompanyId = (): string | undefined => {
        if (companyFilters.length !== 1) return undefined;
        const label = companyFilters[0].trim();
        if (filterCompanies?.length) {
            const fromList = filterCompanies.find(
                c => String(c.id) === label ||
                     (c.sigla && c.sigla.toUpperCase() === label.toUpperCase()) ||
                     (c.name && c.name.toUpperCase() === label.toUpperCase()) ||
                     ((c.sigla || c.name || '') === label)
            );
            if (fromList?.id) return String(fromList.id);
        }
        const sourceList = allEmployees.length > 0 ? allEmployees : employees;
        const emp = sourceList.find(e => {
            const sigla = (e.company?.sigla || '').toUpperCase();
            const name = (e.company?.name || e.empresaNome || '').toUpperCase();
            const l = label.toUpperCase();
            return sigla === l || name === l || (e.company?.id && String(e.company.id) === label);
        });
        const id = emp?.company?.id;
        return id ? String(id) : undefined;
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-5xl bg-seguranca-graphite border-gray-600 p-0 overflow-hidden w-full h-[90vh] flex flex-col mx-4 sm:mx-0">
                <DialogHeader className="bg-seguranca-black/80 backdrop-blur-md shrink-0 p-6 text-white z-10 border-b border-white/5 shadow-2xl relative">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-seguranca-red via-seguranca-yellow to-seguranca-red/50 opacity-80" />
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-seguranca-yellow/10 rounded-xl border border-seguranca-yellow/20 shadow-inner group transition-all duration-300 hover:scale-105">
                                    <FileSpreadsheet className="text-seguranca-yellow h-6 w-6 group-hover:rotate-3" />
                                </div>
                                <div>
                                    <DialogTitle className="text-2xl font-black tracking-tight text-white flex items-center gap-3">
                                        Relatórios de Funcionários
                                        <Badge variant="outline" className="bg-seguranca-yellow/20 text-seguranca-yellow border-seguranca-yellow/30 text-xs font-bold py-0.5 px-2 uppercase tracking-widest">
                                            {filteredEmployees.length} {filteredEmployees.length === 1 ? 'resultado' : 'resultados'}
                                        </Badge>
                                    </DialogTitle>
                                    <p className="text-gray-400 text-sm mt-1 flex items-center gap-1.5 font-medium">
                                        <Shield className="h-3.5 w-3.5 text-seguranca-yellow/70" />
                                        Gere e exporte dados dos colaboradores com filtros avançados
                                    </p>
                                </div>
                            </div>
                        </div>
                        
                        <div className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-start gap-3">
                            <div className="bg-seguranca-yellow/20 p-1.5 rounded-md mt-0.5">
                                <AlertCircle className="h-4 w-4 text-seguranca-yellow" />
                            </div>
                            <p className="text-gray-300 text-xs leading-relaxed">
                                <span className="font-bold text-white uppercase text-[10px] tracking-widest mr-2 bg-white/10 px-1.5 py-0.5 rounded">Dica</span>
                                Status, empresa, posto e cargo permitem <span className="text-seguranca-yellow font-bold italic px-1">múltipla seleção</span> com busca rápida. Os resultados aplicam <span className="text-white font-bold underline underline-offset-4 decoration-seguranca-yellow/40">todos</span> os filtros selecionados simultaneamente.
                            </p>
                        </div>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-seguranca-graphite scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent">
                    <Collapsible
                        open={isFiltersOpen}
                        onOpenChange={setIsFiltersOpen}
                        className="space-y-4"
                    >
                        <div className="flex items-center justify-between gap-2 mb-4 pb-2 border-b border-gray-600">
                            <div className="flex items-center gap-2">
                                <Filter className="h-5 w-5 text-seguranca-yellow" />
                                <h3 className="text-lg font-semibold text-white">Filtros de Pesquisa</h3>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={resetFilters}
                                    className="text-xs text-seguranca-yellow hover:bg-seguranca-yellow/10 h-8 font-bold"
                                >
                                    <RefreshCcw className="h-3 w-3 mr-1" />
                                    LIMPAR FILTROS
                                </Button>
                                <CollapsibleTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-white">
                                        {isFiltersOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                    </Button>
                                </CollapsibleTrigger>
                            </div>
                        </div>

                        <CollapsibleContent className="space-y-6 animate-in fade-in duration-300">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-5">
                                {/* Status */}
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <Users className="h-3 w-3" /> Status
                                    </Label>
                                    <Popover modal={false}>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" className="w-full justify-start text-left font-normal bg-seguranca-black border-gray-600 text-gray-200">
                                                <span className="truncate">
                                                    {multiSelectButtonLabel(statusFilters.map(getStatusLabel), 'Todos os Status')}
                                                </span>
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0 bg-seguranca-graphite border-gray-600" align="start">
                                            <Command>
                                                <CommandInput placeholder="Buscar status..." className="border-gray-600 text-gray-200" />
                                                <CommandList className="max-h-64 scrollbar-thin scrollbar-thumb-gray-600">
                                                    <CommandEmpty className="text-gray-400 py-3 text-center text-sm">Nenhum status encontrado.</CommandEmpty>
                                                    <CommandGroup>
                                                        <CommandItem
                                                            onSelect={() => setStatusFilters([])}
                                                            onPointerDown={keepPopoverOpen}
                                                            className="text-gray-200 aria-selected:bg-white/10 cursor-pointer"
                                                        >
                                                            <Check className={cn("mr-2 h-4 w-4 shrink-0 text-seguranca-yellow", statusFilters.length === 0 ? "opacity-100" : "opacity-0")} />
                                                            Todos os Status
                                                        </CommandItem>
                                                        {STATUS_OPTIONS.map(opt => (
                                                            <CommandItem
                                                                key={opt.value}
                                                                value={opt.label}
                                                                onSelect={() => toggleArrayFilter(setStatusFilters, opt.value)}
                                                                onPointerDown={keepPopoverOpen}
                                                                className="text-gray-200 aria-selected:bg-white/10 cursor-pointer"
                                                            >
                                                                <Check className={cn("mr-2 h-4 w-4 shrink-0 text-seguranca-yellow", statusFilters.includes(opt.value) ? "opacity-100" : "opacity-0")} />
                                                                <span className="truncate">{opt.label}</span>
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* ASO */}
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <Stethoscope className="h-3 w-3" /> Situação ASO
                                    </Label>
                                    <Select value={asoFilter} onValueChange={setAsoFilter}>
                                        <SelectTrigger className="w-full bg-seguranca-black border-gray-600 text-gray-200">
                                            <SelectValue placeholder="Situação Exame" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-seguranca-graphite border-gray-600 text-gray-200">
                                            <SelectItem value="all">Todas as Situações</SelectItem>
                                            <SelectItem value="valido">ASO Válido (No Prazo)</SelectItem>
                                            <SelectItem value="vencido">ASO Vencido</SelectItem>
                                            <SelectItem value="sem_aso">Sem Data Informada</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Laudo Psicológico */}
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <Brain className="h-3 w-3" /> Laudo Psicológico
                                    </Label>
                                    <Select value={laudoFilter} onValueChange={setLaudoFilter}>
                                        <SelectTrigger className="w-full bg-seguranca-black border-gray-600 text-gray-200">
                                            <SelectValue placeholder="Situação Laudo" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-seguranca-graphite border-gray-600 text-gray-200">
                                            <SelectItem value="all">Todas as Situações</SelectItem>
                                            <SelectItem value="valido">Laudo Válido (No Prazo)</SelectItem>
                                            <SelectItem value="vencido">Laudo Vencido</SelectItem>
                                            <SelectItem value="sem_laudo">Sem Data Informada</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Férias */}
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <Calendar className="h-3 w-3" /> Férias
                                    </Label>
                                    <Select value={feriasFilter} onValueChange={setFeriasFilter}>
                                        <SelectTrigger className="w-full bg-seguranca-black border-gray-600 text-gray-200">
                                            <SelectValue placeholder="Situação de Férias" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-seguranca-graphite border-gray-600 text-gray-200">
                                            <SelectItem value="all">Todas</SelectItem>
                                            <SelectItem value="vencidas">Férias Vencidas</SelectItem>
                                            <SelectItem value="a_vencer">A Vencer</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Company */}
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <Building2 className="h-3 w-3" /> Empresa
                                    </Label>
                                    <Popover modal={false}>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" className="w-full justify-start text-left font-normal bg-seguranca-black border-gray-600 text-gray-200">
                                                <span className="truncate">{multiSelectButtonLabel(companyFilters, 'Todas as Empresas')}</span>
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-0 bg-seguranca-graphite border-gray-600" align="start">
                                            <Command>
                                                <CommandInput placeholder="Buscar empresa..." className="border-gray-600 text-gray-200" />
                                                <CommandList className="max-h-64 scrollbar-thin scrollbar-thumb-gray-600">
                                                    <CommandEmpty className="text-gray-400 py-3 text-center text-sm">Nenhuma empresa encontrada.</CommandEmpty>
                                                    <CommandGroup>
                                                        <CommandItem
                                                            onSelect={() => setCompanyFilters([])}
                                                            onPointerDown={keepPopoverOpen}
                                                            className="text-gray-200 aria-selected:bg-white/10 cursor-pointer"
                                                        >
                                                            <Check className={cn("mr-2 h-4 w-4 shrink-0 text-seguranca-yellow", companyFilters.length === 0 ? "opacity-100" : "opacity-0")} />
                                                            Todas as Empresas
                                                        </CommandItem>
                                                        {companies.map(c => (
                                                            <CommandItem
                                                                key={c}
                                                                onSelect={() => toggleArrayFilter(setCompanyFilters, c)}
                                                                onPointerDown={keepPopoverOpen}
                                                                className="text-gray-200 aria-selected:bg-white/10 cursor-pointer"
                                                            >
                                                                <Check className={cn("mr-2 h-4 w-4 shrink-0 text-seguranca-yellow", companyFilters.includes(c) ? "opacity-100" : "opacity-0")} />
                                                                <span className="truncate">{c}</span>
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* Work Post */}
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <Briefcase className="h-3 w-3" /> Setor de Trabalho
                                    </Label>
                                    <Popover modal={false}>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" className="w-full justify-start text-left font-normal bg-seguranca-black border-gray-600 text-gray-200">
                                                <span className="truncate">{multiSelectButtonLabel(workPostFilters, 'Todos os Setores')}</span>
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[300px] p-0 bg-seguranca-graphite border-gray-600" align="start">
                                            <Command>
                                                <CommandInput placeholder="Buscar setor..." className="border-gray-600 text-gray-200" />
                                                <CommandList className="max-h-64 scrollbar-thin scrollbar-thumb-gray-600">
                                                    <CommandEmpty className="text-gray-400 py-3 text-center text-sm">Nenhum setor encontrado.</CommandEmpty>
                                                    <CommandGroup>
                                                        <CommandItem
                                                            onSelect={() => setWorkPostFilters([])}
                                                            onPointerDown={keepPopoverOpen}
                                                            className="text-gray-200 aria-selected:bg-white/10 cursor-pointer"
                                                        >
                                                            <Check className={cn("mr-2 h-4 w-4 shrink-0 text-seguranca-yellow", workPostFilters.length === 0 ? "opacity-100" : "opacity-0")} />
                                                            Todos os Setores
                                                        </CommandItem>
                                                        {workPosts.map(p => (
                                                            <CommandItem
                                                                key={p}
                                                                onSelect={() => toggleArrayFilter(setWorkPostFilters, p)}
                                                                onPointerDown={keepPopoverOpen}
                                                                className="text-gray-200 aria-selected:bg-white/10 cursor-pointer"
                                                            >
                                                                <Check className={cn("mr-2 h-4 w-4 shrink-0 text-seguranca-yellow", workPostFilters.includes(p) ? "opacity-100" : "opacity-0")} />
                                                                <span className="truncate">{p}</span>
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* Position */}
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <UserCheck className="h-3 w-3" /> Cargo
                                    </Label>
                                    <Popover modal={false}>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" className="w-full justify-start text-left font-normal bg-seguranca-black border-gray-600 text-gray-200">
                                                <span className="truncate">{multiSelectButtonLabel(positionFilters, 'Todos os Cargos')}</span>
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-[300px] p-0 bg-seguranca-graphite border-gray-600" align="start">
                                            <Command>
                                                <CommandInput placeholder="Buscar cargo..." className="border-gray-600 text-gray-200" />
                                                <CommandList className="max-h-64 scrollbar-thin scrollbar-thumb-gray-600">
                                                    <CommandEmpty className="text-gray-400 py-3 text-center text-sm">Nenhum cargo encontrado.</CommandEmpty>
                                                    <CommandGroup>
                                                        <CommandItem
                                                            onSelect={() => setPositionFilters([])}
                                                            onPointerDown={keepPopoverOpen}
                                                            className="text-gray-200 aria-selected:bg-white/10 cursor-pointer"
                                                        >
                                                            <Check className={cn("mr-2 h-4 w-4 shrink-0 text-seguranca-yellow", positionFilters.length === 0 ? "opacity-100" : "opacity-0")} />
                                                            Todos os Cargos
                                                        </CommandItem>
                                                        {positions.map(p => (
                                                            <CommandItem
                                                                key={p}
                                                                onSelect={() => toggleArrayFilter(setPositionFilters, p)}
                                                                onPointerDown={keepPopoverOpen}
                                                                className="text-gray-200 aria-selected:bg-white/10 cursor-pointer"
                                                            >
                                                                <Check className={cn("mr-2 h-4 w-4 shrink-0 text-seguranca-yellow", positionFilters.includes(p) ? "opacity-100" : "opacity-0")} />
                                                                <span className="truncate">{p}</span>
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>
                                </div>

                                {/* Gender */}
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <UserCheck className="h-3 w-3" /> Gênero
                                    </Label>
                                    <Select value={genderFilter} onValueChange={setGenderFilter}>
                                        <SelectTrigger className="w-full bg-seguranca-black border-gray-600 text-gray-200">
                                            <SelectValue placeholder="Gênero" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-seguranca-graphite border-gray-600 text-gray-200">
                                            <SelectItem value="all">Todos os Gêneros</SelectItem>
                                            <SelectItem value="M">Masculino</SelectItem>
                                            <SelectItem value="F">Feminino</SelectItem>
                                            <SelectItem value="OUTRO">Outro</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Hire Date Range */}
                                <div className="lg:col-span-2 space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <CalendarDays className="h-3 w-3" /> Intervalo de Admissão (Início / Fim)
                                    </Label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="w-full">
                                            <DatePicker
                                                date={hireDateStart}
                                                onDateChange={(date) => setHireDateStart(date)}
                                                placeholder="Data Inicial"
                                                className="h-10"
                                            />
                                        </div>
                                        <div className="w-full">
                                            <DatePicker
                                                date={hireDateEnd}
                                                onDateChange={(date) => setHireDateEnd(date)}
                                                placeholder="Data Final"
                                                className="h-10"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Termination Date Range */}
                                <div className="lg:col-span-2 space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        <CalendarDays className="h-3 w-3" /> Intervalo de Rescisão (Início / Fim)
                                    </Label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="w-full">
                                            <DatePicker
                                                date={termDateStart}
                                                onDateChange={(date) => setTermDateStart(date)}
                                                placeholder="Data Inicial"
                                                className="h-10"
                                            />
                                        </div>
                                        <div className="w-full">
                                            <DatePicker
                                                date={termDateEnd}
                                                onDateChange={(date) => setTermDateEnd(date)}
                                                placeholder="Data Final"
                                                className="h-10"
                                            />
                                        </div>
                                    </div>
                                </div>
                                


                                {/* Termination Reason - Conditional */}
                                {(statusFilters.length === 0 || statusFilters.includes('TERMINATED')) && (
                                    <div className="space-y-2">
                                        <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                            <RefreshCcw className="h-3 w-3" /> Motivo da Demissão
                                        </Label>
                                        <Select value={terminationReasonFilter} onValueChange={setTerminationReasonFilter}>
                                            <SelectTrigger className="w-full bg-seguranca-black border-gray-600 text-gray-200">
                                                <SelectValue placeholder="Selecione um motivo" />
                                            </SelectTrigger>
                                            <SelectContent className="bg-seguranca-graphite border-gray-600 text-gray-200 max-h-[300px]">
                                                <SelectItem value="all">Todos os Motivos</SelectItem>
                                                <SelectItem value="Dispensa sem Justa Causa">Dispensa sem Justa Causa</SelectItem>
                                                <SelectItem value="Dispensa por Justa Causa">Dispensa por Justa Causa</SelectItem>
                                                <SelectItem value="Pedido de Demissão">Pedido de Demissão</SelectItem>
                                                <SelectItem value="Rescisão por Comum Acordo (Reforma Trabalhista)">Rescisão por Comum Acordo</SelectItem>
                                                <SelectItem value="Término de Contrato de Experiência (Prazo Determinado)">Término de Contrato de Exp.</SelectItem>
                                                <SelectItem value="Rescisão Antecipada do Contrato de Experiência">Rescisão Antecipada de Exp.</SelectItem>
                                                <SelectItem value="Rescisão Indireta">Rescisão Indireta</SelectItem>
                                                <SelectItem value="Falecimento">Falecimento</SelectItem>
                                                <SelectItem value="Aposentadoria">Aposentadoria</SelectItem>
                                                <SelectItem value="Performance Insuficiente">Performance Insuficiente</SelectItem>
                                                <SelectItem value="Corte de Custo">Corte de Custo</SelectItem>
                                                <SelectItem value="Saúde / Motivos Médicos">Saúde / Motivos Médicos</SelectItem>
                                                <SelectItem value="Mudança de Cidade/País">Mudança de Cidade/País</SelectItem>
                                                <SelectItem value="Conflitos Internos / Liderança">Conflitos Internos / Liderança</SelectItem>
                                                <SelectItem value="Falta de Fit Cultural">Falta de Fit Cultural</SelectItem>
                                                <SelectItem value="Transição de Carreira">Transição de Carreira</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                            </div>
                        </CollapsibleContent>
                    </Collapsible>

                    {/* Organização do Relatório */}
                    <Collapsible
                        open={isOrganizationOpen}
                        onOpenChange={setIsOrganizationOpen}
                        className="mt-6 space-y-4"
                    >
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-600">
                            <div className="flex items-center gap-2">
                                <Briefcase className="h-5 w-5 text-seguranca-yellow" />
                                <h3 className="text-lg font-semibold text-white">Organização do Relatório</h3>
                            </div>
                            <CollapsibleTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-white">
                                    {isOrganizationOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                </Button>
                            </CollapsibleTrigger>
                        </div>
                        <CollapsibleContent>
                            <p className="text-sm text-gray-400 mb-3">
                                Defina como o relatório será organizado e ordenado. Ordenação alfabética aplicada automaticamente.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        Organizar por
                                    </Label>
                                    <Select value={groupBy} onValueChange={(v: 'FUNCIONARIO' | 'POSTO_TRABALHO') => setGroupBy(v)}>
                                        <SelectTrigger className="w-full bg-seguranca-black border-gray-600 text-gray-200">
                                            <SelectValue placeholder="Organizar por" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-seguranca-graphite border-gray-600 text-gray-200">
                                            <SelectItem value="FUNCIONARIO">Funcionário (todos os setores que já passou)</SelectItem>
                                            <SelectItem value="POSTO_TRABALHO">Setor de Trabalho</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-xs font-medium text-gray-400 flex items-center gap-2 uppercase tracking-wider">
                                        Ordenar por (alfabética)
                                    </Label>
                                    <Select value={orderBy} onValueChange={(v: 'FUNCIONARIO' | 'POSTO_TRABALHO') => setOrderBy(v)}>
                                        <SelectTrigger className="w-full bg-seguranca-black border-gray-600 text-gray-200">
                                            <SelectValue placeholder="Ordenar por" />
                                        </SelectTrigger>
                                        <SelectContent className="bg-seguranca-graphite border-gray-600 text-gray-200">
                                            <SelectItem value="FUNCIONARIO">Funcionário</SelectItem>
                                            <SelectItem value="POSTO_TRABALHO">Setor de Trabalho</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CollapsibleContent>
                    </Collapsible>

                    {/* Colunas do Relatório PDF */}
                    <Collapsible
                        open={isColumnsOpen}
                        onOpenChange={setIsColumnsOpen}
                        className="mt-6 space-y-4"
                    >
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-600">
                            <div className="flex items-center gap-2">
                                <FileText className="h-5 w-5 text-seguranca-yellow" />
                                <h3 className="text-lg font-semibold text-white">Colunas do Relatório PDF</h3>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={selectDefaultColumns}
                                    className="text-xs text-seguranca-yellow hover:bg-seguranca-yellow/10 h-8 font-bold"
                                >
                                    Padrão
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={selectAllColumns}
                                    className="text-xs text-seguranca-yellow hover:bg-seguranca-yellow/10 h-8 font-bold"
                                >
                                    Todas
                                </Button>
                                <CollapsibleTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-white">
                                        {isColumnsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                    </Button>
                                </CollapsibleTrigger>
                            </div>
                        </div>
                        <CollapsibleContent>
                            <p className="text-sm text-gray-400 mb-3">
                                Marque as colunas que deseja incluir no PDF. O relatório será gerado apenas com os campos selecionados.
                            </p>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                                {REPORT_COLUMNS.map(({ key, label }) => (
                                    <label
                                        key={key}
                                        className={cn(
                                            "flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors",
                                            "hover:bg-seguranca-black/50 border border-transparent",
                                            selectedColumns.has(key) && "bg-seguranca-yellow/10 border-seguranca-yellow/30"
                                        )}
                                    >
                                        <Checkbox
                                            checked={selectedColumns.has(key)}
                                            onCheckedChange={() => toggleColumn(key)}
                                            className="border-gray-500 data-[state=checked]:bg-seguranca-yellow data-[state=checked]:border-seguranca-yellow"
                                        />
                                        <span className="text-sm text-gray-200 truncate">{label}</span>
                                    </label>
                                ))}
                            </div>
                            <p className="text-xs text-gray-500 mt-2">
                                {selectedColumns.size} coluna(s) selecionada(s)
                            </p>
                        </CollapsibleContent>
                    </Collapsible>

                    <div className="mt-8 border-t border-gray-600 pt-6">
                        <div className="flex items-center gap-2 mb-4">
                            <span className="text-xs text-gray-400 uppercase tracking-widest font-bold">Resumo da Seleção Atual</span>
                        </div>
                        <div className="bg-seguranca-black/30 rounded-xl p-4 border border-gray-600 flex flex-wrap gap-2">
                            {statusFilters.length > 0 && (
                                <Badge
                                    className="bg-seguranca-yellow text-seguranca-graphite border-0 font-bold uppercase max-w-full truncate"
                                    title={statusFilters.map(getStatusLabel).join(', ')}
                                >
                                    Status: {statusFilters.map(getStatusLabel).join(', ')}
                                </Badge>
                            )}
                            {(hireDateStart || hireDateEnd) && (
                                <Badge variant="outline" className="text-seguranca-yellow border-seguranca-yellow/40 font-bold">
                                    ADMISSÃO: {hireDateStart ? formatFilterDate(hireDateStart) : '…'} — {hireDateEnd ? formatFilterDate(hireDateEnd) : '…'}
                                </Badge>
                            )}
                            {(termDateStart || termDateEnd) && (
                                <Badge variant="outline" className="text-seguranca-yellow border-seguranca-yellow/40 font-bold">
                                    RESCISÃO: {termDateStart ? formatFilterDate(termDateStart) : '…'} — {termDateEnd ? formatFilterDate(termDateEnd) : '…'}
                                </Badge>
                            )}
                            {feriasFilter !== 'all' && <Badge variant="outline" className="text-seguranca-yellow border-seguranca-yellow/40 font-bold">FÉRIAS: {feriasFilter === 'vencidas' ? 'Vencidas' : 'A Vencer'}</Badge>}
                            {companyFilters.length > 0 && (
                                <Badge variant="outline" className="text-seguranca-yellow border-seguranca-yellow/40 font-bold max-w-full truncate" title={companyFilters.join(', ')}>
                                    EMPRESA: {companyFilters.join(', ')}
                                </Badge>
                            )}
                            {workPostFilters.length > 0 && (
                                <Badge variant="outline" className="text-white border-white/20 max-w-full truncate" title={workPostFilters.join(', ')}>
                                    POSTO: {workPostFilters.join(', ')}
                                </Badge>
                            )}
                            {positionFilters.length > 0 && (
                                <Badge variant="outline" className="text-white border-white/20 max-w-full truncate" title={positionFilters.join(', ')}>
                                    CARGO: {positionFilters.join(', ')}
                                </Badge>
                            )}
                            {isLoadingAll ? (
                                <span className="text-seguranca-yellow text-sm font-bold animate-pulse flex items-center gap-2">
                                    <Loader2 className="h-4 w-4 animate-spin" /> Carregando base completa...
                                </span>
                            ) : filteredEmployees.length === 0 ? (
                                <span className="text-seguranca-red text-sm font-bold animate-pulse">Nenhum funcionário encontrado com estes filtros.</span>
                            ) : (
                                <span className="text-gray-400 text-sm italic">O relatório incluirá {filteredEmployees.length} registros.</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="p-4 sm:p-6 bg-seguranca-graphite border-t border-gray-600 flex flex-col sm:flex-row justify-between items-center gap-4 shadow-2xl">
                    <Button
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        className="text-gray-400 hover:text-white hover:bg-seguranca-black order-2 sm:order-1 font-medium"
                    >
                        Fechar Janela
                    </Button>

                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto order-1 sm:order-2">
                        <Button
                            onClick={handleExportPDF}
                            disabled={isLoadingAll || filteredEmployees.length === 0 || isGenerating}
                            className="flex-1 sm:flex-none border-seguranca-red text-seguranca-red hover:bg-seguranca-red hover:text-white transition-all duration-300 font-bold"
                            variant="outline"
                        >
                            {isGenerating ? <Loader2 className="h-5 w-5 mr-2 animate-spin" /> : <FileText className="h-5 w-5 mr-2" />}
                            GERAR PDF
                        </Button>
                        <Button
                            onClick={handleExportExcel}
                            disabled={isLoadingAll || filteredEmployees.length === 0 || isGenerating}
                            className="flex-1 sm:flex-none bg-gradient-to-r from-seguranca-red to-seguranca-darkred hover:shadow-seguranca-red/40 hover:scale-[1.02] text-white shadow-lg active:scale-100 transition-all duration-300 font-bold"
                        >
                            {isGenerating ? <Loader2 className="h-5 w-5 mr-2 animate-spin" /> : <Download className="h-5 w-5 mr-2" />}
                            EXPORTAR EXCEL
                        </Button>
                    </div>
                </div>
            </DialogContent>

            {/* Processing Modal - Overlay and Progress */}
            <Dialog open={isProcessing} onOpenChange={() => { }}>
                <DialogContent
                    className="sm:max-w-[400px] bg-seguranca-dark/95 backdrop-blur-xl border-seguranca-gray/20 text-white flex flex-col items-center py-12 rounded-2xl shadow-2xl [&>button]:hidden"
                >
                    <DialogTitle className="sr-only">Gerando Relatório</DialogTitle>
                    <DialogDescription className="sr-only">Processando registros do relatório. Por favor, mantenha esta janela aberta.</DialogDescription>
                    <div className="flex flex-col items-center gap-6 w-full px-6">
                        <div className="relative flex items-center justify-center">
                            <div className="absolute inset-0 bg-seguranca-orange/20 blur-2xl rounded-full" />
                            <RefreshCcw className="w-12 h-12 text-seguranca-orange animate-spin relative z-10" />
                        </div>

                        <div className="text-center space-y-2">
                            <h3 className="text-2xl font-bold tracking-tight bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">
                                Gerando Relatório
                            </h3>
                            <p className="text-sm text-seguranca-lightgray/80">
                                Estamos consolidando as informações para você.
                            </p>
                        </div>

                        <div className="w-full space-y-5 pt-4">
                            <div className="flex justify-between items-end">
                                <span className="text-xs uppercase tracking-widest text-seguranca-lightgray/50 font-semibold">
                                    Processando registros
                                </span>
                                <span className="text-2xl font-black text-seguranca-orange font-mono leading-none">
                                    {progress}%
                                </span>
                            </div>

                            <div className="relative h-2 w-full bg-seguranca-gray/20 rounded-full overflow-hidden">
                                <div
                                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-seguranca-orange to-orange-400 transition-all duration-300 ease-out shadow-[0_0_10px_rgba(249,115,22,0.5)]"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>

                            <p className="text-[10px] text-center text-seguranca-lightgray/40 uppercase tracking-tighter pt-2">
                                Por favor, mantenha esta janela aberta
                            </p>

                            <div className="pt-4 flex justify-center">
                                <Button
                                    variant="default"
                                    onClick={() => cancelRef.current = true}
                                    className="bg-seguranca-red hover:bg-red-700 text-white shadow-lg text-xs font-bold uppercase tracking-widest px-8 transition-colors duration-200"
                                >
                                    Cancelar Processamento
                                </Button>
                            </div>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </Dialog>
    );
}
