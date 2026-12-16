import api from '@/lib/axios';

export interface WorkPost {
  id: string;
  postCode: string;
  name: string;
  description?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  clientId?: string;
  clientName?: string;
  clientCnpj?: string;
  companyId?: string;
  companyName?: string;
  contractId?: string;
  responsibleId?: string;
  status?: string;
  type?: string;
  requiredVigilantes?: number;
  primaryPositionId?: string;
  primaryPositionName?: string;
  positionIds?: string[];
  positionNames?: string[];
  workSchedule?: string;
  shiftStart?: string;
  shiftEnd?: string;
  dayShiftStart?: string;
  dayShiftEnd?: string;
  nightShiftStart?: string;
  nightShiftEnd?: string;
  shiftDescription?: string;
  transportVoucher?: boolean;
  costAllowance?: boolean;
  costAllowanceValue?: number;
  intrajourney?: boolean;
  localMeal?: boolean;
  mealTicket?: boolean;
  healthPlan?: boolean;
  dentalPlan?: boolean;
  cars?: number;
  motorcycles?: number;
  radios?: number;
  corporates?: number;
  documentBank?: boolean;
  nrs?: string[];
  pgr?: boolean;
  pcmso?: boolean;
  epis?: string[];
  trainings?: string[];
  implementationDate?: string;
  implementationTime?: string;
  observations?: string;
}

export interface CreateWorkPostRequest {
  postCode: string;
  name: string;
  description?: string;
  type: string;
  status: string;
  address: string;
  city?: string;
  state?: string;
  zipCode?: string;
  clientId: string;
  companyId?: string;
  contractId?: string;
  responsibleId?: string;
  requiredVigilantes: number;
  primaryPositionId?: string;
  /** Todos os cargos do setor; o primeiro e o cargo principal */
  positionIds?: string[];
  workSchedule: string;
  shiftStart: string;
  shiftEnd: string;
  dayShiftStart?: string;
  dayShiftEnd?: string;
  nightShiftStart?: string;
  nightShiftEnd?: string;
  shiftDescription?: string;
  transportVoucher?: boolean;
  costAllowance?: boolean;
  costAllowanceValue?: number;
  intrajourney?: boolean;
  localMeal?: boolean;
  mealTicket?: boolean;
  healthPlan?: boolean;
  dentalPlan?: boolean;
  cars?: number;
  motorcycles?: number;
  radios?: number;
  corporates?: number;
  documentBank?: boolean;
  nrs?: string[];
  pgr?: boolean;
  pcmso?: boolean;
  epis?: string[];
  trainings?: string[];
  implementationDate?: string;
  implementationTime?: string;
  observations?: string;
}

export type UpdateWorkPostRequest = Partial<CreateWorkPostRequest>;

const VALID_WORK_POST_TYPES = [
  'POSTO_24H',
  'POSTO_12H_DIURNO',
  'POSTO_12H_NOTURNO',
  'POSTO_8H_DIURNO',
  'POSTO_8H_NOTURNO',
  'POSTO_SDF',
  'POSTO_ESPECIAL',
  'POSTO_6H',
  'POSTO_8H',
  'OUTROS'
];

function sanitizeUUID(id?: string | null): string | undefined {
  if (!id || typeof id !== 'string') return undefined;
  const trimmed = id.split(',')[0].trim();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(trimmed) ? trimmed : undefined;
}

function sanitizeTime(value?: string | null): string | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length >= 5 ? trimmed.slice(0, 5) : trimmed;
}

