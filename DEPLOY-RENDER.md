# ALVI Command Center — equipe sincronizada

Esta atualização usa PostgreSQL para manter uma base compartilhada de leads, captações, transferências, responsáveis e notificações. O backup NÃO está no GitHub nem nesta distribuição: importe o JSON completo pelo site após a conexão com o banco.

## 1. Antes de atualizar
- Baixe e guarde o backup completo V15 em local privado. O arquivo de backup parcial V1 não inclui captações.
- Mantenha o repositório privado: o código já inclui dados imobiliários, registros iniciais e exemplos da versão original.
- A versão online exige banco de dados; não continua gravando no armazenamento local do navegador se o banco não estiver disponível.

## 2. Criar um banco PostgreSQL
Opção para manter o Web Service Free: crie um projeto PostgreSQL Free em https://console.neon.tech. No painel do projeto, abra Connect, escolha a conexão PostgreSQL (pooling ligado, se disponível) e copie a URI que começa com postgresql://. Mantenha os parâmetros TLS originais. Não envie essa URI por chat nem a coloque no GitHub. Consulte os limites do plano gratuito e as regras de privacidade/tratamento dos dados do seu negócio, incluindo a região de hospedagem.
Alternativa: criar um PostgreSQL pago no Render (na mesma região do Web Service) e usar a Internal Database URL. O PostgreSQL Free do Render expira após 30 dias, então não é recomendado como banco permanente de clientes.

## 3. Atualizar seu serviço Render existente
- Em Environment, adicione DATABASE_URL com a URI do banco criado. Preserve ALVI_USER, ALVI_PASSWORD e NODE_VERSION=22. Use o plano gratuito se desejar.
- No GitHub, faça commit dos arquivos extraídos deste ZIP, substituindo os arquivos de mesmo nome e adicionando os novos. O package.json e package-lock.json precisam ser enviados juntos; mantenha as pastas src e public.
- Não envie node_modules, dist, backups ou .env. Não apague o .gitignore.
- No Render, mantenha Build Command: npm ci --include=dev && npm run build
- Start Command: npm start
- Health Check Path: /health
- Aguarde o Auto Deploy, ou escolha Manual Deploy > Deploy latest commit.
- Não crie outro Web Service se já tem um. A URL onrender.com permanece a mesma.

## 4. Importar somente uma vez
Abra a URL existente e entre com usuário e senha. Quando o banco estiver vazio, verá a tela Importar backup completo.
Escolha ALVI_BACKUP_COMPLETO_2026-12-19T12-24-30.json, confirme e aguarde. O backup fornecido contém 191 leads, 75 captações e 8 corretores.
Depois abra a URL em outro navegador/dispositivo: os registros devem aparecer. Teste uma alteração não sensível em dois navegadores, aguarde a mensagem Sincronizado na nuvem e confirme que ambos mostram o mesmo resultado.

## 5. Operação
- Os dados são gravados no PostgreSQL e os navegadores consultam atualizações a cada 10 segundos quando a aba está visível, e ao voltar à aba.
- As alterações de registros diferentes podem ser conciliadas automaticamente. Se duas pessoas mudarem o mesmo registro, o aplicativo apresenta um conflito e permite salvar a cópia local antes de carregar a versão compartilhada. Não força a sobrescrita de uma edição.
- Não feche a aba enquanto houver alterações pendentes. Se houver falha, o sistema tenta novamente e permite baixar uma cópia com as mudanças ainda não salvas.
- Relatórios > Dados compartilhados na nuvem permite exportar um backup completo e restaurar uma cópia para toda a equipe. Restaurar substitui TODOS os dados compartilhados; faça backup antes.
- O ATLAS HTML legado separado redireciona à página principal online; use Gestão de captações do Command Center para a versão compartilhada.
- O acesso ainda usa usuário/senha HTTP Basic compartilhados; todos que têm credenciais podem visualizar, editar, excluir e restaurar todos os dados. Não há perfis individuais, controle de permissões ou auditoria de usuários. Compartilhe apenas com pessoas autorizadas e use HTTPS. Recomenda-se implementar contas individuais e permissões antes de uso comercial amplo.
- Dados de backup não são criptografados pelo app. Proteja arquivos exportados, revise acessos e retenção, e mantenha backups privados fora do banco. O plano gratuito de cada provedor tem limites e pode pausar serviços.
- Os dados imobiliários estáticos de public/imoveis.json continuam no projeto; alterações de responsáveis são compartilhadas.

## 6. Testes
npm ci --include=dev
npm test
npm run build
node render-server.test.mjs
node shared.test.mjs

O teste da API compartilhada usa armazenamento em memória exclusivamente em NODE_ENV=test. Confirma autorização, importação, leitura de dois clientes e conflitos de revisão. A conexão PostgreSQL real precisa ser validada no seu ambiente de deploy. O modo npm run dev preserva o funcionamento local anterior.
