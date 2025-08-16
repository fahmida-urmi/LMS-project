from rest_framework.response import Response
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from .models import Category, Course, Lesson, Material, Enrollment, QuestionAnswer
from .serializers import (
    CategorySerializer,
    CourseSerializer,
    LessonSerializer,
    MaterialSerializer,
    EnrollmentSerializer,
    QuestionAnswerSerializer,
)
from drf_yasg.utils import swagger_auto_schema


class MyPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "limit"
    max_page_size = 100


@swagger_auto_schema(method="post", request_body=CategorySerializer)
@api_view(["GET", "POST"])
def category_list_create(request):
    if request.method == "GET":
        # Allow public access to categories for filtering purposes
        categories = Category.objects.all()
        
        # Check if pagination is requested
        if request.GET.get('paginate', '').lower() == 'true':
            paginator = MyPagination()
            result_page = paginator.paginate_queryset(categories, request)
            serializer = CategorySerializer(result_page, many=True)
            return paginator.get_paginated_response(serializer.data)
        else:
            # Return all categories without pagination for dropdown/filter usage
            serializer = CategorySerializer(categories, many=True)
            return Response(serializer.data)

    elif request.method == "POST":
        # Enforce authentication and admin role only on POST
        if not request.user or not request.user.is_authenticated:
            return Response({"detail": "Authentication credentials were not provided."}, status=401)
        if request.user.role != "admin":
            return Response({"detail": "Only admin can create categories."}, status=403)

        serializer = CategorySerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@swagger_auto_schema(method="post", request_body=CourseSerializer)
@api_view(["GET", "POST"])
def course_list_create(request):
    if request.method == "GET":
        courses = Course.objects.all().select_related('category')
        
        # Check if pagination is requested
        if request.GET.get('paginate', '').lower() == 'true':
            paginator = MyPagination()
            result_page = paginator.paginate_queryset(courses, request)
            serializer = CourseSerializer(result_page, many=True)
            return paginator.get_paginated_response(serializer.data)
        else:
            # Return all courses without pagination
            serializer = CourseSerializer(courses, many=True)
            return Response(serializer.data)

    elif request.method == "POST":
        if not request.user or not request.user.is_authenticated:
            return Response({"detail": "Authentication credentials were not provided."}, status=401)
        if request.user.role != "teacher":
            return Response({"detail": "Only teachers can create courses."}, status=403)

        serializer = CourseSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(teacher=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@swagger_auto_schema(method="put", request_body=CourseSerializer)
@api_view(["GET", "PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def course_detail(request, pk):
    try:
        course = Course.objects.get(pk=pk)
    except Course.DoesNotExist:
        return Response({"detail": "Course not found"}, status=404)

    if request.method == "GET":
        if request.user.role == "admin" or request.user == course.teacher:
            serializer = CourseSerializer(course)
            return Response(serializer.data)
        return Response({"detail": "Permission denied"}, status=403)

    elif request.method == "PUT":
        if request.user.role != "teacher" or request.user != course.teacher:
            return Response(
                {"detail": "Only the course owner (teacher) can update this course."},
                status=403,
            )

        serializer = CourseSerializer(course, data=request.data)
        if serializer.is_valid():
            serializer.save(teacher=request.user)
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    elif request.method == "DELETE":
        if request.user.role != "teacher" or request.user != course.teacher:
            return Response(
                {"detail": "Only the course owner (teacher) can delete this course."},
                status=403,
            )
        course.delete()
        return Response({"detail": "Course deleted"}, status=status.HTTP_204_NO_CONTENT)


@swagger_auto_schema(method="post", request_body=LessonSerializer)
@api_view(["GET", "POST"])
def lesson_list_create(request):
    if request.method == "GET":
        lessons = Lesson.objects.all()
        paginator = MyPagination()
        result_page = paginator.paginate_queryset(lessons, request)
        serializer = LessonSerializer(result_page, many=True)
        return paginator.get_paginated_response(serializer.data)
    elif request.method == "POST":
        serializer = LessonSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@swagger_auto_schema(method="post", request_body=MaterialSerializer)
@api_view(["GET", "POST"])
def material_list_create(request):
    if request.method == "GET":
        materials = Material.objects.all()
        paginator = MyPagination()
        result_page = paginator.paginate_queryset(materials, request)
        serializer = MaterialSerializer(result_page, many=True)
        return paginator.get_paginated_response(serializer.data)
    elif request.method == "POST":
        serializer = MaterialSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@swagger_auto_schema(method="post", request_body=EnrollmentSerializer)
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def enrollment_list_create(request):
    if request.method == "GET":
        if request.user.role == "student":
            enrollments = Enrollment.objects.filter(user=request.user, is_active=True)
        elif request.user.role == "teacher":
            enrollments = Enrollment.objects.filter(course__instructor=request.user, is_active=True)
        elif request.user.role == "admin":
            enrollments = Enrollment.objects.all()
        else:
            return Response({"detail": "Unauthorized role"}, status=403)

        paginator = MyPagination()
        result_page = paginator.paginate_queryset(enrollments, request)
        serializer = EnrollmentSerializer(result_page, many=True)
        return paginator.get_paginated_response(serializer.data)

    elif request.method == "POST":
        data = request.data.copy()
        # Ensure the user is set to the logged-in user for security
        data['user'] = request.user.id

        serializer = EnrollmentSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=201)
        else:
            return Response(serializer.errors, status=400)


@swagger_auto_schema(method="post", request_body=QuestionAnswerSerializer)
@api_view(["GET", "POST"])
def question_list_create(request):
    if request.method == "GET":
        questions = QuestionAnswer.objects.all()
        paginator = MyPagination()
        result_page = paginator.paginate_queryset(questions, request)
        serializer = QuestionAnswerSerializer(result_page, many=True)
        return paginator.get_paginated_response(serializer.data)
    elif request.method == "POST":
        serializer = QuestionAnswerSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)