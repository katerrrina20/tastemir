from datetime import date
from django.db import models
from django.contrib.auth.models import User

class Profile(models.Model):
    ROLE_CHOICES = (
        ('user', 'User'),
        ('admin', 'Admin'),
    )
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='user')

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
    level = models.CharField(max_length=20, choices=LEVEL_CHOICES, default='all')
    duration = models.PositiveIntegerField(default=50)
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

    class Meta:
        unique_together = ('user', 'fitness_class', 'status')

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
