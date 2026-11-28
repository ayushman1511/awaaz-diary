export const getApiKey = () => localStorage.getItem('awaaz.apiKey') || '';
export function setApiKey(k) {
  if (k) localStorage.setItem('awaaz.apiKey', k.trim());
  else localStorage.removeItem('awaaz.apiKey');
}