function sanitizeOptionalString(value?: string | null): string | undefined {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function prepareWorkPostPayload(data: any): any {
  const payload = { ...data };

  // Sanear UUIDs para evitar erros de deserialização no Jackson (HTTP 400)
  if ('clientId' in data) payload.clientId = sanitizeUUID(data.clientId);
  if ('companyId' in data) payload.companyId = sanitizeUUID(data.companyId);
  if ('primaryPositionId' in data) payload.primaryPositionId = sanitizeUUID(data.primaryPositionId);
  if ('positionIds' in data) {
    payload.positionIds = Array.isArray(data.positionIds)
      ? data.positionIds.map((id: string) => sanitizeUUID(id)).filter(Boolean)
      : [];
    // O primeiro da lista e sempre o cargo principal
    if (payload.positionIds.length > 0) {
      payload.primaryPositionId = payload.positionIds[0];
    }
  }
  if ('contractId' in data) payload.contractId = sanitizeUUID(data.contractId);
  if ('responsibleId' in data) payload.responsibleId = sanitizeUUID(data.responsibleId);

  // Datas e horários vazios ("") quebram a deserialização de LocalDate/LocalTime no Jackson (HTTP 400)
  if ('implementationDate' in data) payload.implementationDate = sanitizeOptionalString(data.implementationDate);
  if ('implementationTime' in data) payload.implementationTime = sanitizeTime(data.implementationTime);
  if ('shiftStart' in data) payload.shiftStart = sanitizeTime(data.shiftStart);
  if ('shiftEnd' in data) payload.shiftEnd = sanitizeTime(data.shiftEnd);
  if ('dayShiftStart' in data) payload.dayShiftStart = sanitizeTime(data.dayShiftStart);
  if ('dayShiftEnd' in data) payload.dayShiftEnd = sanitizeTime(data.dayShiftEnd);
  if ('nightShiftStart' in data) payload.nightShiftStart = sanitizeTime(data.nightShiftStart);
  if ('nightShiftEnd' in data) payload.nightShiftEnd = sanitizeTime(data.nightShiftEnd);

  // Se o tipo do posto for um nome customizado (ex: "01 Portaria 12 x 36"),
  // converter para 'OUTROS' para aceitação do enum no backend Java
  if (data.type && !VALID_WORK_POST_TYPES.includes(data.type)) {
    payload.type = 'OUTROS';
    if (!payload.description) {
      payload.description = data.type;
    }
  }

  // Garantir campos numéricos válidos
  if ('requiredVigilantes' in data) payload.requiredVigilantes = Number(data.requiredVigilantes) || 1;
  if ('costAllowanceValue' in data) payload.costAllowanceValue = Number(data.costAllowanceValue) || 0;
  if ('cars' in data) payload.cars = Number(data.cars) || 0;
  if ('motorcycles' in data) payload.motorcycles = Number(data.motorcycles) || 0;
  if ('radios' in data) payload.radios = Number(data.radios) || 0;
  if ('corporates' in data) payload.corporates = Number(data.corporates) || 0;

  return payload;
}

export const workPostService = {
  // Buscar todos os postos de trabalho
  async getAllWorkPosts(): Promise<WorkPost[]> {
    try {
      console.log('🔗 workPostService.getAllWorkPosts - Fazendo requisição para /api/work-posts/all');
      const response = await api.get('/api/work-posts/all');
      console.log('✅ workPostService.getAllWorkPosts - Resposta recebida:', response.data);
      console.log('✅ workPostService.getAllWorkPosts - Tipo de dados:', Array.isArray(response.data) ? 'Array' : typeof response.data);
      console.log('✅ workPostService.getAllWorkPosts - Quantidade:', Array.isArray(response.data) ? response.data.length : 'N/A');
      
      if (Array.isArray(response.data)) {
        return response.data;
      } else if (response.data && Array.isArray(response.data.content)) {
        return response.data.content;
      } else {
        console.warn('⚠️ workPostService.getAllWorkPosts - Formato de resposta inesperado:', response.data);
        return [];
      }
    } catch (error: any) {
      console.error('❌ workPostService.getAllWorkPosts - Erro:', error);
      console.error('❌ workPostService.getAllWorkPosts - Status:', error.response?.status);
      console.error('❌ workPostService.getAllWorkPosts - Data:', error.response?.data);
      console.error('❌ workPostService.getAllWorkPosts - Message:', error.message);
      throw error;
    }
  },

  // Alias para getAllWorkPosts para compatibilidade
  async getWorkPosts(): Promise<WorkPost[]> {
    return this.getAllWorkPosts();
  },

  // Buscar postos por empresa (postos que possuem funcionários da empresa)
  async getWorkPostsByCompany(companyId: string): Promise<WorkPost[]> {
    if (!companyId?.trim()) {
      return [];
    }
    try {
      const response = await api.get(`/work-posts/by-company/${companyId.trim()}`);
      return Array.isArray(response.data) ? response.data : [];
    } catch (error: unknown) {
      const axiosError = error as { response?: { status?: number }; message?: string };
      if (axiosError.response?.status === 404) {
        console.warn('Endpoint /work-posts/by-company não disponível; usando lista completa de postos.');
      } else {
        console.warn('Falha ao buscar postos por empresa; usando lista completa de postos.', error);
      }
      try {
        return await this.getAllWorkPosts();
      } catch (fallbackError) {
        console.error('Erro ao buscar postos (fallback getAllWorkPosts):', fallbackError);
        return [];
      }
    }
  },

  // Buscar postos por cliente
  async getWorkPostsByClient(clientId: string): Promise<WorkPost[]> {
    try {
      const response = await api.get(`/api/work-posts/client/${clientId}/all`);
      return response.data;
    } catch (error) {
      console.error('Erro ao buscar postos por cliente:', error);
      throw new Error('Falha ao buscar postos por cliente');
    }
  },

  // Buscar postos por contrato
  async getWorkPostsByContract(contractId: string): Promise<WorkPost[]> {
    try {
      const response = await api.get(`/api/work-posts/contract/${contractId}`, { params: { size: 500 } });
      return response.data?.content ?? response.data ?? [];
    } catch (error) {
      console.error('Erro ao buscar postos do contrato:', error);
      return [];
    }
  },

  // Vincular ou desvincular contrato do posto (apenas esse campo)
  async setWorkPostContract(workPostId: string, contractId: string | null): Promise<WorkPost> {
    const url = contractId
      ? `/api/work-posts/${workPostId}/contract?contractId=${contractId}`
      : `/api/work-posts/${workPostId}/contract`;
    const response = await api.patch(url);
    return response.data;
  },

  // Buscar posto por ID
  async getWorkPostById(id: string): Promise<WorkPost> {
    try {
      const response = await api.get(`/api/work-posts/${id}`);
      return response.data;
    } catch (error) {
      console.error('Erro ao buscar posto de trabalho:', error);
      throw new Error('Falha ao buscar posto de trabalho');
    }
  },

  // Criar posto de trabalho
  async createWorkPost(data: CreateWorkPostRequest): Promise<WorkPost> {
    try {
      const payload = prepareWorkPostPayload(data);
      const response = await api.post('/api/work-posts', payload);
      return response.data;
    } catch (error: unknown) {
      console.error('Erro ao criar posto de trabalho:', error);
      if (error && typeof error === 'object' && 'response' in error) {
        const resp = (error as { response?: { data?: { message?: string }; status?: number } }).response;
        if (resp?.data?.message) {
          throw new Error(resp.data.message);
        }
        if (resp?.status === 400) {
          throw new Error('Dados do posto inválidos. Verifique tipo (POSTO_24H), status (EM_IMPLANTACAO) e endereço.');
        }
      }
      throw error;
    }
  },

  // Atualizar posto de trabalho
  async updateWorkPost(id: string, data: UpdateWorkPostRequest): Promise<WorkPost> {
    try {
      const payload = prepareWorkPostPayload(data);
      const response = await api.put(`/api/work-posts/${id}`, payload);
      return response.data;
    } catch (error) {
      console.error('Erro ao atualizar posto de trabalho:', error);
      throw error;
    }
  },

  // Atualizar status do posto
  async updateWorkPostStatus(id: string, status: string): Promise<WorkPost> {
    try {
      const response = await api.put(`/api/work-posts/${id}/status`, null, { params: { status } });
      return response.data;
    } catch (error) {
      console.error('Erro ao atualizar status do posto:', error);
      throw error;
    }
  },

  // Excluir posto de trabalho
  async deleteWorkPost(id: string): Promise<void> {
    try {
      await api.delete(`/api/work-posts/${id}`);
    } catch (error) {
      console.error('Erro ao excluir posto de trabalho:', error);
      throw error;
    }
  },

  /**
   * Gera relatório PDF de postos com layout padrão do sistema (cabeçalho, gradiente, tabela, numeração).
   */
  async exportReportPdf(filters: {
    searchTerm?: string;
    status?: string;
    type?: string;
    clientId?: string;
    city?: string;
    state?: string;
  }): Promise<Blob> {
    const response = await api.post(
      '/api/work-posts/report/pdf',
      filters ?? {},
      { responseType: 'blob' }
    );
    return response.data as Blob;
  }
};

export default workPostService;
