chrome.runtime.onInstalled.addListener(() => {
    loadPatternsFromDataFolder();
});

function loadPatternsFromDataFolder() {
    getDataDirectory().then(dataDir => {
        return readDirectoryEntries(dataDir);
    }).then(files => {
        const patterns = {};
        const fetchPromises = files.map(file => {
            if (file.name.endsWith('.json')) {
                return fetch(chrome.runtime.getURL(`data/${file.name}`))
                    .then(response => {
                        if (!response.ok) {
                            throw new Error(`Erro ao carregar o arquivo ${file.name}: ${response.statusText}`);
                        }
                        return response.json();
                    })
                    .then(data => {
                        patterns[file.name.replace('.json', '')] = data;
                    })
                    .catch(error => {
                        console.error(error);
                    });
            }
        });

        return Promise.all(fetchPromises).then(() => {
            chrome.storage.local.set({ savedPatterns: patterns }, () => {
                console.log('Padrões iniciais carregados:', patterns);
            });
        });
    }).catch(error => {
        console.error('Erro ao carregar arquivos JSON:', error);
    });
}

function getDataDirectory() {
    return new Promise((resolve, reject) => {
        chrome.runtime.getPackageDirectoryEntry((root) => {
            root.getDirectory('data', {}, resolve, reject);
        });
    });
}

function readDirectoryEntries(directory) {
    return new Promise((resolve, reject) => {
        const reader = directory.createReader();
        reader.readEntries(resolve, reject);
    });
}