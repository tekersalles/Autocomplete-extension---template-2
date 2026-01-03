class PopupManager {
    constructor() {
        this.initializeElements();
        this.initializeEventListeners();
        this.initialize();
    }

    async initialize() {
        try {
            // Primeiro tentamos carregar os padrões existentes
            await this.loadPatterns();
            // Depois importamos os padrões padrão
            await this.importDefaultPatterns();
        } catch (error) {
            console.error('Erro na inicialização:', error);
            this.showStatus('Erro ao carregar padrões. Por favor, recarregue a extensão.', 'error');
        }
    }

    initializeElements() {
        this.saveButton = document.getElementById('savePattern');
        this.fillButton = document.getElementById('fillForm');
        this.exportAllButton = document.getElementById('exportAllData'); // Renomeado de exportButton
        this.patternSelect = document.getElementById('patternSelect');
        this.statusElement = document.getElementById('status');
        this.deletePatternButton = document.getElementById('deletePattern');
        this.downloadPatternButton = document.getElementById('downloadPattern');
    }

    initializeEventListeners() {
        this.saveButton.addEventListener('click', () => this.handleSavePattern());
        this.fillButton.addEventListener('click', () => this.handleFillForm());
        this.exportAllButton.addEventListener('click', () => this.handleExportAllData());
        this.patternSelect.addEventListener('change', () => this.handlePatternSelectChange());
        this.deletePatternButton.addEventListener('click', () => this.handleDeletePattern());
        this.downloadPatternButton.addEventListener('click', () => this.handleDownloadSelectedPattern());
    }

    async importDefaultPatterns() {
        try {
            // Envia mensagem para o background script carregar os padrões
            const response = await chrome.runtime.sendMessage({ action: 'loadPatterns' });
            if (response.success) {
                console.log('Padrões importados com sucesso');
                // Recarrega os padrões para atualizar a interface
                this.loadPatterns();
            } else {
                console.error('Erro ao importar padrões:', response.error);
            }
        } catch (error) {
            console.error('Erro ao tentar importar padrões:', error);
        }
    }

    async loadPatterns() {
        try {
            // Envia mensagem para o background script buscar os padrões
            const response = await chrome.runtime.sendMessage({ action: 'getPatterns' });
            if (response.success) {
                const patterns = response.patterns;
                this.updatePatternSelect(patterns);
            } else {
                console.error('Erro ao carregar padrões:', response.error);
            }
        } catch (error) {
            console.error('Erro ao carregar padrões:', error);
        }
    }

    updatePatternSelect(patterns) {
        // Limpa o select
        while (this.patternSelect.options.length > 1) {
            this.patternSelect.remove(1);
        }

        // Adiciona as opções
        Object.keys(patterns).forEach(patternName => {
            const option = document.createElement('option');
            option.value = patternName;
            option.textContent = patternName;
            this.patternSelect.appendChild(option);
        });
    }

    handleSavePattern() {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.innerHTML = `
            <h3 class="modal-title">Salvar Padrão Atual</h3>
            <input type="text" id="patternNameInput" class="modal-input" placeholder="Nome do padrão">
            <div class="modal-buttons">
                <button id="cancelButton" class="modal-button modal-button-cancel">Cancelar</button>
                <button id="confirmButton" class="modal-button modal-button-confirm">Salvar</button>
            </div>
        `;
        document.body.appendChild(modal);

        const input = modal.querySelector('#patternNameInput');
        const cancelButton = modal.querySelector('#cancelButton');
        const confirmButton = modal.querySelector('#confirmButton');
        input.focus();

        const closeModal = () => {
            modal.remove();
            document.removeEventListener('keydown', escListener);
        };

        const escListener = (e) => {
            if (e.key === 'Escape') closeModal();
        };
        document.addEventListener('keydown', escListener);

        cancelButton.addEventListener('click', closeModal);

        confirmButton.addEventListener('click', () => {
            const patternName = input.value.trim();
            if (patternName) {
                chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                    if (tabs.length === 0 || !tabs[0].id) {
                        this.showStatus('Não foi possível comunicar com a aba ativa.');
                        return;
                    }
                    chrome.tabs.sendMessage(tabs[0].id, {
                        action: 'savePattern',
                        patternName: patternName
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            console.error('Erro ao salvar padrão:', chrome.runtime.lastError.message);
                            this.showStatus(`Erro: ${chrome.runtime.lastError.message}`);
                            return;
                        }
                        if (response && response.success) {
                            this.loadPatterns(); // Recarrega a lista de padrões
                            this.patternSelect.value = patternName; // Seleciona o novo padrão
                            this.showStatus(`Padrão "${patternName}" salvo com sucesso!`);
                            this.toggleActionButtons(true);
                            // Não faz o download automático aqui.
                        } else {
                            this.showStatus('Falha ao salvar o padrão.');
                        }
                    });
                });
                closeModal();
            } else {
                this.showStatus('Por favor, digite um nome para o padrão.');
                input.focus();
            }
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') confirmButton.click();
        });
    }

    handleDeletePattern() {
        const selectedPatternName = this.patternSelect.value;
        if (!selectedPatternName) {
            this.showStatus('Selecione um padrão para excluir.');
            return;
        }

        // Confirmação
        if (!confirm(`Tem certeza que deseja excluir o padrão "${selectedPatternName}"? Esta ação não pode ser desfeita.`)) {
            return;
        }

        chrome.storage.local.get(['savedPatterns', 'lastUsedPattern'], (result) => {
            let patterns = result.savedPatterns || {};
            if (patterns[selectedPatternName]) {
                delete patterns[selectedPatternName];
                const updateStorage = { savedPatterns: patterns };

                // Se o padrão excluído era o último usado, limpa a referência
                if (result.lastUsedPattern === selectedPatternName) {
                    updateStorage.lastUsedPattern = ''; // Ou poderia ser o próximo da lista
                }

                chrome.storage.local.set(updateStorage, () => {
                    if (chrome.runtime.lastError) {
                        console.error('Erro ao excluir padrão:', chrome.runtime.lastError.message);
                        this.showStatus(`Erro ao excluir: ${chrome.runtime.lastError.message}`);
                        return;
                    }
                    this.showStatus(`Padrão "${selectedPatternName}" excluído.`);
                    this.loadPatterns(); // Recarrega e atualiza o select
                });
            } else {
                this.showStatus('Padrão não encontrado para exclusão.');
            }
        });
    }

    handleDownloadSelectedPattern() {
        const selectedPatternName = this.patternSelect.value;
        if (!selectedPatternName) {
            this.showStatus('Selecione um padrão para baixar.');
            return;
        }

        chrome.storage.local.get(['savedPatterns'], (data) => {
            if (data.savedPatterns && data.savedPatterns[selectedPatternName]) {
                const patternData = data.savedPatterns[selectedPatternName];
                this.downloadJson(patternData, `${selectedPatternName}.json`);
                this.showStatus(`Padrão "${selectedPatternName}" preparado para download.`);
            } else {
                this.showStatus('Padrão selecionado não encontrado para download.');
            }
        });
    }


    handlePatternSelectChange() {
        const selectedPattern = this.patternSelect.value;
        this.toggleActionButtons(selectedPattern !== "");
        if (selectedPattern) {
            this.showStatus(`Padrão "${selectedPattern}" selecionado.`);
            // Salva como último usado
            chrome.storage.local.set({ lastUsedPattern: selectedPattern });
        } else {
            this.showStatus('Nenhum padrão selecionado.');
        }
    }

    toggleActionButtons(enable) {
        this.fillButton.disabled = !enable;
        this.downloadPatternButton.disabled = !enable;
        this.deletePatternButton.disabled = !enable;
    }

    handleFillForm() {
        const selectedPatternName = this.patternSelect.value;
        if (!selectedPatternName) {
            this.showStatus('Selecione um padrão primeiro!');
            return;
        }

        chrome.storage.local.get(['savedPatterns'], (result) => {
            const patterns = result.savedPatterns || {};
            const patternData = patterns[selectedPatternName];

            if (patternData) {
                chrome.storage.local.set({ lastUsedPattern: selectedPatternName }); // Salva como último usado
                chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                    if (tabs.length === 0 || !tabs[0].id) {
                        this.showStatus('Não foi possível comunicar com a aba ativa.');
                        return;
                    }
                    chrome.tabs.sendMessage(tabs[0].id, {
                        action: 'fillForm',
                        patternName: selectedPatternName, // Envia o nome para que o content script possa buscar os dados mais recentes
                        patternData: patternData // Pode enviar os dados diretamente também
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            console.error('Erro ao preencher formulário:', chrome.runtime.lastError.message);
                            this.showStatus(`Erro: ${chrome.runtime.lastError.message}`);
                            return;
                        }
                        if (response && response.success) {
                            this.showStatus(`Formulário preenchido com "${selectedPatternName}".`);
                        } else {
                            this.showStatus(response?.message || 'Falha ao preencher o formulário.');
                        }
                    });
                });
            } else {
                this.showStatus('Padrão não encontrado no armazenamento.');
            }
        });
    }

    handleExportAllData() {
        chrome.storage.local.get(['savedPatterns'], (data) => {
            if (data.savedPatterns && Object.keys(data.savedPatterns).length > 0) {
                this.downloadJson(data.savedPatterns, 'todos_os_padroes.json');
                this.showStatus('Todos os padrões preparados para download!');
            } else {
                this.showStatus('Nenhum padrão salvo para exportar!');
            }
        });
    }

    downloadJson(data, filename) {
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const downloadLink = document.createElement('a');
        downloadLink.href = url;
        downloadLink.download = filename;

        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);

        URL.revokeObjectURL(url);
    }

    showStatus(message, duration = 3000) {
        this.statusElement.textContent = message;
        if (this.statusTimeout) {
            clearTimeout(this.statusTimeout);
        }
        this.statusTimeout = setTimeout(() => {
            this.statusElement.textContent = '';
        }, duration);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const popupManager = new PopupManager();
    // `loadPatterns` é chamado no construtor, que também atualiza os botões.
});
