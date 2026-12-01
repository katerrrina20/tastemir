from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('api', '0009_fix_class_times'),
    ]

    operations = [
        migrations.AddField(
            model_name='profile',
            name='monthly_sessions',
            field=models.PositiveIntegerField(default=8),
        ),
    ]
