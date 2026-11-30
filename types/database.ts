/**
 * Tipos do schema do Supabase, escritos a partir das migrations em
 * supabase/migrations/.
 *
 * NÃO substitua este arquivo pela saída do gerador. O gerador não enxerga
 * restrições CHECK, então ele achata para `string` as 21 uniões nomeadas
 * daqui — StatusAssinatura, TipoTransacao, OrigemPagamento, TransportePush
 * e as demais. Trocar um pelo outro perde tipagem de que o código depende.
 *
 * Use o gerador como CONFERÊNCIA, comparando coluna a coluna:
 *
 *   supabase gen types typescript --project-id <PROJECT_ID> > /tmp/gerado.ts
 *
 * Ao comparar, três diferenças são esperadas e não indicam erro: uniões
 * nomeadas contra `string`; colunas de view sempre anuláveis no gerado
 * (o Postgres não prova não-nulidade através de uma view); e `Json` contra
 * `Json | null`, que são o mesmo tipo porque `Json` já inclui `null`.
 *
 * Conferido contra o banco de produção em 10/09/2026. As quatro tabelas do
 * Posto de Comando foram escritas em 14/10/2026 conferindo coluna a coluna
 * contra a saída do gerador, depois de aplicar a migration 20261014190000.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TipoTransacao = "entrada" | "saida";
export type StatusPagamento = "pendente" | "pago";
export type FormaPagamento = "dinheiro" | "pix" | "debito" | "credito";
export type StatusAgendamento =
  "confirmado" | "pendente" | "nao_compareceu" | "concluido";
export type Tema = "claro" | "escuro";
export type RoleConversa = "user" | "assistant";

/** Por onde a mensagem da conversa passou. Ver a migration 20260901190000. */
type CanalDaConversa = "app" | "whatsapp";

/**
 * O canal de uma escrita automática (operacoes_canal, contas_canal).
 *
 * "app" entrou em 19/10/2026, quando a Mimu passou a gravar direto dentro do
 * sistema com janela de desfazer — antes só o WhatsApp fazia isso. Ver a
 * migração 20261019210000.
 */
type CanalDeEscrita = "app" | "whatsapp";
export type TipoAlerta =
  | "sem_venda"
  | "agendamento_pendente"
  | "conta_vencida"
  | "meta_risco"
  | "recorde"
  | "cliente_sumiu"
  | "estoque_baixo"
  | "tentativa_prompt_injection"
  // Os do Posto de Comando (migration 20261015010000). Ver lib/posto/alertas.ts.
  | "bloco_atrasado"
  | "prazo_hoje"
  | "aprovacao_parada"
  | "compromisso_perto"
  | "resumo_pendente"
  | "indicador_vazio"
  // O lembrete com hora marcada (migration 20261128120000).
  | "lembrete";
// O estágio de um cliente da carteira. Ver lib/carteira.ts.
export type StatusCarteira =
  | "negociacao"
  | "implantacao"
  | "ativo"
  | "pausado"
  | "encerrado";
export type TipoCategoria = "entrada" | "saida";
export type TipoMovimentacaoEstoque = "entrada" | "saida" | "ajuste";
// As cinco frentes do Posto de Comando, na ordem em que aparecem no documento
// de funções. "operacao" é a quinta — o suporte diário que não está em lista
// nenhuma. Ver lib/posto/cargos.ts e a migration 20261014190000.
export type FrentePosto =
  | "produto"
  | "comercial"
  | "assistencia"
  | "marketing"
  | "operacao";
// "cobranca" é ela cobrando alguém; "espera" é ela sendo devedora de resposta
// de outra pessoa. A distinção existe porque as duas listas se cobram de
// maneiras opostas.
export type TipoPendencia = "tarefa" | "cobranca" | "espera" | "aprovacao";
export type StatusPendencia = "aberta" | "feita" | "descartada";
// "pendente": escolheu um plano pago e ainda não pagou. Ver a migration
// 20260814030000_assinatura_pendente.sql para o porquê de ser um estado
// próprio e não um reaproveitamento de "cancelada".
export type StatusAssinatura =
  "trial" | "ativa" | "cancelada" | "vencida" | "pendente";
