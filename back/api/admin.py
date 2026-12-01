from django.contrib import admin
from .models import MusicVote, Profile, Trainer, FitnessClass, Booking, TrackSuggestion


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'role', 'phone', 'gender', 'birth_date')
    list_filter = ('role', 'gender')
    search_fields = ('user__username',)

@admin.register(Trainer)
class TrainerAdmin(admin.ModelAdmin):
    # поле «User» — аккаунт, под которым тренер входит на сайт
    list_display = ('name', 'specialization', 'experience', 'user')
    search_fields = ('name', 'specialization', 'user__username')
    autocomplete_fields = ('user',)

@admin.register(FitnessClass)
class FitnessClassAdmin(admin.ModelAdmin):
    list_display = ('title', 'direction', 'level', 'trainer', 'city', 'hall', 'datetime', 'duration', 'capacity')
    list_filter = ('city', 'direction', 'level', 'trainer')
    search_fields = ('title',)
    ordering = ('-datetime',)

@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ('user', 'fitness_class', 'status', 'attended', 'created_at')
    list_filter = ('status', 'attended', 'created_at')
    search_fields = ('user__username', 'fitness_class__title')
    ordering = ('-created_at',)


@admin.register(MusicVote)
class MusicVoteAdmin(admin.ModelAdmin):
    list_display = ('fitness_class', 'user', 'genre', 'created_at')
    list_filter = ('genre', 'fitness_class')


@admin.register(TrackSuggestion)
class TrackSuggestionAdmin(admin.ModelAdmin):
    list_display = ('artist', 'title', 'fitness_class', 'user', 'created_at')
    search_fields = ('artist', 'title', 'user__username')
