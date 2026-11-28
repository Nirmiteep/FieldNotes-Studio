import {lookup} from './dom.js';
import {embedded} from './camera.js';

const display=window.matchMedia('(display-mode: standalone)');
let installPrompt: InstallPromptEvent | undefined;
let installed=false;

export function isInstalled() {
  return installed || display.matches || navigator.standalone===true;
}
function syncInstallButtons() {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-install-app]')) button.hidden=isInstalled();
}
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installPrompt=event;
});
window.addEventListener('appinstalled',()=>{
  installed=true;
  installPrompt=undefined;
  syncInstallButtons();
});
display.addEventListener?.('change',syncInstallButtons);

export function prepareInstallation() {
  const $=lookup(document);
  const help=$('install-help');
  const link=$('open-app-browser');
  $('close-install-help').addEventListener('click',()=>{
    if (typeof help.close==='function') help.close();
    else help.removeAttribute('open');
  });
  function showHelp() {
    link.hidden=!embedded();
    if (!link.hidden) link.href=location.origin+location.pathname;
    if (help.open) return;
    if (typeof help.showModal==='function') help.showModal();
    else help.setAttribute('open','');
  }
  document.addEventListener('click',async event=>{
    if (!(event.target instanceof Element) || !event.target.closest('[data-install-app]')) return;
    if (installPrompt && !embedded()) {
      const prompt=installPrompt;
      installPrompt=undefined;
      try {
        await prompt.prompt();
        return;
      } catch {
        showHelp();
        return;
      }
    }
    showHelp();
  });
}
