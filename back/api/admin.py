from django.contrib import admin
from .models import MusicVote, Profile, Trainer, FitnessClass, Booking


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'role', 'phone', 'gender', 'birth_date')
    list_filter = ('role', 'gender')
    search_fields = ('user__username',)

@admin.register(Trainer)
class TrainerAdmin(admin.ModelAdmin):
    list_display = ('name', 'specialization', 'experience')
    search_fields = ('name', 'specialization')

@admin.register(FitnessClass)
class FitnessClassAdmin(admin.ModelAdmin):
    list_display = ('title', 'direction', 'level', 'trainer', 'datetime', 'duration', 'capacity')
    list_filter = ('direction', 'level', 'trainer')
    search_fields = ('title',)
    ordering = ('-datetime',)

@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ('user', 'fitness_class', 'status', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('user__username', 'fitness_class__title')
    ordering = ('-created_at',)


@admin.register(MusicVote)
class MusicVoteAdmin(admin.ModelAdmin):
    list_display = ('fitness_class', 'user', 'genre', 'created_at')
    list_filter = ('genre', 'fitness_class')
