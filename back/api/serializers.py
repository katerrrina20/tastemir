from datetime import date
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth.models import User
from .models import Trainer, FitnessClass, Booking, Profile

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        try:
            token['role'] = user.profile.role
        except Profile.DoesNotExist:
            token['role'] = 'user'
        return token

class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=True)
    password = serializers.CharField(write_only=True, min_length=6)
    first_name = serializers.CharField(max_length=150, required=True)
    last_name = serializers.CharField(max_length=150, required=True)
    phone = serializers.CharField(max_length=30, required=True)
    gender = serializers.ChoiceField(choices=[c[0] for c in Profile.GENDER_CHOICES], required=True)
    birth_date = serializers.DateField(required=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    fitness_level = serializers.ChoiceField(choices=[c[0] for c in Profile.LEVEL_CHOICES], required=False, allow_blank=True)
    goal = serializers.ChoiceField(choices=[c[0] for c in Profile.GOAL_CHOICES], required=False, allow_blank=True)

    def validate_birth_date(self, value):
        return validate_birth_date(value)

    def validate_phone(self, value):
        import re
        if not re.fullmatch(r'\+?[0-9\s()\-]{7,20}', value or ''):
            raise serializers.ValidationError('Enter a valid phone number.')
        return value

    def validate_email(self, value):
        if value and User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('Email already in use.')
        return value

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError('Username already taken.')
        return value

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
        )
        profile = user.profile
        profile.role = 'user'
        for field in ('phone', 'gender', 'birth_date', 'city', 'fitness_level', 'goal'):
            if field in validated_data:
                setattr(profile, field, validated_data[field])
        profile.save()
        return user


def validate_birth_date(value):
    if value is None:
        return value
    today = date.today()
    if value > today:
        raise serializers.ValidationError('Birth date cannot be in the future.')
    if today.year - value.year > 100:
        raise serializers.ValidationError('Please enter a realistic birth date.')
    return value


class ProfileSerializer(serializers.Serializer):
    username = serializers.CharField(read_only=True)
    role = serializers.CharField(read_only=True)
    age = serializers.IntegerField(read_only=True, allow_null=True)
    date_joined = serializers.DateTimeField(read_only=True)
    monthly_sessions = serializers.IntegerField(read_only=True)
    sessions_used = serializers.IntegerField(read_only=True)
    sessions_remaining = serializers.IntegerField(read_only=True)
    membership_month = serializers.CharField(read_only=True)
    wallet_balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    membership_plan_name = serializers.CharField(read_only=True)
    membership_price = serializers.IntegerField(read_only=True)
    membership_purchased_at = serializers.DateTimeField(read_only=True, allow_null=True)

    email = serializers.EmailField(required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    gender = serializers.ChoiceField(choices=[c[0] for c in Profile.GENDER_CHOICES], required=False)
    birth_date = serializers.DateField(required=False, allow_null=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    fitness_level = serializers.ChoiceField(choices=[c[0] for c in Profile.LEVEL_CHOICES], required=False, allow_blank=True)
    goal = serializers.ChoiceField(choices=[c[0] for c in Profile.GOAL_CHOICES], required=False, allow_blank=True)

    def validate_birth_date(self, value):
        return validate_birth_date(value)

    def validate_email(self, value):
        user = self.context['user']
        if value and User.objects.filter(email__iexact=value).exclude(pk=user.pk).exists():
            raise serializers.ValidationError('Email already in use.')
        return value

    @staticmethod
    def from_user(user):
        profile = user.profile
        return {
            'username': user.username,
            'role': profile.role,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'phone': profile.phone,
            'gender': profile.gender,
            'birth_date': profile.birth_date,
            'age': profile.age,
            'city': profile.city,
            'fitness_level': profile.fitness_level,
            'goal': profile.goal,
            'date_joined': user.date_joined,
        }

    def update_user(self, user):
        data = self.validated_data
        for field in ('email', 'first_name', 'last_name'):
            if field in data:
                setattr(user, field, data[field])
        user.save()
        profile = user.profile
        for field in ('phone', 'gender', 'birth_date', 'city', 'fitness_level', 'goal'):
            if field in data:
                setattr(profile, field, data[field])
        profile.save()
        return user

class TrainerSerializer(serializers.ModelSerializer):
    # поле user (привязанный аккаунт) наружу не отдаём
    class Meta:
        model = Trainer
        fields = ['id', 'name', 'specialization', 'experience', 'bio', 'description']


class TrainerCardUpdateSerializer(serializers.ModelSerializer):
    """Что тренер может менять в своей карточке сам (имя меняет только администратор)."""
    class Meta:
        model = Trainer
        fields = ['specialization', 'experience', 'bio', 'description']
        extra_kwargs = {'specialization': {'required': False}}


class AttendeeSerializer(serializers.ModelSerializer):
    """Клиент, записавшийся на занятие, — для кабинета тренера."""
    booking_id = serializers.IntegerField(source='id', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    first_name = serializers.CharField(source='user.first_name', read_only=True)
    last_name = serializers.CharField(source='user.last_name', read_only=True)
    phone = serializers.CharField(source='user.profile.phone', read_only=True)
    fitness_level = serializers.CharField(source='user.profile.fitness_level', read_only=True)
    goal = serializers.CharField(source='user.profile.goal', read_only=True)

    class Meta:
        model = Booking
        fields = ['booking_id', 'username', 'first_name', 'last_name', 'phone',
                  'fitness_level', 'goal', 'attended', 'created_at']

class FitnessClassSerializer(serializers.ModelSerializer):
    trainer_name = serializers.CharField(source='trainer.name', read_only=True)
    booked_count = serializers.SerializerMethodField()

    def get_booked_count(self, obj):
        return obj.bookings.filter(status='booked').count()

    class Meta:
        model = FitnessClass
        fields = ['id', 'title', 'description', 'datetime', 'capacity',
                  'direction', 'hall', 'city', 'level', 'duration', 'trainer', 'trainer_name', 'booked_count']

class BookingSerializer(serializers.ModelSerializer):
    class_title = serializers.CharField(source='fitness_class.title', read_only=True)
    class_direction = serializers.CharField(source='fitness_class.direction', read_only=True)
    class_datetime = serializers.DateTimeField(source='fitness_class.datetime', read_only=True)
    class_hall = serializers.CharField(source='fitness_class.hall', read_only=True)
    class_trainer = serializers.CharField(source='fitness_class.trainer.name', read_only=True)
    class_description = serializers.CharField(source='fitness_class.description', read_only=True)

    class Meta:
        model = Booking
        fields = ['id', 'fitness_class', 'status', 'attended', 'created_at',
                  'class_title', 'class_direction', 'class_datetime', 'class_hall', 'class_trainer', 'class_description']
        read_only_fields = ['id', 'status', 'attended', 'created_at']