# Rauls Métodos — plataforma de conteúdos digitais

Projeto Next.js responsivo com identidade visual preta, vermelha e metálica. Inclui catálogo público, detalhes de produto, pedidos via WhatsApp, confirmação manual de Pix, acompanhamento por link individual, painel administrativo, estoque, pacotes de suporte e personalização de textos/imagens.

> **Importante:** o projeto foi estruturado para conteúdos educativos e legítimos (por exemplo, segurança financeira, prevenção a fraudes e negócios digitais). Não use a plataforma para vender ou distribuir instruções de fraude, clonagem de cartões, estelionato ou acesso não autorizado.

## O que está incluído

- Home pública responsiva, com banners e imagens em `public/images`.
- Catálogo com busca, filtros, detalhe do produto, preço, estoque e itens inclusos.
- Checkout que cria pedido pendente e abre o WhatsApp com mensagem pronta.
- Pix manual: o administrador confere o recebimento e confirma o pedido.
- Link individual de acompanhamento `/pedido?token=...`.
- Painel `/admin`: login, visão geral, produtos, estoque, pedidos e aparência da página.
- Produtos do tipo `method` (conteúdo) ou `support` (extensão diária/semanal de suporte).
- O suporte de uma compra começa quando o pagamento é confirmado no painel.
- Banco de dados e regras de acesso para Supabase em `supabase/schema.sql`.
- Upload de fotos de produtos, banner e logo pelo painel (Supabase Storage).
- Reservas pendentes por até 24 horas, com liberação de estoque quando a loja ou o painel executa a rotina de limpeza.
- Termos e política de privacidade como modelos iniciais.

## 1. Rodar localmente em modo demonstração

Requisitos: Node.js 22 ou superior (a versão atual do Supabase JS SDK exige uma versão recente do Node; a Vercel permite definir a versão do runtime).

```bash
npm install
npm run dev
```

Abra `http://localhost:3000`.

No modo local sem Supabase, o painel `/admin` usa a senha de demonstração `rauls-demo-2026`. Esse modo é desativado em produção: sem as variáveis Supabase, o catálogo não aceita pedidos e o painel administrativo informa que falta configuração. Os dados ficam somente no `localStorage` daquele navegador. Isso serve para pré-visualização e teste, **não é seguro para operação real nem para publicar vendas**. A página de acompanhamento também só funciona no mesmo navegador nesse modo.

## 2. Configurar Supabase para operação real

