// Listener para quando a extensão é instalada ou atualizada
chrome.runtime.onInstalled.addListener((details) => {
    console.log('Extensão instalada ou atualizada:', details.reason);
    loadPatternsFromDataFolder();
});

// Listener para mensagens
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('Mensagem recebida no background:', message);

    switch (message.action) {
        case 'loadPatterns':
            loadPatternsFromDataFolder().then(() => {
                sendResponse({ success: true });
            }).catch(error => {
                console.error('Erro ao carregar padrões:', error);
                sendResponse({ success: false, error: error.message });
            });
            return true; // Mantém a conexão aberta para resposta assíncrona

        case 'getPatterns':
            chrome.storage.local.get(['savedPatterns'], (result) => {
                sendResponse({ success: true, patterns: result.savedPatterns || {} });
            });
            return true; // Mantém a conexão aberta para resposta assíncrona
    }
    return false;
});

// Função para carregar padrões da pasta /data e salvá-los no chrome.storage.local
async function loadPatternsFromDataFolder() {
    console.log('Tentando carregar padrões da pasta /data...');

    const defaultPatternFiles = [
        'Exemplo.json',
        'Titular Pessoa Física circle-xmark.json',
        'todos_os_padroes.json'
    ];

    try {
        const patterns = {};
        let filesProcessed = 0;
        let filesFailed = 0;

        for (const fileName of defaultPatternFiles) {
            const fileURL = chrome.runtime.getURL(`data/${fileName}`);
            try {
                const response = await fetch(fileURL);
                if (!response.ok) {
                    throw new Error(`Falha ao buscar ${fileName}: ${response.status} ${response.statusText}`);
                } const data = await response.json();

                // Se o arquivo é todos_os_padroes.json, adiciona cada padrão individualmente
                if (fileName === 'todos_os_padroes.json') {
                    // Adiciona cada padrão do arquivo como um padrão individual
                    Object.entries(data).forEach(([name, pattern]) => {
                        patterns[name] = pattern;
                        filesProcessed++;
                    });
                } else {
                    // Para outros arquivos, usa o nome do arquivo como chave
                    const patternName = fileName.replace('.json', '');
                    patterns[patternName] = data;
                    filesProcessed++;
                }
            } catch (error) {
                console.error(`Erro ao carregar ou processar o arquivo ${fileName}:`, error);
                filesFailed++;
            }
        }

        if (filesProcessed > 0) {
            // Mesclar com padrões existentes no storage para não sobrescrever os salvos pelo usuário,
            // a menos que seja intencional (ex: os da pasta /data são "padrões de fábrica").
            // Se a intenção é que os arquivos da pasta /data SEMPRE sobrescrevam os do storage com o mesmo nome:
            // chrome.storage.local.set({ savedPatterns: patterns }, ...);

            // Se a intenção é ADICIONAR/ATUALIZAR os da pasta /data, mas MANTER os do usuário:
            chrome.storage.local.get(['savedPatterns'], (result) => {
                const existingPatterns = result.savedPatterns || {};
                // Os novos padrões da pasta /data sobrescrevem os existentes com o mesmo nome.
                // Se quiser que os existentes tenham prioridade, inverta a ordem do merge.
                const mergedPatterns = { ...existingPatterns, ...patterns };

                chrome.storage.local.set({ savedPatterns: mergedPatterns }, () => {
                    if (chrome.runtime.lastError) {
                        console.error('Erro ao salvar padrões mesclados no storage:', chrome.runtime.lastError.message);
                    } else {
                        console.log(`Padrões da pasta /data carregados e mesclados. Processados: ${filesProcessed}, Falhas: ${filesFailed}. Total agora: ${Object.keys(mergedPatterns).length}`);
                    }
                });
            });

        } else if (filesFailed > 0) {
            console.warn('Nenhum padrão da pasta /data foi carregado com sucesso.');
        } else {
            console.log('Nenhum arquivo de padrão configurado para carregar da pasta /data ou a lista está vazia.');
        }

    } catch (error) {
        console.error('Erro geral ao tentar carregar padrões da pasta /data:', error);
    }
}

// Adiciona listener para mensagens
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('Mensagem recebida no background:', request);

    // Tratamento específico para diferentes tipos de mensagens
    switch (request.action) {
        case 'loadPatterns':
            loadPatternsFromDataFolder()
                .then(() => sendResponse({ success: true }))
                .catch(error => sendResponse({ success: false, error: error.message }));
            return true; // Mantém a conexão aberta para resposta assíncrona

        case 'getPatterns':
            chrome.storage.local.get(['savedPatterns'], (result) => {
                sendResponse({ success: true, patterns: result.savedPatterns || {} });
            });
            return true; // Mantém a conexão aberta para resposta assíncrona

        default:
            console.log('Ação desconhecida:', request.action);
            sendResponse({ success: false, error: 'Ação desconhecida' });
            return false;
    }
});
