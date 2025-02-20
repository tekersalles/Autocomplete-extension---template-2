class PopupManager {
    constructor() {
        this.initializeElements();
        this.initializeEventListeners();
        this.importDefaultPatterns();
        this.loadPatterns();
    }

    initializeElements() {
        this.saveButton = document.getElementById('savePattern');
        this.fillButton = document.getElementById('fillForm');
        this.exportButton = document.getElementById('exportData');
        this.patternSelect = document.getElementById('patternSelect');
        this.statusElement = document.getElementById('status');
    }

    initializeEventListeners() {
        this.saveButton.addEventListener('click', () => this.handleSavePattern());
        this.fillButton.addEventListener('click', () => this.handleFillForm());
        this.exportButton.addEventListener('click', () => this.handleExportData());
        this.patternSelect.addEventListener('change', () => this.handlePatternSelect());
    }

    async importDefaultPatterns() {
        try {
            const patterns = {};
            const dataDir = await this.getDataDirectory();

            const files = await this.readDirectoryEntries(dataDir);
            for (const file of files) {
                if (file.name.endsWith('.json')) {
                    const fileResponse = await fetch(chrome.runtime.getURL(`data/${file.name}`));
                    if (fileResponse.ok) {
                        const data = await fileResponse.json();
                        const patternName = file.name.replace('.json', '');
                        patterns[patternName] = data;
                    } else {
                        console.error(`Erro ao carregar o arquivo ${file.name}: ${fileResponse.statusText}`);
                    }
                }
            }

            chrome.storage.local.get(['savedPatterns'], (data) => {
                const existingPatterns = data.savedPatterns || {};
                const mergedPatterns = { ...existingPatterns, ...patterns };

                chrome.storage.local.set({ savedPatterns: mergedPatterns }, () => {
                    console.log('Padrões carregados:', mergedPatterns);
                    this.loadPatterns();
                });
            });
        } catch (error) {
            console.error('Erro ao carregar arquivos JSON:', error);
            this.showStatus('Erro ao carregar padrões');
        }
    }

    getDataDirectory() {
        return new Promise((resolve, reject) => {
            chrome.runtime.getPackageDirectoryEntry((root) => {
                root.getDirectory('data', {}, resolve, reject);
            });
        });
    }

    readDirectoryEntries(directory) {
        return new Promise((resolve, reject) => {
            const reader = directory.createReader();
            reader.readEntries(resolve, reject);
        });
    }

    loadPatterns() {
        console.log('Iniciando carregamento de padrões...');
        chrome.storage.local.get(['savedPatterns'], (result) => {
            const patterns = result.savedPatterns || {};
            console.log('Padrões carregados:', patterns);

            // Limpa o select
            this.patternSelect.innerHTML = '<option value="">Selecione um padrão...</option>';

            // Adiciona cada padrão como uma opção
            Object.keys(patterns).forEach(patternName => {
                const option = document.createElement('option');
                option.value = patternName;
                option.textContent = patternName;
                this.patternSelect.appendChild(option);
            });

            if (Object.keys(patterns).length > 0) {
                this.showStatus(`${Object.keys(patterns).length} padrão(ões) carregado(s)`);
            } else {
                this.showStatus('Nenhum padrão encontrado');
            }
        });
    }

    handleSavePattern() {
        const patternName = prompt('Digite um nome para este padrão:');
        if (!patternName) return;

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            chrome.tabs.sendMessage(tabs[0].id, {
                action: 'savePattern',
                patternName: patternName
            }, (response) => {
                if (response && response.success) {
                    this.loadPatterns(); // Recarrega a lista após salvar
                    this.showStatus(`Padrão "${patternName}" salvo com sucesso!`);
                }
            });
        });
    }

    handlePatternSelect() {
        const selectedPattern = this.patternSelect.value;
        if (selectedPattern) {
            this.showStatus(`Padrão "${selectedPattern}" selecionado`);
        }
    }

    handleFillForm() {
        const selectedPattern = this.patternSelect.value;
        if (!selectedPattern) {
            this.showStatus('Selecione um padrão primeiro!');
            return;
        }

        chrome.storage.local.get(['savedPatterns'], (result) => {
            const patterns = result.savedPatterns || {};
            const patternData = patterns[selectedPattern];

            if (patternData) {
                chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                    chrome.tabs.sendMessage(tabs[0].id, {
                        action: 'fillForm',
                        pattern: patternData // Corrigido para enviar os dados do padrão
                    });
                });
                this.showStatus('Preenchendo formulário...');
            }
        });
    }

    handleExportData() {
        chrome.storage.local.get(['savedPatterns'], (data) => {  // Mudando de 'formPattern' para 'savedPatterns'
            if (data.savedPatterns) {
                const jsonStr = JSON.stringify(data.savedPatterns, null, 2);
                const blob = new Blob([jsonStr], { type: 'application/json' });
                const url = URL.createObjectURL(blob);

                const downloadLink = document.createElement('a');
                downloadLink.href = url;
                downloadLink.download = 'form_patterns.json';

                document.body.appendChild(downloadLink);
                downloadLink.click();
                document.body.removeChild(downloadLink);

                URL.revokeObjectURL(url);
                this.showStatus('Arquivo salvo em Downloads!');
            } else {
                this.showStatus('Nenhum dado para exportar!');
            }
        });
    }

    sendMessageToActiveTab(message) {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs.length === 0) {
                this.showStatus('Nenhuma aba ativa encontrada.');
                console.error('Nenhuma aba ativa encontrada.');
                return;
            }
            chrome.tabs.sendMessage(tabs[0].id, message, (response) => {
                console.log('Message sent to content script:', message);
                if (chrome.runtime.lastError) {
                    console.error('Erro ao enviar mensagem:', chrome.runtime.lastError.message);
                    this.showStatus('Erro ao enviar mensagem: ' + chrome.runtime.lastError.message);
                } else {
                    console.log('Resposta do content script:', response);
                }
            });
        });
    }

    showStatus(message) {
        this.statusElement.textContent = message;
        setTimeout(() => {
            this.statusElement.textContent = '';
        }, 3000);
    }
}

// Inicializa o popup
document.addEventListener('DOMContentLoaded', () => {
    const popupManager = new PopupManager();
    popupManager.importDefaultPatterns(); // Ensure patterns are imported on load
});
