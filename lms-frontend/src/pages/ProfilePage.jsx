import React, { useState, useEffect } from 'react';

const useAuth = () => {
  const [token, setToken] = useState(null);
  const [refreshToken, setRefreshToken] = useState(null);
  
  useEffect(() => {
    // Get tokens from localStorage
    const storedToken = localStorage?.getItem('token');
    const storedRefreshToken = localStorage?.getItem('refresh_token');
    setToken(storedToken);
    setRefreshToken(storedRefreshToken);
  }, []);

  const logout = () => {
    localStorage?.removeItem('token');
    localStorage?.removeItem('refresh_token');
    setToken(null);
    setRefreshToken(null);
    window.location.href = '/login';
  };

  const refreshAccessToken = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/token/refresh/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refresh: refreshToken
        }),
      });

      if (response.ok) {
        const data = await response.json();
        localStorage?.setItem('token', data.access);
        setToken(data.access);
        return data.access;
      } else {
        throw new Error('Refresh token invalid');
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      logout();
      return null;
    }
  };

  return { token, refreshToken, logout, refreshAccessToken };
};

const ProfilePage = () => {
  const { token, refreshToken, logout, refreshAccessToken } = useAuth();
  const [profile, setProfile] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [debugInfo, setDebugInfo] = useState('');
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    mobile_no: ''
  });

  useEffect(() => {
    if (token) {
      fetchProfile();
      fetchEnrollments();
      fetchCourses();
    } else {
      setLoading(false);
      setDebugInfo('No token found');
    }
  }, [token]);

  const makeAuthenticatedRequest = async (url, options = {}) => {
    let currentToken = token;
    
    // First attempt with current token
    let response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${currentToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    // If token is invalid, try to refresh
    if (response.status === 401 && refreshToken) {
      setDebugInfo('Token expired, refreshing...');
      currentToken = await refreshAccessToken();
      
      if (currentToken) {
        // Retry with new token
        response = await fetch(url, {
          ...options,
          headers: {
            'Authorization': `Bearer ${currentToken}`,
            'Content-Type': 'application/json',
            ...options.headers,
          },
        });
      }
    }

    return response;
  };

  const fetchProfile = async () => {
    try {
      setDebugInfo('Fetching profile...');
      
      // Try student profile first
      const studentResponse = await makeAuthenticatedRequest(
        'http://127.0.0.1:8000/api/user/profile/student/'
      );

      console.log('Student response status:', studentResponse.status);

      if (studentResponse.ok) {
        const studentData = await studentResponse.json();
        console.log('Student data received:', studentData);
        setProfile(studentData);
        setFormData({
          username: studentData.username || '',
          email: studentData.email || '',
          first_name: studentData.first_name || '',
          last_name: studentData.last_name || '',
          mobile_no: studentData.mobile_no || ''
        });
        setDebugInfo(`Student profile loaded successfully`);
        return;
      } else if (studentResponse.status === 404) {
        setDebugInfo('Student profile not found, trying teacher profile...');
        
        // Try teacher profile
        const teacherResponse = await makeAuthenticatedRequest(
          'http://127.0.0.1:8000/api/user/profile/teacher/'
        );

        if (teacherResponse.ok) {
          const teacherData = await teacherResponse.json();
          console.log('Teacher data received:', teacherData);
          setProfile(teacherData);
          setFormData({
            username: teacherData.username || '',
            email: teacherData.email || '',
            first_name: teacherData.first_name || '',
            last_name: teacherData.last_name || '',
            mobile_no: teacherData.mobile_no || '',
          });
          setDebugInfo(`Teacher profile loaded successfully`);
        } else if (teacherResponse.status === 404) {
          setDebugInfo('No profile found. You may need to create one.');
        } else {
          const teacherErrorText = await teacherResponse.text();
          setDebugInfo(`Teacher API error (${teacherResponse.status}): ${teacherErrorText}`);
        }
      } else {
        const studentErrorText = await studentResponse.text();
        setDebugInfo(`Student API error (${studentResponse.status}): ${studentErrorText}`);
      }
    } catch (error) {
      console.error('Network error fetching profile:', error);
      setDebugInfo(`Network Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchEnrollments = async () => {
    try {
      const response = await makeAuthenticatedRequest('http://127.0.0.1:8000/api/enrollments/');
      if (response.ok) {
        const data = await response.json();
        console.log('Enrollments data:', data);
        setEnrollments(data.results);
        console.log('Enrollments fetch failed:', response.status);
      }
    } catch (error) {
      console.error('Error fetching enrollments:', error);
    }
  };
  

  const fetchCourses = async () => {
    try {
      const response = await makeAuthenticatedRequest('http://127.0.0.1:8000/api/courses/');
      if (response.ok) {
        const data = await response.json();
        console.log('Courses data:', data);
        setCourses(data);
      } else {
        console.log('Courses fetch failed:', response.status);
      }
    } catch (error) {
      console.error('Error fetching courses:', error);
    }
  };

  const createProfile = async (isTeacher = false) => {
    try {
      const endpoint = isTeacher ? 'teacher' : 'student';
      const response = await makeAuthenticatedRequest(
        `http://127.0.0.1:8000/api/user/profile/${endpoint}/`,
        {
          method: 'POST',
          body: JSON.stringify({
            username: formData.username || 'defaultuser',
            email: formData.email || 'user@example.com',
            first_name: formData.first_name || '',
            last_name: formData.last_name || '',
            mobile_no: formData.mobile_no || ''
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        setProfile(data);
        setFormData({
          username: data.username || '',
          email: data.email || '',
          first_name: data.first_name || '',
          last_name: data.last_name || '',
          mobile_no: data.mobile_no || ''
        });
        setDebugInfo(`${endpoint} profile created successfully`);
      } else {
        const errorText = await response.text();
        setDebugInfo(`Failed to create ${endpoint} profile: ${errorText}`);
      }
    } catch (error) {
      setDebugInfo(`Error creating profile: ${error.message}`);
    }
  };

  const verifyToken = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/token/verify/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      });

      if (response.ok) {
        setDebugInfo('Token is valid');
      } else {
        const errorData = await response.json();
        setDebugInfo(`Token verification failed: ${errorData.detail}`);
      }
    } catch (error) {
      setDebugInfo(`Token verification error: ${error.message}`);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Try updating student profile first
      const studentResponse = await makeAuthenticatedRequest(
        'http://127.0.0.1:8000/api/user/profile/student/',
        {
          method: 'POST',
          body: JSON.stringify(formData),
        }
      );

      if (studentResponse.ok) {
        const updatedProfile = await studentResponse.json();
        setProfile(updatedProfile);
        setIsEditing(false);
        setDebugInfo('Profile updated successfully!');
      } else {
        // Try teacher profile
        const teacherResponse = await makeAuthenticatedRequest(
          'http://127.0.0.1:8000/api/user/profile/teacher/',
          {
            method: 'POST',
            body: JSON.stringify(formData),
          }
        );

        if (teacherResponse.ok) {
          const updatedProfile = await teacherResponse.json();
          setProfile(updatedProfile);
          setIsEditing(false);
          setDebugInfo('Profile updated successfully!');
        } else {
          const errorText = await teacherResponse.text();
          setDebugInfo(`Update failed: ${errorText}`);
        }
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      setDebugInfo(`Update error: ${error.message}`);
    }
  };

  const getEnrolledCourses = () => {
    if (!Array.isArray(enrollments) || !Array.isArray(courses)) return [];
  
    return enrollments.map(enrollment => {
      const course = courses.find(c => c.id === enrollment.course);
      return course;
    }).filter(Boolean);
  };
  

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading profile...</p>
          <p className="text-sm text-gray-400">{debugInfo}</p>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">No Authentication Token</h2>
          <p className="text-gray-600 mb-4">Please log in to view your profile.</p>
          <button
            onClick={() => window.location.href = '/login'}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const enrolledCourses = getEnrolledCourses();

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Profile Header */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex justify-between items-start mb-6">
            <div className="flex items-center">
              <div className="w-20 h-20 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                {(formData.first_name || formData.username || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="ml-6">
                <h1 className="text-3xl font-bold text-gray-900">
                  {
                    (formData.username || 'User Profile').toUpperCase()
                  }
                </h1>
                <p className="text-gray-600">{formData.email || 'No email set'}</p>
              </div>
            </div>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              {isEditing ? 'Cancel' : 'Edit Profile'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Profile Information */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Profile Information</h2>
            
            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    name="mobile_no"
                    value={formData.mobile_no}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="flex space-x-4">
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700"
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <span className="text-sm font-medium text-gray-700">Username:</span>
                  <p className="text-gray-600">{formData.username || 'Not set'}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-700">Email:</span>
                  <p className="text-gray-600">{formData.email || 'Not set'}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-700">Phone:</span>
                  <p className="text-gray-600">{formData.mobile_no || 'Not set'}</p>
                </div>
              </div>
            )}
          </div>

          {/* Enrolled Courses */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Enrolled Courses</h2>
            
            {enrolledCourses.length > 0 ? (
              <div className="space-y-4">
                {enrolledCourses.map((course) => (
                  <div key={course.id} className="border border-gray-200 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {course.title}
                    </h3>
                    <p className="text-gray-600 text-sm mb-3">
                      {course.description}
                    </p>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-gray-500">
                        Course ID: {course.id}
                      </span>
                      <div className="text-xs text-gray-500">
                        Progress: 0%
                      </div>
                    </div>
                    <div className="mt-2 bg-gray-200 rounded-full h-2">
                      <div className="bg-blue-600 h-2 rounded-full" style={{width: '0%'}}></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500 mb-4">You haven't enrolled in any courses yet.</p>
                <button
                  onClick={() => window.location.href = '/courses'}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  Browse Courses
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Account Actions */}
        <div className="bg-white rounded-lg shadow-md p-6 mt-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Account Actions</h2>
          <div className="flex space-x-4">
            <button
              onClick={logout}
              className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;