from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny, BasePermission
from rest_framework.response import Response
from rest_framework import status
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken

from django.db.models import Count
from django.utils import timezone

from .models import FitnessClass, Booking, Trainer, Profile, MusicVote
from .serializers import (
    FitnessClassSerializer,
    BookingSerializer,
    TrainerSerializer,
    RegisterSerializer,
    ProfileSerializer,
    CustomTokenObtainPairSerializer,
)

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout(request):
    refresh_token = request.data.get('refresh')
    if not refresh_token:
        return Response({'error': 'refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        token = RefreshToken(refresh_token)
        token.blacklist()
    except Exception:
        return Response({'error': 'Invalid refresh token.'}, status=status.HTTP_400_BAD_REQUEST)
    return Response({'message': 'Logged out successfully.'}, status=status.HTTP_200_OK)

@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    serializer = RegisterSerializer(data=request.data)
    if serializer.is_valid():
        serializer.save()
        return Response({'message': 'User created successfully.'}, status=status.HTTP_201_CREATED)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET'])
@permission_classes([AllowAny])
def public_classes(request):
    classes = FitnessClass.objects.select_related('trainer').all()
    serializer = FitnessClassSerializer(classes, many=True)
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([AllowAny])
def trainers_list(request):
    trainers = Trainer.objects.all()
    serializer = TrainerSerializer(trainers, many=True)
    return Response(serializer.data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def book_class(request):
    fitness_class_id = request.data.get('fitness_class')
    if not fitness_class_id:
        return Response({'error': 'fitness_class is required.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        fitness_class = FitnessClass.objects.get(id=fitness_class_id)
    except FitnessClass.DoesNotExist:
        return Response({'error': 'Class not found.'}, status=status.HTTP_404_NOT_FOUND)
    if fitness_class.datetime <= timezone.now():
        return Response(
            {'error': 'Booking is closed: the class has already started.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if Booking.objects.filter(user=request.user, fitness_class=fitness_class, status='booked').exists():
        return Response({'error': 'Already booked.'}, status=status.HTTP_409_CONFLICT)

    active_bookings = Booking.objects.filter(fitness_class=fitness_class, status='booked').count()
    if active_bookings >= fitness_class.capacity:
        return Response({'error': 'No slots available.'}, status=status.HTTP_409_CONFLICT)

    booking = Booking.objects.create(user=request.user, fitness_class=fitness_class)
    return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_bookings(request):
    bookings = Booking.objects.filter(user=request.user).select_related('fitness_class')
    serializer = BookingSerializer(bookings, many=True)
    return Response(serializer.data)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAuthenticated])
def get_profile(request):
    user = request.user
    Profile.objects.get_or_create(user=user)

    if request.method == 'PATCH':
        serializer = ProfileSerializer(data=request.data, partial=True, context={'user': user})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        serializer.update_user(user)

    data = ProfileSerializer.from_user(user)
    data['bookings_total'] = Booking.objects.filter(user=user).count()
    data['bookings_active'] = Booking.objects.filter(user=user, status='booked').count()
    data['bookings_cancelled'] = Booking.objects.filter(user=user, status='cancelled').count()
    return Response(data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def cancel_booking(request, booking_id):
    try:
        booking = Booking.objects.get(id=booking_id, user=request.user)
    except Booking.DoesNotExist:
        return Response({'error': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

    if booking.status == 'cancelled':
        return Response({'error': 'Already cancelled.'}, status=status.HTTP_400_BAD_REQUEST)

    booking.status = 'cancelled'
    booking.save()
    # a person who left the class should not influence its music
    MusicVote.objects.filter(user=request.user, fitness_class=booking.fitness_class).delete()
    return Response({'message': 'Booking cancelled.'})

class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        try:
            return request.user.profile.role == 'admin'
        except Profile.DoesNotExist:
            return False

class AdminClassesView(APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]

    def get(self, request):
        classes = FitnessClass.objects.select_related('trainer').all()
        serializer = FitnessClassSerializer(classes, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = FitnessClassSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AdminClassDetailView(APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]

    def get_object(self, pk):
        try:
            return FitnessClass.objects.get(pk=pk)
        except FitnessClass.DoesNotExist:
            return None

    def put(self, request, pk):
        obj = self.get_object(pk)
        if not obj:
            return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        serializer = FitnessClassSerializer(obj, data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        obj = self.get_object(pk)
        if not obj:
            return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        obj.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def _music_summary(fitness_class, user):
    """Vote counts per genre (only people who still have an active booking count)."""
    active_user_ids = Booking.objects.filter(
        fitness_class=fitness_class, status='booked'
    ).values_list('user_id', flat=True)
    votes = MusicVote.objects.filter(fitness_class=fitness_class, user_id__in=active_user_ids)
    counts = {row['genre']: row['n'] for row in votes.values('genre').annotate(n=Count('id'))}
    options = [
        {'genre': value, 'label': label, 'votes': counts.get(value, 0)}
        for value, label in MusicVote.GENRE_CHOICES
    ]
    my_vote = MusicVote.objects.filter(fitness_class=fitness_class, user=user).values_list('genre', flat=True).first()
    top = max(options, key=lambda o: o['votes'])
    return {
        'options': options,
        'my_vote': my_vote,
        'total_votes': sum(counts.values()),
        'leading': top['genre'] if top['votes'] > 0 else None,
        'voting_open': fitness_class.datetime > timezone.now(),
    }


@api_view(['GET', 'POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def class_music(request, class_id):
    try:
        fitness_class = FitnessClass.objects.get(id=class_id)
    except FitnessClass.DoesNotExist:
        return Response({'error': 'Class not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        return Response(_music_summary(fitness_class, request.user))

    # voting (POST) and removing a vote (DELETE) have the same rules
    if fitness_class.datetime <= timezone.now():
        return Response({'error': 'Voting is closed: the class has already started.'},
                        status=status.HTTP_400_BAD_REQUEST)

    is_booked = Booking.objects.filter(
        user=request.user, fitness_class=fitness_class, status='booked'
    ).exists()
    if not is_booked:
        return Response({'error': 'Only people signed up for this class can vote.'},
                        status=status.HTTP_403_FORBIDDEN)

    if request.method == 'DELETE':
        MusicVote.objects.filter(user=request.user, fitness_class=fitness_class).delete()
        return Response(_music_summary(fitness_class, request.user))

    genre = request.data.get('genre')
    if genre not in dict(MusicVote.GENRE_CHOICES):
        return Response({'error': 'Unknown music style.'}, status=status.HTTP_400_BAD_REQUEST)

    MusicVote.objects.update_or_create(
        user=request.user, fitness_class=fitness_class, defaults={'genre': genre}
    )
    return Response(_music_summary(fitness_class, request.user))
