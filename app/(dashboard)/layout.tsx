import { redirect } from "next/navigation";
import { getEmpresaAtual } from "@/lib/supabase";
import { SementeDaSessao } from "@/components/providers/SementeDaSessao";
import { EntradaDeTela } from "@/components/EntradaDeTela";
import { modulosLiberados } from "@/lib/planos";
import type { ModuloAtivo } from "@/types";
import { ehAdmin } from "@/lib/admin";
import { BottomNav } from "@/components/dashboard/BottomNav";
import { FundoAmbiente } from "@/components/dashboard/FundoAmbiente";
import { PushPermissionPrompt } from "@/components/PushPermissionPrompt";
import { TravaBiometrica } from "@/components/TravaBiometrica";
import { PonteIAP } from "@/components/providers/PonteIAP";
import { TelaAbertura } from "@/components/TelaAbertura";

// Layout raiz de toda página autenticada (Home, Agenda, Financeiro, Clientes,
// Mimu) — concentra aqui o gate de auth/onboarding para as páginas dentro do
// grupo não precisarem repetir essa checagem cada uma.
//
// Responsivo: mobile usa bottom nav + FAB (comportamento original, intocado
// abaixo de md). A partir de md entra a sidebar lateral (compacta, só ícone;
// larga com labels a partir de lg) e o bottom nav some. O FAB flutuante some
// a partir de lg, substituído pelas ações rápidas no topo do conteúdo.
export default async function DashboardGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, empresa, plano, assinatura } = await getEmpresaAtual();

  if (!user) {
    redirect("/login");
  }
  if (!empresa?.onboarding_concluido) {
    redirect("/onboarding");
  }

  // Só decide se MOSTRA o atalho do painel. A autorização de verdade continua
  // no servidor (app/admin/layout.tsx e cada rota /api/admin/*), então forçar
  // esse valor no navegador não abre nada — só faz aparecer um link que leva
  // a um 404.
  const admin = await ehAdmin(user.id);

  // Os módulos vão daqui para a navegação como valor inicial.
  //
  // Antes, a barra de baixo e a sidebar liam `empresa.modulos_ativos` do
  // AuthProvider, que busca a empresa DE NOVO no navegador. Na primeira
  // visita esse dado só chegava depois de uma ida ao servidor, então a
  // navegação nascia com a lista vazia e mostrava só Home e Empresa. Recarregar
  // "resolvia" porque a resposta já estava no cache — foi o "só funciona na
  // segunda vez".
  //
  // Aqui o servidor já tem a empresa em mãos: é só entregar.
  //
  // Passa pelo teto do plano antes de sair: `modulos_ativos` é o que a pessoa
  // ESCOLHEU, e o plano é o que ela pode usar. Entregar a lista crua faria a
  // navegação de uma conta gratuita nascer com agenda, estoque e a Mimu, que
  // some depois — e some justamente porque o AuthProvider aplica o teto na
  // hidratação. Os dois lados precisam calcular a mesma coisa.
  const modulos = modulosLiberados(
    plano,
    (empresa.modulos_ativos ?? []) as ModuloAtivo[],
  );

  return (
    /*
      Sem `bg-fundo` aqui, e isso é o que faz o FundoAmbiente aparecer.

      Um elemento com z-index negativo é pintado DEPOIS do fundo do contexto
      de empilhamento (a raiz) mas ANTES do fundo dos blocos descendentes —
      então uma cor de fundo nesta div cobriria as manchas de luz por
      completo, sem erro nenhum, só um fundo liso de novo.

      A cor não se perde: `body` já é `bg-fundo` em globals.css, e o fundo do
      body é propagado para a tela inteira, atrás de tudo — inclusive atrás
      dos z-index negativos.
    */
    /*
      `relative` é o que dá altura ao FundoAmbiente.

      Ele é `absolute inset-0`, e sem um ancestral posicionado o `inset-0`
      resolve contra o bloco inicial — do tamanho da JANELA, ancorado no topo do
      documento. A luz cobriria só a primeira dobra e o resto da página ficaria
      preto liso de novo, que é justamente o que tirava a transparência dos
      cartões de baixo. Com `relative` aqui, `inset-0` passa a valer a altura
      inteira do conteúdo.
    */
    /*
      A PALETA AURA (02/12/2026; antes azul do iOS, e antes grafite), ligada
      por quem tem o Posto de Comando. Roxo Afterglow, das referências dela.
      "pode ser no preto e branco e tirar essas cores q eu ODIEI" — a
      referência que ela deu foi o Notion. O atributo redefine as variáveis de
      cor para toda a árvore (ver `[data-paleta="grafite"]` em globals.css),
      inclusive para a régua lateral e as folhas, que ficam fora do conteúdo.
      Nenhuma tela precisou mudar de classe, e desligar é apagar este atributo.
    */
    <div
      className="relative min-h-screen"
      data-paleta={modulos.includes("posto") ? "aura" : undefined}
    >
      {/*
        O cadeado biométrico, pintado antes de tudo.

        Roda inline e ANTES do conteúdo no HTML, de propósito: qualquer coisa
        que espere o React chega depois de o painel já ter aparecido na tela, e
        um cadeado que mostra o conteúdo antes de trancar não é um cadeado.

        Mora AQUI e não no layout raiz porque só as telas do app são trancadas.
        No raiz ele pintaria também o /login — e ali não existe
        <TravaBiometrica> para tirar a tinta depois, então a pessoa que
        tentasse entrar com a senha encontraria uma tela preta permanente.

        Ele não valida nada: só marca o <html> para o CSS cobrir a tela. Quem
        pergunta pela digital e libera é components/TravaBiometrica.tsx.
      */}
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){
            try {
              var r = localStorage.getItem('mimu:biometria');
              if (r && JSON.parse(r).credencial) {
                document.documentElement.classList.add('trancado');
              }
            } catch (e) {}
            try {
              // O olho de esconder valores. Mesma razão do cadeado acima: se
              // isto esperasse o React, os números apareceriam antes de sumir.
              if (localStorage.getItem('mimu:valores-escondidos') === '1') {
                document.documentElement.dataset.valores = 'escondidos';
              }
            } catch (e) {}
          })();`,
        }}
      />

      <FundoAmbiente />

      {/*
        A LATERAL VOLTOU — pedido dela, em 14/10/2026: "cade a porra do navbar
        na lateral??", e depois "gostei do navbar ao lado, isso vc pode manter".

        O histórico importa, porque ela já tinha sido REMOVIDA de propósito.
        Havia dois aplicativos aqui: no celular, a barra de vidro flutuando
        embaixo; no computador, uma lista preta comprida colada na esquerda,
        mais uma lupa e um botão "Nova ação" soltos no alto — que ainda por
        cima caíam em cima do selo Pro do cabeçalho. A barra única resolveu
        isso, e o argumento era bom: quem aprende no celular não reaprende no
        computador.

        O que mudou foi o uso. O posto de comando é uma tela de TRABALHO, aberta
        o dia inteiro num MacBook — e ali a pílula de 430px centralizada no
        rodapé deixa 1000px de largura vazios e obriga a mão a atravessar a tela.
        A régua nova (components/dashboard/NavLateral.tsx) evita os defeitos da
        antiga: é do mesmo vidro da barra, não tem lupa nem botão solto no alto,
        e o "Novo" mora no pé dela em vez de flutuar sobre o cabeçalho.

        A barra de baixo continua intocada abaixo de `md`.

        A busca saiu inteira. Ela flutuava no canto de toda tela, atropelava o
        cabeçalho, e o que ela resolve — achar uma cliente, uma venda — já se
        resolve dentro de cada tela e conversando com a Mimu.
      */}
      {/* O conteúdo rola por cima do fundo fixo, em z-1 e sem fundo próprio.
          Qualquer cor de fundo aqui apagaria o wallpaper atrás dos cards. */}
      {/* SEM `z-[1]` AQUI. Um z-index neste div criaria um contexto de
          empilhamento e prenderia dentro dele toda folha e todo modal aberto
          pelas telas — que ficariam por baixo da barra de baixo, com o botão
          principal deles sem receber toque. O fundo é quem desce para `-z-10`.
          Ver components/dashboard/FundoAmbiente.tsx. */}
      {/* A FAIXA DA RÉGUA LATERAL É RESERVADA AQUI, com padding no elemento de
          FORA — e não no que centraliza o conteúdo. Posto no de dentro, o
          padding empurraria o texto para a direita dentro da própria caixa e
          estreitaria a leitura; aqui ele desloca a caixa inteira, que continua
          centralizada no espaço que sobrou. 72px de régua + 12px de folga de
          cada lado (ver components/dashboard/NavLateral.tsx). */}
      <div className="relative md:pl-[96px] lg:pl-[244px]">
        <div className="respiro-barra respiro-topo mx-auto max-w-[430px] px-4 md:max-w-3xl md:px-6 lg:max-w-5xl lg:px-8">
          <EntradaDeTela>{children}</EntradaDeTela>
          {/*
            O pedido de notificação vem DEPOIS do conteúdo.

            Ele ficava antes, e no celular isso o punha entre a borda de cima e
            a arte da home: empurrava o topo inteiro para baixo e ainda caía
            debaixo da lupa flutuante. Um aviso que aparece uma vez na vida não
            pode desmontar a primeira tela do app — aqui ele é encontrado
            rolando, sem atropelar nada.
          */}
          <PushPermissionPrompt />
        </div>
      </div>

      {/*
        O PAINEL DE ADMINISTRAÇÃO NÃO APARECE PARA QUEM TEM O POSTO.
        "painel?? tb desnecessário" — e é verdade para ela: o painel serve para
        olhar CONTAS do produto (trials, assinaturas, suspensões), e ela não
        administra clientes, administra o próprio trabalho. A rota /admin
        continua existindo e autorizada no servidor; o que sai é o atalho.
      */}
      <BottomNav
        admin={admin && !modulos.includes("posto")}
        modulosIniciais={modulos}
      />

      {/*
        Entrega ao AuthProvider o que já foi buscado aqui no servidor. Sem
        isto, o navegador refazia a mesma consulta depois de hidratar, e o
        painel só começava a buscar os próprios dados depois dela.
      */}
      <SementeDaSessao
        user={user}
        empresa={empresa}
        plano={plano}
        assinatura={assinatura}
      />

      {/* Os dois cobrem a tela inteira, barra inclusa, e nesta ordem: o
          cadeado (z-100) vem por cima da abertura (z-80), porque quem trancou
          o app não deve ver nem a marca carregando antes de se identificar. */}
      <TelaAbertura />
      <TravaBiometrica />
      {/* Só faz algo dentro do app da App Store — ver components/providers/PonteIAP.tsx. */}
      <PonteIAP />
    </div>
  );
}
