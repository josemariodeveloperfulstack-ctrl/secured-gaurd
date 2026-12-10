import api from '@/lib/axios';

export interface CompanyDefaultEPI {
  id?: string;
  epiName: string;
  quantity: number;
  caNumber?: string;
  validity?: string;
  observations?: string;
  orderIndex?: number;
}

export interface CreateCompanyRequest {
  name: string;
  cnpj: string;
  email?: string;
  phone?: string;
  address?: string;
  enderecoRua?: string;
  enderecoNumero?: string;
  enderecoComplemento?: string;
  enderecoBairro?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  sigla?: string;
  description?: string;
  website?: string;
  status?: 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'SUSPENDED';
  logoUrl?: string;
  defaultEpis?: CompanyDefaultEPI[];
}

export const companyService = {
  async createCompany(data: CreateCompanyRequest) {
    const response = await api.post('/api/companies', data);
    return response.data;
  },

  async getAllCompanies() {
    try {
      const response = await api.get('/api/companies');
      const list = (response.data as Array<any>) ?? [];
      if (Array.isArray(list)) {
        return list;
      }
      console.warn('API /api/companies retornou um formato inesperado.');
      return [];
    } catch (err: any) {
      // Nunca retornar empresas "fake": os IDs fixos nao existem no backend
      // e quebram qualquer operacao que envie companyId (ex.: cadastro de cliente).
      console.warn('Erro ao carregar empresas via API:', err?.response?.status, err?.message);
      return [];
    }
  },

  async getCompanies() {
    return this.getAllCompanies();
  },

  async getCompanyById(id: string) {
    const response = await api.get(`/api/companies/${id}`);
    return response.data;
  },

  async updateCompany(id: string, data: Partial<CreateCompanyRequest>) {
    const response = await api.put(`/api/companies/${id}`, data);
    return response.data;
  },

  async deleteCompany(id: string) {
    await api.delete(`/api/companies/${id}`);
  }
};

export default companyService;