// Os planos pagos vivem em lib/planos.ts, que é a fonte do preço. "completo"
// é o nome antigo, mantido porque contas criadas antes desta mudança já
// gravaram esse valor.
// "free" é o plano gratuito permanente, onde a conta pousa quando o teste
// acaba ou a cobrança falha. Ver a migration 20260829120000_plano_gratuito.sql
// e o teto de módulos em lib/planos.ts.
export type PlanoAssinatura =
  "free" | "basico" | "completo" | "pro" | "premium";
export type StatusPagamentoMP =
  "pendente" | "aprovado" | "recusado" | "reembolsado";
// O nome carrega "MP" por herança de quando o Mercado Pago era a única
// origem. O "boleto" veio junto e ninguém emite mais: o checkout próprio
// oferece Pix e cartão. Fica no tipo porque o banco ainda aceita o valor e
// linhas antigas podem tê-lo.
export type FormaPagamentoMP = "pix" | "cartao" | "boleto";
// Quem processou a cobrança. Toda linha de pagamento precisa dizer de onde
// veio, porque o cancelamento muda de lugar conforme a origem.
// "apple" é o In-App Purchase do app iOS. Importa para além da contabilidade:
// quem assinou pela Apple SÓ cancela na Apple, em Ajustes → Assinaturas, e é
// por esta coluna que a tela sabe disso. Ver 20260830100000_origem_apple.sql.
export type OrigemPagamento = "mercadopago" | "manual" | "apple";

/**
 * Por onde a notificação vai.
 *
 * "web" é o Web Push do navegador, com par de chaves; "apns" é o aplicativo
 * iOS, com token de aparelho e sem chaves. A coluna existe porque a WKWebView
 * não tem `PushManager` — ver a migration 20260904190000_push_apns.sql.
 */
export type TransportePush = "web" | "apns";

