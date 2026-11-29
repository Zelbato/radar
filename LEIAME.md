# Radar Leads (parte 1)

Painel para achar negócios sem site próprio no Google Maps e acompanhar cada contato num quadro.

Feito com Next.js 15 (React 19), Tailwind 4, dnd-kit e Supabase.

## O que já funciona

- **Buscar clientes:** escolha o nicho (pizzaria, lanchonete, hamburgueria, salgados, restaurante, barbearia ou outro) e a cidade. Mostra até 60 lugares por busca, marcando quem não tem site, quem só tem Instagram/iFood e quem tem celular (WhatsApp provável).
- **Quadro:** colunas Novo, Abordado, Respondeu, Interessado, Fechado e Descartado. Arraste os cards ou toque para abrir os detalhes.
- **Detalhes do lead:** botão "Chamar no WhatsApp" com a primeira mensagem já escrita (com o link do portfólio), telefone, endereço, anotações que salvam sozinhas.
- **Senha:** o painel inteiro fica atrás de uma senha.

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
2. Abra o **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e rode.
3. Em Project Settings > API, copie a **Project URL** para `SUPABASE_URL` e a **service_role key** para `SUPABASE_SERVICE_ROLE_KEY`.

A service_role key dá acesso total ao banco. Ela só é usada no servidor. Nunca coloque ela num arquivo que vai pro navegador nem num repositório público.

### 3. Publicar na Vercel
1. Suba este projeto num repositório do GitHub.
2. Na Vercel, importe o repositório.
3. Em Environment Variables, adicione `PAINEL_SENHA`, `GOOGLE_PLACES_API_KEY`, `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`.
4. Faça o deploy. Na Vercel, o painel não abre sem `PAINEL_SENHA`.

## Personalizar
Link do portfólio, preço inicial e a primeira mensagem ficam em `lib/config.ts`.

## Próximas partes
2. API oficial do WhatsApp: envio da primeira mensagem por modelo aprovado, recebimento das respostas e tela de Conversas.
3. Agente de IA (Claude) que responde, manda portfólio e preço, move os cards e te avisa quando o lead quer fechar.
4. Agendamento: limite diário, horário comercial e intervalos aleatórios.
