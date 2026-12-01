from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    path('auth/login/', views.CustomTokenObtainPairView.as_view(), name='login'),
    path('auth/register/', views.register, name='register'),
    path('auth/logout/', views.logout, name='logout'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),

    path('profile/', views.get_profile, name='profile'),
    path('membership/plans/', views.membership_plans, name='membership-plans'),
    path('wallet/top-up/', views.top_up_wallet, name='wallet-top-up'),
    path('membership/purchase/', views.purchase_membership, name='membership-purchase'),

    path('classes/', views.public_classes, name='public-classes'),
    path('classes/locations/', views.class_locations, name='class-locations'),
    path('trainers/', views.trainers_list, name='trainers-list'),

    path('classes/<int:class_id>/music/', views.class_music, name='class-music'),
    path('classes/<int:class_id>/music/dj/', views.music_dj_pick, name='class-music-dj'),
    path('classes/<int:class_id>/music/tracks/', views.music_add_track, name='class-music-tracks'),
    path('classes/<int:class_id>/music/tracks/<int:track_id>/', views.music_remove_track, name='class-music-track'),
    path('classes/<int:class_id>/music/tracks/<int:track_id>/like/', views.music_like_track, name='class-music-track-like'),

    path('book/', views.book_class, name='book-class'),
    path('my-bookings/', views.my_bookings, name='my-bookings'),
    path('cancel/<int:booking_id>/', views.cancel_booking, name='cancel-booking'),

    path('admin/classes/', views.AdminClassesView.as_view(), name='admin-classes'),

    # кабинет тренера
    path('trainer/me/', views.TrainerMeView.as_view(), name='trainer-me'),
    path('trainer/classes/', views.trainer_classes, name='trainer-classes'),
    path('trainer/classes/<int:class_id>/', views.trainer_class_detail, name='trainer-class-detail'),
    path('trainer/bookings/<int:booking_id>/attendance/', views.mark_attendance, name='trainer-attendance'),
    path('trainer/classes/<int:class_id>/music/', views.trainer_music_pick, name='trainer-music'),
    path('admin/classes/<int:pk>/', views.AdminClassDetailView.as_view(), name='admin-class-detail'),
]