1. Crie um projeto em [Supabase](https://supabase.com/).
2. No SQL Editor do Supabase, execute todo o arquivo `supabase/schema.sql`.
3. Em Authentication → Users, crie o usuário que será o administrador (e-mail e senha fortes).
4. Copie o UUID desse usuário e execute no SQL Editor:

```sql
insert into public.admin_users (user_id, role)
values ('COLE-AQUI-O-UUID-DO-USUARIO', 'owner');
```

5. Em Project Settings → API, copie a Project URL e a chave `anon`/publishable (chave pública).
6. Crie `.env.local` na raiz do projeto:

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=SUA_CHAVE_ANON_OU_PUBLISHABLE
```

7. Reinicie o servidor (`Ctrl+C` e `npm run dev`). Faça login em `/admin` com o usuário criado.
8. Cadastre os produtos e configure o WhatsApp no painel → Aparência do site.

**Nunca** coloque `service_role` no front-end, em variável `NEXT_PUBLIC_`, em repositório público ou no navegador. Este projeto usa a chave pública com Row Level Security e funções SQL protegidas.

### Criar produtos

No painel, preencha nome, descrição, preço, estoque, prazo do suporte, imagem e itens inclusos. Estoque vazio significa ilimitado. Estoque zero aparece esgotado e não pode gerar novo pedido.

Para os pacotes de suporte, escolha o tipo `Pacote de suporte adicional`. O cliente deve informar o código de um pedido anterior pago e usar o mesmo WhatsApp do pedido original. Quando o Pix do pacote for confirmado, o prazo de suporte do pedido original é estendido automaticamente.

### Imagens

As quatro imagens extraídas da referência e a marca foram colocadas em `public/images/`:

- `logo-rauls.jpg`
- `hero.jpg`
- `strategy.jpg`
- `growth.jpg`
- `trust.jpg`

Para adicionar outra arte, copie o arquivo para `public/images/` e informe no painel um caminho como `/images/minha-arte.webp`. Com Supabase configurado, também é possível enviar JPG, PNG ou WebP diretamente pelo painel; os arquivos vão para o bucket público `product-images` (limite de 5 MB).

## 3. Deploy na Vercel

1. Crie uma conta na [Vercel](https://vercel.com/).
2. Coloque este projeto em um repositório GitHub (crie um repositório privado se preferir).
3. Na Vercel, selecione **Add New → Project** e importe o repositório.
4. Framework: Next.js (a Vercel detecta automaticamente). Build command: `next build`.
5. Em Environment Variables, adicione `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` com os mesmos valores do `.env.local`.
6. Clique em Deploy. A Vercel fornecerá uma URL pública `*.vercel.app`.
7. Teste em celular e computador: catálogo, pedido, WhatsApp, link de acompanhamento e login do administrador.

Depois de alterar código ou imagens, faça commit/push para o GitHub. A Vercel gera um novo deploy automaticamente.

## 4. Domínio próprio pelo Registro.br

Sim, pode comprar o domínio no Registro.br e conectar à Vercel:

1. Registre o domínio no Registro.br.
2. No painel da Vercel, abra o projeto → Settings → Domains e adicione `seudominio.com.br` (e, se quiser, `www.seudominio.com.br`).
3. A Vercel mostrará os registros DNS exatos necessários. Use os valores indicados pela Vercel; eles podem variar conforme a configuração.
4. No Registro.br, abra a zona DNS e crie os registros solicitados. Para domínio raiz, normalmente a Vercel orienta um registro A; para `www`, normalmente um CNAME. **Use os destinos exibidos no seu painel Vercel**, não copie valores de tutoriais antigos.
5. Aguarde a validação DNS e a emissão automática do certificado HTTPS pela Vercel.
6. Defina o domínio principal dentro de Settings → Domains.

A compra do domínio é separada da hospedagem. Você não precisa exportar para um arquivo HTML: a Vercel hospeda a aplicação Next.js. O `*.vercel.app` continua sendo um endereço técnico; depois de conectar o domínio, divulgue o domínio próprio na bio do Instagram.

## 5. Checklist antes de abrir vendas reais

- [ ] Criar projeto Supabase e executar `supabase/schema.sql`.
- [ ] Criar usuário admin e inserir seu UUID em `admin_users`.
- [ ] Configurar as variáveis de ambiente local e na Vercel.
- [ ] Configurar número oficial do WhatsApp no padrão DDI + DDD + número, apenas dígitos (ex.: `55` + DDD + número).
- [ ] Alterar textos, imagens, preços, estoque e prazos no painel.
- [ ] Revisar os Termos de Uso e a Política de Privacidade com dados reais do responsável pela operação.
- [ ] Fazer um pedido de teste e confirmar o Pix apenas após verificar o crédito no banco.
- [ ] Testar estoque, cancelamento, suporte estendido e link de acompanhamento.
- [ ] Habilitar proteção contra abuso/spam no projeto Supabase e estabelecer backups.
- [ ] Nunca compartilhar a senha administrativa ou links individuais de acompanhamento.

## Observações técnicas

- O projeto não inclui gateway de pagamento: Pix é manual, conforme definido para esta primeira versão.
- O envio do pedido ao WhatsApp depende de configurar o número no painel.
- A rotina `cleanup_expired_orders()` é chamada ao abrir o catálogo e o painel; pedidos pendentes vencidos são cancelados e o estoque reservado é devolvido. Não há cobrança automática nem gateway de pagamento.
- A entrega de conteúdo é combinada pela equipe após confirmar o Pix; o site registra o pedido e o status, não envia automaticamente arquivos privados.
- A Vercel não recebe acesso às credenciais administrativas do Supabase além das variáveis públicas necessárias para o cliente. O controle de acesso fica no Supabase via RLS.
- Antes do lançamento, faça uma revisão de segurança e privacidade adequada à operação real. Nenhum sistema pode ser certificado como “sem bugs” apenas por gerar o código; teste o fluxo completo no seu projeto Supabase e no domínio publicado.