export interface Database {
  public: {
    Tables: {
      empresas: {
        Row: {
          id: string;
          user_id: string;
          nome: string;
          tipo_negocio: string | null;
          telefone: string | null;
          endereco: string | null;
          logo_url: string | null;
          horario_funcionamento: Json | null;
          meta_mensal: number | null;
          meta_diaria: number | null;
          modulos_ativos: string[];
          suspensa_em: string | null;
          suspensa_motivo: string | null;
          tema: Tema;
          onboarding_concluido: boolean;
          clientes_por_semana_media: number | null;
          config_alertas: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          nome: string;
          tipo_negocio?: string | null;
          telefone?: string | null;
          endereco?: string | null;
          logo_url?: string | null;
          horario_funcionamento?: Json | null;
          meta_mensal?: number | null;
          meta_diaria?: number | null;
          modulos_ativos?: string[];
          suspensa_em?: string | null;
          suspensa_motivo?: string | null;
          tema?: Tema;
          onboarding_concluido?: boolean;
          clientes_por_semana_media?: number | null;
          config_alertas?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["empresas"]["Insert"]>;
        Relationships: [];
      };
      clientes: {
        Row: {
          id: string;
          empresa_id: string;
          nome: string;
          telefone: string | null;
          email: string | null;
          data_nascimento: string | null;
          observacoes: string | null;
          saldo_fiado: number;
          total_gasto: number;
          total_visitas: number;
          ultimo_atendimento: string | null;
          frequencia_media_dias: number | null;
          cliente_fiel: boolean;
          faltas: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          nome: string;
          telefone?: string | null;
          email?: string | null;
          data_nascimento?: string | null;
          observacoes?: string | null;
          saldo_fiado?: number;
          total_gasto?: number;
          total_visitas?: number;
          ultimo_atendimento?: string | null;
          frequencia_media_dias?: number | null;
          cliente_fiel?: boolean;
          faltas?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["clientes"]["Insert"]>;
        Relationships: [];
      };
      agendamentos: {
        Row: {
          id: string;
          empresa_id: string;
          cliente_id: string | null;
          titulo: string;
          descricao: string | null;
          valor_previsto: number | null;
          data_hora: string;
          duracao_minutos: number | null;
          status: StatusAgendamento;
          pagamento_registrado: boolean;
          transacao_id: string | null;
          created_at: string;
          updated_at: string;
          // Quando foi desfeita. A policy de SELECT esconde as revertidas,
          // então nenhuma consulta precisa filtrar. Ver 20260830170000.
          revertida_em: string | null;
          carteira_cliente_id: string | null;
          lembrete_enviado_em: string | null;
          avisos_enviados: number[];
        };
        Insert: {
          id?: string;
          empresa_id: string;
          cliente_id?: string | null;
          titulo: string;
          descricao?: string | null;
          valor_previsto?: number | null;
          data_hora: string;
          duracao_minutos?: number | null;
          status?: StatusAgendamento;
          pagamento_registrado?: boolean;
          transacao_id?: string | null;
          created_at?: string;
          updated_at?: string;
          revertida_em?: string | null;
          carteira_cliente_id?: string | null;
          lembrete_enviado_em?: string | null;
          avisos_enviados?: number[];
        };
        Update: Partial<Database["public"]["Tables"]["agendamentos"]["Insert"]>;
        Relationships: [];
      };
      transacoes: {
        Row: {
          id: string;
          empresa_id: string;
          cliente_id: string | null;
          agendamento_id: string | null;
          tipo: TipoTransacao;
          valor: number;
          descricao: string | null;
          categoria: string | null;
          forma_pagamento: FormaPagamento | null;
          parcelas: number;
          parcela_atual: number;
          grupo_parcelamento_id: string | null;
          data: string;
          data_vencimento: string | null;
          status_pagamento: StatusPagamento;
          created_at: string;
          updated_at: string;
          // Quando foi desfeita. A policy de SELECT esconde as revertidas,
          // então nenhuma consulta precisa filtrar. Ver 20260830170000.
          revertida_em: string | null;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          cliente_id?: string | null;
          agendamento_id?: string | null;
          tipo: TipoTransacao;
          valor: number;
          descricao?: string | null;
          categoria?: string | null;
          forma_pagamento?: FormaPagamento | null;
          parcelas?: number;
          parcela_atual?: number;
          grupo_parcelamento_id?: string | null;
          data: string;
          data_vencimento?: string | null;
          status_pagamento?: StatusPagamento;
          created_at?: string;
          updated_at?: string;
          revertida_em?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["transacoes"]["Insert"]>;
        Relationships: [];
      };
      metas: {
        Row: {
          id: string;
          empresa_id: string;
          mes: number;
          ano: number;
          valor_meta: number | null;
          valor_realizado: number;
          bateu_meta: boolean;
          recorde: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          mes: number;
          ano: number;
          valor_meta?: number | null;
          valor_realizado?: number;
          bateu_meta?: boolean;
          recorde?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["metas"]["Insert"]>;
        Relationships: [];
      };
      conversas_mimu: {
        Row: {
          id: string;
          empresa_id: string;
          role: RoleConversa;
          content: string;
          metadata: Json | null;
          canal: CanalDaConversa;
          created_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          role: RoleConversa;
          content: string;
          metadata?: Json | null;
          // Opcional na escrita: o banco tem `default 'app'`.
          canal?: CanalDaConversa;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["conversas_mimu"]["Insert"]
        >;
        Relationships: [];
      };
      alertas_mimu: {
        Row: {
          id: string;
          empresa_id: string;
          tipo: TipoAlerta;
          mensagem: string | null;
          metadata: Json | null;
          lido: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          tipo: TipoAlerta;
          mensagem?: string | null;
          metadata?: Json | null;
          lido?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["alertas_mimu"]["Insert"]>;
        Relationships: [];
      };
      categorias: {
        Row: {
          id: string;
          empresa_id: string;
          tipo: TipoCategoria;
          nome: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          tipo: TipoCategoria;
          nome: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["categorias"]["Insert"]>;
        Relationships: [];
      };
      produtos: {
        Row: {
          id: string;
          empresa_id: string;
          nome: string;
          descricao: string | null;
          preco_venda: number | null;
          preco_custo: number | null;
          categoria: string | null;
          codigo_barras: string | null;
          quantidade_estoque: number;
          quantidade_minima: number;
          ativo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          nome: string;
          descricao?: string | null;
          preco_venda?: number | null;
          preco_custo?: number | null;
          categoria?: string | null;
          codigo_barras?: string | null;
          quantidade_estoque?: number;
          quantidade_minima?: number;
          ativo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["produtos"]["Insert"]>;
        Relationships: [];
      };
      movimentacoes_estoque: {
        Row: {
          id: string;
          empresa_id: string;
          produto_id: string;
          tipo: TipoMovimentacaoEstoque;
          quantidade: number;
          motivo: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          produto_id: string;
          tipo: TipoMovimentacaoEstoque;
          quantidade: number;
          motivo?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["movimentacoes_estoque"]["Insert"]
        >;
        Relationships: [];
      };
      fornecedores: {
        Row: {
          id: string;
          empresa_id: string;
          nome: string;
          telefone: string | null;
          email: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          nome: string;
          telefone?: string | null;
          email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["fornecedores"]["Insert"]>;
        Relationships: [];
      };
      compras: {
        Row: {
          id: string;
          empresa_id: string;
          fornecedor_id: string | null;
          data: string;
          valor_total: number;
          observacoes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          fornecedor_id?: string | null;
          data?: string;
          valor_total?: number;
          observacoes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["compras"]["Insert"]>;
        Relationships: [];
      };
      compras_itens: {
        Row: {
          id: string;
          compra_id: string;
          produto_id: string;
          quantidade: number;
          preco_unitario: number;
        };
        Insert: {
          id?: string;
          compra_id: string;
          produto_id: string;
          quantidade: number;
          preco_unitario?: number;
        };
        Update: Partial<
          Database["public"]["Tables"]["compras_itens"]["Insert"]
        >;
        Relationships: [];
      };
      admin_auditoria: {
        Row: {
          id: string;
          admin_user_id: string | null;
          admin_email: string | null;
          empresa_id: string | null;
          empresa_nome: string | null;
          acao: string;
          valor_antes: Json;
          valor_depois: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id?: string | null;
          admin_email?: string | null;
          empresa_id?: string | null;
          empresa_nome?: string | null;
          acao: string;
          valor_antes?: Json;
          valor_depois?: Json;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["admin_auditoria"]["Insert"]
        >;
        Relationships: [];
      };
      eventos: {
        Row: {
          id: string;
          tipo: string;
          empresa_id: string | null;
          user_id: string | null;
          detalhe: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          tipo: string;
          empresa_id?: string | null;
          user_id?: string | null;
          detalhe?: Json | null;
          created_at?: string;
        };
        Update: {
          tipo?: string;
          empresa_id?: string | null;
          user_id?: string | null;
          detalhe?: Json | null;
        };
        Relationships: [];
      };
      admins: {
        Row: {
          user_id: string;
          observacao: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          observacao?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["admins"]["Insert"]>;
        Relationships: [];
      };
      cancelamentos: {
        Row: {
          id: string;
          empresa_id: string;
          nome_negocio: string | null;
          tipo_negocio: string | null;
          plano: string | null;
          status_assinatura: string | null;
          entrou_em: string | null;
          cancelado_em: string;
          dias_de_casa: number | null;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          nome_negocio?: string | null;
          tipo_negocio?: string | null;
          plano?: string | null;
          status_assinatura?: string | null;
          entrou_em?: string | null;
          cancelado_em?: string;
          dias_de_casa?: number | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["cancelamentos"]["Insert"]
        >;
        Relationships: [];
      };
      auth_rate_limit: {
        Row: {
          id: string;
          tipo:
            | "login"
            | "cadastro"
            | "chat_ia"
            | "recuperar_senha"
            | "whatsapp_vinculo"
            | "mimu_dia";
          identificador: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          tipo:
            | "login"
            | "cadastro"
            | "chat_ia"
            | "recuperar_senha"
            | "whatsapp_vinculo"
            | "mimu_dia";
          identificador: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["auth_rate_limit"]["Insert"]
        >;
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          empresa_id: string;
          // No transporte web é a URL do serviço de push do navegador; no
          // apns, o token do aparelho. Ver a migration 20260904190000.
          endpoint: string;
          p256dh: string | null;
          auth: string | null;
          tipo: TransportePush;
          created_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          endpoint: string;
          p256dh?: string | null;
          auth?: string | null;
          tipo?: TransportePush;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["push_subscriptions"]["Insert"]
        >;
        Relationships: [];
      };
      assinaturas: {
        Row: {
          id: string;
          empresa_id: string;
          status: StatusAssinatura;
          plano: PlanoAssinatura;
          valor_mensal: number;
          trial_inicio: string | null;
          trial_fim: string | null;
          proxima_cobranca: string | null;
          mp_subscription_id: string | null;
          mp_customer_id: string | null;
          // originalTransactionId do StoreKit: estável entre renovações. É por
          // ele que as App Store Server Notifications acham esta assinatura.
          apple_original_transaction_id: string | null;
          origem: OrigemPagamento | null;
          created_at: string;
          updated_at: string;
          periodicidade: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          status?: StatusAssinatura;
          plano?: PlanoAssinatura;
          valor_mensal?: number;
          trial_inicio?: string | null;
          trial_fim?: string | null;
          proxima_cobranca?: string | null;
          mp_subscription_id?: string | null;
          apple_original_transaction_id?: string | null;
          mp_customer_id?: string | null;
          origem?: OrigemPagamento | null;
          created_at?: string;
          updated_at?: string;
          periodicidade?: string;
        };
        Update: Partial<Database["public"]["Tables"]["assinaturas"]["Insert"]>;
        Relationships: [];
      };
      /**
       * Escritas feitas por canal de fora do app, com janela de reversão.
       * É daqui que "desfazer" sabe o que desfazer. Ver 20260830170000.
       */
      operacoes_canal: {
        Row: {
          id: string;
          canal: CanalDeEscrita;
          empresa_id: string;
          mensagem_id: string;
          tipo: "entrada" | "saida" | "agendamento";
          tabela: "transacoes" | "agendamentos";
          registro_id: string;
          recibo: string;
          desfazivel_ate: string;
          desfeita_em: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          canal: CanalDeEscrita;
          empresa_id: string;
          mensagem_id: string;
          tipo: "entrada" | "saida" | "agendamento";
          tabela: "transacoes" | "agendamentos";
          registro_id: string;
          recibo: string;
          desfazivel_ate?: string;
          desfeita_em?: string | null;
          created_at?: string;
        };
        Update: Partial<{ desfeita_em: string | null }>;
        Relationships: [];
      };
      /**
       * Mensagens recebidas por canais de fora do app. Trava de idempotência
       * e log operacional — telefone mascarado, conteúdo nunca gravado. Ver
       * 20260830160000_canal_mensagens.sql.
       */
      canal_mensagens: {
        Row: {
          id: string;
          canal: CanalDeEscrita;
          mensagem_id: string;
          remetente_mascarado: string;
          empresa_id: string | null;
          recebida_em: string;
          processada_em: string | null;
          resultado:
            "respondida" | "nao_vinculada" | "ignorada" | "falhou" | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          canal: CanalDeEscrita;
          mensagem_id: string;
          remetente_mascarado: string;
          empresa_id?: string | null;
          recebida_em: string;
          processada_em?: string | null;
          resultado?:
            "respondida" | "nao_vinculada" | "ignorada" | "falhou" | null;
          created_at?: string;
        };
        Update: Partial<{
          empresa_id: string | null;
          processada_em: string | null;
          resultado:
            "respondida" | "nao_vinculada" | "ignorada" | "falhou" | null;
        }>;
        Relationships: [];
      };
      /**
       * Vínculo entre número de WhatsApp e conta. Ver a migration
       * 20260830140000_whatsapp_links.sql — `telefone` é nulo até a
       * confirmação, porque no momento do pedido ninguém sabe qual número a
       * pessoa vai usar.
       */
      whatsapp_links: {
        Row: {
          id: string;
          empresa_id: string;
          user_id: string;
          telefone: string | null;
          codigo: string;
          codigo_expira_em: string;
          verificado_em: string | null;
          revogado_em: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          user_id: string;
          telefone?: string | null;
          codigo: string;
          codigo_expira_em: string;
          verificado_em?: string | null;
          revogado_em?: string | null;
          created_at?: string;
        };
        Update: Partial<{
          telefone: string | null;
          codigo: string;
          codigo_expira_em: string;
          verificado_em: string | null;
          revogado_em: string | null;
        }>;
        Relationships: [];
      };
      pagamentos: {
        Row: {
          id: string;
          empresa_id: string;
          assinatura_id: string;
          valor: number;
          status: StatusPagamentoMP;
          forma_pagamento: FormaPagamentoMP;
          mp_payment_id: string | null;
          mp_status: string | null;
          origem: OrigemPagamento;
          created_at: string;
          manual_referencia: string | null;
          // transactionId do StoreKit. Chave de idempotência do IAP, mesmo
          // papel do mp_payment_id.
          apple_transaction_id: string | null;
          // A Cakto foi um meio de pagamento avaliado e abandonado. As colunas
          // continuam no banco e nenhum código as lê — estão aqui só para o
          // tipo não mentir sobre o formato da linha.
          cakto_payment_id: string | null;
          cakto_status: string | null;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          assinatura_id: string;
          valor: number;
          status?: StatusPagamentoMP;
          forma_pagamento: FormaPagamentoMP;
          mp_payment_id?: string | null;
          mp_status?: string | null;
          origem?: OrigemPagamento;
          created_at?: string;
          manual_referencia?: string | null;
          apple_transaction_id?: string | null;
          // A Cakto foi um meio de pagamento avaliado e abandonado. As colunas
          // continuam no banco e nenhum código as lê — estão aqui só para o
          // tipo não mentir sobre o formato da linha.
          cakto_payment_id?: string | null;
          cakto_status?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["pagamentos"]["Insert"]>;
        Relationships: [];
      };
      // ---- Posto de Comando (migration 20261014190000) --------------------
      // O que o dia produz. A rotina, as cinco frentes e os seis indicadores
      // NÃO estão no banco: são a descrição do cargo e vivem em lib/posto/.
      // O funil de vendas. Ver 20261128210000 e lib/financas-crm.ts.
      negociacoes: {
        Row: {
          id: string;
          empresa_id: string;
          cliente_id: string | null;
          titulo: string;
          valor: number;
          recorrente: boolean;
          etapa: "prospeccao" | "proposta" | "negociacao" | "ganho" | "perdido";
          probabilidade: number;
          previsao: string | null;
          notas: string | null;
          fechada_em: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          cliente_id?: string | null;
          titulo: string;
          valor?: number;
          recorrente?: boolean;
          etapa?: "prospeccao" | "proposta" | "negociacao" | "ganho" | "perdido";
          probabilidade?: number;
          previsao?: string | null;
          notas?: string | null;
          fechada_em?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: Partial<Database["public"]["Tables"]["negociacoes"]["Insert"]>;
        Relationships: [];
      };
      // Chaves de programas de fora (o Orquestra). Ver 20261128190000.
      integracoes: {
        Row: {
          id: string;
          empresa_id: string;
          nome: string;
          token_hash: string;
          ultimo_uso_em: string | null;
          criado_em: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          nome: string;
          token_hash: string;
          ultimo_uso_em?: string | null;
          criado_em?: string;
        };
        Update: Partial<Database["public"]["Tables"]["integracoes"]["Insert"]>;
        Relationships: [];
      };
      // Os clientes que ela atende. Ver migration 20261128120000.
      carteira_clientes: {
        Row: {
          id: string;
          empresa_id: string;
          nome: string;
          status: StatusCarteira;
          contato_nome: string | null;
          contato_telefone: string | null;
          contato_email: string | null;
          site: string | null;
          valor_mensal: number | null;
          notas: string | null;
          criado_em: string;
          atualizado_em: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          nome: string;
          status?: StatusCarteira;
          contato_nome?: string | null;
          contato_telefone?: string | null;
          contato_email?: string | null;
          site?: string | null;
          valor_mensal?: number | null;
          notas?: string | null;
          criado_em?: string;
          atualizado_em?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["carteira_clientes"]["Insert"]
        >;
        Relationships: [];
      };
      posto_pendencias: {
        Row: {
          id: string;
          empresa_id: string;
          titulo: string;
          detalhe: string | null;
          frente: FrentePosto;
          tipo: TipoPendencia;
          com_quem: string | null;
          prazo: string | null;
          urgente: boolean;
          status: StatusPendencia;
          concluida_em: string | null;
          criada_em: string;
          atualizada_em: string;
          cliente_id: string | null;
          lembrar_em: string | null;
          lembrete_enviado_em: string | null;
          avisos_enviados: number[];
          avisar_antes: boolean;
          origem: string | null;
          origem_id: string | null;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          titulo: string;
          detalhe?: string | null;
          frente?: FrentePosto;
          tipo?: TipoPendencia;
          com_quem?: string | null;
          prazo?: string | null;
          urgente?: boolean;
          status?: StatusPendencia;
          concluida_em?: string | null;
          criada_em?: string;
          atualizada_em?: string;
          cliente_id?: string | null;
          lembrar_em?: string | null;
          lembrete_enviado_em?: string | null;
          avisos_enviados?: number[];
          avisar_antes?: boolean;
          origem?: string | null;
          origem_id?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["posto_pendencias"]["Insert"]
        >;
        Relationships: [];
      };
      // Só existe linha para bloco FEITO — a ausência é o pendente.
      posto_rotina_feita: {
        Row: {
          id: string;
          empresa_id: string;
          dia: string;
          bloco: string;
          nota: string | null;
          feito_em: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          dia: string;
          bloco: string;
          nota?: string | null;
          feito_em?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["posto_rotina_feita"]["Insert"]
        >;
        Relationships: [];
      };
      // `chave` é texto livre de propósito: a lista dos seis indicadores é
      // acordo com o gerente e muda sem migration. Ver lib/posto/numeros.ts.
      posto_numeros: {
        Row: {
          id: string;
          empresa_id: string;
          dia: string;
          chave: string;
          valor: number;
          anotado_em: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          dia: string;
          chave: string;
          valor: number;
          anotado_em?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["posto_numeros"]["Insert"]
        >;
        Relationships: [];
      };
      // `enviado_em` nulo é rascunho: a tela montou e ela ainda não mandou.
      posto_resumos: {
        Row: {
          id: string;
          empresa_id: string;
          dia: string;
          texto: string;
          enviado_em: string | null;
          criado_em: string;
        };
        Insert: {
          id?: string;
          empresa_id: string;
          dia: string;
          texto: string;
          enviado_em?: string | null;
          criado_em?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["posto_resumos"]["Insert"]
        >;
        Relationships: [];
      };
    };
    Views: {
      // View do painel admin — só leitura, e só pela service role.
      // Expõe dados da DONA da conta; nunca dados dos clientes dela.
      admin_contas: {
        Row: {
          empresa_id: string;
          user_id: string;
          email: string | null;
          nome_negocio: string;
          tipo_negocio: string | null;
          telefone: string | null;
          endereco: string | null;
          onboarding_concluido: boolean;
          modulos_ativos: string[];
          suspensa_em: string | null;
          suspensa_motivo: string | null;
          entrou_em: string;
          ultimo_acesso: string | null;
          status_assinatura: string;
          plano: string | null;
          valor_mensal: number | null;
          trial_fim: string | null;
          proxima_cobranca: string | null;
          dias_restantes_trial: number | null;
          periodicidade: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      /**
       * Desfaz uma operação escrita por canal externo, dentro da janela.
       * SECURITY DEFINER: a policy de SELECT esconde linhas revertidas, o que
       * impediria o próprio UPDATE. A checagem de dono é feita dentro da
       * função. Ver 20260830170000_reversao_de_operacoes.sql.
       */
      desfazer_operacao_canal: {
        Args: { p_operacao_id: string };
        Returns: boolean;
      };
      user_owns_empresa: {
        Args: { empresa_id: string };
        Returns: boolean;
      };
      seed_categorias_padrao: {
        Args: { p_empresa_id: string; p_tipo_negocio: string | null };
        Returns: undefined;
      };
      /** Devolve o segredo da tarefa diária, criando um se ainda não houver. */
      obter_segredo_cron: {
        Args: Record<string, never>;
        Returns: string;
      };
      reunioes_para_avisar: {
        Args: { p_empresas: string[] };
        Returns: {
          origem: string;
          id: string;
          empresa_id: string;
          titulo: string;
          quando: string;
          cliente_id: string | null;
          minutos: number;
        }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}
