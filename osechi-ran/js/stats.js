// How many people play, when, and how often: Google Analytics. No names or nicknames are ever sent.
// Put the measurement ID (G-XXXXXXXXXX) here; while it is empty nothing is loaded or sent.
export const ID = '';

// the owner's test devices and local copies are not counted
const counted = () => { try { return !['localhost', '127.0.0.1'].includes(location.hostname) && !localStorage.getItem('osechi-test'); } catch { return true; } };

let on = false;
if (ID && counted()) {
  window.dataLayer ||= [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.append(s);
  on = true;
}
export function track(name, info = {}) { if (on) window.gtag('event', name, info); }
