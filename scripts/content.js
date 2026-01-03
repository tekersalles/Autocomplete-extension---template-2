class FormManager {
    constructor() {
        this.setupMessageListener();
        this.setupKeyboardShortcut();
        console.log('FormManager Enhanced v1.1 initialized');

        // Verifica se a conexão com o runtime está ativa antes de enviar mensagem
        if (chrome.runtime && chrome.runtime.id) {
            chrome.runtime.sendMessage({ action: 'contentScriptReady' }, (response) => {
                if (chrome.runtime.lastError) {
                    console.warn('Erro ao notificar background script:', chrome.runtime.lastError);
                    return;
                }
                console.log('Content script registrado com sucesso');
            });
        }
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            console.log('Mensagem recebida no content.js:', request);

            if (!chrome.runtime.id) {
                console.error('Content script desconectado');
                return;
            }

            switch (request.action) {
                case 'savePattern':
                    this.saveFormPattern(request.patternName)
                        .then(() => sendResponse({ success: true }))
                        .catch(error => {
                            console.error("Erro ao salvar padrão:", error);
                            sendResponse({ success: false, error: error.message });
                        });
                    return true; // Indica resposta assíncrona

                case 'fillForm':
                    try {
                        if (request.patternData) {
                            this.fillFormWithPattern(request.patternData, request.patternName);
                            sendResponse({ success: true });
                        } else {
                            // Fallback se patternData não for enviado
                            chrome.storage.local.get(['savedPatterns'], (result) => {
                                const patterns = result.savedPatterns || {};
                                const patternDataToFill = patterns[request.patternName];
                                if (patternDataToFill) {
                                    this.fillFormWithPattern(patternDataToFill, request.patternName);
                                    sendResponse({ success: true });
                                } else {
                                    sendResponse({ success: false, error: 'Padrão não encontrado no storage.' });
                                }
                            });
                            return true; // Indica resposta assíncrona
                        }
                    } catch (error) {
                        console.error('Erro ao preencher formulário:', error);
                        sendResponse({ success: false, error: error.message });
                    }
                    break;

                default:
                    console.warn('Ação desconhecida recebida:', request.action);
                    sendResponse({ success: false, error: 'Ação desconhecida' });
            }
        });
    }

    setupKeyboardShortcut() {
        document.addEventListener('keydown', async (e) => {
            if (e.ctrlKey && e.shiftKey && (e.key === 'F' || e.key === 'f')) { // Ctrl + Shift + F
                e.preventDefault();
                console.log('Atalho Ctrl+Shift+F pressionado.');

                chrome.storage.local.get(['savedPatterns', 'lastUsedPattern'], (result) => {
                    const patterns = result.savedPatterns || {};
                    const lastUsedPatternName = result.lastUsedPattern;
                    let patternToFill = null;
                    let patternNameToFill = '';

                    if (lastUsedPatternName && patterns[lastUsedPatternName]) {
                        patternToFill = patterns[lastUsedPatternName];
                        patternNameToFill = lastUsedPatternName;
                        console.log(`Usando último padrão: ${lastUsedPatternName}`);
                    } else if (Object.keys(patterns).length > 0) {
                        // Pega o primeiro padrão da lista (ordenado por nome para consistência)
                        patternNameToFill = Object.keys(patterns).sort()[0];
                        patternToFill = patterns[patternNameToFill];
                        console.log(`Usando primeiro padrão disponível: ${patternNameToFill}`);
                    }

                    if (patternToFill) {
                        this.fillFormWithPattern(patternToFill, patternNameToFill);
                        this.showNotification(`Formulário preenchido com "${patternNameToFill}" via atalho.`);
                    } else {
                        this.showNotification('Nenhum padrão disponível para preenchimento via atalho.');
                    }
                });
            }
        });
    }

    getAllFormFields() {
        // Inclui elementos comumente usados em formulários, incluindo data e hora.
        return document.querySelectorAll(
            'input:not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="hidden"]), select, textarea'
        );
    }

    async saveFormPattern(patternName) {
        const formData = {};
        this.getAllFormFields().forEach(field => {
            // Usar name ou id, priorizando name se ambos existirem e forem válidos.
            // Alguns campos podem ter apenas um deles.
            let identifier = field.name || field.id;
            if (identifier) {
                // Para radio buttons, só salva o valor do selecionado.
                if (field.type === 'radio') {
                    if (field.checked) {
                        formData[identifier] = field.value;
                    } else if (!formData[identifier]) { // Se nenhum radio com esse nome foi salvo ainda
                        formData[identifier] = null; // Ou algum valor placeholder
                    }
                } else if (field.type === 'checkbox') {
                    formData[identifier] = field.checked;
                } else {
                    formData[identifier] = field.value;
                }
            } else {
                console.warn("Campo sem 'name' ou 'id' encontrado:", field);
            }
        });

        return new Promise((resolve, reject) => {
            chrome.storage.local.get(['savedPatterns'], (data) => {
                if (chrome.runtime.lastError) {
                    return reject(new Error(chrome.runtime.lastError.message));
                }
                const patterns = data.savedPatterns || {};
                patterns[patternName] = formData;

                chrome.storage.local.set({ savedPatterns: patterns }, () => {
                    if (chrome.runtime.lastError) {
                        return reject(new Error(chrome.runtime.lastError.message));
                    }
                    console.log(`Padrão "${patternName}" salvo:`, formData);
                    this.showNotification(`Padrão "${patternName}" salvo com sucesso!`);
                    resolve();
                });
            });
        });
    }

    /**
     * Preenche o formulário com o padrão fornecido.
     * @param {object} patternData Os dados do padrão a serem preenchidos.
     * @param {string} patternName O nome do padrão (para logging e notificações).
     */
    async fillFormWithPattern(patternData, patternName = "padrão selecionado") {
        console.log(`Preenchendo formulário com padrão "${patternName}":`, patternData);

        // **MELHORIA**: Determinar a origem dos dados (se é da pasta /data ou salvo pelo usuário)
        // A estrutura dos JSONs da pasta `data` é: { body: { payloadOrigin: { data: { ...campos... } } } }
        // A estrutura dos JSONs salvos pelo usuário é: { campo1: valor1, campo2: valor2 }
        let dataToFill;
        if (patternData && patternData.body && patternData.body.payloadOrigin && patternData.body.payloadOrigin.data) {
            dataToFill = patternData.body.payloadOrigin.data;
            console.log("Dados extraídos da estrutura aninhada (provavelmente de /data/*.json)");
        } else {
            dataToFill = patternData;
            console.log("Dados usados diretamente (provavelmente de um padrão salvo pelo usuário)");
        }

        if (!dataToFill || Object.keys(dataToFill).length === 0) {
            this.showNotification(`Padrão "${patternName}" está vazio ou em formato inválido!`);
            console.warn("Dados para preenchimento estão vazios ou nulos:", dataToFill);
            return;
        }

        try {
            const fields = this.getAllFormFields();
            let preenchidos = 0;
            let naoEncontrados = 0;

            // Função para preencher um campo com delay e disparar eventos
            const fillField = async (field, value) => {
                return new Promise(resolve => {
                    setTimeout(() => {
                        if (field.type === 'radio') {
                            // Para radio buttons, precisamos encontrar o input com o mesmo nome E valor
                            const radios = document.querySelectorAll(`input[type="radio"][name="${field.name}"]`);
                            let foundRadio = false;
                            radios.forEach(radio => {
                                if (radio.value === String(value)) {
                                    radio.checked = true;
                                    foundRadio = true;
                                    // Disparar eventos no radio selecionado
                                    ['input', 'change', 'blur'].forEach(eventType => {
                                        try {
                                            radio.dispatchEvent(new Event(eventType, { bubbles: true, cancelable: true, composed: true }));
                                        } catch (e) { console.warn(`Erro ao disparar evento ${eventType} no radio:`, e); }
                                    });
                                } else {
                                    radio.checked = false; // Garante que outros com o mesmo nome não fiquem marcados
                                }
                            });
                            if (foundRadio) preenchidos++; else naoEncontrados++;

                        } else if (field.type === 'checkbox') {
                            field.checked = Boolean(value);
                            preenchidos++;
                        } else if (field.tagName.toLowerCase() === 'select') {
                            field.value = value;
                            // Tentar também por texto da option se o valor não bater (alguns selects usam texto)
                            if (field.value !== value) {
                                for (let i = 0; i < field.options.length; i++) {
                                    if (field.options[i].text === value || field.options[i].label === value) {
                                        field.selectedIndex = i;
                                        break;
                                    }
                                }
                            }
                            preenchidos++;
                        }
                        else {
                            field.value = value;
                            preenchidos++;
                        }

                        // Disparar eventos para inputs de texto, selects, textareas
                        if (field.type !== 'radio') { // Eventos já disparados para o radio correto
                            ['input', 'change', 'blur'].forEach(eventType => {
                                try {
                                    field.dispatchEvent(new Event(eventType, { bubbles: true, cancelable: true, composed: true }));
                                } catch (e) {
                                    console.warn(`Erro ao disparar evento ${eventType} em ${field.name || field.id}:`, e);
                                }
                            });
                        }
                        resolve();
                    }, 50); // Reduzido delay para 50ms, pode ser ajustado
                });
            };

            // Iterar sobre os campos do formulário na página
            for (const field of fields) {
                const identifier = field.name || field.id;
                if (!identifier) continue;

                // Tenta encontrar o valor correspondente nos dados a serem preenchidos
                // Esta função `findValueInData` precisa ser robusta
                const value = this.findValueInData(identifier, dataToFill);

                if (value !== null && value !== undefined) {
                    console.log(`Preenchendo campo: ${identifier}, Valor: ${value}`);
                    await fillField(field, value);
                } else {
                    console.log(`Valor não encontrado para o campo: ${identifier} no padrão "${patternName}"`);
                    naoEncontrados++;
                }
            }

            // Lógica para campos repetitivos (se necessário e se a estrutura de dados suportar)
            // A função `detectRepeatablePatterns` e `fillRepeatableElements` precisaria ser adaptada
            // para funcionar com a `dataToFill` já processada.
            // Por ora, vamos focar no preenchimento direto.
            // const repeatablePatterns = this.detectRepeatablePatterns(dataToFill);
            // for (const patternKey in repeatablePatterns) {
            //    await this.fillRepeatableElements(patternKey, repeatablePatterns[patternKey], dataToFill, fillField);
            // }


            this.showNotification(`Preenchimento com "${patternName}" concluído. Campos preenchidos: ${preenchidos}. Não encontrados/preenchidos: ${naoEncontrados}.`);
            console.log(`Campos efetivamente preenchidos: ${preenchidos}. Campos para os quais não foi encontrado valor no padrão: ${naoEncontrados}.`);

        } catch (error) {
            console.error('Erro detalhado ao preencher formulário:', error);
            this.showNotification(`Erro ao preencher formulário com "${patternName}". Verifique o console.`);
        }
    }

    /**
     * Encontra um valor nos dados do padrão, tentando várias chaves e estruturas.
     * @param {string} identifier O ID ou nome do campo do formulário.
     * @param {object} data O objeto de dados do padrão.
     * @returns {*} O valor encontrado ou null.
     */
    findValueInData(identifier, data) {
        if (!data || typeof data !== 'object') return null;

        // Tentativa 1: Chave exata
        if (data.hasOwnProperty(identifier)) {
            return data[identifier];
        }

        // Tentativa 2: Chave em minúsculas (para insensibilidade a maiúsculas/minúsculas)
        const lowerIdentifier = identifier.toLowerCase();
        for (const key in data) {
            if (data.hasOwnProperty(key) && key.toLowerCase() === lowerIdentifier) {
                return data[key];
            }
        }

        // Tentativa 3: Busca aninhada simples (um nível de profundidade)
        // Ex: se identifier é "endereco_cep" e data tem { endereco: { cep: "123" } }
        // Esta é uma heurística e pode precisar de refinamento.
        const parts = identifier.split(/[_.-]/); // Comum separadores como _, ., -
        if (parts.length > 1) {
            let currentObject = data;
            for (let i = 0; i < parts.length; i++) {
                let foundPart = false;
                for (const keyInCurrent in currentObject) {
                    if (currentObject.hasOwnProperty(keyInCurrent) && keyInCurrent.toLowerCase() === parts[i].toLowerCase()) {
                        if (i === parts.length - 1) { // Última parte, encontramos o valor
                            return currentObject[keyInCurrent];
                        }
                        currentObject = currentObject[keyInCurrent];
                        if (typeof currentObject !== 'object' || currentObject === null) {
                            break; // Não podemos continuar se não for um objeto
                        }
                        foundPart = true;
                        break;
                    }
                }
                if (!foundPart) break; // Se uma parte do caminho não for encontrada
            }
        }


        // Adicionar mais heurísticas se necessário (ex: remover números, mapeamentos comuns)
        // A lógica original de `fieldPatterns` pode ser integrada aqui se for muito útil.
        // Por exemplo, se `identifier` é "emailCliente" e `data` tem "email", tentar mapear.

        // Heurística de mapeamento (exemplo simples)
        const commonMappings = {
            'email': ['email', 'e-mail', 'correioeletronico'],
            'nome': ['nome', 'name', 'fullname', 'nomecompleto'],
            'cpf': ['cpf', 'documento', 'taxid'],
            'cnpj': ['cnpj', 'documentoempresa', 'companytaxid'],
            'telefone': ['telefone', 'phone', 'celular', 'mobile'],
            'cep': ['cep', 'zipcode', 'codigopostal']
        };

        for (const standardName in commonMappings) {
            if (commonMappings[standardName].some(alias => identifier.toLowerCase().includes(alias))) {
                // Identifier parece ser um tipo padrão (ex: 'emailDoCliente')
                // Agora procuramos por uma chave no 'data' que seja um alias desse tipo padrão
                for (const dataKey in data) {
                    if (commonMappings[standardName].some(dataAlias => dataKey.toLowerCase() === dataAlias)) {
                        return data[dataKey];
                    }
                }
            }
        }


        return null; // Valor não encontrado
    }


    // As funções detectRepeatablePatterns e fillRepeatableElements precisariam de
    // uma revisão significativa para funcionar com a nova lógica de `dataToFill`
    // e para serem mais genéricas. Por enquanto, estão comentadas para simplificar.
    /*
    detectRepeatablePatterns(data) {
        // ... lógica para detectar padrões como item1, item2 ...
        return {};
    }

    async fillRepeatableElements(patternGroupName, patternDataArray, allData, fillFieldCallback) {
        // ... lógica para encontrar containers no DOM e preenchê-los ...
    }
    */

    showNotification(message, duration = 3500) {
        const notificationId = 'form-manager-notification';
        let notification = document.getElementById(notificationId);

        if (!notification) {
            notification = document.createElement('div');
            notification.id = notificationId;
            // Estilos aprimorados
            notification.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 20px;
                background-color: #333; /* Cor mais escura */
                color: white;
                border-radius: 6px;
                z-index: 2147483647; /* Máximo z-index */
                font-family: Arial, sans-serif;
                font-size: 14px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                opacity: 0;
                transition: opacity 0.3s ease-in-out, transform 0.3s ease-in-out;
                transform: translateY(-20px);
            `;
            document.body.appendChild(notification);
        }

        notification.textContent = message;

        // Animação de entrada
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateY(0)';
        }, 50);


        if (this.notificationTimeout) {
            clearTimeout(this.notificationTimeout);
        }

        this.notificationTimeout = setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateY(-20px)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300); // Tempo para a animação de saída
        }, duration);
    }
}

// Garante que o script só rode uma vez, mesmo que injetado múltiplas vezes.
if (typeof window.formManagerInstance === 'undefined') {
    window.formManagerInstance = new FormManager();
}
