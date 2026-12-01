package com.z7design.secured_guard.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.ArrayList;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.persistence.*;
import org.hibernate.annotations.NotFound;
import org.hibernate.annotations.NotFoundAction;
import jakarta.validation.constraints.Email;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.ToString;

import com.z7design.secured_guard.model.enums.EmploymentStatus;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import com.z7design.secured_guard.model.WorkPost;
import com.z7design.secured_guard.model.Department;

@Data
@Entity
@Table(name = "employees")
@NoArgsConstructor
@JsonIgnoreProperties({ "hibernateLazyInitializer", "handler", "documents", "benefits", "dependents", "timeRecords",
        "payrolls", "epis", "occurrences" })
public class Employee {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Vários employees podem partilhar o mesmo user_id em dados legados; OneToOne quebrava o Hibernate 6 (ASSERT em duplicados). */
    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @NotFound(action = NotFoundAction.IGNORE)
    @JoinColumn(name = "user_id")
    @com.fasterxml.jackson.annotation.JsonIgnore
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @NotFound(action = NotFoundAction.IGNORE)
    @JoinColumn(name = "position_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    private Position position;

    @Column
    private String registrationNumber;

    /**
     * Token opaco gerado pelo backend e usado pelo Supervisor para identificar
     * o funcionário via leitura de QR Code durante uma visita ao posto.
     * O conteúdo do QR pode trazer também dados visuais (nome/cpf/cargo/posto),
     * mas a autenticação contra o banco sempre usa este token.
     * Fallback manual: CPF ou {@link #registrationNumber} (matrícula).
     */
    @Column(name = "qr_code_token", length = 64, unique = true)
    @com.fasterxml.jackson.annotation.JsonProperty(access = com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY)
    private String qrCodeToken;

    @Column
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate hireDate;

    @Column(name = "probation_end_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate probationEndDate;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate terminationDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private EmploymentStatus status;

    @Column(length = 500)
    private String notes;

    @Column(name = "judicial_process_start_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate judicialProcessStartDate;

    @Column(name = "judicial_process_end_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate judicialProcessEndDate;

    @Column(name = "judicial_process_notes", length = 500)
    private String judicialProcessNotes;

    @Column(name = "inss_start_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate inssStartDate;

    @Column(name = "inss_end_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate inssEndDate;

    @Column(name = "absence_start_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate absenceStartDate;

    @Column(name = "absence_end_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate absenceEndDate;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    @Column
    private String name;

    @Column(nullable = true)
    private String document;

    @Column(name = "cpf", length = 20)
    private String cpf;

    @Column(name = "birth_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate birthDate;

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @NotFound(action = NotFoundAction.IGNORE)
    @JoinColumn(name = "unit_id")
    @JsonIgnoreProperties("employees")
    private Unit unit;

    @Column
    private String address; // Mantido para compatibilidade

    // Campos de endereço separados
    @Column(name = "endereco_rua", length = 255)
    private String enderecoRua;

    @Column(name = "endereco_numero", length = 50)
    private String enderecoNumero;

    @Column(name = "endereco_complemento", length = 100)
    private String enderecoComplemento;

    @Column(name = "endereco_bairro", length = 100)
    private String enderecoBairro;

    @Column(name = "endereco_cidade", length = 100)
    private String enderecoCidade;

    @Column(name = "endereco_estado", length = 2)
    private String enderecoEstado;

    @Column(name = "endereco_cep", length = 10)
    private String enderecoCep;

    @Column
    private String phone;

    @Column(name = "telefone_contato", length = 20)
    private String telefoneContato;

    @Email(message = "Invalid email format")
    @Column
    private String email;

    // CNH - cnh_number já existe (V504), adicionar apenas campos complementares
    @Column(name = "cnh_number", length = 20)
    private String cnhNumber;

    @Column(name = "termination_reason", length = 255)
    private String terminationReason;

    @Column(name = "cnh_expiration_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate cnhExpirationDate;

    @Column(name = "cnh_category", length = 5)
    private String cnhCategory;

    // CTPS - ctps já existe (V256), adicionar apenas campos complementares
    @Column(name = "ctps_series", length = 10)
    private String ctpsSeries;

    @Column(name = "ctps_issue_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate ctpsIssueDate;

    @Column(name = "ctps_issuing_agency", length = 100)
    private String ctpsIssuingAgency;

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @NotFound(action = NotFoundAction.IGNORE)
    @JoinColumn(name = "company_id")
    @JsonBackReference("company-employees")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @NotFound(action = NotFoundAction.IGNORE)
    @JoinColumn(name = "work_post_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private WorkPost workPost;

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @NotFound(action = NotFoundAction.IGNORE)
    @JoinColumn(name = "department_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Department department;

    // Dados Pessoais
    @Column(name = "marital_status")
    private String maritalStatus;

    @Column(name = "nationality", length = 50)
    private String nationality;

    @Column(name = "photo_url", length = 500)
    private String photoUrl;

    // Dados Profissionais

    // Documentos
    @OneToMany(mappedBy = "employee", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<Document> documents = new ArrayList<>();

    // Benefícios
    @OneToMany(mappedBy = "employee", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<Benefit> benefits = new ArrayList<>();

    // Histórico de Escalas
    @OneToMany(mappedBy = "employee", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<Schedule> schedules = new ArrayList<>();

    // Ocorrências
    @OneToMany(mappedBy = "employee", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<Occurrence> occurrences = new ArrayList<>();

    // Holerites
    @OneToMany(mappedBy = "employee", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<Payroll> payrolls = new ArrayList<>();

    // EPIs
    @OneToMany(mappedBy = "employee", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<EPI> epis = new ArrayList<>();

    // Time Records
    @OneToMany(mappedBy = "employee", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<TimeRecord> timeRecords = new ArrayList<>();

    // Dependentes
    @OneToMany(mappedBy = "employee", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<Dependent> dependents = new ArrayList<>();

    // @Column(name = "caminho_pdf")
    // private String caminhoPdf;

    // @Column(name = "mes_referencia")
    // private String mesReferencia;

    // @Column(name = "ano_referencia")
    // private String anoReferencia;

    // @Column(name = "possui_whatsapp")
    // private Boolean possuiWhatsapp;

    // Campos adicionais para admissão completa
    @Column(name = "titulo_eleitor", length = 50)
    private String tituloEleitor;

    // @Column(name = "carteira_identidade")
    // private String carteiraIdentidade;

    // @Column(name = "grau_instrucao")
    // private String grauInstrucao;

    // @Column(name = "pai")
    // private String pai;

    // @Column(name = "mae")
    // private String mae;

    // @Column(name = "naturalidade")
    // private String naturalidade;

    // @Column(name = "cep")
    // private String cep;

    @Column(name = "ctps", length = 30)
    private String ctps;

    @Column(name = "ctps_rural", length = 30)
    private String ctpsRural;

    @Column(name = "titulo_eleitor_zona", length = 10)
    private String tituloEleitorZona;

    @Column(name = "titulo_eleitor_secao", length = 10)
    private String tituloEleitorSecao;

    @Column(name = "titulo_eleitor_data_expedicao")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate tituloEleitorDataExpedicao;

    @Column(name = "titulo_eleitor_validade")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate tituloEleitorValidade;

    @Column(name = "nome_conselho_regional", length = 100)
    private String nomeConselhoRegional;

    @Column(name = "carteira_identidade_orgao_emissor", length = 50)
    private String carteiraIdentidadeOrgaoEmissor;

    @Column(name = "numero_rg", length = 30)
    private String numeroRg;

    @Column(name = "rg", length = 30)
    private String rg;

    @Column(name = "carteira_identidade_data_emissao")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate carteiraIdentidadeDataEmissao;

    @Column(name = "rg_uf", length = 2)
    private String rgUf; // UF de emissão do RG (planilha: U.F RG)

    // CIN - Carteira de Identidade Nacional
    @Column(name = "cin_numero", length = 30)
    private String cinNumero;

    @Column(name = "cin_orgao_emissor", length = 50)
    private String cinOrgaoEmissor;

    @Column(name = "cin_data_emissao")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate cinDataEmissao;

    // Upload PDF da CTPS Digital
    @Column(name = "ctps_digital_pdf", columnDefinition = "BYTEA")
    @com.fasterxml.jackson.annotation.JsonIgnore
    private byte[] ctpsDigitalPdf;

    @Column(name = "ctps_digital_pdf_nome", length = 255)
    private String ctpsDigitalPdfNome;

    @Column(name = "ctps_digital_pdf_tamanho")
    private Long ctpsDigitalPdfTamanho;

    @Column(name = "certificado_militar", length = 30)
    private String certificadoMilitar;

    @Column(name = "cbo", length = 50)
    private String cbo;

    @Column(name = "pis", length = 50)
    private String pis;

    @Column(name = "salario")
    private java.math.BigDecimal salario;

    @Column(name = "salario_por_extenso", columnDefinition = "TEXT")
    private String salarioPorExtenso;

    @Column(name = "periodo_pagamento", length = 50)
    private String periodoPagamento;

    @Column(name = "horario_trabalho", columnDefinition = "TEXT")
    private String horarioTrabalho; // Período de Trabalho (ex: "18:00 ÀS 06:00 H")

    @Column(name = "horario_trabalho_intervalo", length = 100)
    private String horarioTrabalhoIntervalo; // Intervalo (ex: "23:00 ÀS 00:00 H")

    @Column(name = "dias_trabalho", length = 20)
    private String diasTrabalho; // Dias de Trabalho (ex: "12X36")

    @Column(name = "prazo_experiencia_texto", length = 50)
    private String prazoExperienciaTexto; // Prazo de Experiência em texto (ex: "45 DIAS")

    @Column(name = "prorrogacao_experiencia", length = 50)
    private String prorrogacaoExperiencia; // Prorrogação do prazo de experiência

    @Column(name = "folga_semanal", length = 50)
    private String folgaSemanal; // Dias de Folga (ex: "1ª Escola")

    @Column(name = "escala_trabalho", length = 100)
    private String escalaTrabalho; // Escala de Trabalho

    // FGTS
    @Column(name = "fgts_optante")
    private Boolean fgtsOptante;

    @Column(name = "fgts_data_opcao")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate fgtsDataOpcao;

    @Column(name = "fgts_banco_depositario", length = 100)
    private String fgtsBancoDepositario;

    @Column(name = "fgts_data_retratacao")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate fgtsDataRetratacao;

    // Empresa (dados básicos)
    @Column(name = "empresa_nome", length = 100)
    private String empresaNome;

    @Column(name = "empresa_endereco", length = 255)
    private String empresaEndereco;

    @Column(name = "empresa_cnpj", length = 20)
    private String empresaCnpj;

    @Column(name = "visto_fiscalizacao", columnDefinition = "TEXT")
    private String vistoFiscalizacao;

    // Informações pessoais adicionais
    @Column(name = "nome_pai", length = 100)
    private String nomePai;

    @Column(name = "nome_mae", length = 100)
    private String nomeMae;

    @Column(name = "local_nascimento", length = 100)
    private String localNascimento;

    @Column(name = "municipio_nascimento", length = 100)
    private String municipioNascimento;

    @Column(name = "estado_nascimento", length = 2)
    private String estadoNascimento;

    @Column(name = "sexo", length = 50)
    private String sexo; // MASCULINO, FEMININO, OUTRO

    @Column(name = "grau_instrucao", length = 50)
    private String grauInstrucao;

    @Column(name = "matricula_esocial", length = 50)
    private String matriculaEsocial;

    @Column(name = "raca_cor", length = 50)
    private String racaCor; // Raça/Cor (classificação IBGE/eSocial)

    @Column(name = "tipo_salario_contratual", length = 50)
    private String tipoSalarioContratual; // MENSAL, HORISTA, etc.

    // PIS
    @Column(name = "pis_data_cadastro")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate pisDataCadastro;

    @Column(name = "pis_banco_depositario", length = 100)
    private String pisBancoDepositario;

    @Column(name = "pis_endereco_banco", length = 255)
    private String pisEnderecoBanco;

    @Column(name = "pis_codigo_banco", length = 10)
    private String pisCodigoBanco;

    @Column(name = "pis_codigo_agencia", length = 10)
    private String pisCodigoAgencia;

    // Dados Bancários
    @Column(name = "banco", length = 100)
    private String banco;

    @Column(name = "agencia", length = 20)
    private String agencia;

    @Column(name = "conta_corrente", length = 20)
    private String contaCorrente;

    @Column(name = "conta_digito", length = 10)
    private String contaDigito;

    @Column(name = "account_type", length = 50)
    private String accountType;

    @Column(name = "pix_key", length = 255)
    private String pixKey;

    // Estrangeiros
    @Column(name = "carteira_modelo_19", length = 30)
    private String carteiraModelo19;

    @Column(name = "registro_geral_estrangeiro", length = 30)
    private String registroGeralEstrangeiro;

    @Column(name = "rne_numero", length = 30)
    private String rneNumero; // RNE nº

    @Column(name = "rne_validade")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate rneValidade; // Validade do RNE

    @Column(name = "casado_brasileiro")
    private Boolean casadoBrasileiro;

    @Column(name = "nome_conjuge_estrangeiro", length = 100)
    private String nomeConjugeEstrangeiro;

    // RIC - Registro de Identidade Civil (para naturalizados)
    @Column(name = "ric_numero", length = 30)
    private String ricNumero; // Nº RIC

    @Column(name = "ric_orgao_emissor", length = 50)
    private String ricOrgaoEmissor; // Órgão Emissor do RIC

    @Column(name = "ric_data_emissao")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate ricDataEmissao; // Data de Emissão do RIC

    @Column(name = "tipo_visto", length = 50)
    private String tipoVisto; // Tipo de Visto

    // Dados do cônjuge
    @Column(name = "spouse_name", length = 100)
    private String spouseName;

    @Column(name = "spouse_cpf", length = 14)
    private String spouseCpf;

    @Column(name = "spouse_rg", length = 20)
    private String spouseRg;

    @Column(name = "spouse_birth_date")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate spouseBirthDate;

    @Column(name = "spouse_phone", length = 20)
    private String spousePhone;

    @Column(name = "spouse_email", length = 100)
    @Email
    private String spouseEmail;

    @Column(name = "tem_filhos_brasileiros")
    private Boolean temFilhosBrasileiros;

    @Column(name = "quantidade_filhos_brasileiros")
    private Integer quantidadeFilhosBrasileiros;

    @Column(name = "data_chegada_brasil")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate dataChegadaBrasil;

    @Column(name = "naturalizado")
    private Boolean naturalizado;

    @Column(name = "decreto_naturalizacao", length = 50)
    private String decretoNaturalizacao;

    // Assinaturas e controle
    @Column(name = "assinatura_funcionario", columnDefinition = "TEXT")
    private String assinaturaFuncionario;

    @Column(name = "data_rescisao")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate dataRescisao;

    // Exclusão lógica (soft delete): preserva histórico no banco, mas oculta o funcionário em todos os módulos
    @Column(name = "deleted", nullable = false, columnDefinition = "boolean not null default false")
    private Boolean deleted = false;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Column(name = "deleted_by")
    private UUID deletedBy;

    // Dados do Exame Médico (ASO)
    @Column(name = "exame_medico_data")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate exameMedicoData;

    @Column(name = "exame_medico_vencimento")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate exameMedicoVencimento;

    @Column(name = "exame_medico_tipo", length = 50)
    private String exameMedicoTipo; // ADMISSIONAL, DEMISSIONAL, PERIODICO, MUDANCA_FUNCAO, RETORNO_TRABALHO

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @NotFound(action = NotFoundAction.IGNORE)
    @JoinColumn(name = "exame_medico_doctor_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Doctor exameMedicoDoctor;

    @Column(name = "exame_medico_horario", length = 100)
    private String exameMedicoHorario; // Ex: "18:00 ÀS 06:00 H"

    @Column(name = "exame_medico_intervalos_refeicao")
    private Boolean exameMedicoIntervalosRefeicao; // true = Sim, false = Não

    @Column(name = "exame_medico_horario_intervalo", length = 100)
    private String exameMedicoHorarioIntervalo; // Ex: "12:00 ÀS 13:00 H"

    @Column(name = "exame_medico_observacoes", columnDefinition = "TEXT")
    private String exameMedicoObservacoes;

    @Column(name = "exame_medico_primeiro_emprego")
    private Boolean exameMedicoPrimeiroEmprego; // true = Sim, false = Não

    @Column(name = "exame_medico_contribuicao_sindical_paga")
    private Boolean exameMedicoContribuicaoSindicalPaga; // true = Sim, false = Não

    // Dados do Laudo Psicológico
    @Column(name = "laudo_psicologico_data")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate laudoPsicologicoData;

    @Column(name = "laudo_psicologico_vencimento")
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate laudoPsicologicoVencimento;

    @Column(name = "laudo_psicologico_resultado", length = 50)
    private String laudoPsicologicoResultado;

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @NotFound(action = NotFoundAction.IGNORE)
    @JoinColumn(name = "laudo_psicologico_doctor_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Doctor laudoPsicologicoDoctor;

    @Column(name = "laudo_psicologico_observacoes", columnDefinition = "TEXT")
    private String laudoPsicologicoObservacoes;

    // Método para obter o nome completo do funcionário
    public String getFullName() {
        return this.name;
    }

    /**
     * Data de vencimento das próximas férias (computada externamente ou via DTO).
     * Campo transiente para compatibilidade com relatórios; retorna null se não calculado.
     */
    @Transient
    public LocalDate getProximasFeriasVencimento() {
        return null;
    }
}