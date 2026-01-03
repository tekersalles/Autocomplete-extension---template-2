# Form Auto-Complete Extension

Uma extensão para navegadores Chrome que permite gerenciar e automatizar o preenchimento de formulários web.

## 🚀 Funcionalidades

### Gerenciamento de Padrões
- ✅ Salvar padrões de preenchimento personalizados
- 📁 Armazenamento local via `chrome.storage.local`
- 🔄 Carregamento automático de padrões predefinidos da pasta `data`
- 🗑️ Exclusão de padrões salvos
- 📝 Registro do último padrão utilizado

### Interface do Usuário
- 📋 Seletor de padrões salvos
- 🎯 Botões de ação:
  - Preencher formulário
  - Salvar padrão atual
  - Baixar padrão selecionado
  - Excluir padrão
  - Exportar todos os padrões

### Recursos de Formulário
- ⌨️ Preenchimento automático de:
  - Campos de texto
  - Checkboxes
  - Radio buttons
  - Selects
- ⚡ Atalho de teclado: `Ctrl+Shift+F`

### Importação/Exportação
- 💾 Download de padrões individuais (JSON)
- 📤 Exportação em lote de todos os padrões
- 📥 Importação automática de padrões predefinidos

## 📖 Como Instalar a Extensão

### No Google Chrome

1. **Habilitar Modo Desenvolvedor**
   - Abra o Google Chrome
   - Digite `chrome://extensions/` na barra de endereços
   - Ative o "Modo do desenvolvedor" no canto superior direito

2. **Instalar a Extensão**
   - Clique no botão "Carregar sem compactação"
   - Navegue até a pasta do projeto
   - Selecione a pasta principal da extensão
   - Clique em "Selecionar pasta"

3. **Fixar na Barra de Ferramentas**
   - Clique no ícone de extensões (quebra-cabeça) na barra de ferramentas
   - Localize a extensão na lista
   - Clique no ícone de alfinete para fixá-la

### No Microsoft Edge

1. **Habilitar Modo Desenvolvedor**
   - Abra o Edge
   - Digite `edge://extensions/` na barra de endereços
   - Ative o "Modo de desenvolvedor" no menu lateral

2. **Instalar a Extensão**
   - Clique em "Carregar sem compactação"
   - Selecione a pasta da extensão
   - A extensão será instalada automaticamente

3. **Fixar na Barra de Ferramentas**
   - Clique no ícone de extensões na barra de ferramentas
   - Encontre a extensão na lista
   - Clique no ícone de alfinete

## 🔧 Como Usar

1. **Salvar um Novo Padrão**
   - Preencha o formulário manualmente
   - Clique no ícone da extensão
   - Clique em "Salvar Padrão"
   - Digite um nome para o padrão
   - Confirme o salvamento

2. **Usar um Padrão Existente**
   - Clique no ícone da extensão
   - Selecione o padrão desejado no dropdown
   - Clique em "Preencher" ou use `Ctrl+Shift+F`

3. **Gerenciar Padrões**
   - Para baixar: Selecione o padrão e clique em "Download"
   - Para excluir: Selecione o padrão e clique em "Excluir"
   - Para backup: Clique em "Exportar Todos"

## 📝 Notas Importantes

- Os padrões são salvos localmente no navegador
- Recomenda-se fazer backup regular dos padrões
- A extensão é compatível com Chrome e navegadores baseados em Chromium

## ⚠️ Requisitos do Sistema

- Google Chrome, Microsoft Edge ou outro navegador baseado em Chromium
- Permissões para armazenamento local
- Permissões para acessar conteúdo de páginas web

## 🗂️ Estrutura do Projeto

```
├── manifest.json     # Configurações da extensão
├── data/            # Padrões predefinidos
├── popup/           # Interface do usuário
├── scripts/         # Códigos JavaScript
└── styles/          # Arquivos CSS
```

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo `LICENSE` para mais detalhes.
