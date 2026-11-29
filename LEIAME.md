# Radar Leads

Painel para achar negócios sem site próprio no Google Maps e acompanhar cada contato num quadro.

Feito com Next.js 15 (React 19), Tailwind 4, dnd-kit e Supabase.

## O que já funciona

- **Buscar clientes:** escolha o nicho (pizzaria, lanchonete, hamburgueria, salgados, restaurante, barbearia ou outro) e a cidade. Mostra até 60 lugares por busca, marcando quem não tem site, quem só tem Instagram/iFood e quem tem celular (WhatsApp provável).
- **Quadro:** colunas Novo, Abordado, Respondeu, Interessado, Fechado e Descartado. Arraste os cards ou toque para abrir os detalhes.
- **Detalhes do lead:** botão "Chamar no WhatsApp" com a primeira mensagem já escrita (com o link do portfólio), telefone, endereço, anotações que salvam sozinhas.
- **Senha:** o painel inteiro fica atrás de uma senha.

### Parte 2: WhatsApp

- **Abordar pelo WhatsApp:** no detalhe do lead ou em lote na coluna Novo ("Abordar 5 pelo WhatsApp"). Envia a primeira mensagem (modelo aprovado pela Meta) e move o card para Abordado.
- **Limite diário:** `WHATSAPP_LIMITE_DIARIO` (padrão 20). O painel mostra "Hoje: 3 de 20 abordagens".
- **Conversas:** caixa de entrada com o histórico de cada lead, respostas rápidas (portfólio, preços, como funciona) e confirmação de entregue/lido.
- **Resposta move o card:** quando o cliente responde, o card vai sozinho para Respondeu e aparece um aviso vermelho em Conversas.
- **Opt-out:** se o cliente responder "SAIR", "parar" ou "não tenho interesse", o card vai para Descartado, ele recebe uma confirmação e nunca mais recebe mensagem.
- **Regra das 24h:** o WhatsApp só deixa você escrever livremente até 24h depois da última mensagem do cliente. O painel bloqueia o envio fora disso e explica o motivo.
- **Modo simulador:** sem as chaves do WhatsApp, nada sai de verdade. Em cada conversa aparece uma caixa amarela para você responder como se fosse o cliente.

## Rodar no seu computador

```bash
npm install
cp .env.example .env.local   # preencha o que tiver
npm run dev
```

Abra http://localhost:3000. Sem chave do Google, a busca usa **dados de exemplo**. Sem Supabase, os leads ficam em `data/leads.json`.

## Configurar de verdade

### 1. Chave do Google Places
1. Entre em https://console.cloud.google.com e crie um projeto.
2. Ative a cobrança (pede cartão, mas há cota grátis mensal).
3. Em "APIs e serviços", ative a **Places API (New)**.
4. Em "Credenciais", crie uma **chave de API** e restrinja ela à Places API (New).
5. Coloque em `GOOGLE_PLACES_API_KEY`.

Custo: cada busca faz até 3 chamadas (20 resultados cada). Como pedimos telefone e site, conta como Text Search Enterprise, que tem cerca de 1.000 chamadas grátis por mês. Isso dá umas 300 buscas grátis por mês. Confira os valores atuais na página de preços do Google Maps Platform.

### 2. Supabase (banco de dados)
1. Crie um projeto grátis em https://supabase.com.
2. Abra o **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e rode. (Se já tinha rodado na parte 1, rode de novo: ele só adiciona o que falta.)
3. Em Project Settings > API, copie a **Project URL** para `SUPABASE_URL` e a **service_role key** para `SUPABASE_SERVICE_ROLE_KEY`.

A service_role key dá acesso total ao banco. Ela só é usada no servidor. Nunca coloque ela num arquivo que vai pro navegador nem num repositório público.

### 3. WhatsApp (API oficial da Meta)

Dá pra testar tudo de graça com o número de teste da Meta, sem chip.

1. Crie uma conta em https://developers.facebook.com e clique em **Criar app** > tipo **Empresa** > adicione o produto **WhatsApp**.
2. Em WhatsApp > **Configuração da API**, a Meta te dá um **número de teste** e um **token temporário** (vale 24h).
   - Copie o **Phone number ID** para `WHATSAPP_PHONE_NUMBER_ID`.
   - Copie o token para `WHATSAPP_TOKEN`.
   - Em "Para", cadastre o seu celular (até 5 números). Só esses números recebem mensagens do número de teste.
3. Deixe `WHATSAPP_TEMPLATE=hello_world` para o primeiro teste. É um modelo pronto da Meta, em inglês.
4. **Webhook** (para receber as respostas). O painel precisa estar online, então faça isso depois do deploy na Vercel:
   - Invente uma senha qualquer e coloque em `WHATSAPP_VERIFY_TOKEN`.
   - Em WhatsApp > Configuração, coloque a URL `https://SEU-SITE.vercel.app/api/whatsapp/webhook` e o mesmo token.
   - Clique em **Gerenciar** e assine o campo **messages**.
   - Copie o **App Secret** (Configurações do app > Básico) para `WHATSAPP_APP_SECRET`. Na Vercel o webhook recusa mensagens sem essa assinatura.
5. Para testar com um lead: abra um lead no quadro, clique em **Editar** ao lado do telefone, coloque o **seu** número e clique em Abordar.

**Para usar com clientes de verdade:**
- Adicione um número próprio em WhatsApp > Números de telefone. Ele não pode estar ativo no app do WhatsApp; um chip novo resolve.
- Crie um token permanente (Configurações do negócio > Usuários do sistema).
- Crie o seu modelo em WhatsApp > Gerenciador de modelos: categoria **Marketing**, idioma **Português (BR)**, com este texto (o `{{1}}` vira o nome do negócio):

  > Olá! Tudo bem? Encontrei a {{1}} no Google e vi que vocês ainda não têm um site próprio. Eu crio sites e sistemas de pedidos para negócios locais, a partir de R$ 259. Posso te mostrar alguns trabalhos?
  >
  > Se não quiser receber mensagens, responda SAIR.

- Quando aprovar, coloque o nome dele em `WHATSAPP_TEMPLATE` e `pt_BR` em `WHATSAPP_TEMPLATE_LANG`. Se mudar o texto, ajuste também `textoDoModelo` em `lib/config.ts`.
- Custo: cada primeira mensagem (modelo de marketing) é cobrada pela Meta. Respostas dentro de 24h depois que o cliente fala são grátis.

**Cuidados para não perder o número:** comece com limite baixo (20 por dia), aborde só quem não tem site e tem celular, e respeite sempre o SAIR. Muitos bloqueios ou denúncias derrubam a qualidade do número e a Meta limita os envios.

### 4. Publicar na Vercel
1. Suba este projeto num repositório do GitHub.
2. Na Vercel, importe o repositório.
3. Em Environment Variables, adicione `PAINEL_SENHA`, `GOOGLE_PLACES_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e as variáveis `WHATSAPP_*` do `.env.example`.
4. Faça o deploy. Na Vercel, o painel não abre sem `PAINEL_SENHA`.

## Personalizar
Link do portfólio, preço inicial e a primeira mensagem ficam em `lib/config.ts`.

## Próximas partes
3. Agente de IA (Claude) que responde, manda portfólio e preço, move os cards e te avisa quando o lead quer fechar.
4. Agendamento: limite diário, horário comercial e intervalos aleatórios.
