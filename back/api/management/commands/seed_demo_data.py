from datetime import datetime, time, timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from api.models import FitnessClass, Trainer


class Command(BaseCommand):
    help = 'Create a small set of upcoming classes for a TasTemir demo.'

    def handle(self, *args, **options):
        trainer = Trainer.objects.order_by('id').first()
        if trainer is None:
            trainer = Trainer.objects.create(
                name='Aruzhan Demo',
                specialization='Group fitness',
                experience='3 years',
                bio='Demo trainer profile for project presentation.',
                description='Leads beginner-friendly group workouts.',
            )

        today = timezone.localdate()
        demo_classes = [
            ('Demo Boxing', 'Boxing', time(18, 0), 16, 50,
             'Beginner-friendly boxing workout. Great for testing class booking.', 'Almaty', 'Main Hall'),
            ('Demo Yoga', 'Yoga', time(19, 0), 18, 60,
             'Relaxing yoga session focused on flexibility and breathing.', 'Almaty', 'Yoga Studio'),
            ('Demo Pilates', 'Pilates', time(17, 30), 14, 50,
             'Pilates class focused on core strength and posture.', 'Astana', 'Hall 1'),
            ('Demo Dance Fit', 'Dance Fit', time(18, 30), 20, 45,
             'Energetic dance workout for all fitness levels.', 'Shymkent', 'Dance Hall'),
        ]

        created_count = 0
        for day_offset, item in enumerate(demo_classes, start=1):
            title, direction, start_time, capacity, duration, description, city, hall = item
            class_date = today + timedelta(days=day_offset)
            starts_at = timezone.make_aware(datetime.combine(class_date, start_time))
            _, created = FitnessClass.objects.get_or_create(
                title=title,
                datetime=starts_at,
                defaults={
                    'description': description,
                    'capacity': capacity,
                    'direction': direction,
                    'hall': hall,
                    'city': city,
                    'level': 'all',
                    'duration': duration,
                    'trainer': trainer,
                },
            )
            created_count += int(created)

        self.stdout.write(self.style.SUCCESS(
            f'Demo schedule ready. Added {created_count} new classes; '
            f'{len(demo_classes)} demo classes are available in total.'
        ))
