// utils/api.js
const BASE_URL = 'https://lms-backend-xpwc.onrender.com';

// Get authentication headers
export const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` })
  };
};

// Make authenticated API call with automatic token refresh
export const authenticatedFetch = async (url, options = {}) => {
  const makeRequest = async (headers) => {
    return await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...options.headers
      }
    });
  };

  // First attempt with current token
  let response = await makeRequest(getAuthHeaders());

  // If unauthorized, try to refresh token and retry
  if (response.status === 401) {
    try {
      console.log('Token expired, attempting to refresh...');
      
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const refreshResponse = await fetch(`${BASE_URL}/api/token/refresh/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refresh: refreshToken
        }),
      });

      if (!refreshResponse.ok) {
        throw new Error('Token refresh failed');
      }

      const refreshData = await refreshResponse.json();
      if (refreshData.access) {
        localStorage.setItem('token', refreshData.access);
        console.log('Token refreshed successfully');
        
        // Retry original request with new token
        response = await makeRequest(getAuthHeaders());
      } else {
        throw new Error('No access token in refresh response');
      }
    } catch (refreshError) {
      console.error('Token refresh failed:', refreshError);
      // Clear auth data and redirect to login
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      
      // Redirect to login page
      window.location.href = '/login';
      throw new Error('Session expired. Please log in again.');
    }
  }

  return response;
};

// API endpoint functions
export const apiEndpoints = {
  // Authentication
  login: (username, password) => 
    fetch(`${BASE_URL}/api/token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    }),

  signup: (username, email, password, role) =>
    fetch(`${BASE_URL}/api/user/auth/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, role })
    }),

  refreshToken: (refreshToken) =>
    fetch(`${BASE_URL}/api/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: refreshToken })
    }),

  // User data
  getUserAuth: () => 
    authenticatedFetch(`${BASE_URL}/api/user/auth/`),

  getStudentProfile: () =>
    authenticatedFetch(`${BASE_URL}/api/user/profile/student/`),

  getTeacherProfile: () =>
    authenticatedFetch(`${BASE_URL}/api/user/profile/teacher/`),

  // Courses and enrollment
  getCourses: () =>
    authenticatedFetch(`${BASE_URL}/api/courses/`),

  getEnrollments: () =>
    authenticatedFetch(`${BASE_URL}/api/enrollments/`),

  enrollInCourse: (userId, courseId) =>
    authenticatedFetch(`${BASE_URL}/api/enrollments/enroll/`, {
      method: 'POST',
      body: JSON.stringify({ user: userId, course: courseId })
    }),

  // Categories
  getCategories: () =>
    authenticatedFetch(`${BASE_URL}/api/categories/`),

  // Lessons
  getLessons: () =>
    authenticatedFetch(`${BASE_URL}/api/lessons/`),

  // Materials
  getMaterials: () =>
    authenticatedFetch(`${BASE_URL}/api/materials/`),

  // Questions
  getQuestions: () =>
    authenticatedFetch(`${BASE_URL}/api/questions/`)
};

// Error handling helper
export const handleApiError = async (response) => {
  if (!response.ok) {
    let errorMessage = `HTTP error! status: ${response.status}`;
    
    try {
      const errorData = await response.json();
      if (errorData.detail) {
        errorMessage = errorData.detail;
      } else if (errorData.message) {
        errorMessage = errorData.message;
      } else if (errorData.error) {
        errorMessage = errorData.error;
      }
    } catch (jsonError) {
      // If response is not JSON, use text
      try {
        const errorText = await response.text();
        errorMessage = errorText || errorMessage;
      } catch (textError) {
        // Use default error message
      }
    }
    
    throw new Error(errorMessage);
  }
  
  return response;
};