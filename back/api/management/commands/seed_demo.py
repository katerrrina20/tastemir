"""
Загружает демо-данные из seed/demo_data.json (папка seed/ в корне репозитория).

    python manage.py seed_demo           # добавить демо-данные (повторный запуск ничего не дублирует)
    python manage.py seed_demo --reset   # сначала удалить ВСЕ занятия, записи, голоса и треки

Даты в файле относительные: day 0 — сегодня, -1 — вчера, 1 — завтра.
Пароль у всех демо-аккаунтов один — поле demo_password в файле (только для локальной проверки).
"""
import json
from datetime import datetime, timedelta
from pathlib import Path

from django.conf import settings
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from api.models import Booking, FitnessClass, MusicVote, Profile, TrackSuggestion, Trainer

SEED_FILE = Path(settings.BASE_DIR).parent / 'seed' / 'demo_data.json'
PROFILE_FIELDS = ('phone', 'gender', 'city', 'fitness_level', 'goal')


class Command(BaseCommand):
    help = 'Load demo data from seed/demo_data.json'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true',
                            help='delete all classes, bookings, votes and tracks before loading')
        parser.add_argument('--file', default=str(SEED_FILE), help='path to the JSON file')

    @transaction.atomic
    def handle(self, *args, reset=False, file=None, **options):
        path = Path(file)
        if not path.exists():
            raise CommandError(f'Seed file not found: {path}')
        data = json.loads(path.read_text(encoding='utf-8'))

        if reset:
            deleted = FitnessClass.objects.count()
            FitnessClass.objects.all().delete()  # записи, голоса и треки удаляются вместе с занятиями
            self.stdout.write(f'Deleted {deleted} classes.')

        users = self._users(data)
        classes = self._classes(data)
        self._bookings(data, users, classes)
        self._votes(data, users, classes)
        self._tracks(data, users, classes)

        self.stdout.write(self.style.SUCCESS(
            f'Demo data loaded: {len(users)} users, {len(classes)} classes. '
            f'Demo password for all accounts: {data["demo_password"]}'
        ))

    # ------------------------------------------------------------------ users
    def _users(self, data):
        users = {}
        for item in data['users']:
            user, _ = User.objects.get_or_create(username=item['username'])
            user.first_name = item.get('first_name', '')
            user.last_name = item.get('last_name', '')
            user.email = item.get('email', '')
            user.is_staff = user.is_superuser = bool(item.get('superuser'))
            user.set_password(data['demo_password'])
            user.save()

            profile, _ = Profile.objects.get_or_create(user=user)
            profile.role = item.get('role', 'user')
            for field in PROFILE_FIELDS:
                if field in item:
                    setattr(profile, field, item[field])
            membership = item.get('membership')
            if membership:  # абонемент и кошелёк демо-клиента
                profile.membership_plan_name = membership['plan_name']
                profile.monthly_sessions = membership['monthly_sessions']
                profile.sessions_remaining = membership['sessions_remaining']
                profile.membership_price = membership['price']
                profile.wallet_balance = membership['wallet_balance']
                profile.membership_purchased_at = timezone.now()
            profile.save()

            if item.get('trainer'):
                trainer = Trainer.objects.filter(name=item['trainer']).first()
                if not trainer:
                    raise CommandError(f'Trainer "{item["trainer"]}" not found. Run "python manage.py migrate" first.')
                Trainer.objects.filter(user=user).exclude(pk=trainer.pk).update(user=None)
                trainer.user = user
                trainer.save()  # Trainer.save() ставит роль trainer

            users[item['username']] = user
        return users

    # ------------------------------------------------------------------ classes
    def _classes(self, data):
        today = timezone.localdate()
        classes = {}
        for item in data['classes']:
            trainer = Trainer.objects.filter(name=item['trainer']).first()
            if not trainer:
                raise CommandError(f'Trainer "{item["trainer"]}" not found.')
            hour, minute = map(int, item['time'].split(':'))
            start = timezone.make_aware(
                datetime.combine(today + timedelta(days=item['day']), datetime.min.time()).replace(hour=hour, minute=minute)
            )
            fitness_class, _ = FitnessClass.objects.get_or_create(
                title=item['title'], datetime=start, trainer=trainer,
                defaults={
                    'description': item.get('description', ''),
                    'direction': item['direction'],
                    'hall': item.get('hall', ''),
                    'city': item.get('city', 'Almaty'),
                    'level': item.get('level', 'all'),
                    'duration': item.get('duration', 50),
                    'capacity': item['capacity'],
                    'trainer_genre': item.get('trainer_genre', ''),
                    'trainer_note': item.get('trainer_note', ''),
                },
            )
            classes[item['key']] = fitness_class
        return classes

    # ------------------------------------------------------------------ bookings
    def _bookings(self, data, users, classes):
        for item in data['bookings']:
            for key in item['classes']:
                booking, _ = Booking.objects.get_or_create(
                    user=users[item['user']], fitness_class=classes[key], status='booked'
                )
                if 'attended' in item:
                    booking.attended = item['attended']
                    booking.save(update_fields=['attended'])

    # ------------------------------------------------------------------ music
    def _votes(self, data, users, classes):
        for item in data.get('music_votes', []):
            MusicVote.objects.update_or_create(
                user=users[item['user']], fitness_class=classes[item['class']], defaults={'genre': item['genre']}
            )
        for item in data.get('dj_picks', []):
            fitness_class = classes[item['class']]
            fitness_class.dj_user = users[item['user']]
            fitness_class.dj_genre = item['genre']
            fitness_class.save(update_fields=['dj_user', 'dj_genre'])

    def _tracks(self, data, users, classes):
        for item in data.get('tracks', []):
            track, _ = TrackSuggestion.objects.get_or_create(
                fitness_class=classes[item['class']], artist=item['artist'], title=item['title'],
                defaults={'user': users[item['user']]},
            )
            for username in item.get('likes', []):
                track.likes.add(users[username])
