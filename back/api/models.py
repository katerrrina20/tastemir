from datetime import date
from django.db import models
from django.utils import timezone
from django.contrib.auth.models import User

class Profile(models.Model):
    ROLE_CHOICES = (
        ('user', 'User'),
        ('trainer', 'Trainer'),
        ('admin', 'Admin'),
    )
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='user')
    # Monthly class allowance included in a standard membership.
    monthly_sessions = models.PositiveIntegerField(default=0)
    sessions_remaining = models.PositiveIntegerField(default=0)
    wallet_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    membership_plan_name = models.CharField(max_length=80, blank=True, default='')
    membership_price = models.PositiveIntegerField(default=0)
    membership_purchased_at = models.DateTimeField(null=True, blank=True)

    GENDER_CHOICES = (
        ('male', 'Male'),
        ('female', 'Female'),
        ('other', 'Other'),
        ('not_specified', 'Prefer not to say'),
    )
    LEVEL_CHOICES = (
        ('beginner', 'Beginner'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
    )
    GOAL_CHOICES = (
        ('weight_loss', 'Weight loss'),
        ('muscle_gain', 'Muscle gain'),
        ('endurance', 'Endurance'),
        ('flexibility', 'Flexibility'),
        ('general_fitness', 'General fitness'),
    )

    phone = models.CharField(max_length=30, blank=True, default='')
    gender = models.CharField(max_length=20, choices=GENDER_CHOICES, default='not_specified')
    birth_date = models.DateField(null=True, blank=True)
    city = models.CharField(max_length=100, blank=True, default='')
    fitness_level = models.CharField(max_length=20, choices=LEVEL_CHOICES, blank=True, default='')
    goal = models.CharField(max_length=30, choices=GOAL_CHOICES, blank=True, default='')

    @property
    def age(self):
        if not self.birth_date:
            return None
        today = date.today()
        years = today.year - self.birth_date.year
        if (today.month, today.day) < (self.birth_date.month, self.birth_date.day):
            years -= 1
        return years

    def __str__(self):
        return f'{self.user.username} ({self.role})'

class Trainer(models.Model):
    name = models.CharField(max_length=255)
    specialization = models.CharField(max_length=255)
    experience = models.CharField(max_length=100, blank=True)
    bio = models.TextField(blank=True)
    description = models.TextField(blank=True)
    # Аккаунт, под которым тренер входит на сайт. Назначает администратор
    # (в админке Django или командой: python manage.py link_trainer <логин> "<Имя тренера>").
    user = models.OneToOneField(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name='trainer_card'
    )

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        # у привязанного аккаунта автоматически ставится роль trainer
        if self.user_id:
            profile, _ = Profile.objects.get_or_create(user_id=self.user_id)
            if profile.role != 'trainer':
                profile.role = 'trainer'
                profile.save(update_fields=['role'])

    def __str__(self):
        return self.name

class FitnessClass(models.Model):
    DIRECTION_CHOICES = (
        ('Boxing', 'Boxing'),
        ('Yoga', 'Yoga'),
        ('Strength', 'Strength'),
        ('Cycling', 'Cycling'),
        ('Pilates', 'Pilates'),
        ('Dance Fit', 'Dance Fit'),
    )

    LEVEL_CHOICES = (
        ('all', 'All levels'),
        ('beginner', 'Beginner'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
    )

    title = models.CharField(max_length=255)
    description = models.TextField()
    datetime = models.DateTimeField()
    capacity = models.PositiveIntegerField()
    direction = models.CharField(max_length=100, choices=DIRECTION_CHOICES)
    hall = models.CharField(max_length=100, blank=True, default='')
    # город филиала клуба — по нему и по залу можно фильтровать расписание
    CITY_CHOICES = (
        ('Almaty', 'Almaty'),
        ('Astana', 'Astana'),
        ('Shymkent', 'Shymkent'),
    )
    city = models.CharField(max_length=50, choices=CITY_CHOICES, default='Almaty')
    level = models.CharField(max_length=20, choices=LEVEL_CHOICES, default='all')
    duration = models.PositiveIntegerField(default=50)

    # ---- Музыкальная комната ----
    # тренер рекомендует стиль и коротко объясняет почему
    trainer_genre = models.CharField(max_length=20, blank=True, default='')
    trainer_note = models.CharField(max_length=200, blank=True, default='')
    # выбор «DJ занятия» — самого активного записавшегося клиента
    dj_user = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='dj_classes')
    dj_genre = models.CharField(max_length=20, blank=True, default='')
    trainer = models.ForeignKey(Trainer, on_delete=models.CASCADE, related_name='classes')

    class Meta:
        verbose_name_plural = 'Fitness classes'

    def __str__(self):
        return f'{self.title} — {self.direction}'


class BookingManager(models.Manager):
    def active(self):
        return self.get_queryset().filter(status='booked')


class Booking(models.Model):
    objects = BookingManager()

    STATUS_CHOICES = (
        ('booked', 'Booked'),
        ('cancelled', 'Cancelled'),
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='bookings')
    fitness_class = models.ForeignKey(FitnessClass, on_delete=models.CASCADE, related_name='bookings')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='booked')
    created_at = models.DateTimeField(auto_now_add=True)
    # Отмечает тренер после начала занятия: True — пришёл, False — не пришёл, None — не отмечено
    attended = models.BooleanField(null=True, blank=True, default=None)

    class Meta:
        # A person may have only ONE active booking per class, but any number of
        # cancelled ones (book -> cancel -> book -> cancel must not crash).
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'fitness_class'],
                condition=models.Q(status='booked'),
                name='unique_active_booking_per_class',
            ),
        ]

    def __str__(self):
        return f'{self.user.username} → {self.fitness_class.title} ({self.status})'


class MusicVote(models.Model):
    """One person's vote for the music style of a class (one vote per user per class)."""
    GENRE_CHOICES = (
        ('pop', 'Pop'),
        ('rock', 'Rock'),
        ('electronic', 'Electronic'),
        ('hiphop', 'Hip-hop'),
        ('lofi', 'Lo-fi / Chill'),
        ('latin', 'Latin'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='music_votes')
    fitness_class = models.ForeignKey(FitnessClass, on_delete=models.CASCADE, related_name='music_votes')
    genre = models.CharField(max_length=20, choices=GENRE_CHOICES)
    created_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'fitness_class')

    def __str__(self):
        return f'{self.user.username} → {self.fitness_class.title}: {self.genre}'


class TrackSuggestion(models.Model):
    """Конкретный трек, который клиент предлагает в плейлист занятия. Остальные ставят ❤."""
    fitness_class = models.ForeignKey(FitnessClass, on_delete=models.CASCADE, related_name='tracks')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='suggested_tracks')
    artist = models.CharField(max_length=100)
    title = models.CharField(max_length=100)
    likes = models.ManyToManyField(User, blank=True, related_name='liked_tracks')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f'{self.artist} — {self.title} ({self.fitness_class.title})'
