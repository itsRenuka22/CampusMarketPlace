// Polyfills for browser environment
if (typeof window !== 'undefined') {
  // Provide global object for Node.js libraries
  (window as any).global = window;
  
  // Provide process object for Node.js libraries
  if (!window.process) {
    (window as any).process = {
      env: {},
      version: '',
      platform: 'browser'
    };
  }
}
