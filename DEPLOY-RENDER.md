# ALVI Command Center no Render

## 1. Antes de publicar

No sistema local, abra Relatórios > Backup automático completo > Baixar cópia completa.
Guarde esse JSON em local privado. A nova URL possui armazenamento de navegador independente da URL antiga.
O projeto contém arquivos de dados imobiliários e possíveis informações pessoais, inclusive nos exemplos de testes. Use um repositório PRIVADO. Não envie arquivos de backup, senhas ou credenciais para o Git.

## 2. GitHub

Crie um repositório privado em https://github.com/new (ex.: alvi-command-center).
Extraia o ZIP e envie os arquivos do projeto à raiz do repositório, incluindo package.json, package-lock.json, server.mjs e render.yaml, as pastas public e src.
Não envie node_modules, dist, .env nem cópias de backup. O .gitignore já está configurado.
Se usar a interface do GitHub, confira que as pastas foram enviadas completas e que o render.yaml ficou na raiz.

## 3. Render

Acesse https://dashboard.render.com.
Escolha New > Blueprint, conecte sua conta GitHub e selecione o repositório privado.
O render.yaml configura um Web Service Node no plano gratuito.
Quando solicitado, informe ALVI_USER (por exemplo, alvi) e ALVI_PASSWORD (senha forte e exclusiva de no mínimo 16 caracteres).
Confirme a configuração e aguarde o deploy; acesse o endereço onrender.com mostrado pelo painel. O navegador pedirá usuário e senha.
O site, JSONs e API de backup ficam atrás dessa autenticação. O endpoint /health é público e retorna somente o estado técnico do servidor.

Alternativamente, use New > Web Service, selecione o repositório e configure:

- Runtime: Node
- Branch: main (ou sua branch real)
- Root Directory: em branco se package.json estiver na raiz.
- Build Command: npm ci --include=dev && npm run build
- Start Command: npm start
- Instance Type: Free
- Health Check Path: /health
- Environment Variables: ALVI_USER, ALVI_PASSWORD e NODE_VERSION=22.

Não use Static Site, npm run dev ou npm run preview para publicar esta versão.

## 4. Restaurar dados no novo endereço

Após entrar, vá em Relatórios > Restaurar cópia. Selecione o backup completo exportado no passo 1.
Confirme a operação sabendo que irá substituir os dados existentes no navegador atual.

## 5. Plano gratuito ou backup no servidor

O plano gratuito funciona com armazenamento no navegador. O botão de baixar backup manual está ativo; a gravação no servidor fica desativada, pois o disco padrão é temporário.
O Render pode suspender o serviço gratuito quando ocioso, e a primeira visita após isso pode demorar.

Se quiser backup automático persistente, antes de mudar para qualquer plano pago, confira o custo no painel.
Em um Web Service pago, adicione um Persistent Disk, com Mount Path /var/data e tamanho suficiente para seu histórico (comece com 1 GB se adequado).
Em Environment, defina ALVI_BACKUP_DIR=/var/data/alvi-backups. Faça redeploy e verifique o status em Relatórios.
Se criou o serviço por Blueprint, altere também render.yaml: troque plan: free por plan: starter, adicione o bloco disk (name: alvi-backups, mountPath: /var/data, sizeGB: 1) e a variável ALVI_BACKUP_DIR para manter a configuração declarativa coerente.
Com o disco ativo, há opção de baixar a última cópia do servidor. Ative as cópias periódicas apenas depois de restaurar os dados no navegador.
O backup no servidor grava até 200 versões históricas e a última cópia, sem criptografia adicional de aplicação. Mantenha cópias externas e acesso restrito.

## 6. Limites

A publicação não transforma o app em um CRM multiusuário: os dados de trabalho permanecem no localStorage de cada navegador/dispositivo, e os backups no servidor não sincronizam alterações. Uma nova sessão pode começar com dados diferentes. Use um único navegador como fonte de trabalho ou implemente banco de dados e autenticação por usuário para uma equipe.
A autenticação HTTP Basic usa uma credencial compartilhada, não é um sistema de usuários individuais. Acesse somente pela URL HTTPS.
Não foi feita uma auditoria completa de segurança ou privacidade do aplicativo original. Revise os dados, acessos, regras de tratamento e retenção antes de usar com clientes reais.

## 7. Desenvolver e testar

npm ci --include=dev
npm run dev
npm test
npm run build
node render-server.test.mjs

A versão local continua usando a rotina original do Vite.
