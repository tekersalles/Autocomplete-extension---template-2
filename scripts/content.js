class FormManager {
    constructor() {
        this.setupMessageListener();
        console.log('FormManager initialized');
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            console.log('Mensagem recebida:', request);

            switch (request.action) {
                case 'savePattern':
                    this.saveFormPattern(request.patternName);
                    sendResponse({ success: true });
                    break;

                case 'fillForm':
                    this.fillFormWithPattern(request.pattern);
                    sendResponse({ success: true });
                    break;

                default:
                    sendResponse({ success: false, error: 'Ação desconhecida' });
            }
            return true; // Mantém a conexão aberta para resposta assíncrona
        });
    }

    getAllFormFields() {
        return document.querySelectorAll('input, select, textarea');
    }

    saveFormPattern(patternName) {
        const formData = {};
        this.getAllFormFields().forEach(field => {
            if (field.id || field.name) {
                const identifier = field.id || field.name;
                formData[identifier] = field.value;
            }
        });

        chrome.storage.local.get(['savedPatterns'], (data) => {
            const patterns = data.savedPatterns || {};
            patterns[patternName] = formData;

            chrome.storage.local.set({ savedPatterns: patterns }, () => {
                console.log('Padrões salvos:', patterns);
                this.showNotification(`Padrão "${patternName}" salvo com sucesso!`);
            });
        });
    }

    fillFormWithPattern(pattern) {
        console.log('Preenchendo formulário com padrão:', pattern);

        if (!pattern) {
            this.showNotification('Padrão inválido!');
            return;
        }

        const fields = this.getAllFormFields();
        fields.forEach(field => {
            const identifier = field.id || field.name;
            if (identifier && pattern[identifier] !== undefined) {
                field.value = pattern[identifier];

                // Dispara eventos para garantir que o site reconheça as mudanças
                field.dispatchEvent(new Event('input', { bubbles: true }));
                field.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });

        this.showNotification('Formulário preenchido com sucesso!');
    }

    showNotification(message) {
        const notification = document.createElement('div');
        notification.style.cssText = `
      position: center;
      top: 20px;
      right: 20px;
      padding: 10px 20px;
      background-color: #4CAF50;
      color: white;
      border-radius: 4px;
      z-index: 9999;
      animation: fadeOut 3s forwards;
    `;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            document.body.removeChild(notification);
        }, 3000);
    }
}

// Inicializa o gerenciador de formulários
new FormManager();
