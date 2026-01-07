// AutoJornada - Preenchimento universal por DOM
// AutoJornada - Preenchimento universal por DOM

function isVisible(el) {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  let parent = el;
  while (parent) {
    if (parent.hidden) return false;
    parent = parent.parentElement;
  }
  return true;
}

async function identificarEMockarCampoEspecial(el) {
  console.log('campos especial ')
  if (el.type && el.type.toLowerCase() === "file") return;

  let maxLen = el.maxLength > 0 ? el.maxLength : 50;
  let name = el.name ? el.name.toLowerCase() : "";
  let tryValues = [];
  if (maxLen <= 11) {
    tryValues = ["11999999999", "79139448037"];
  } else if (maxLen <= 14) {
    tryValues = ["79139448037", "11999999999", "12345678"];
  } else if (maxLen > 14) {
    tryValues = ["53720936000153", "11999999999"];
  } else {
    tryValues = ["99999"];
  }
  // Inclusão de CEP
  if ((name.includes("cep") || maxLen === 9) && !tryValues.includes("13843-153")) {
    tryValues.unshift("13843-153");
  }
  for (const valor of tryValues) {
    el.focus();
    el.dispatchEvent(new Event("focus", { bubbles: true }));

    const nativeSetter = Object.getOwnPropertyDescriptor(el.__proto__, "value")?.set;
    if (nativeSetter) nativeSetter.call(el, valor);
    else el.value = valor;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));

    el.blur();
    el.dispatchEvent(new Event("blur", { bubbles: true }));

    const result = el.value || "";
    if (result.match(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/) || result.length === 14) return;
    if (result.match(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/) || result.length >= 18) return;
    if (result.match(/^\(\d{2}\) \d{4,5}-\d{4}$/) || result.length >= 13) return;
    if (result.match(/^\d{5}-\d{3}$/) || result.length === 9) return; 
    if (result === valor) return;
    console.log('result ', result)
    console.log('valor ', valor)
  }
}

