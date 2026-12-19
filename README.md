# ALVI PRIVATE COMMAND CENTER — V15 | Backup Automático

A V15 conserva o Command Center da V14 e acrescenta backups completos no computador.

## Iniciar no Windows

1. Instale o Node.js LTS (se ainda nao tiver).
2. Abra o Prompt de Comando na pasta do projeto.
3. Execute `npm install` e depois `npm run dev`.
4. Abra `http://127.0.0.1:5173` (use o endereco indicado no terminal).
5. Abra **Relatórios** e veja **Backup automático completo**. O sistema já tenta salvar a primeira cópia após 4 segundos.

## Como funciona

- Enquanto o servidor e o aplicativo estiverem abertos, a V15 guarda uma copia inicial, uma copia 20 segundos apos mudancas e copias periodicas (padrao 2 horas; alteravel para 1, 2, 4, 6, 12 ou 24 horas).
- O servidor salva em `C:\Users\SEU_USUARIO\Documents\ALVI_PRIVATE_BACKUPS\`. A pasta e criada automaticamente se nao existir. O local exato aparece na tela.
- Arquivo `ALVI_ULTIMO_BACKUP.json` = copia mais recente.
- Arquivos `ALVI_<data e hora>_<identificador>.json` = historico de versoes. Conserva ate 200 versoes mais a ultima copia.
- Backups incluem leads, captações, transferências, notificações e alterações de responsáveis da carteira.
- Backups não incluem a base estática de imóveis (`public/imoveis.json`), que já acompanha o projeto.
- **Relatórios → Restaurar cópia** permite importar o arquivo completo V15 com confirmação. Essa restauração substitui os dados locais desses módulos. Há também um botão **Baixar cópia completa** caso o servidor não possa gravar na pasta.
- Os backups antigos separados do ATLAS e da Central de Leads continuam com seus próprios importadores anteriores. Para restauração conjunta, use arquivos completos V15.

## Limites e cuidados importantes

- Não é um serviço em nuvem e **não grava quando o aplicativo ou o servidor estão fechados**.
- As cópias **permanecem na pasta Documentos** se você apagar cookies/histórico/dados do navegador, desde que não apague a pasta do Windows.
- Os JSONs contêm informações de clientes sem criptografia. Proteja o acesso ao Windows e, por precaução, faça uma cópia em outra unidade ou serviço de backup com acesso restrito.
- Antes de atualizar, baixe um backup completo manual. Preserve sempre a pasta `ALVI_PRIVATE_BACKUPS` ao substituir o projeto.
- O servidor de backup aceita apenas solicitações locais do próprio aplicativo e permanece restrito a `127.0.0.1`.

## Arquivos alterados

- `vite.config.js`: endpoint de backup local automático para salvar cópias em Documentos.
- `src/AutoBackup.jsx` e `src/autobackup.css`: configuração, status, cópia manual, importação completa.
- `src/main.jsx` e `src/Captacoes.jsx`: sinalização das mudanças em leads e captações.

**Validações realizadas:** sintaxe JS/JSX analisada, teste de gravação real em diretório temporário, teste de bloqueio de JSON inválido, testes existentes de extração/roteamento. Build Vite completo não foi possível sem baixar dependências neste ambiente.


## V16 - equipe de corretores

Equipe ativa: Vivian, Edinaldo, Mauricio Santos, Matheus Enrique, Leila Ramos, Nivia Maria, Paulo Cesar e Almir.

- Os seletores de novos leads e captações mostram apenas a equipe ativa.
- Os filtros e relatórios mantêm os corretores antigos nos registros históricos.
- O roteamento FM/ZE que sugere um nome fora da equipe ativa pede confirmação manual, sem atribuição automática a ex-corretor.
- Os registros antigos e os vínculos originais de captações não são apagados. Faça backup antes de atualizar.

## Correcao do roteamento automatico V17
A carteira NIDOImovel registra nomes como `EDINALDO(FM0573)` e `NIVIA MARIA(FM0622)`. O cadastro EXPRESS agora reconhece o codigo entre parenteses como identificador do corretor e seleciona automaticamente o nome correspondente na equipe ativa. Registros com unico responsavel na coluna Promocao dispensam confirmacao adicional. Quando a sugestao vem so da captacao, ou ha multiplos responsaveis, continua obrigatoria a confirmacao. Corretores antigos e referencias ausentes nao recebem atribuicao presumida. Os dados historicos, backups e demais funcoes sao preservados.

Para testar a regra na pasta do projeto: `node autoRoute.test.mjs`, `node leadRouting.test.mjs` e `node leadParser.test.mjs`.
