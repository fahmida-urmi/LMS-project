import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const CourseDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState(null);
  

  useEffect(() => {
    const fetchAllData = async () => {
      console.log('=== USEEFFECT STARTED ===');
      console.log('Course ID from params:', id);
      console.log('Token from context:', token);

      // Check if we have a token first
      const authToken = token || localStorage.getItem('token');
      console.log('Final auth token:', authToken ? 'Present' : 'Missing');

      if (!authToken) {
        console.log('No auth token found');
        setError('Authentication required. Please log in.');
        setLoading(false);
        return;
      }

      if (!id) {
        console.log('No course ID found');
        setError('Course ID is required.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        console.log('Starting Promise.allSettled...');

        // Fetch all data with proper error handling
        const results = await Promise.allSettled([
          fetchCourseDetails(authToken),
          fetchLessons(authToken),
          fetchQuestions(authToken),
          fetchEnrollments(authToken),
        ]);

        console.log('Promise.allSettled results:', results);

        // Check if course fetch failed (most critical)
        if (results[0].status === 'rejected') {
          console.log('Course fetch failed:', results[0].reason);
          throw new Error(`Failed to fetch course details: ${results[0].reason?.message || 'Unknown error'}`);
        }

        console.log('Course fetch succeeded');

        // If course loaded successfully, continue with materials
        if (lessons.length > 0) {
          console.log('Fetching materials for', lessons.length, 'lessons');
          await fetchMaterials(authToken);
        } else {
          console.log('No lessons found, skipping materials fetch');
        }

      } catch (error) {
        console.error('=== FETCHALLDATA ERROR ===');
        console.error('Error:', error);
        setError(error.message || 'Failed to load course data');
      } finally {
        console.log('Setting loading to false');
        setLoading(false);
      }
    };

    fetchAllData();
  }, [id, token]);

  // Separate effect for materials that depends on lessons
  useEffect(() => {
    if (lessons.length > 0) {
      const authToken = token || localStorage.getItem('token');
      if (authToken) {
        fetchMaterials(authToken);
      }
    }
  }, [lessons, token]);

  const fetchCourseDetails = async (authToken) => {
    try {
      console.log('=== TRYING PRIMARY ENDPOINT ===');
      console.log('URL:', `http://127.0.0.1:8000/api/courses/${id}/`);

      const response = await fetch(`http://127.0.0.1:8000/api/courses/${id}/`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });

      const responseText = await response.text();
      console.log('Primary Response Status:', response.status);
      console.log('Primary Response Body:', responseText);

      if (response.ok) {
        const courseData = JSON.parse(responseText);
        console.log('Primary endpoint success:', courseData);
        setCourse(courseData);
        return courseData;
      } else if (response.status === 500) {
        console.log('=== PRIMARY ENDPOINT FAILED WITH 500, TRYING FALLBACK ===');

        // Fallback: Try fetching all courses and filter by ID
        const fallbackResponse = await fetch(`http://127.0.0.1:8000/api/courses/`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
        });

        const fallbackText = await fallbackResponse.text();
        console.log('Fallback Response Status:', fallbackResponse.status);
        console.log('Fallback Response Body:', fallbackText);

        if (fallbackResponse.ok) {
          const allCoursesData = JSON.parse(fallbackText);
          console.log('All courses data:', allCoursesData);

          // Handle both array and paginated response
          const coursesArray = Array.isArray(allCoursesData) ? allCoursesData : (allCoursesData.results || []);
          const targetCourse = coursesArray.find(course => course.id === parseInt(id));

          if (targetCourse) {
            console.log('Found course via fallback:', targetCourse);
            setCourse(targetCourse);
            return targetCourse;
          } else {
            throw new Error('Course not found in the courses list');
          }
        } else {
          throw new Error(`Fallback also failed with status: ${fallbackResponse.status}`);
        }
      } else {
        // Handle other errors
        if (response.status === 401) {
          throw new Error('Authentication failed. Please log in again.');
        } else if (response.status === 404) {
          throw new Error('Course not found');
        } else {
          throw new Error(`HTTP error! status: ${response.status}, body: ${responseText}`);
        }
      }
    } catch (error) {
      console.error('=== FETCH ERROR ===');
      console.error('Error:', error);
      setCourse(null);
      throw error;
    }
  };

  const fetchLessons = async (authToken) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/lessons/`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch lessons');
      }

      const allLessons = await response.json();

      // Handle both array and paginated response
      const lessonsArray = Array.isArray(allLessons) ? allLessons : (allLessons.results || []);
      const courseLessons = lessonsArray.filter((lesson) => lesson.course === parseInt(id));

      setLessons(courseLessons);
      return courseLessons;
    } catch (error) {
      console.error('Error fetching lessons:', error);
      setLessons([]);
      return [];
    }
  };

  const fetchMaterials = async (authToken) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/materials/`, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch materials');
      }

      const allMaterials = await response.json();
      const materialsArray = Array.isArray(allMaterials) ? allMaterials : (allMaterials.results || []);

      const lessonIds = lessons.map((lesson) => lesson.id);
      const courseMaterials = materialsArray.filter((material) =>
        lessonIds.includes(material.lesson)
      );

      setMaterials(courseMaterials);
    } catch (error) {
      console.error('Error fetching materials:', error);
      setMaterials([]);
    }
  };

  const fetchQuestions = async (authToken) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/questions/`, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch questions');
      }

      const allQuestions = await response.json();
      const questionsArray = Array.isArray(allQuestions) ? allQuestions : (allQuestions.results || []);
      const courseQuestions = questionsArray.filter((q) => q.course === parseInt(id));

      setQuestions(courseQuestions);
    } catch (error) {
      console.error('Error fetching questions:', error);
      setQuestions([]);
    }
  };

  const fetchEnrollments = async (authToken) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/enrollments/`, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch enrollments');
      }

      const allEnrollments = await response.json();
      const enrollmentsArray = Array.isArray(allEnrollments) ? allEnrollments : (allEnrollments.results || []);

      setEnrollments(enrollmentsArray);

      // Check if current user is enrolled
      const userEnrollment = enrollmentsArray.find(
        (enrollment) => enrollment.course === parseInt(id)
      );
      setIsEnrolled(!!userEnrollment);
    } catch (error) {
      console.error('Error fetching enrollments:', error);
      setEnrollments([]);
      setIsEnrolled(false);
    }
  };

  const handleEnroll = async () => {
    const authToken = token || localStorage.getItem('token');
  
    if (!authToken) {
      alert('Please log in to enroll in courses');
      return;
    }
  
    const getCoursePrice = () => {
      return course && typeof course.price === 'number' ? course.price : 0;
    };
  
    setEnrolling(true);
  
    try {
      console.log('=== TRYING ENROLLMENT ===');
  
      const userURL = `http://127.0.0.1:8000/api/auth/user/`;
      const userResponse = await fetch(userURL, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });
  
      if (!userResponse.ok) {
        throw new Error('Failed to fetch user info');
      }
  
      const userData = await userResponse.json();
      const userId = userData.id || userData.user_id || userData.pk;
  
      if (!userId) {
        throw new Error('User ID not found in user response');
      }
  
      const payloadWithUser = {
        user: parseInt(userId),
        course: parseInt(id),
        price: getCoursePrice(),
      };
  
      const enrollURL = `http://127.0.0.1:8000/api/enrollments/`;
  
      const response = await fetch(enrollURL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payloadWithUser),
      });
  
      const responseText = await response.text();
      console.log('POST with user ID - Status:', response.status, 'Response:', responseText);
  
      if (response.ok) {
        setIsEnrolled(true);
        alert('Successfully enrolled in the course!');
        await fetchEnrollments(authToken);
      } else {
        let errorMessage = 'Enrollment failed. Please try again later.';
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.message || errorData.detail || errorData.error || errorMessage;
        } catch {
          errorMessage = responseText;
        }
        alert(`Enrollment failed: ${errorMessage}`);
      }
    } catch (error) {
      console.error('Enrollment error:', error);
      alert('Network or server error. Please try again.');
    } finally {
      setEnrolling(false);
    }
  };
  

  const getLessonMaterials = (lessonId) => {
    return materials.filter((material) => material.lesson === lessonId);
  };

  const calculateProgress = () => {
    // This would need to be implemented based on your progress tracking logic
    return 0; // Placeholder
  };

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading course details...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            <h2 className="text-xl font-bold mb-2">Error Loading Course</h2>
            <p>{error}</p>
          </div>
          <button
            onClick={() => navigate('/courses')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Courses
          </button>
          <button
            onClick={() => window.location.reload()}
            className="ml-4 bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // Show course not found
  if (!course) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Course not found</h2>
          <p className="text-gray-600 mb-6">The course you're looking for doesn't exist or has been removed.</p>
          <button
            onClick={() => navigate('/courses')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Courses
          </button>
        </div>
      </div>
    );
  }

  const progressPercent = calculateProgress();

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Card */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex justify-between items-start mb-6">
            <button
              onClick={() => navigate('/courses')}
              className="text-blue-600 hover:text-blue-800 mb-4 flex items-center transition-colors"
            >
              ← Back to Courses
            </button>
            {!isEnrolled && (
              <button
                onClick={handleEnroll}
                disabled={enrolling}
                className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {enrolling ? 'Enrolling...' : 'Enroll Now'}
              </button>
            )}
          </div>

          <h1 className="text-3xl font-bold text-gray-900 mb-4">{course.title}</h1>
          <p className="text-gray-600 text-lg mb-4">{course.description}</p>

          {isEnrolled && (
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
              ✓ You are enrolled in this course
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {/* Lessons Section */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Course Lessons</h2>
              {lessons.length > 0 ? (
                <div className="space-y-4">
                  {lessons.map((lesson, index) => (
                    <div key={lesson.id} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold text-gray-900 mb-2">
                            {index + 1}. {lesson.title}
                          </h3>
                          {lesson.description && (
                            <p className="text-gray-600 text-sm mb-3">{lesson.description}</p>
                          )}

                          {/* Materials */}
                          {getLessonMaterials(lesson.id).length > 0 && (
                            <div className="mt-3">
                              <h4 className="text-sm font-medium text-gray-700 mb-2">Materials:</h4>
                              <ul className="space-y-1">
                                {getLessonMaterials(lesson.id).map((material) => (
                                  <li key={material.id}>
                                    <a
                                      href={material.file_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-600 hover:text-blue-800 text-sm flex items-center transition-colors"
                                    >
                                      <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                      </svg>
                                      {material.title}
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Progress Checkbox for Enrolled Users */}
                          {isEnrolled && (
                            <div className="mt-4">
                              <label className="flex items-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-300 focus:ring focus:ring-blue-200 focus:ring-opacity-50"
                                />
                                <span className="ml-2 text-sm text-gray-600">Mark as completed</span>
                              </label>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C20.832 18.477 19.246 18 17.5 18c-1.746 0-3.332.477-4.5 1.253z" />
                  </svg>
                  <p className="text-gray-500">No lessons available for this course yet.</p>
                </div>
              )}
            </div>

            {/* Q&A Section */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Course Q&A</h2>
              {questions.length > 0 ? (
                <div className="space-y-6">
                  {questions.map((qa) => (
                    <div key={qa.id} className="border-b border-gray-200 pb-4 last:border-b-0">
                      <h3 className="text-lg font-medium text-gray-900 mb-2">
                        Q: {qa.question_text}
                      </h3>
                      <p className="text-gray-600">A: {qa.answer_text}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-gray-500">No Q&A available for this course yet.</p>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md p-6 sticky top-8">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Course Info</h3>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-700">Total Lessons:</span>
                  <span className="text-sm text-gray-600">{lessons.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-700">Category:</span>
                  <span className="text-sm text-gray-600">
                    {course.category_details?.title || course.category_details?.name || 'General'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm font-medium text-gray-700">Materials:</span>
                  <span className="text-sm text-gray-600">{materials.length}</span>
                </div>

                {isEnrolled && (
                  <div className="pt-4 border-t border-gray-200">
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-medium text-gray-700">Progress:</span>
                      <span className="text-sm text-gray-600">{progressPercent}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      ></div>
                    </div>
                    <span className="text-xs text-gray-500 mt-1 block">
                      {progressPercent}% completed
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseDetailsPage;