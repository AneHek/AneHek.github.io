(function () {
  'use strict';

  const LANGS = ['zh', 'en', 'ko'];
  const VIEWS = ['home', 'games', 'wiki'];
  const LANG_SHORT = { zh: '中', en: 'EN', ko: '한' };
  const HTML_LANG = { zh: 'zh-CN', en: 'en', ko: 'ko' };
  const DEFAULT_LANG = 'zh';
  const DEFAULT_VIEW = 'home';
  const STORAGE_KEY = 'anehek-lang';

  const ICON_IMAGE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>' +
    '</svg>';

  const ICON_EXTERNAL =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/>' +
    '</svg>';

  const ICON_ALERT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>' +
    '</svg>';

  const ICON_EMPTY =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>' +
    '</svg>';

  const views = {
    home: document.getElementById('view-home'),
    games: document.getElementById('view-games'),
    wiki: document.getElementById('view-wiki'),
  };
  const grids = {
    games: document.getElementById('gamesGrid'),
    wiki: document.getElementById('wikiGrid'),
  };
  const counts = {
    games: document.getElementById('gamesCount'),
    wiki: document.getElementById('wikiCount'),
  };
  const langToggle = document.getElementById('langToggle');
  const langMenu = document.getElementById('langMenu');
  const langCurrent = document.getElementById('langCurrent');
  const langSwitcher = document.getElementById('langSwitcher');
  const langOptions = Array.from(document.querySelectorAll('.lang-option'));
  const routeLinks = Array.from(document.querySelectorAll('[data-route]'));

  const FALLBACK_UI = {
    zh: {
      siteTitle: 'AneHek · 作品展示',
      switchLanguage: '切换语言',
      welcome: 'WELCOME',
      subtitle: '游戏作品与档案库的展示小站',
      gamesTitle: '游戏',
      gamesDesc: '可玩的小游戏作品',
      gamesAria: '进入游戏展示页',
      wikiTitle: '档案库',
      wikiDesc: '游戏wiki与明星收藏馆',
      wikiAria: '进入档案库展示页',
      back: '返回主页',
      countUnit: '个项目',
      openPage: '打开网页',
      openProject: '打开项目',
      loading: '加载中…',
      loadFailed: '加载失败',
      emptyTitle: '暂无内容',
      emptyDesc: '当前配置中还没有项目条目。',
      errorTitle: '配置加载失败',
      errorDesc: '无法读取配置，请通过 HTTP 服务访问站点并确认配置文件存在。',
      retry: '重新加载',
      footer: '静态展示 · 原生 HTML / CSS / JavaScript 构建'
    },
    en: {
      siteTitle: 'AneHek · Showcase',
      switchLanguage: 'Switch language',
      welcome: 'WELCOME',
      subtitle: 'A small showcase of games and archives',
      gamesTitle: 'Games',
      gamesDesc: 'Playable little games',
      gamesAria: 'Open the games collection',
      wikiTitle: 'Archives',
      wikiDesc: 'Game wikis and a celebrity collection',
      wikiAria: 'Open the archives collection',
      back: 'Back to home',
      countUnit: 'projects',
      openPage: 'Open page',
      openProject: 'Open project',
      loading: 'Loading…',
      loadFailed: 'Load failed',
      emptyTitle: 'Nothing here yet',
      emptyDesc: 'No items are configured in this section yet.',
      errorTitle: 'Failed to load config',
      errorDesc: 'Unable to read the config. Please serve the site over HTTP and make sure the config file exists.',
      retry: 'Retry',
      footer: 'Static showcase · Built with vanilla HTML / CSS / JavaScript'
    },
    ko: {
      siteTitle: 'AneHek · 작품 모음',
      switchLanguage: '언어 전환',
      welcome: 'WELCOME',
      subtitle: '게임과 아카이브를 보여주는 작은 사이트',
      gamesTitle: '게임',
      gamesDesc: '플레이할 수 있는 작은 게임들',
      gamesAria: '게임 모음 열기',
      wikiTitle: '아카이브',
      wikiDesc: '게임 위키와 스타 컬렉션',
      wikiAria: '아카이브 모음 열기',
      back: '홈으로 돌아가기',
      countUnit: '개 프로젝트',
      openPage: '페이지 열기',
      openProject: '프로젝트 열기',
      loading: '불러오는 중…',
      loadFailed: '불러오기 실패',
      emptyTitle: '아직 내용이 없습니다',
      emptyDesc: '이 섹션에는 아직 등록된 항목이 없습니다.',
      errorTitle: '설정 불러오기 실패',
      errorDesc: '설정을 읽을 수 없습니다. HTTP 서비스로 접속하고 설정 파일이 있는지 확인하세요.',
      retry: '다시 시도',
      footer: '정적 쇼케이스 · 순수 HTML / CSS / JavaScript 제작'
    }
  };

  const state = { lang: DEFAULT_LANG, view: DEFAULT_VIEW, config: null, ui: {} };
  const configCache = new Map();
  let routeSeq = 0;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function safeUrl(value) {
    const url = String(value == null ? '' : value).trim();
    if (!url || /^(javascript|data|vbscript):/i.test(url)) return '';
    return url;
  }

  function detectLang() {
    let stored;
    try { stored = localStorage.getItem(STORAGE_KEY); } catch (e) { stored = null; }
    if (LANGS.indexOf(stored) !== -1) return stored;
    const nav = (navigator.language || '').toLowerCase();
    if (nav.indexOf('ko') === 0) return 'ko';
    if (nav.indexOf('en') === 0) return 'en';
    if (nav.indexOf('zh') === 0) return 'zh';
    return DEFAULT_LANG;
  }

  function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    if (!raw) return { lang: detectLang(), view: DEFAULT_VIEW, needsRewrite: true };
    const parts = raw.split('/').filter(Boolean);
    if (LANGS.indexOf(parts[0]) !== -1) {
      const view = VIEWS.indexOf(parts[1]) !== -1 ? parts[1] : DEFAULT_VIEW;
      return {
        lang: parts[0],
        view: view,
        needsRewrite: parts.length !== 2 || VIEWS.indexOf(parts[1]) === -1,
      };
    }
    if (parts.length === 1 && VIEWS.indexOf(parts[0]) !== -1) {
      return { lang: detectLang(), view: parts[0], needsRewrite: true };
    }
    return { lang: detectLang(), view: DEFAULT_VIEW, needsRewrite: true };
  }

  function writeHash(lang, view, replace) {
    const next = '#' + lang + '/' + view;
    if (location.hash === next) return;
    const url = location.pathname + location.search + next;
    if (replace) history.replaceState(null, '', url);
    else location.hash = next;
  }

  function loadConfig(lang) {
    if (configCache.has(lang)) return configCache.get(lang);
    const promise = fetch(lang + '.json', { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    });
    configCache.set(lang, promise);
    promise.catch(function () { configCache.delete(lang); });
    return promise;
  }

  function resolvePath(config, path) {
    return path.split('.').reduce(function (value, key) {
      return value && typeof value === 'object' ? value[key] : undefined;
    }, config);
  }

  function applyI18n(config) {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const value = resolvePath(config, el.dataset.i18n);
      if (typeof value === 'string') el.textContent = value;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      const value = resolvePath(config, el.dataset.i18nAria);
      if (typeof value === 'string') el.setAttribute('aria-label', value);
    });
  }

  function updateChrome() {
    const ui = state.ui || {};
    langCurrent.textContent = LANG_SHORT[state.lang] || state.lang.toUpperCase();
    langOptions.forEach(function (option) {
      option.setAttribute('aria-checked', String(option.dataset.lang === state.lang));
    });
    routeLinks.forEach(function (link) {
      link.href = '#' + state.lang + '/' + link.dataset.route;
    });
    document.documentElement.lang = HTML_LANG[state.lang] || state.lang;
    document.title = ui.siteTitle || 'AneHek · Showcase';
    if (langToggle && ui.switchLanguage) langToggle.setAttribute('aria-label', ui.switchLanguage);
  }

  function showView(view) {
    Object.keys(views).forEach(function (name) {
      if (views[name]) views[name].hidden = name !== view;
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function skeletonMarkup() {
    let html = '';
    for (let i = 0; i < 3; i += 1) {
      html +=
        '<div class="skeleton-card" aria-hidden="true">' +
        '<div class="skeleton-block skeleton-shot"></div>' +
        '<div class="skeleton-lines">' +
        '<div class="skeleton-block skeleton-line title"></div>' +
        '<div class="skeleton-block skeleton-line"></div>' +
        '<div class="skeleton-block skeleton-line short"></div>' +
        '<div class="skeleton-buttons">' +
        '<div class="skeleton-block skeleton-button"></div>' +
        '<div class="skeleton-block skeleton-button"></div>' +
        '</div></div></div>';
    }
    return html;
  }

  function actionLink(url, label, variant) {
    if (!url) {
      return '<span class="action-btn action-btn-' + variant + '" aria-disabled="true" title="">' + escapeHtml(label) + '</span>';
    }
    return (
      '<a class="action-btn action-btn-' + variant + '" href="' + escapeHtml(url) +
      '" target="_blank" rel="noopener noreferrer">' + ICON_EXTERNAL + escapeHtml(label) + '</a>'
    );
  }

  function cardMarkup(item, ui) {
    const title = escapeHtml(item.title || 'Untitled');
    const desc = escapeHtml(item.description || '');
    const shot = String(item.screenshot || '').trim();
    const pageUrl = safeUrl(item.pageUrl);
    const repoUrl = safeUrl(item.repoUrl);
    const labelPage = ui.openPage || 'Open page';
    const labelRepo = ui.openProject || 'Open project';

    const shotHtml = shot
      ? '<img src="' + escapeHtml(shot) + '" alt="' + title + ' screenshot" loading="lazy" ' +
        'onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'" />' +
        '<div class="project-shot-placeholder" style="display:none" aria-hidden="true">' + ICON_IMAGE + '</div>'
      : '<div class="project-shot-placeholder" aria-hidden="true">' + ICON_IMAGE + '<span>' + escapeHtml(ui.noScreenshot || '') + '</span></div>';

    return (
      '<article class="project-card">' +
      '<div class="project-shot">' + shotHtml + '</div>' +
      '<div class="project-info">' +
      '<h2 class="project-title" title="' + title + '">' + title + '</h2>' +
      '<p class="project-desc">' + desc + '</p>' +
      '<div class="project-actions">' +
      actionLink(pageUrl, labelPage, 'primary') +
      actionLink(repoUrl, labelRepo, 'secondary') +
      '</div></div></article>'
    );
  }

  function showState(grid, type, title, desc, retry) {
    const icon = type === 'error' ? ICON_ALERT : ICON_EMPTY;
    grid.innerHTML =
      '<div class="state-panel">' +
      '<span class="state-icon">' + icon + '</span>' +
      '<h2 class="state-title">' + escapeHtml(title) + '</h2>' +
      '<p class="state-desc">' + escapeHtml(desc) + '</p>' +
      (retry ? '<button class="retry-btn" type="button" id="retryBtn">' + escapeHtml(state.ui.retry || 'Retry') + '</button>' : '') +
      '</div>';
    if (retry) {
      const btn = document.getElementById('retryBtn');
      if (btn) btn.addEventListener('click', function () {
        configCache.delete(state.lang);
        applyRoute();
      });
    }
  }

  function renderGrid(view, config) {
    const grid = grids[view];
    const count = counts[view];
    if (!grid) return;
    const ui = config.ui || {};
    const items = Array.isArray(config[view]) ? config[view] : [];
    if (count) count.textContent = items.length + ' ' + (ui.countUnit || '');
    if (items.length === 0) {
      showState(grid, 'empty', ui.emptyTitle || '', ui.emptyDesc || '', false);
      return;
    }
    grid.innerHTML = items.map(function (item) { return cardMarkup(item, ui); }).join('');
  }

  function renderError(view) {
    const grid = grids[view];
    if (!grid) return;
    const ui = state.ui || {};
    if (counts[view]) counts[view].textContent = ui.loadFailed || 'Load failed';
    showState(grid, 'error', ui.errorTitle || 'Failed to load config', ui.errorDesc || '', true);
  }

  async function applyRoute() {
    const route = parseHash();
    if (route.needsRewrite) writeHash(route.lang, route.view, true);
    const seq = ++routeSeq;

    state.lang = route.lang;
    state.view = route.view;
    try { localStorage.setItem(STORAGE_KEY, route.lang); } catch (e) { /* storage unavailable */ }

    showView(route.view);

    let config;
    try {
      config = await loadConfig(route.lang);
    } catch (error) {
      if (seq !== routeSeq) return;
      state.config = null;
      state.ui = FALLBACK_UI[route.lang] || FALLBACK_UI[DEFAULT_LANG];
      applyI18n({ ui: state.ui });
      updateChrome();
      renderError(route.view);
      return;
    }
    if (seq !== routeSeq) return;

    state.config = config;
    state.ui = config.ui || {};
    applyI18n(config);
    updateChrome();
    if (grids[route.view]) {
      grids[route.view].setAttribute('aria-busy', 'true');
      grids[route.view].innerHTML = skeletonMarkup();
      if (counts[route.view]) counts[route.view].textContent = state.ui.loading || '';
      renderGrid(route.view, config);
      grids[route.view].setAttribute('aria-busy', 'false');
    }
  }

  function openMenu() {
    if (!langMenu) return;
    langMenu.hidden = false;
    langToggle.setAttribute('aria-expanded', 'true');
  }

  function closeMenu() {
    if (!langMenu) return;
    langMenu.hidden = true;
    langToggle.setAttribute('aria-expanded', 'false');
  }

  function toggleMenu() {
    if (!langMenu) return;
    if (langMenu.hidden) openMenu();
    else closeMenu();
  }

  if (langToggle) langToggle.addEventListener('click', toggleMenu);

  langOptions.forEach(function (option) {
    option.addEventListener('click', function () {
      closeMenu();
      if (option.dataset.lang === state.lang) return;
      writeHash(option.dataset.lang, state.view, false);
    });
  });

  document.addEventListener('click', function (event) {
    if (langSwitcher && !langSwitcher.contains(event.target)) closeMenu();
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && langMenu && !langMenu.hidden) {
      closeMenu();
      if (langToggle) langToggle.focus();
    }
  });

  window.addEventListener('hashchange', applyRoute);

  applyRoute();
})();
