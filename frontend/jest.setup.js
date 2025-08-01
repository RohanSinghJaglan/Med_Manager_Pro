// Mock import.meta.env for Vite environment variables
if (typeof global.import === 'undefined') {
    global.import = {
      meta: {
        env: {
          VITE_GEMINI_API_KEY: 'AIzaSyAr6KT_yxWLcazNZB_6TIb7GrVnq82VGfw',
          // Add other environment variables as needed
        }
      }
    };
  }
  
  // Setup any other global mocks here