// Função principal async
async function preencherCamposPorDOM(config) {
  console.log("[AutoJornada] preencherCamposPorDOM config:", config);

  let tentativas = 0;
  let aindaTemCampo;
  do {
    aindaTemCampo = false;
    let fields = Array.from(document.querySelectorAll(
      'input:not([type=hidden]):not([disabled]), select:not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly])'
    )).filter(isVisible);

    const radiosMarcados = {};

    for (const el of fields) {
      // Se já está preenchido, ignora
      if (el.value && String(el.value).trim() !== "" && el.type !== "radio") continue;

      let tipo = el.type ? el.type.toLowerCase() : (el.tagName.toLowerCase() === "select" ? "select" : "text");
      let name = el.name ? el.name.toLowerCase() : "";
      let mock = "";
      if (name.includes("email")) mock = config.email || "mock@email.com";
      else if (name.includes("cpf")) mock = config.cpf || "791.394.480-37";
      else if (name.includes("cnpj")) mock = config.cnpj || "74.925.548/0001-89";
      else if (name.includes("tel") || name.includes("fone")) mock = config.tel || "(18) 99790-1991";
      else if (name.includes("cep")) mock = config.cep || "13843-153";
      else if (tipo === "date" || name.includes("data")) mock = "09-01-2000";
      else if (tipo === "number") mock = String(Math.floor(1000 + Math.random() * 8999));
      else if (tipo === "checkbox") mock = true;
      else mock = "Teste Autocomplete";

      // ---- SELECT CUSTOMIZADO (SELECT-SEARCH) ----
      if (
        el.type === "text" &&
        el.closest("[data-test='select-field']")?.querySelector("select")
      ) {  
        console.log('select customizado ')
        console.log('aqui ', el.closest("[data-test='select-field']")?.querySelector("select"))
        const select = el.closest("[data-test='select-field']")?.querySelector("select");
        if (select && select?.options?.length >= 1) {
          console.log('select ', select)  
          console.log('select.options ', select.options)
          let idx = 0;
          for (let i = 0; i < select.options.length; i++) {
            if (!select.options[i].disabled && !select.options[i].hidden && select.options[i].value) {
              idx = i;
              break;
            }
          }
          const label = select.options[idx].text || select.options[idx].label || select.options[idx].value;
      
          el.focus();
          el.dispatchEvent(new Event("focus", { bubbles: true }));
      
          // 1. Simula digitação no input
          const nativeSetter = Object.getOwnPropertyDescriptor(el.__proto__, "value")?.set;
          if (nativeSetter) nativeSetter.call(el, label);
          else el.value = label;
          console.log('label ', label)
          console.log('el.value ', el.value)
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.click();
      
          // 2. Aguarda e tenta clicar na opção até conseguir (máx tentativas)
          let optToClick = null;
          let tentativas = 0;
          // while (!optToClick && tentativas < 8) {
            // await new Promise(resolve => setTimeout(resolve, 180));
            // Busca agora apenas filhos diretos/descendentes do [data-test='select-field'], se existir
            const selectField = el.closest("[data-test='select-field']"); 
            const options = selectField
              ? Array.from(selectField.querySelectorAll("div.cursor-pointer, div[role='option']:not([aria-disabled='true'])"))
              : [];
            optToClick = options.find(opt => {
              const style = window.getComputedStyle(opt);
              return (
                style.display !== "none" &&
                style.visibility !== "hidden" &&
                style.opacity !== "0" &&
                opt.offsetParent !== null &&
                opt.innerText.trim() !== "" &&
                !/nenhuma opção/i.test(opt.innerText)
              );
            });
            el.value = label; 
          // }
      
          if (optToClick) {
            optToClick.click();
            // await new Promise(resolve => setTimeout(resolve, 250)); // garantir trigger
            el.blur();
            el.dispatchEvent(new Event("blur", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
            console.log("[AutoJornada] Cliquei na PRIMEIRA opção após filter/select-search:", optToClick.innerText.trim());
          } else {
            console.warn("[AutoJornada] Timeout: Não encontrou opção válida para clicar no select-search.");
          }
          await new Promise(resolve => setTimeout(resolve, 1800));
          // return;
        }
      }
      // ---- FIM SELECT CUSTOMIZADO ----

      else if (tipo === "file") {
        const imageUrl = chrome.runtime.getURL("image/teste.png");
        await fetch(imageUrl)
          .then(res => {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.blob();
          })
          .then(blob => {
            const file = new File([blob], "teste.png", { type: "image/png" });
            const dt = new DataTransfer();
            dt.items.add(file);
            el.files = dt.files;
            el.dispatchEvent(new Event("change", { bubbles: true }));
            console.log("[AutoJornada] Input file preenchido com teste.png");
          })
          .catch(e => {
            console.error("Erro ao carregar imagem para o campo file:", e);
          });
        await new Promise(resolve => setTimeout(resolve, 100));
      } 
      else if (tipo === "checkbox") {
        el.checked = true;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 60));
      } 
      else if (tipo === "radio") {
        if (!radiosMarcados[name]) {
          el.focus();
          el.click();
          radiosMarcados[name] = true;
          await new Promise(resolve => setTimeout(resolve, 80));
        }
      } 
      else {
        el.focus();
        el.dispatchEvent(new Event("focus", { bubbles: true }));
        const nativeSetter = Object.getOwnPropertyDescriptor(el.__proto__, "value")?.set;
        if (nativeSetter) nativeSetter.call(el, mock);
        else el.value = mock;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        el.blur();
        el.dispatchEvent(new Event("blur", { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 60));
        // Verifique se o campo ficou vazio (mock não foi aceito)
      if (!el.value || String(el.value).trim() === "") {
        await identificarEMockarCampoEspecial(el);
         aindaTemCampo = true; // tenta de novo na próxima rodada
       }
      }

      
      await new Promise(resolve => setTimeout(resolve, 450));
    }
    tentativas++;
    // Aguarda o framework renderizar possíveis campos novos
    // Atualiza a flag se ainda restam campos vazios
      await new Promise(resolve => setTimeout(resolve, 1000));
    fields = Array.from(document.querySelectorAll(
      'input:not([type=hidden]):not([disabled]), select:not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly])'
    )).filter(isVisible);
    if (fields.some(el => !el.value || String(el.value).trim() === "")) aindaTemCampo = true;
  } while (aindaTemCampo && tentativas < 6); // limite para não travar em loop infinito
}
// Listener para popup e atalho
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("[AutoJornada] chrome.runtime.onMessage", request);
  if (['preencher', 'jornada'].includes(request.comando)) {
    chrome.storage.local.get(['autofillConfig'], result => {
      if (request.comando === "jornada") {
        fillJornada(result.autofillConfig || {});
      } else {
        preencherCamposPorDOM(result.autofillConfig || {}).then(() => {
          notify("Formulário preenchido!");
        });
      }
    });
    sendResponse({ ok: true });
  }
});

// Atalho (Ctrl+Shift+F)
chrome.commands && chrome.commands.onCommand && chrome.commands.onCommand.addListener(function(command) {
  if (command === "preencher-form-atalho") {
    chrome.storage.local.get(['autofillConfig'], result => {
      preencherCamposPorDOM(result.autofillConfig || {}).then(() => {
        notify("Formulário preenchido! (Atalho)");
      });
    });
  }
});

// Função jornada: repete preencherCamposPorDOM + clica no botão de continuar
async function fillJornada(config) { 
  let continuarBtn;

  do {
    console.log('[AutoJornada] Jornada passo' );

    // Preenche todos os campos visíveis
    await preencherCamposPorDOM(config);

    // Aguarda (opcional, para garantir que o framework salve/valide o form)
    await new Promise(resolve => setTimeout(resolve, 400));

    // Busca o botão de continuar
    continuarBtn = document.querySelector('[data-test="continuar-button-desktop"]')
               || document.querySelector('[data-test="continuar-button-mobile"]');
    console.log("[AutoJornada] Botão continuar encontrado:", continuarBtn);

    if (continuarBtn) {
      continuarBtn.click(); 
      // Aguarda a tela responder, aparecer o próximo form (ajuste o delay ao seu sistema)
      await new Promise(resolve => setTimeout(resolve, 1300));
    }
  } while (continuarBtn ); // limite de 12 para evitar loop infinito

  notify("Jornada finalizada! (todos os formulários preenchidos)");
}

// Notificação sutil
function notify(msg) {
  let d = document.createElement('div');
  d.innerText = msg;
  d.style="position:fixed;top:15px;right:15px;padding:12px 16px;background:#333;color:#fff;z-index:999999;border-radius:5px;font-family:arial;box-shadow:0 2px 12px #0002";
  document.body.appendChild(d);
  setTimeout(()=>d.remove(),2100);
}