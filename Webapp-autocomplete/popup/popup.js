// Salvar e restaurar configurações
function saveConfig() {
    const config = {
      email: document.getElementById('inputEmail').value,
      tel: document.getElementById('inputTel').value,
      cpf: document.getElementById('inputCPF').value,
      cnpj: document.getElementById('inputCNPJ').value,
    };
    chrome.storage.local.set({ autofillConfig: config });
  }
  
  function loadConfig() {
    chrome.storage.local.get(['autofillConfig'], (result) => {
      const cfg = result.autofillConfig || {};
      document.getElementById('inputEmail').value = cfg.email || '';
      document.getElementById('inputTel').value = cfg.tel || '';
      document.getElementById('inputCPF').value = cfg.cpf || '';
      document.getElementById('inputCNPJ').value = cfg.cnpj || '';
    });
  }
  
  // Envia comando para preencher
  function sendCommand(cmd) {
    chrome.storage.local.get(['autofillConfig'], (result) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0] || !tabs[0].id) {
          alert("Abra o popup em uma página de site para funcionar.");
          return;
        }
        chrome.tabs.sendMessage(
          tabs[0].id,
          {
            comando: cmd,
            config: result.autofillConfig || {},
          },
          (response) => {
            if (chrome.runtime.lastError) {
              console.warn("[AutoJornada] popup: não conseguiu enviar comando ao content script", chrome.runtime.lastError.message);
              alert("Atenção: abra uma ABA de site (não configurações, não 'chrome://...') para usar a extensão!");
            } else {
              // sucesso (opcional)
              // console.log(response);
            }
          }
        );
      });
    });
  }
  
  document.getElementById('btnPreencher').onclick = function () {
    saveConfig();
    sendCommand('preencher');
  };
  document.getElementById('btnJornada').onclick = function () {
    saveConfig();
    sendCommand('jornada');
  };
  
  document.getElementById('inputEmail').oninput =
  document.getElementById('inputTel').oninput =
  document.getElementById('inputCPF').oninput =
  document.getElementById('inputCNPJ').oninput = saveConfig;
  
  // Carrega conf ao abrir popup
  document.addEventListener('DOMContentLoaded', loadConfig);