from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('api', '0010_profile_monthly_sessions')]

    operations = [
        migrations.AlterField(
            model_name='profile', name='monthly_sessions',
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AddField(
            model_name='profile', name='sessions_remaining',
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AddField(
            model_name='profile', name='wallet_balance',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=12),
        ),
        migrations.AddField(
            model_name='profile', name='membership_plan_name',
            field=models.CharField(blank=True, default='', max_length=80),
        ),
        migrations.AddField(
            model_name='profile', name='membership_price',
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AddField(
            model_name='profile', name='membership_purchased_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
