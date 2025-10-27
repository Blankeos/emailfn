function emailMaker() {
  return {
    emails: [],
    selected: null,
    controls: [],
    params: {},
    ws: null,

    init() {
      // Get data from server-generated script
      this.emails = window.emails || [];
      this.selected = this.emails[0] || null;

      // Connect to WebSocket for live reload
      this.connectWebSocket();
    },

    async selectEmail(email) {
      this.selected = email;
      await this.loadControls(email);
    },

    async loadControls(email) {
      try {
        const response = await fetch(`/emails/${email}.controls.json`);
        if (!response.ok) {
          this.controls = [];
          this.params = {};
          return;
        }
        const controlsObj = await response.json();
        this.parseControls(controlsObj);
      } catch (error) {
        console.warn('Could not load controls for', email, error);
        this.controls = [];
        this.params = {};
      }
    },

    parseControls(controlsObj) {
      this.params = { ...controlsObj }; // Clone the defaults

      // Generate controls from the params object
      this.controls = Object.entries(controlsObj).map(([key, value]) => ({
        key,
        type: typeof value,
        defaultValue: value
      }));
    },

    updatePreview() {
      // Force iframe reload by updating the src
      this.$nextTick(() => {
        const iframe = document.querySelector('iframe');
        if (iframe) {
          iframe.src = this.getIframeSrc();
        }
      });
    },

    getIframeSrc() {
      if (!this.selected) return '';

      const baseUrl = `/emails/${this.selected}.html`;
      const url = new URL(baseUrl, window.location.origin);

      // Add params as query parameters
      Object.entries(this.params).forEach(([key, value]) => {
        if (value !== null && value !== undefined && value !== '') {
          url.searchParams.set(key, String(value));
        }
      });

      return url.toString();
    },

    connectWebSocket() {
      this.ws = new WebSocket(`ws://localhost:${window.port}/ws`);

      this.ws.onmessage = (event) => {
        if (event.data === 'reload') {
          // Reload the iframe and potentially reload controls
          const iframe = document.querySelector('iframe');
          if (iframe) {
            iframe.src = iframe.src;
          }
          // Reload controls in case the file changed
          if (this.selected) {
            this.loadControls(this.selected);
          }
        }
      };

      this.ws.onclose = () => {
        // Reconnect after a delay
        setTimeout(() => this.connectWebSocket(), 1000);
      };
    }
  };
}
