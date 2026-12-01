"""
Исправление времени уже созданных занятий.

Раньше в settings.py стояло TIME_ZONE = 'UTC', а сайт отправлял время без часового пояса.
Поэтому занятие, созданное на 07:00 по Алматы, сохранялось как 07:00 UTC
и показывалось как 12:00. Теперь TIME_ZONE = 'Asia/Almaty', а старые записи
сдвигаем на 5 часов назад, чтобы они снова показывались в то время, которое вводили.
"""
from datetime import timedelta

from django.db import migrations

SHIFT = timedelta(hours=5)


def shift_back(apps, schema_editor):
    FitnessClass = apps.get_model('api', 'FitnessClass')
    for item in FitnessClass.objects.all():
        item.datetime = item.datetime - SHIFT
        item.save(update_fields=['datetime'])


def shift_forward(apps, schema_editor):
    FitnessClass = apps.get_model('api', 'FitnessClass')
    for item in FitnessClass.objects.all():
        item.datetime = item.datetime + SHIFT
        item.save(update_fields=['datetime'])


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0008_trainer_account_attendance'),
    ]

    operations = [
        migrations.RunPython(shift_back, shift_forward),
    ]
