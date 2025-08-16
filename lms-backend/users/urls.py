from django.urls import path
from .views import user_list_create, CurrentUserView, student_profile, teacher_profile

urlpatterns = [
    path('users/', user_list_create, name='user-list-create'),
    path('auth/user/', CurrentUserView.as_view(), name='current-user'),
    path('user/profile/student/', student_profile),
    path('user/profile/teacher/', teacher_profile),
]