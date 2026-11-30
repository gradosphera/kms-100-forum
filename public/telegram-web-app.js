// Telegram WebApp polyfill for offline/local development
(function () {
  if (window.Telegram && window.Telegram.WebApp) return;

  window.Telegram = window.Telegram || {};
  window.Telegram.WebApp = {
    isExpanded: true,
    headerColor: '#1a237e',
    backgroundColor: '#f5f7fa',
    colorScheme: 'light',
    themeParams: {
      bg_color: '#f5f7fa',
      text_color: '#1a1a2e',
      hint_color: '#666',
      link_color: '#1a237e',
      button_color: '#1a237e',
      button_text_color: '#ffffff',
    },
    ready: function () {
      window.dispatchEvent(new Event('telegram-web-app-ready'));
    },
    expand: function () {
      this.isExpanded = true;
    },
    close: function () {
      window.close();
    },
    onEvent: function (event, callback) {
      // Simple event listener stub
    },
    offEvent: function (event, callback) {
      // Simple event remover stub
    },
    MainButton: {
      text: 'ПРОДОЛЖИТЬ',
      isVisible: false,
      isActive: true,
      isProgressVisible: false,
      backgroundColor: '#1a237e',
      textColor: '#ffffff',
      show: function () { this.isVisible = true; },
      hide: function () { this.isVisible = false; },
      onClick: function (callback) { /* stub */ },
      offClick: function (callback) { /* stub */ },
      enable: function () { this.isActive = true; },
      disable: function () { this.isActive = false; },
      showProgress: function (leaveActive) { this.isProgressVisible = true; },
      hideProgress: function () { this.isProgressVisible = false; },
      setActive: function (active) { this.isActive = active; },
      setText: function (text) { this.text = text; },
    },
    Button: {},
    HapticFeedback: {
      impactOccurred: function (style) { /* stub */ },
      notificationOccurred: function (type) { /* stub */ },
      selectionChanged: function () { /* stub */ },
    },
    CloudStorage: {
      getItem: function (key) { return Promise.resolve(null); },
      setItem: function (key, value) { return Promise.resolve(); },
      getItems: function (keys) { return Promise.resolve([]); },
      setItems: function (keyValuePairs) { return Promise.resolve(); },
    },
    SettingsButton: {
      onClick: function (callback) { /* stub */ },
      offClick: function (callback) { /* stub */ },
    },
    BackButton: {
      isVisible: false,
      show: function () { this.isVisible = true; },
      hide: function () { this.isVisible = false; },
      onClick: function (callback) { /* stub */ },
      offClick: function (callback) { /* stub */ },
    },
    SwitchInlineQuery: function () { /* stub */ },
    AnswerWebAppQuery: function () { /* stub */ },
    sendData: function (data) { /* stub */ },
    switchInlineQuery: function () { /* stub */ },
    openLink: function (url, options) { window.open(url, '_blank'); },
    openTelegramLink: function (url) { window.open(url, '_blank'); },
    openInvoice: function (url, callback) { /* stub */ },
    showPopup: function (params, callback) { /* stub */ },
    showConfirm: function (message, callback) { /* stub */ },
    showBanner: function (params) { /* stub */ },
    hideBanner: function () { /* stub */ },
    setHeaderColor: function (color) { this.headerColor = color; },
    setBackgroundColor: function (color) { this.backgroundColor = color; },
    enableClosingConfirmation: function () { /* stub */ },
    disableClosingConfirmation: function () { /* stub */ },
  };

  // Try to read actual theme from Telegram
  if (typeof window.Telegram !== 'undefined' && window.Telegram.WebApp) {
    const initParams = window.Telegram.WebApp.initData;
    if (initParams) {
      try {
        const params = new URLSearchParams(initParams);
        const user = params.get('user');
        if (user) {
          const userData = JSON.parse(decodeURIComponent(escape(user)));
          if (userData.theme_name === 'dark') {
            window.Telegram.WebApp.colorScheme = 'dark';
          }
        }
      } catch (e) { /* ignore */ }
    }
  }
})();
