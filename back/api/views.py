from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny, BasePermission
from rest_framework.response import Response
from rest_framework import status
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken

from django.db import IntegrityError, transaction
from django.db.models import Count
from django.utils import timezone
from datetime import datetime
from decimal import Decimal, InvalidOperation

from .models import FitnessClass, Booking, Trainer, Profile, MusicVote, TrackSuggestion
from .serializers import (
    FitnessClassSerializer,
    BookingSerializer,
    TrainerSerializer,
    TrainerCardUpdateSerializer,
    AttendeeSerializer,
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
    """Расписание. Можно отфильтровать на сервере: /api/classes/?city=Almaty&hall=Hall%20A"""
    classes = FitnessClass.objects.select_related('trainer').all()

    city = request.query_params.get('city', '').strip()
    if city:
        if city not in dict(FitnessClass.CITY_CHOICES):
            return Response({'error': 'Unknown city.'}, status=status.HTTP_400_BAD_REQUEST)
        classes = classes.filter(city=city)

    hall = request.query_params.get('hall', '').strip()
    if hall:
        classes = classes.filter(hall__iexact=hall)

    serializer = FitnessClassSerializer(classes, many=True)
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([AllowAny])
def class_locations(request):
    """Города и залы для фильтров: [{"city": "Almaty", "halls": ["Hall A", ...]}, ...]"""
    halls_by_city = {}
    for city, hall in FitnessClass.objects.values_list('city', 'hall').distinct():
        if hall:
            halls_by_city.setdefault(city, set()).add(hall)
    return Response([
        {'city': city, 'halls': sorted(halls_by_city.get(city, []))}
        for city, _ in FitnessClass.CITY_CHOICES
    ])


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
    except (FitnessClass.DoesNotExist, ValueError, TypeError):
        return Response({'error': 'Class not found.'}, status=status.HTTP_404_NOT_FOUND)

    if fitness_class.datetime <= timezone.now():
        return Response({'error': 'This class has already started.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        # Lock the member profile so simultaneous booking requests cannot overspend
        # the purchased membership. Cancelling a future booking restores one session.
        with transaction.atomic():
            profile, _ = Profile.objects.get_or_create(user=request.user)
            Profile.objects.select_for_update().get(pk=profile.pk)
            FitnessClass.objects.select_for_update().get(id=fitness_class.id)

            if Booking.objects.filter(user=request.user, fitness_class=fitness_class, status='booked').exists():
                return Response({'error': 'Already booked.'}, status=status.HTTP_409_CONFLICT)

            active_bookings = Booking.objects.filter(fitness_class=fitness_class, status='booked').count()
            if active_bookings >= fitness_class.capacity:
                return Response({'error': 'No slots available.'}, status=status.HTTP_409_CONFLICT)

            if profile.sessions_remaining <= 0:
                return Response({
                    'error': 'You need an active membership with available sessions.',
                    'sessions_remaining': 0,
                }, status=status.HTTP_409_CONFLICT)

            booking = Booking.objects.create(user=request.user, fitness_class=fitness_class)
            profile.sessions_remaining -= 1
            profile.save(update_fields=['sessions_remaining'])
    except IntegrityError:
        return Response({'error': 'Already booked.'}, status=status.HTTP_409_CONFLICT)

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
    data['bookings_attended'] = Booking.objects.filter(user=user, status='booked', attended=True).count()

    profile = user.profile
    data['monthly_sessions'] = profile.monthly_sessions
    data['sessions_used'] = max(0, profile.monthly_sessions - profile.sessions_remaining)
    data['sessions_remaining'] = profile.sessions_remaining
    data['membership_month'] = timezone.localtime(timezone.now()).strftime('%Y-%m')
    data['wallet_balance'] = str(profile.wallet_balance)
    data['membership_plan_name'] = profile.membership_plan_name
    data['membership_price'] = profile.membership_price
    data['membership_purchased_at'] = profile.membership_purchased_at
    return Response(data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def cancel_booking(request, booking_id):
    with transaction.atomic():
        try:
            booking = (Booking.objects.select_for_update()
                       .select_related('fitness_class')
                       .get(id=booking_id, user=request.user))
        except Booking.DoesNotExist:
            return Response({'error': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

        # Pressing the button twice (or from two tabs) must not produce an error.
        if booking.status == 'cancelled':
            return Response({'message': 'Booking already cancelled.', 'already_cancelled': True})

        if booking.fitness_class.datetime <= timezone.now():
            return Response({'error': 'The class has already started, it can no longer be cancelled.'},
                            status=status.HTTP_400_BAD_REQUEST)

        booking.status = 'cancelled'
        booking.save(update_fields=['status'])
        profile, _ = Profile.objects.get_or_create(user=request.user)
        profile.sessions_remaining += 1
        profile.save(update_fields=['sessions_remaining'])
        # a person who left the class should not influence its music
        MusicVote.objects.filter(user=request.user, fitness_class=booking.fitness_class).delete()

    return Response({'message': 'Booking cancelled.'})

# ---------------------------------------------------------------------------
# Абонементы и баланс клиента (демонстрационная оплата без реального списания)
# ---------------------------------------------------------------------------
MEMBERSHIP_PLANS = [
    {'id': 'basic_8', 'name': 'Basic', 'sessions': 8, 'price': 25000},
    {'id': 'standard_12', 'name': 'Standard', 'sessions': 12, 'price': 35000},
    {'id': 'plus_16', 'name': 'Plus', 'sessions': 16, 'price': 45000},
    {'id': 'premium_20', 'name': 'Premium', 'sessions': 20, 'price': 55000},
]


@api_view(['GET'])
@permission_classes([AllowAny])
def membership_plans(request):
    return Response(MEMBERSHIP_PLANS)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def top_up_wallet(request):
    try:
        amount = Decimal(str(request.data.get('amount', '0')))
    except (InvalidOperation, TypeError):
        return Response({'error': 'Invalid amount.'}, status=status.HTTP_400_BAD_REQUEST)
    if amount <= 0 or amount > Decimal('1000000') or amount.quantize(Decimal('1')) != amount:
        return Response({'error': 'Enter a valid amount in tenge.'}, status=status.HTTP_400_BAD_REQUEST)
    with transaction.atomic():
        profile, _ = Profile.objects.get_or_create(user=request.user)
        profile = Profile.objects.select_for_update().get(pk=profile.pk)
        profile.wallet_balance += amount
        profile.save(update_fields=['wallet_balance'])
    return Response({'wallet_balance': str(profile.wallet_balance), 'message': 'Balance topped up.'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def purchase_membership(request):
    plan = next((p for p in MEMBERSHIP_PLANS if p['id'] == request.data.get('plan_id')), None)
    if not plan:
        return Response({'error': 'Membership plan not found.'}, status=status.HTTP_404_NOT_FOUND)
    with transaction.atomic():
        profile, _ = Profile.objects.get_or_create(user=request.user)
        profile = Profile.objects.select_for_update().get(pk=profile.pk)
        price = Decimal(plan['price'])
        if profile.wallet_balance < price:
            return Response({'error': 'Insufficient balance. Please top up your account.'}, status=status.HTTP_400_BAD_REQUEST)
        upcoming_bookings = Booking.objects.filter(
            user=request.user, status='booked', fitness_class__datetime__gt=timezone.now()
        ).count()
        if upcoming_bookings > plan['sessions']:
            return Response({'error': 'This tariff has fewer sessions than your already booked classes.'},
                            status=status.HTTP_400_BAD_REQUEST)
        profile.wallet_balance -= price
        profile.monthly_sessions = plan['sessions']
        profile.sessions_remaining = plan['sessions'] - upcoming_bookings
        profile.membership_plan_name = plan['name']
        profile.membership_price = plan['price']
        profile.membership_purchased_at = timezone.now()
        profile.save(update_fields=['wallet_balance', 'monthly_sessions', 'sessions_remaining',
                                    'membership_plan_name', 'membership_price', 'membership_purchased_at'])
    return Response({'message': 'Membership purchased successfully.', 'wallet_balance': str(profile.wallet_balance),
                     'monthly_sessions': profile.monthly_sessions, 'sessions_remaining': profile.sessions_remaining,
                     'membership_plan_name': profile.membership_plan_name})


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


# ============================================================================
#  Музыкальная комната
#  - у каждого клиента есть уровень по числу посещений, от него зависит вес голоса;
#  - самый активный записавшийся клиент становится «DJ занятия» и может выбрать стиль сам;
#  - тренер может порекомендовать стиль (он же решает ничью в голосовании);
#  - клиенты предлагают конкретные треки, остальные ставят ❤.
# ============================================================================

GENRES = dict(MusicVote.GENRE_CHOICES)
MAX_TRACKS_PER_PERSON = 2

# (минимум посещений, ключ уровня, вес голоса)
ATHLETE_LEVELS = [
    (10, 'legend', 3),
    (3, 'athlete', 2),
    (0, 'rookie', 1),
]


def athlete_level(visits):
    for min_visits, key, weight in ATHLETE_LEVELS:
        if visits >= min_visits:
            next_level = next((lvl for lvl in reversed(ATHLETE_LEVELS) if lvl[0] > visits), None)
            return {
                'key': key,
                'visits': visits,
                'weight': weight,
                'next_at': next_level[0] if next_level else None,
            }


def _visits_by_user(user_ids):
    """Сколько раз каждый был на занятиях (по отметкам тренера)."""
    rows = (Booking.objects.filter(user_id__in=user_ids, status='booked', attended=True)
            .values('user_id').annotate(n=Count('id')))
    return {row['user_id']: row['n'] for row in rows}


def _display_name(user):
    full = f'{user.first_name} {user.last_name}'.strip()
    return full or user.username


def _current_dj(fitness_class, visits):
    """DJ — записавшийся клиент с наибольшим числом посещений (минимум 1). При равенстве — кто раньше записался."""
    best = None
    for booking in (fitness_class.bookings.filter(status='booked')
                    .select_related('user').order_by('created_at')):
        n = visits.get(booking.user_id, 0)
        if n >= 1 and (best is None or n > best[1]):
            best = (booking.user, n)
    return best


def _music_summary(fitness_class, user):
    active_bookings = list(fitness_class.bookings.filter(status='booked').select_related('user'))
    active_ids = [b.user_id for b in active_bookings]
    visits = _visits_by_user(active_ids + [user.id])

    # голоса с весом по уровню
    points, voters = {}, {}
    for vote in MusicVote.objects.filter(fitness_class=fitness_class, user_id__in=active_ids):
        weight = athlete_level(visits.get(vote.user_id, 0))['weight']
        points[vote.genre] = points.get(vote.genre, 0) + weight
        voters[vote.genre] = voters.get(vote.genre, 0) + 1

    options = [
        {'genre': value, 'label': label, 'votes': voters.get(value, 0), 'points': points.get(value, 0)}
        for value, label in MusicVote.GENRE_CHOICES
    ]

    # лидер голосования; при ничьей побеждает рекомендация тренера
    leading = None
    best = max((o['points'] for o in options), default=0)
    if best > 0:
        tied = [o['genre'] for o in options if o['points'] == best]
        leading = fitness_class.trainer_genre if fitness_class.trainer_genre in tied else tied[0]

    # DJ занятия
    dj = _current_dj(fitness_class, visits)
    dj_data = None
    dj_genre = ''
    if dj:
        dj_user, dj_visits = dj
        if fitness_class.dj_user_id == dj_user.id and fitness_class.dj_genre in GENRES:
            dj_genre = fitness_class.dj_genre
        dj_data = {
            'name': _display_name(dj_user),
            'visits': dj_visits,
            'level': athlete_level(dj_visits)['key'],
            'is_me': dj_user.id == user.id,
            'genre': dj_genre or None,
        }

    # итог: выбор DJ → голосование → рекомендация тренера
    if dj_genre:
        final = {'genre': dj_genre, 'source': 'dj'}
    elif leading:
        final = {'genre': leading, 'source': 'vote'}
    elif fitness_class.trainer_genre in GENRES:
        final = {'genre': fitness_class.trainer_genre, 'source': 'trainer'}
    else:
        final = {'genre': None, 'source': None}

    # плейлист
    is_booked = user.id in active_ids
    tracks = (fitness_class.tracks.select_related('user')
              .annotate(like_count=Count('likes')).prefetch_related('likes'))
    playlist = sorted([
        {
            'id': t.id,
            'artist': t.artist,
            'title': t.title,
            'likes': t.like_count,
            'liked_by_me': any(u.id == user.id for u in t.likes.all()),
            'mine': t.user_id == user.id,
            'by': _display_name(t.user),
        }
        for t in tracks
    ], key=lambda t: (-t['likes'], t['id']))
    my_tracks = sum(1 for t in playlist if t['mine'])

    voting_open = fitness_class.datetime > timezone.now()
    my_vote = MusicVote.objects.filter(fitness_class=fitness_class, user=user).values_list('genre', flat=True).first()

    return {
        'options': options,
        'my_vote': my_vote,
        'total_votes': sum(voters.values()),
        'total_points': sum(points.values()),
        'leading': leading,
        'voting_open': voting_open,
        'is_booked': is_booked,
        'my_level': athlete_level(visits.get(user.id, 0)),
        'trainer_pick': {
            'genre': fitness_class.trainer_genre or None,
            'note': fitness_class.trainer_note,
        },
        'dj': dj_data,
        'final': final,
        'playlist': playlist,
        'can_suggest': is_booked and voting_open and my_tracks < MAX_TRACKS_PER_PERSON,
        'max_tracks': MAX_TRACKS_PER_PERSON,
    }


def _get_class(class_id):
    try:
        return FitnessClass.objects.select_related('trainer').get(id=class_id)
    except FitnessClass.DoesNotExist:
        return None


def _is_class_trainer(user, fitness_class):
    return fitness_class.trainer.user_id is not None and fitness_class.trainer.user_id == user.id


def _is_admin(user):
    try:
        return user.profile.role == 'admin'
    except Profile.DoesNotExist:
        return False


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



# ============================================================================
#  Кабинет тренера
# ============================================================================

class IsTrainerRole(BasePermission):
    """Пускает только аккаунты с ролью trainer, привязанные к карточке тренера."""
    message = 'This account is not linked to a trainer.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        try:
            return request.user.profile.role == 'trainer' and hasattr(request.user, 'trainer_card')
        except Profile.DoesNotExist:
            return False


def _trainer_class_data(fitness_class, user, with_attendees=False):
    """Занятие глазами тренера: сколько записано, сколько пришло, что за музыка."""
    active = fitness_class.bookings.filter(status='booked').select_related('user', 'user__profile')
    data = FitnessClassSerializer(fitness_class).data
    data['started'] = fitness_class.datetime <= timezone.now()
    data['attended_count'] = sum(1 for b in active if b.attended is True)
    data['marked_count'] = sum(1 for b in active if b.attended is not None)
    data['music'] = _music_summary(fitness_class, user)
    if with_attendees:
        data['attendees'] = AttendeeSerializer(
            active.order_by('user__last_name', 'user__first_name', 'user__username'), many=True
        ).data
    return data


def _trainer_stats(trainer):
    now = timezone.now()
    classes = FitnessClass.objects.filter(trainer=trainer)
    past = classes.filter(datetime__lte=now)
    month_start = timezone.localtime(now).replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    # заполненность прошедших занятий, %
    fills = []
    for c in past:
        if c.capacity:
            fills.append(c.bookings.filter(status='booked').count() / c.capacity)
    avg_fill = round(100 * sum(fills) / len(fills)) if fills else None

    # посещаемость по отмеченным записям, %
    marked = Booking.objects.filter(fitness_class__trainer=trainer, status='booked', attended__isnull=False)
    marked_total = marked.count()
    attendance = round(100 * marked.filter(attended=True).count() / marked_total) if marked_total else None

    top = (classes.values('direction').annotate(n=Count('id')).order_by('-n').first() or {}).get('direction')

    return {
        'classes_total': classes.count(),
        'classes_upcoming': classes.filter(datetime__gt=now).count(),
        'classes_this_month': classes.filter(datetime__gte=month_start).count(),
        'clients_total': Booking.objects.filter(fitness_class__trainer=trainer, status='booked')
                                        .values('user').distinct().count(),
        'avg_fill_percent': avg_fill,
        'attendance_percent': attendance,
        'top_direction': top,
    }


class TrainerMeView(APIView):
    """GET — своя карточка и статистика, PATCH — изменить специализацию, опыт, био."""
    permission_classes = [IsAuthenticated, IsTrainerRole]

    def get(self, request):
        trainer = request.user.trainer_card
        return Response({**TrainerSerializer(trainer).data, 'stats': _trainer_stats(trainer)})

    def patch(self, request):
        trainer = request.user.trainer_card
        serializer = TrainerCardUpdateSerializer(trainer, data=request.data, partial=True)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        serializer.save()
        return Response({**TrainerSerializer(trainer).data, 'stats': _trainer_stats(trainer)})


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsTrainerRole])
def trainer_classes(request):
    """Все занятия тренера (будущие и прошедшие) со счётчиками."""
    classes = (FitnessClass.objects.filter(trainer=request.user.trainer_card)
               .select_related('trainer').order_by('datetime'))
    return Response([_trainer_class_data(c, request.user) for c in classes])


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsTrainerRole])
def trainer_class_detail(request, class_id):
    """Одно занятие тренера со списком записавшихся."""
    try:
        fitness_class = FitnessClass.objects.select_related('trainer').get(
            id=class_id, trainer=request.user.trainer_card
        )
    except FitnessClass.DoesNotExist:
        return Response({'error': 'Class not found.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(_trainer_class_data(fitness_class, request.user, with_attendees=True))


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsTrainerRole])
def mark_attendance(request, booking_id):
    """Отметка посещаемости: {"attended": true | false | null}."""
    try:
        booking = Booking.objects.select_related('fitness_class').get(
            id=booking_id, status='booked', fitness_class__trainer=request.user.trainer_card
        )
    except Booking.DoesNotExist:
        return Response({'error': 'Booking not found.'}, status=status.HTTP_404_NOT_FOUND)

    if booking.fitness_class.datetime > timezone.now():
        return Response({'error': 'Attendance can be marked only after the class has started.'},
                        status=status.HTTP_400_BAD_REQUEST)

    if 'attended' not in request.data:
        return Response({'error': 'attended is required.'}, status=status.HTTP_400_BAD_REQUEST)
    value = request.data.get('attended')
    if value not in (True, False, None):
        return Response({'error': 'attended must be true, false or null.'}, status=status.HTTP_400_BAD_REQUEST)

    booking.attended = value
    booking.save(update_fields=['attended'])
    return Response(AttendeeSerializer(booking).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def music_dj_pick(request, class_id):
    """DJ занятия выбирает стиль: {"genre": "rock"} или {"genre": null}, чтобы отдать решение голосованию."""
    fitness_class = _get_class(class_id)
    if not fitness_class:
        return Response({'error': 'Class not found.'}, status=status.HTTP_404_NOT_FOUND)
    if fitness_class.datetime <= timezone.now():
        return Response({'error': 'Voting is closed: the class has already started.'}, status=status.HTTP_400_BAD_REQUEST)

    active_ids = list(fitness_class.bookings.filter(status='booked').values_list('user_id', flat=True))
    dj = _current_dj(fitness_class, _visits_by_user(active_ids))
    if not dj or dj[0].id != request.user.id:
        return Response({'error': 'Only the DJ of this class can choose the music.'}, status=status.HTTP_403_FORBIDDEN)

    genre = request.data.get('genre')
    if genre is not None and genre not in GENRES:
        return Response({'error': 'Unknown music style.'}, status=status.HTTP_400_BAD_REQUEST)

    fitness_class.dj_user = request.user if genre else None
    fitness_class.dj_genre = genre or ''
    fitness_class.save(update_fields=['dj_user', 'dj_genre'])
    return Response(_music_summary(fitness_class, request.user))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def music_add_track(request, class_id):
    """Предложить трек в плейлист: {"artist": "...", "title": "..."}."""
    fitness_class = _get_class(class_id)
    if not fitness_class:
        return Response({'error': 'Class not found.'}, status=status.HTTP_404_NOT_FOUND)
    if fitness_class.datetime <= timezone.now():
        return Response({'error': 'Voting is closed: the class has already started.'}, status=status.HTTP_400_BAD_REQUEST)
    if not Booking.objects.filter(user=request.user, fitness_class=fitness_class, status='booked').exists():
        return Response({'error': 'Only people signed up for this class can vote.'}, status=status.HTTP_403_FORBIDDEN)

    artist = str(request.data.get('artist', '')).strip()[:100]
    title = str(request.data.get('title', '')).strip()[:100]
    if not artist or not title:
        return Response({'error': 'Enter the artist and the song title.'}, status=status.HTTP_400_BAD_REQUEST)
    if fitness_class.tracks.filter(user=request.user).count() >= MAX_TRACKS_PER_PERSON:
        return Response({'error': 'You can suggest up to 2 tracks for one class.'}, status=status.HTTP_400_BAD_REQUEST)
    if fitness_class.tracks.filter(artist__iexact=artist, title__iexact=title).exists():
        return Response({'error': 'This track is already in the playlist.'}, status=status.HTTP_400_BAD_REQUEST)

    TrackSuggestion.objects.create(fitness_class=fitness_class, user=request.user, artist=artist, title=title)
    return Response(_music_summary(fitness_class, request.user), status=status.HTTP_201_CREATED)


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def music_like_track(request, class_id, track_id):
    """POST — поставить ❤ треку, DELETE — убрать."""
    fitness_class = _get_class(class_id)
    track = TrackSuggestion.objects.filter(id=track_id, fitness_class_id=class_id).first() if fitness_class else None
    if not track:
        return Response({'error': 'Track not found.'}, status=status.HTTP_404_NOT_FOUND)
    if fitness_class.datetime <= timezone.now():
        return Response({'error': 'Voting is closed: the class has already started.'}, status=status.HTTP_400_BAD_REQUEST)
    if not Booking.objects.filter(user=request.user, fitness_class=fitness_class, status='booked').exists():
        return Response({'error': 'Only people signed up for this class can vote.'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'POST':
        track.likes.add(request.user)
    else:
        track.likes.remove(request.user)
    return Response(_music_summary(fitness_class, request.user))


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def music_remove_track(request, class_id, track_id):
    """Убрать трек: может автор, тренер этого занятия или администратор."""
    fitness_class = _get_class(class_id)
    track = TrackSuggestion.objects.filter(id=track_id, fitness_class_id=class_id).first() if fitness_class else None
    if not track:
        return Response({'error': 'Track not found.'}, status=status.HTTP_404_NOT_FOUND)
    if not (track.user_id == request.user.id or _is_class_trainer(request.user, fitness_class) or _is_admin(request.user)):
        return Response({'error': 'You cannot remove this track.'}, status=status.HTTP_403_FORBIDDEN)
    track.delete()
    return Response(_music_summary(fitness_class, request.user))


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsTrainerRole])
def trainer_music_pick(request, class_id):
    """Тренер рекомендует стиль для своего занятия: {"genre": "rock" | null, "note": "..."}."""
    fitness_class = _get_class(class_id)
    if not fitness_class or not _is_class_trainer(request.user, fitness_class):
        return Response({'error': 'Class not found.'}, status=status.HTTP_404_NOT_FOUND)

    genre = request.data.get('genre')
    if genre is not None and genre != '' and genre not in GENRES:
        return Response({'error': 'Unknown music style.'}, status=status.HTTP_400_BAD_REQUEST)

    fitness_class.trainer_genre = genre or ''
    fitness_class.trainer_note = str(request.data.get('note') or '').strip()[:200] if genre else ''
    fitness_class.save(update_fields=['trainer_genre', 'trainer_note'])
    return Response(_music_summary(fitness_class, request.user))
