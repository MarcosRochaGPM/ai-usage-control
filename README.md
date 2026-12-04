# AI Usage Control

Aplicativo Electron para Windows, macOS e Linux. Passe o mouse sobre o ícone na bandeja para ver o percentual usado na sessão atual do Claude, na janela de 5 horas do Codex e no limite semanal de cada serviço.

```text
Uso dos limites
Claude: sessão atual: 24% · semanal: 41%
Codex: 5 h: 12% · semanal: 36%
```

## Executar

Com Node.js 24 ou posterior, instale as dependências e abra o aplicativo na pasta do projeto.

```sh
npm ci
npm start
```

O aplicativo roda na bandeja. Um clique no ícone mostra o mesmo resumo por alguns segundos. No Linux, a forma de ativar o ícone depende do ambiente gráfico e o resumo também fica disponível no menu da bandeja.

## Inicialização no Windows

No menu do ícone da bandeja, abra **Configurações…** e ative **Iniciar com o Windows**. A barra vai abrir direto na bandeja ao entrar na sua conta do Windows. Use o mesmo controle para desativar.

## Codex

Deixe o comando `codex` no `PATH` e entre na sua conta do ChatGPT com `codex login`. A bandeja consulta os limites pelo [Codex App Server](https://developers.openai.com/codex/app-server/) ao iniciar e a cada minuto. Para usar outro executável da CLI, defina `AI_USAGE_BAR_CODEX` com o caminho dele antes de iniciar o aplicativo.

## Claude

No menu da bandeja, selecione **Copiar configuração do Claude Code**. Adicione a propriedade `statusLine` copiada a `~/.claude/settings.json` (no Windows, `%USERPROFILE%\.claude\settings.json`). Crie o arquivo se necessário ou preserve as demais propriedades se ele já existir. Se já usa uma linha de status personalizada, execute também o comando copiado a partir do script atual, passando o mesmo JSON na entrada padrão.

Abra o Claude Code no terminal com `claude` e entre na sua conta se solicitado. Em planos que fornecem as duas janelas na linha de status, os percentuais chegam após a primeira resposta a uma mensagem nessa sessão. A bandeja lê a última atualização a cada 5 segundos. [Linha de status do Claude Code](https://code.claude.com/docs/en/statusline#rate-limit-usage)

Um traço indica que a janela está sem dados ou que o período da última leitura terminou. **Atualizar agora** consulta o Codex e relê o arquivo local do Claude. O uso feito no Claude Desktop entra na bandeja quando o Claude Code grava uma nova leitura.

## Desenvolvimento

Use `npm test` para compilar o projeto e validar os formatos de dados com exemplos sintéticos. O [guia de contribuição](CONTRIBUTING.md) descreve a arquitetura e as verificações de interface. As [instruções para agentes](AGENTS.md) e o [guia de referência XERJ](docs/xerj.md) explicam como consultar e citar o código.

## Licença

AI Usage Control é distribuído sob a [licença MIT](LICENSE), com crédito a Marcos Rocha.
