import api from '../lib/axios';
import {
  FeriasPeriodo,
  Afastamento,
  CreateFeriasRequest,
  UpdateFeriasRequest,
  CreateAfastamentoRequest,
  UpdateAfastamentoRequest,
  FeriasFilters,
  AfastamentoFilters,
  FeriasStatus,
  AfastamentoTipo
} from '../types/ferias';

export const feriasService = {
  // Férias
  async getFerias(filters: FeriasFilters = {}): Promise<FeriasPeriodo[]> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/vacations?${params.toString()}`);
    // Converter dados do backend para o formato esperado pelo frontend
    return response.data.map((vacation: any) => ({
      id: vacation.id,
      employeeId: vacation.employeeId,
      employeeName: vacation.employeeName || 'Funcionário não encontrado',
      periodoAquisitivo: vacation.periodoAquisitivo ||
        `${new Date(vacation.startDate).getFullYear()}/${new Date(vacation.startDate).getFullYear() + 1}`,
      empresa: vacation.empresa || '',
      setor: vacation.setor || '',
      dataInicio: vacation.startDate,
      dataFim: vacation.endDate,
      status: (vacation.status === 'PENDING' ? 'PENDENTE' :
        vacation.status === 'APPROVED' ? 'APROVADO' :
          vacation.status === 'REJECTED' ? 'REJEITADO' :
            vacation.status === 'CANCELLED' ? 'CANCELADO' : 'PENDENTE') as FeriasStatus,
      tipo: vacation.vacationType === 'SOLD' ? 'FERIAS_VENDIDAS' :
        vacation.vacationType === 'PECUNIARY_BONUS' ? 'ABONO_PECUNIARIO' :
          vacation.vacationType === 'NORMAL' ? 'FERIAS_NORMAIS' : 'FERIAS_NORMAIS', // Valor padrão
      observacoes: '',
      createdAt: vacation.createdAt
    }));
  },

  async getFeriasById(id: string): Promise<FeriasPeriodo> {
    const response = await api.get(`/api/vacations/${id}`);
    const vacation = response.data;
    // Converter dados do backend para o formato esperado pelo frontend
    return {
      id: vacation.id,
      employeeId: vacation.employeeId || vacation.employee?.id,
      employeeName: vacation.employeeName || vacation.employee?.name || 'Funcionário não encontrado',
      periodoAquisitivo: vacation.periodoAquisitivo ||
        `${new Date(vacation.startDate).getFullYear()}/${new Date(vacation.startDate).getFullYear() + 1}`,
      empresa: vacation.empresa || '',
      setor: vacation.setor || '',
      dataInicio: vacation.startDate,
      dataFim: vacation.endDate,
      status: (vacation.status === 'PENDING' ? 'PENDENTE' :
        vacation.status === 'APPROVED' ? 'APROVADO' :
          vacation.status === 'REJECTED' ? 'REJEITADO' :
            vacation.status === 'CANCELLED' ? 'CANCELADO' : 'PENDENTE') as FeriasStatus,
      tipo: vacation.vacationType === 'SOLD' ? 'FERIAS_VENDIDAS' :
        vacation.vacationType === 'PECUNIARY_BONUS' ? 'ABONO_PECUNIARIO' : 'FERIAS_NORMAIS', // Valor padrão
      observacoes: vacation.observacoes || vacation.notes || '',
      createdAt: vacation.createdAt,
      updatedAt: vacation.updatedAt
    };
  },

  async getFeriasByEmployee(employeeId: string): Promise<FeriasPeriodo[]> {
    const response = await api.get(`/api/vacations/employee/${employeeId}`);
    return response.data;
  },

  async createFerias(data: CreateFeriasRequest): Promise<FeriasPeriodo> {
    // Converter dados do frontend para o formato esperado pelo backend
    const startDate = data.dataInicio?.includes('T') ? data.dataInicio.split('T')[0] : data.dataInicio;
    const endDate = data.dataFim?.includes('T') ? data.dataFim.split('T')[0] : data.dataFim;

    // Mapear tipo do frontend para o backend
    const tipoMap: Record<string, string> = {
      'FERIAS_NORMAIS': 'NORMAL',
      'FERIAS_VENDIDAS': 'SOLD',
      'ABONO_PECUNIARIO': 'PECUNIARY_BONUS'
    };

    const backendData = {
      employeeId: data.employeeId,
      startDate: startDate,
      endDate: endDate,
      daysTaken: Math.ceil((new Date(data.dataFim).getTime() - new Date(data.dataInicio).getTime()) / (1000 * 60 * 60 * 24)) + 1,
      remainingDays: 30, // Valor padrão - será recalculado pelo backend
      status: 'PENDING',
      periodoAquisitivo: data.periodoAquisitivo || undefined,
      vacationType: tipoMap[data.tipo] || 'NORMAL'
    };
    const response = await api.post('/api/vacations', backendData);
    return response.data;
  },

  async updateFerias(id: string, data: UpdateFeriasRequest): Promise<FeriasPeriodo> {
    // Primeiro, buscar o registro existente para obter os dados completos
    const existingVacation = await this.getFeriasById(id);

    // Converter dados do frontend para o formato esperado pelo backend
    const startDate = data.dataInicio ? new Date(data.dataInicio).toISOString().split('T')[0] : existingVacation.dataInicio;
    const endDate = data.dataFim ? new Date(data.dataFim).toISOString().split('T')[0] : existingVacation.dataFim;

    // Calcular dias
    let daysTaken = 0;
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      daysTaken = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    }

    // Mapear status do frontend para o backend
    // O backend só aceita: PENDING, APPROVED, REJECTED, CANCELLED
    const statusMap: Record<string, string> = {
      'PENDENTE': 'PENDING',
      'APROVADO': 'APPROVED',
      'REJECTED': 'REJECTED',
      'REJEITADO': 'REJECTED',
      'CANCELADO': 'CANCELLED',
      // Mapear valores antigos para valores válidos
      'EM_ANDAMENTO': 'PENDING', // Mapear para PENDING se não houver equivalente
      'CONCLUIDO': 'APPROVED' // Mapear para APPROVED se não houver equivalente
    };

    // Mapear tipo do frontend para o backend
    const tipoMap: Record<string, string> = {
      'FERIAS_NORMAIS': 'NORMAL',
      'FERIAS_VENDIDAS': 'SOLD',
      'ABONO_PECUNIARIO': 'PECUNIARY_BONUS'
    };

    // Preparar dados no formato que o backend espera (objeto Vacation completo)
    // O backend precisa de todos os campos obrigatórios, incluindo employee como objeto
    const backendData: any = {
      id: id,
      employee: {
        id: existingVacation.employeeId // Enviar employee como objeto com apenas o id
      },
      startDate: startDate,
      endDate: endDate,
      daysTaken: daysTaken,
      remainingDays: Math.max(1, 30 - daysTaken), // Calcular dias restantes
      status: data.status ? statusMap[data.status] || statusMap[existingVacation.status] || 'PENDING' : statusMap[existingVacation.status] || 'PENDING', // Usar status do formulário se fornecido
      vacationType: data.tipo ? tipoMap[data.tipo] || 'NORMAL' : (existingVacation.tipo ? tipoMap[existingVacation.tipo] : 'NORMAL') // Usar tipo do formulário se fornecido
    };

    const response = await api.put(`/api/vacations/${id}`, backendData);

    // Converter resposta do backend para o formato esperado pelo frontend
    const vacation = response.data;
    return {
      id: vacation.id,
      employeeId: vacation.employeeId || vacation.employee?.id,
      employeeName: vacation.employeeName || vacation.employee?.name || 'Funcionário não encontrado',
      periodoAquisitivo: vacation.periodoAquisitivo ||
        `${new Date(vacation.startDate).getFullYear()}/${new Date(vacation.startDate).getFullYear() + 1}`,
      empresa: vacation.empresa || '',
      setor: vacation.setor || '',
      dataInicio: vacation.startDate,
      dataFim: vacation.endDate,
      status: (vacation.status === 'PENDING' ? 'PENDENTE' :
        vacation.status === 'APPROVED' ? 'APROVADO' :
          vacation.status === 'REJECTED' ? 'REJECTED' :
            vacation.status === 'CANCELLED' ? 'CANCELADO' : 'PENDENTE') as FeriasStatus,
      tipo: data.tipo || existingVacation.tipo || 'FERIAS_NORMAIS', // Preservar tipo do formulário ou existente
      observacoes: data.observacoes || existingVacation.observacoes || '',
      createdAt: vacation.createdAt,
      updatedAt: vacation.updatedAt
    };
  },

  async deleteFerias(id: string): Promise<void> {
    await api.delete(`/api/vacations/${id}`);
  },

  async cancelarFerias(id: string): Promise<void> {
    await this.deleteFerias(id);
  },

  async approveFerias(id: string, observacoes?: string): Promise<FeriasPeriodo> {
    const response = await api.put(`/api/vacations/${id}/approve`, { observacoes });
    return response.data;
  },

  async rejectFerias(id: string, motivo: string): Promise<FeriasPeriodo> {
    // O backend espera "observacoes" em vez de "motivo"
    const response = await api.put(`/api/vacations/${id}/reject`, { observacoes: motivo });
    return response.data;
  },

  // Afastamentos
  async getAfastamentos(filters: AfastamentoFilters = {}): Promise<Afastamento[]> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/absences?${params.toString()}`);

    // Mapear tipos do backend (inglês) para frontend (português)
    const tipoMapInverso: Record<string, string> = {
      'SICK_LEAVE': 'ATESTADO',
      'MEDICAL_APPOINTMENT': 'ATESTADO',
      'PERSONAL_LEAVE': 'LICENCA_MEDICA',
      'UNAUTHORIZED': 'SUSPENSAO',
      'OTHER': 'OUTROS',
      'WEDDING': 'OUTROS',
      'FAMILY_EMERGENCY': 'OUTROS'
    };

    if (!Array.isArray(response.data)) {
      return [];
    }

    // Converter dados do backend para o formato esperado pelo frontend
    return response.data.map((absence: any) => {
      const dateStr = absence.absenceDate || absence.startDate || (absence.createdAt ? absence.createdAt.split('T')[0] : '');
      const calcDataFim = () => {
        if (!dateStr) return '';
        if (absence.endDate) return absence.endDate;
        if (absence.medicalCertificateDays && absence.medicalCertificateDays > 1) {
          try {
            const startDate = new Date(dateStr);
            if (!isNaN(startDate.getTime())) {
              startDate.setDate(startDate.getDate() + absence.medicalCertificateDays - 1);
              return startDate.toISOString().split('T')[0];
            }
          } catch {
            return dateStr;
          }
        }
        return dateStr;
      };

      return {
        id: absence.id,
        employeeId: absence.employee?.id || absence.employeeId || null,
        employeeName: absence.employee?.name || absence.employeeName || 'Funcionário não encontrado',
        tipo: (tipoMapInverso[absence.absenceType] || 'OUTROS') as AfastamentoTipo,
        dataInicio: dateStr,
        dataFim: calcDataFim(),
        status: (absence.status === 'PENDING' ? 'PENDENTE' :
          absence.status === 'APPROVED' ? 'APROVADO' :
            absence.status === 'REJECTED' ? 'CANCELADO' :
              absence.status === 'CANCELLED' ? 'CANCELADO' : 'PENDENTE') as FeriasStatus,
        motivo: absence.reason || '',
        documento: absence.documentUrl || '',
        observacoes: absence.coverageNotes || '',
        createdAt: absence.createdAt || new Date().toISOString(),
        updatedAt: absence.updatedAt || absence.createdAt || new Date().toISOString()
      };
    });
  },

  async getAfastamentoById(id: string): Promise<Afastamento> {
    const response = await api.get(`/api/absences/${id}`);
    const absence = response.data;

    // Converter dados do backend para o formato esperado pelo frontend
    const tipoMapInverso: Record<string, string> = {
      'SICK_LEAVE': 'ATESTADO',
      'MEDICAL_APPOINTMENT': 'ATESTADO',
      'PERSONAL_LEAVE': 'LICENCA_MEDICA',
      'UNAUTHORIZED': 'SUSPENSAO',
      'OTHER': 'OUTROS',
      'WEDDING': 'OUTROS',
      'FAMILY_EMERGENCY': 'OUTROS'
    };

    // Calcular data fim baseado em medicalCertificateDays ou usar absenceDate
    const dataInicio = absence.absenceDate;
    let dataFim = absence.absenceDate;
    if (absence.medicalCertificateDays && absence.medicalCertificateDays > 1) {
      const startDate = new Date(dataInicio);
      startDate.setDate(startDate.getDate() + absence.medicalCertificateDays - 1);
      dataFim = startDate.toISOString().split('T')[0];
    }

    return {
      id: absence.id,
      employeeId: absence.employee?.id || absence.employeeId || null,
      employeeName: absence.employee?.name || absence.employeeName || 'Funcionário não encontrado',
      tipo: (tipoMapInverso[absence.absenceType] || 'OUTROS') as AfastamentoTipo,
      dataInicio: dataInicio,
      dataFim: dataFim,
      status: (absence.status === 'PENDING' ? 'PENDENTE' :
        absence.status === 'APPROVED' ? 'APROVADO' :
          absence.status === 'REJECTED' ? 'CANCELADO' :
            absence.status === 'CANCELLED' ? 'CANCELADO' : 'PENDENTE') as FeriasStatus,
      motivo: absence.reason || '',
      documento: absence.documentUrl || '',
      observacoes: absence.coverageNotes || '',
      createdAt: absence.createdAt,
      updatedAt: absence.updatedAt
    };
  },

  async getAfastamentosByEmployee(employeeId: string): Promise<Afastamento[]> {
    const response = await api.get(`/api/absences/employee/${employeeId}`);
    return response.data;
  },

  async createAfastamento(data: CreateAfastamentoRequest): Promise<Afastamento> {
    // Mapear tipos do frontend (português) para backend (inglês)
    const tipoMap: Record<string, string> = {
      'ATESTADO': 'SICK_LEAVE',
      'DECLARACAO_COMPARECIMENTO': 'MEDICAL_APPOINTMENT',
      'DECLARACAO_MEDICA': 'MEDICAL_APPOINTMENT',
      'ATESTADO_ACOMPANHAMENTO': 'SICK_LEAVE',
      'ATESTADO_APTIDAO_SANIDADE': 'SICK_LEAVE',
      'AFASTAMENTO_DOENCA_ACIDENTE': 'SICK_LEAVE',
      'AFASTAMENTO_INSS': 'SICK_LEAVE',
      'ACIDENTE_TRABALHO': 'SICK_LEAVE',
      'LICENCA_MATERNIDADE_PATERNIDADE': 'PERSONAL_LEAVE',
      'LICENCA_GALA_MATRIMONIAL': 'WEDDING',
      'TESTEMUNHA_JUDICIAL': 'OTHER',
      'JUSTICA_ELEITORAL': 'OTHER',
      'PROCESSO_TRABALHISTA': 'OTHER',
      'CAT': 'SICK_LEAVE',
      'AFASTAMENTO': 'OTHER',
      'LICENCA_MEDICA': 'SICK_LEAVE',
      'LICENCA_MATERNIDADE': 'PERSONAL_LEAVE',
      'LICENCA_PATERNIDADE': 'PERSONAL_LEAVE',
      'SUSPENSAO': 'UNAUTHORIZED',
      'OUTROS': 'OTHER'
    };

    // Calcular medicalCertificateDays baseado na diferença entre dataInicio e dataFim
    let medicalCertificateDays = 1;
    if (data.dataInicio && data.dataFim) {
      const startDate = new Date(data.dataInicio);
      const endDate = new Date(data.dataFim);
      const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
      medicalCertificateDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    }

    // Converter dados do frontend para o formato do backend
    const backendData = {
      employeeId: data.employeeId,
      absenceType: tipoMap[data.tipo] || 'OTHER', // Mapear tipo do frontend para absenceType do backend
      absenceDate: data.dataInicio, // Usar dataInicio como absenceDate
      medicalCertificateDays: medicalCertificateDays, // Incluir número de dias
      status: 'PENDING', // Status inicial
      reason: data.motivo,
      documentUrl: data.documento || null,
      coverageNotes: data.observacoes || null,
      isJustified: true
    };

    const response = await api.post('/api/absences', backendData);
    return response.data;
  },

  async updateAfastamento(id: string, data: UpdateAfastamentoRequest): Promise<Afastamento> {
    // Mapear tipos do frontend (português) para backend (inglês)
    const tipoMap: Record<string, string> = {
      'ATESTADO': 'SICK_LEAVE',
      'DECLARACAO_COMPARECIMENTO': 'MEDICAL_APPOINTMENT',
      'DECLARACAO_MEDICA': 'MEDICAL_APPOINTMENT',
      'ATESTADO_ACOMPANHAMENTO': 'SICK_LEAVE',
      'ATESTADO_APTIDAO_SANIDADE': 'SICK_LEAVE',
      'AFASTAMENTO_DOENCA_ACIDENTE': 'SICK_LEAVE',
      'AFASTAMENTO_INSS': 'SICK_LEAVE',
      'ACIDENTE_TRABALHO': 'SICK_LEAVE',
      'LICENCA_MATERNIDADE_PATERNIDADE': 'PERSONAL_LEAVE',
      'LICENCA_GALA_MATRIMONIAL': 'WEDDING',
      'TESTEMUNHA_JUDICIAL': 'OTHER',
      'JUSTICA_ELEITORAL': 'OTHER',
      'PROCESSO_TRABALHISTA': 'OTHER',
      'CAT': 'SICK_LEAVE',
      'AFASTAMENTO': 'OTHER',
      'LICENCA_MEDICA': 'SICK_LEAVE',
      'LICENCA_MATERNIDADE': 'PERSONAL_LEAVE',
      'LICENCA_PATERNIDADE': 'PERSONAL_LEAVE',
      'SUSPENSAO': 'UNAUTHORIZED',
      'OUTROS': 'OTHER'
    };

    // Mapear status do frontend (português) para backend (inglês)
    const statusMap: Record<string, string> = {
      'PENDENTE': 'PENDING',
      'APROVADO': 'APPROVED',
      'CANCELADO': 'CANCELLED',
      'REJECTED': 'REJECTED',
      'REJEITADO': 'REJECTED',
      'EM_ANDAMENTO': 'PENDING', // Mapear para PENDING se não houver equivalente
      'CONCLUIDO': 'APPROVED' // Mapear para APPROVED se não houver equivalente
    };

    // Calcular medicalCertificateDays baseado na diferença entre dataInicio e dataFim
    let medicalCertificateDays = 1;
    if (data.dataInicio && data.dataFim) {
      const startDate = new Date(data.dataInicio);
      const endDate = new Date(data.dataFim);
      const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
      medicalCertificateDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    }

    // Converter dados do frontend para o formato do backend (AbsenceDTO)
    // IMPORTANTE: Sempre incluir absenceType quando fornecido
    const backendData: any = {
      employeeId: data.employeeId || undefined, // Manter employeeId se fornecido
      absenceDate: data.dataInicio || undefined, // Usar dataInicio como absenceDate
      medicalCertificateDays: medicalCertificateDays, // Incluir número de dias
      reason: data.motivo || undefined,
      documentUrl: data.documento || undefined,
      coverageNotes: data.observacoes || undefined,
      isJustified: true
    };

    // CRÍTICO: Sempre incluir absenceType quando data.tipo estiver presente
    // O backend precisa receber este campo para atualizar corretamente
    if (data.tipo) {
      const mappedType = tipoMap[data.tipo] || 'OTHER';
      backendData.absenceType = mappedType;
      console.log('🔄 Mapeando tipo do frontend:', data.tipo, '-> backend:', mappedType);
    } else {
      console.warn('⚠️ Tipo não fornecido no updateData - campo tipo pode não ser atualizado');
    }

    // Sempre incluir status se fornecido
    if (data.status) {
      backendData.status = statusMap[data.status] || 'PENDING';
    }

    const response = await api.put(`/api/absences/${id}`, backendData);

    // Converter resposta do backend para o formato esperado pelo frontend
    const absence = response.data;
    const tipoMapInverso: Record<string, string> = {
      'SICK_LEAVE': 'ATESTADO',
      'MEDICAL_APPOINTMENT': 'ATESTADO',
      'PERSONAL_LEAVE': 'LICENCA_MEDICA',
      'UNAUTHORIZED': 'SUSPENSAO',
      'OTHER': 'OUTROS',
      'WEDDING': 'OUTROS',
      'FAMILY_EMERGENCY': 'OUTROS'
    };

    return {
      id: absence.id,
      employeeId: absence.employeeId || absence.employee?.id || null,
      employeeName: absence.employeeName || absence.employee?.name || 'Funcionário não encontrado',
      tipo: (tipoMapInverso[absence.absenceType] || 'OUTROS') as AfastamentoTipo,
      dataInicio: absence.absenceDate,
      dataFim: (() => {
        // Calcular data fim baseado em medicalCertificateDays
        if (absence.medicalCertificateDays && absence.medicalCertificateDays > 1) {
          const startDate = new Date(absence.absenceDate);
          startDate.setDate(startDate.getDate() + absence.medicalCertificateDays - 1);
          return startDate.toISOString().split('T')[0];
        }
        return absence.absenceDate; // Se não houver medicalCertificateDays, usar a mesma data
      })(),
      status: (absence.status === 'PENDING' ? 'PENDENTE' :
        absence.status === 'APPROVED' ? 'APROVADO' :
          absence.status === 'REJECTED' ? 'CANCELADO' :
            absence.status === 'CANCELLED' ? 'CANCELADO' : 'PENDENTE') as FeriasStatus,
      motivo: absence.reason || '',
      documento: absence.documentUrl || '',
      observacoes: absence.coverageNotes || '',
      createdAt: absence.createdAt,
      updatedAt: absence.updatedAt || absence.createdAt
    };
  },

  async deleteAfastamento(id: string): Promise<void> {
    await api.delete(`/api/absences/${id}`);
  },

  async approveAfastamento(id: string, observacoes?: string): Promise<Afastamento> {
    const response = await api.put(`/api/absences/${id}/approve`, { observacoes });
    return response.data;
  },

  async rejectAfastamento(id: string, motivo: string): Promise<Afastamento> {
    // O backend espera "observacoes" em vez de "motivo"
    const response = await api.put(`/api/absences/${id}/reject`, { observacoes: motivo });
    return response.data;
  },

  // Relatórios e Estatísticas
  async getFeriasStats(): Promise<{
    total: number;
    pendentes: number;
    aprovadas: number;
    rejeitadas: number;
    canceladas: number;
  }> {
    const response = await api.get('/api/reports/ferias/stats/ferias');
    return response.data;
  },

  async getAfastamentosStats(): Promise<{
    total: number;
    pendentes: number;
    aprovados: number;
    rejeitados: number;
    cancelados: number;
  }> {
    const response = await api.get('/api/reports/ferias/stats/afastamentos');
    return response.data;
  },

  async getAllStats(): Promise<{
    ferias: any;
    afastamentos: any;
  }> {
    const response = await api.get('/api/reports/ferias/stats');
    return response.data;
  },

  // Exportação
  async exportFerias(filters: FeriasFilters = {}): Promise<Blob> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/reports/ferias/ferias/excel?${params.toString()}`, {
      responseType: 'blob'
    });
    return response.data;
  },

  async exportAfastamentos(filters: AfastamentoFilters = {}): Promise<Blob> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/reports/ferias/afastamentos/excel?${params.toString()}`, {
      responseType: 'blob'
    });
    return response.data;
  },

  async exportConsolidado(filters: FeriasFilters & AfastamentoFilters = {}): Promise<Blob> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/reports/ferias/consolidado/excel?${params.toString()}`, {
      responseType: 'blob'
    });
    return response.data;
  },

  async exportFeriasPDF(filters: FeriasFilters = {}): Promise<Blob> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/reports/ferias/ferias/pdf?${params.toString()}`, {
      responseType: 'blob'
    });
    return response.data;
  },

  async exportAfastamentosPDF(filters: AfastamentoFilters = {}): Promise<Blob> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/reports/ferias/afastamentos/pdf?${params.toString()}`, {
      responseType: 'blob'
    });
    return response.data;
  },

  async exportExperiencia(filters: FeriasFilters = {}): Promise<Blob> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/reports/ferias/experiencia/excel?${params.toString()}`, {
      responseType: 'blob'
    });
    return response.data;
  },

  async exportExperienciaPDF(filters: FeriasFilters = {}): Promise<Blob> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.append(key, value);
    });
    const response = await api.get(`/api/reports/ferias/experiencia/pdf?${params.toString()}`, {
      responseType: 'blob'
    });
    return response.data;
  },

  /**
   * Gerar Relatório Personalizado de Férias/Afastamentos/Experiência (PDF / Excel) com colunas customizadas
   */
  async generateCustomReport(req: import('../types/ferias').CustomFeriasReportRequest): Promise<Blob> {
    const response = await api.post('/api/reports/ferias/custom', req, {
      responseType: 'blob'
    });
    return response.data;
  }
}; 