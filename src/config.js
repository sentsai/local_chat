// Dynamic backend URL configuration
// Hybrid approach: Environment variables > Auto-detection > Default

export const getBackendUrls = () => {
  // Priority 1: Environment variables (highest priority)
  if (process.env.REACT_APP_API_URL) {
    return {
      apiUrl: process.env.REACT_APP_API_URL,
      socketUrl: process.env.REACT_APP_SOCKET_URL || process.env.REACT_APP_API_URL
    };
  }
  
  // Priority 2: Auto-detection based on current host
  const { protocol, hostname, port } = window.location;
  
  // Development environment (localhost)
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return {
      apiUrl: `${protocol}//${hostname}:5000`,
      socketUrl: `${protocol}//${hostname}:5000`
    };
  }
  
  // Production environment - same host as frontend
  // Remove frontend port and use backend port if specified
  const backendPort = port && port !== '80' && port !== '443' ? ':5000' : '';
  return {
    apiUrl: `${protocol}//${hostname}${backendPort}`,
    socketUrl: `${protocol}//${hostname}${backendPort}`
  };
};

// Export URLs for immediate use
export const { apiUrl, socketUrl } = getBackendUrls();

// Log configuration for debugging
console.log('Backend Configuration:', {
  apiUrl,
  socketUrl,
  environment: process.env.NODE_ENV,
  customApiUrl: process.env.REACT_APP_API_URL || 'Not set'
});