from rest_framework import serializers
from .models import Category, Course, Lesson, Material, Enrollment, QuestionAnswer

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'title']

class CourseSerializer(serializers.ModelSerializer):
    category_details = CategorySerializer(source='category', read_only=True)

    class Meta:
        model = Course
        fields = ['id', 'title', 'description', 'price', 'category', 'category_details', 'banner', 'duration', 'instructor']


class LessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lesson
        fields = '__all__'

class MaterialSerializer(serializers.ModelSerializer):
    class Meta:
        model = Material
        fields = '__all__'

class EnrollmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Enrollment
        # fields = '__all__'
        fields = ['id', 'user', 'course', 'is_active', 'created_at', 'updated_at', 'price', 'progress', 'is_completed', 'total_mark', 'is_certificate_ready']

class QuestionAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuestionAnswer
        fields = '__all__'
