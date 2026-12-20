// Runs inline in <head> before first paint (P50): applies the saved theme so there is no flash.
// localStorage['hp.theme'] = light | dark | system (default system); system follows the OS live.
export const THEME_KEY = 'hp.theme';

export const themeScript = `(function(){try{var k='${THEME_KEY}';var m=window.matchMedia('(prefers-color-scheme: dark)');function pref(){var v=localStorage.getItem(k);return v==='light'||v==='dark'?v:'system';}function apply(){var p=pref();document.documentElement.dataset.theme=p==='system'?(m.matches?'dark':'light'):p;}apply();m.addEventListener('change',function(){if(pref()==='system')apply();});}catch(e){document.documentElement.dataset.theme='light';}})();`;
