// Google Analytics runs only after opt-in on the public landing page.
(() => {
  const id = 'G-XHQ1FHGDCK';
  const origin = 'https://neon-county.vercel.app';
  const title = 'Neon County';
  const native = /TrainEfficiencyIOS|TrainChatIOS|TrainChat-iOS|RestoreMotion-iOS|; wv\)|iP(?:hone|od|ad).*AppleWebKit(?!.*Safari)/i;
  if (location.origin !== origin || window.top !== window || window.Capacitor ||
      window.__RESTOREMOTION_IOS__ || native.test(navigator.userAgent) ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      document.querySelector('[data-analytics-choice]')) return;

  const key = 'site.analytics.v1';
  let choice;
  try { choice = localStorage.getItem(key); } catch { return; }
  const disable = "ga-disable-" + id;
  let counted = false;
  const container = document.createElement('aside');
  container.dataset.analyticsChoice = '';
  container.setAttribute('aria-label', 'Analytics preferences');
  container.style.cssText = 'position:fixed;bottom:max(12px,env(safe-area-inset-bottom));left:12px;z-index:2147483600;width:max-content;max-width:calc(100vw - 24px);text-align:left;font:14px/1.45 system-ui,sans-serif;color:#20252b;letter-spacing:normal;text-transform:none;pointer-events:auto';
  const panel = container.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = 'section{box-sizing:border-box;background:#fff;border:1px solid #ccd2d8;border-radius:12px;box-shadow:0 3px 18px #1112;padding:14px;width:320px;max-width:calc(100vw - 24px)}div{display:flex;gap:8px;margin-top:12px}button{flex:1;cursor:pointer;border:1px solid #88929c;color:#172232;background:#fff;border-radius:7px;padding:9px;font:600 13px system-ui}button:hover{background:#edf3f8}button:focus-visible{outline:3px solid #126ee6}button.small{font:12px system-ui;padding:5px 9px;opacity:.85}';
  const content = document.createElement('span');
  panel.append(style, content);

  function eligible() {
    return location.pathname === '/' && !location.search && !location.hash;
  }

  function stop() {
    if (counted) window[disable] = true;
  }

  function count() {
    if (counted || !eligible() || choice !== 'yes') return;
    counted = true;
    window[disable] = false;
    // Only the public page can initialize this measurement ID.
    window.publicMetrics = window.publicMetrics || [];
    function tag() { window.publicMetrics.push(arguments); }
    tag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    tag('js', new Date());
    tag('config', id, {
      page_location: origin + '/', page_title: title, page_referrer: '',
      allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_domain: location.hostname, cookie_expires: 15552000,
      send_page_view: true
    });
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id + '&l=publicMetrics';
    document.head.append(script);
  }

  function select(value) {
    choice = value;
    try { localStorage.setItem(key, value); } catch { /* Session only. */ }
    if (value === 'no') {
      stop();
      for (const name of ['_ga', '_ga_' + id.slice(2)]) {
        document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + location.hostname;
      }
    }
    draw(false);
    count();
  }

  function draw(expanded) {
    if (!expanded) {
      const button = document.createElement('button');
      button.className = 'small';
      button.textContent = 'Analytics';
      button.setAttribute('aria-label', 'Change analytics preferences');
      button.onclick = () => draw(true);
      content.replaceChildren(button);
      return;
    }
    const section = document.createElement('section');
    section.textContent = 'Allow Google Analytics cookies to count visits to this homepage? You can change your choice under Analytics.';
    const buttons = document.createElement('div');
    for (const [value, label] of [['no', 'Decline'], ['yes', 'Allow']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute(value === 'yes' ? 'data-ga-allow' : 'data-ga-decline', '');
      b.onclick = () => select(value);
      buttons.append(b);
    }
    section.append(buttons);
    content.replaceChildren(section);
  }

  function sync() {
    if (!eligible()) {
      container.remove();
      stop();
    } else if (!container.isConnected) {
      draw(!choice);
      document.body.append(container);
      count();
    }
  }
  addEventListener('storage', (event) => {
    if (event.key !== key) return;
    choice = event.newValue;
    if (choice !== 'yes') stop();
    draw(!choice);
    sync();
    count();
  });
  addEventListener('pagehide', stop);
  addEventListener('pageshow', sync);
  addEventListener('hashchange', sync);
  addEventListener('popstate', sync);
  if (window.navigation) {
    window.navigation.addEventListener('navigate', stop);
    window.navigation.addEventListener('currententrychange', sync);
  }
  const observer = new MutationObserver(sync);
  observer.observe(document.body, { childList: true, subtree: true });
  sync();
})();
