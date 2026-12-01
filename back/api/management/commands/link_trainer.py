"""
Привязывает аккаунт к карточке тренера и даёт ему роль trainer.

    python manage.py link_trainer aibek "Aibek Dzhaksybekov"
    python manage.py link_trainer aibek "Aibek Dzhaksybekov" --create --password Aibek2026!

--create   создать аккаунт, если такого логина ещё нет (нужен --password)
"""
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError

from api.models import Trainer


class Command(BaseCommand):
    help = 'Link a user account to a trainer card (gives the account the "trainer" role).'

    def add_arguments(self, parser):
        parser.add_argument('username')
        parser.add_argument('trainer_name')
        parser.add_argument('--create', action='store_true', help='create the user if it does not exist')
        parser.add_argument('--password', help='password for a new user (with --create)')

    def handle(self, username, trainer_name, create=False, password=None, **options):
        trainer = Trainer.objects.filter(name__iexact=trainer_name).first()
        if not trainer:
            names = ', '.join(Trainer.objects.values_list('name', flat=True))
            raise CommandError(f'Trainer "{trainer_name}" not found. Available: {names}')

        user = User.objects.filter(username=username).first()
        if not user:
            if not create:
                raise CommandError(f'User "{username}" not found. Add --create --password <password> to create it.')
            if not password:
                raise CommandError('--password is required with --create.')
            user = User.objects.create_user(username=username, password=password,
                                            first_name=trainer.name.split(' ')[0],
                                            last_name=' '.join(trainer.name.split(' ')[1:]))
            self.stdout.write(f'Created user "{username}".')

        other = Trainer.objects.filter(user=user).exclude(pk=trainer.pk).first()
        if other:
            raise CommandError(f'User "{username}" is already linked to trainer "{other.name}".')

        trainer.user = user
        trainer.save()  # Trainer.save() сам ставит роль trainer
        self.stdout.write(self.style.SUCCESS(
            f'OK: "{username}" is now the trainer "{trainer.name}". Log in again to see the trainer panel.'
        ))
