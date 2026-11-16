from django.db import migrations

# Trainers shown on the "Trainers" page. Created in the database so that they
# appear in the schedule filters and can be assigned to classes by the admin.
TRAINERS = [
    {
        "name": "Aibek Dzhaksybekov",
        "specialization": "Head Boxing Coach",
        "experience": "10 years",
        "bio": "Former national champion. Specializes in technique and footwork for all skill levels.",
        "description": "Aibek is a former national boxing champion who competed professionally for 8 years before transitioning to coaching. His training methodology blends traditional boxing fundamentals with modern sports science. He has coached over 200 athletes ranging from complete beginners to national-level competitors."
    },
    {
        "name": "Salima Nurova",
        "specialization": "Yoga & Pilates",
        "experience": "7 years",
        "bio": "Certified in Hatha and Vinyasa yoga. Passionate about mindful movement and recovery.",
        "description": "Salima discovered yoga during her recovery from a sports injury and was so transformed by the practice that she became a full-time instructor. She is certified in both Hatha and Vinyasa styles and brings a deeply personal, therapeutic approach to every class. She also integrates breathwork and meditation into her sessions."
    },
    {
        "name": "Dmitry Voronov",
        "specialization": "Strength & Conditioning",
        "experience": "8 years",
        "bio": "Sports science graduate. Designs progressive programs for athletes and beginners alike.",
        "description": "Dmitry holds a degree in Sports Science from Kazakh National University. He specializes in evidence-based strength training, periodization, and body composition. His programs are meticulously structured and adapted to each client's physiology, goals, and schedule."
    },
    {
        "name": "Madina Bekova",
        "specialization": "Dance Fitness",
        "experience": "5 years",
        "bio": "Choreographer turned fitness coach. Makes every session feel like a celebration.",
        "description": "Madina trained as a professional dancer for 10 years before pivoting to fitness instruction. She brings her choreography background into every class, creating routines that are not only effective but genuinely fun. Her Dance Fit classes are consistently the most attended sessions at FitBook."
    },
    {
        "name": "Ruslan Akhmetov",
        "specialization": "CrossFit & Boxing",
        "experience": "6 years",
        "bio": "CrossFit Level 2 trainer with a background in combat sports. High energy, high results.",
        "description": "Ruslan brings the intensity of CrossFit and the discipline of combat sports into a unique hybrid training style. Every session with Ruslan pushes you to your limits in a supportive, motivating environment. He specializes in functional fitness and athletic conditioning for people who want serious results."
    },
    {
        "name": "Zarina Seitova",
        "specialization": "Pilates & Yoga",
        "experience": "4 years",
        "bio": "Focuses on rehabilitation and body awareness. Perfect for those recovering from injury.",
        "description": "Zarina works closely with physiotherapists to design classes that support injury recovery, chronic pain management, and postural correction. Her approach is gentle, precise, and deeply educational — clients leave each session understanding their body better. She is particularly popular among clients aged 40+."
    }
]


def add_trainers(apps, schema_editor):
    Trainer = apps.get_model('api', 'Trainer')
    for item in TRAINERS:
        Trainer.objects.get_or_create(name=item['name'], defaults=item)


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0004_profile_fields_class_level_duration'),
    ]

    operations = [
        migrations.RunPython(add_trainers, migrations.RunPython.noop),
    ]
