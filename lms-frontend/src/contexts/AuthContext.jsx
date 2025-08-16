import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check if user is already logged in on app start
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    
    if (token && userData) {
      try {
        setUser(JSON.parse(userData));
      } catch (error) {
        console.error('Error parsing stored user data:', error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
    setLoading(false);
  }, []);

  const handleApiError = async (response) => {
    let errorMessage = 'Request failed';
    
    try {
      // Clone the response so we can read it multiple times if needed
      const responseClone = response.clone();
      
      try {
        // First try to parse as JSON
        const errorData = await response.json();
        console.error('API Error Response (JSON):', errorData);
        
        // Handle specific error messages from the API
        if (errorData.detail) {
          errorMessage = errorData.detail;
        } else if (errorData.non_field_errors) {
          errorMessage = Array.isArray(errorData.non_field_errors) 
            ? errorData.non_field_errors[0] 
            : errorData.non_field_errors;
        } else if (errorData.username) {
          errorMessage = `Username: ${Array.isArray(errorData.username) ? errorData.username[0] : errorData.username}`;
        } else if (errorData.email) {
          errorMessage = `Email: ${Array.isArray(errorData.email) ? errorData.email[0] : errorData.email}`;
        } else if (errorData.password) {
          errorMessage = `Password: ${Array.isArray(errorData.password) ? errorData.password[0] : errorData.password}`;
        }
      } catch (jsonError) {
        // If JSON parsing fails, try to read as text using the cloned response
        try {
          const errorText = await responseClone.text();
          console.error('API Error Response (Text):', errorText);
          errorMessage = errorText || 'Unknown error';
        } catch (textError) {
          console.error('Could not read error response:', textError);
          errorMessage = 'Unknown error occurred';
        }
      }
    } catch (error) {
      console.error('Error handling API error:', error);
      errorMessage = 'Unknown error occurred';
    }

    // Return appropriate error based on status code
    if (response.status === 401) {
      throw new Error('Invalid username or password');
    } else if (response.status === 400) {
      throw new Error(errorMessage);
    } else if (response.status >= 500) {
      throw new Error('Server error - Please try again later');
    } else {
      throw new Error(`HTTP error! status: ${response.status} - ${errorMessage}`);
    }
  };

  const login = async (username, password) => {
    try {
      console.log('Attempting login to API...');
      
      const response = await fetch('http://127.0.0.1:8000/api/token/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: username.trim(),
          password: password
        }),
      });

      console.log('API Response status:', response.status);

      if (!response.ok) {
        await handleApiError(response);
      }

      const data = await response.json();
      console.log('Login successful, received data:', {
        hasAccess: !!data.access,
        hasRefresh: !!data.refresh,
        accessTokenLength: data.access ? data.access.length : 0
      });

      // Store tokens based on API response format
      if (data.access && data.refresh) {
        localStorage.setItem('token', data.access);
        localStorage.setItem('refreshToken', data.refresh);
        
        // The login endpoint only returns tokens, so we need to fetch user data
        await fetchUserData(data.access);
        
        return true;
      } else {
        throw new Error('Invalid token response - missing access or refresh token');
      }
    } catch (error) {
      console.error('Login failed:', error);
      
      // Clear any existing auth data on login failure
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setUser(null);
      
      throw error;
    }
  };

  const fetchUserData = async (token) => {
    try {
      // Try to fetch user data from the users endpoint
      const response = await fetch('http://127.0.0.1:8000/api/users/', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const userData = await response.json();
        console.log('User data fetched:', userData);
        
        // Handle if it's an array or single object
        const user = Array.isArray(userData) ? userData[0] : userData;
        
        if (user) {
          localStorage.setItem('user', JSON.stringify(user));
          setUser(user);
          return true;
        }
      } else {
        console.warn('Failed to fetch user data, status:', response.status);
        // For now, set a minimal user object since we have a valid token
        const minimalUser = { username: 'authenticated_user' };
        localStorage.setItem('user', JSON.stringify(minimalUser));
        setUser(minimalUser);
        return true;
      }
    } catch (error) {
      console.error('Failed to fetch user data:', error);
      // Set minimal user data since login was successful
      const minimalUser = { username: 'authenticated_user' };
      localStorage.setItem('user', JSON.stringify(minimalUser));
      setUser(minimalUser);
      return true;
    }
  };

  const signup = async (username, email, password, role) => {
    try {
      console.log('Attempting signup to API...');
      
      const requestBody = {
        username: username.trim(),
        email: email.trim(),
        password: password
      };

      // Add role if provided
      if (role) {
        requestBody.role = role;
      }
      
      const response = await fetch('http://127.0.0.1:8000/api/users/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      console.log('Signup API Response status:', response.status);

      if (!response.ok) {
        await handleApiError(response);
      }

      const userData = await response.json();
      console.log('Signup successful, received data:', {
        id: userData.id,
        username: userData.username,
        email: userData.email
      });

      // After successful signup, automatically log the user in
      try {
        const loginSuccess = await login(username, password);
        return loginSuccess;
      } catch (loginError) {
        console.error('Auto-login after signup failed:', loginError);
        // Signup was successful but auto-login failed
        // Return true but let the user know they need to login manually
        throw new Error('Account created successfully! Please log in with your credentials.');
      }
    } catch (error) {
      console.error('Signup failed:', error);
      throw error;
    }
  };

  const refreshToken = async () => {
    try {
      const refresh = localStorage.getItem('refreshToken');
      if (!refresh) {
        throw new Error('No refresh token available');
      }

      const response = await fetch('http://127.0.0.1:8000/api/token/refresh/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refresh: refresh
        }),
      });

      if (!response.ok) {
        await handleApiError(response);
      }

      const data = await response.json();
      if (data.access) {
        localStorage.setItem('token', data.access);
        return data.access;
      } else {
        throw new Error('No access token in refresh response');
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      // If refresh fails, logout the user
      logout();
      throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    setUser(null);
  };

  const value = {
    user,
    login,
    signup,
    logout,
    refreshToken,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};