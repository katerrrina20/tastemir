import { Component } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { Lang } from '../../core/i18n/translations';

export interface Direction {
  key: string;            // Boxing, Yoga... — для перевода названия
  icon: string;
  schedule: string[];     // 'Mon 07:00' — день переводится в шаблоне
  levelKey: string;       // all / beginner / intermediate
  duration: number;       // минуты
  trainer: string;
}

interface DirectionText {
  description: string;
  longDescription: string;
}

const DIRECTION_TEXT: Record<Lang, Record<string, DirectionText>> = {
  en: {
    Boxing: {
      description: 'High-intensity boxing classes for all levels.',
      longDescription: 'Our boxing program combines technical drills, bag work, and sparring sessions. You will improve your footwork, hand speed, and defensive techniques while burning up to 800 calories per session. Suitable for complete beginners and experienced fighters alike.'
    },
    Yoga: {
      description: 'Restore balance and flexibility with expert-led sessions.',
      longDescription: 'A blend of Hatha and Vinyasa yoga designed to improve flexibility, mental clarity, and body awareness. Each class begins with breathwork and ends with a guided relaxation. Regular practice reduces stress and improves posture significantly.'
    },
    Strength: {
      description: 'Progressive weight training tailored to your goals.',
      longDescription: 'Science-backed progressive overload programming. Whether your goal is muscle gain, fat loss, or athletic performance, our coaches design personalized programs. Small groups ensure proper form correction and maximum results.'
    },
    Cycling: {
      description: 'Indoor cycling workouts that torch calories.',
      longDescription: 'High-energy indoor cycling sessions with motivating music and interval training. Our bikes have performance monitors so you can track output, cadence, and resistance. Great for cardiovascular health and leg strength.'
    },
    Pilates: {
      description: 'Core-focused classes to improve posture and stability.',
      longDescription: 'Mat and reformer Pilates focusing on deep core activation, spinal alignment, and controlled movement. Excellent for rehabilitation, injury prevention, and building functional strength. Often recommended by physiotherapists.'
    },
    'Dance Fit': {
      description: 'Energetic dance workouts blending cardio and coordination.',
      longDescription: 'Choreography-based fitness inspired by Latin, hip-hop, and contemporary dance styles. No dance experience needed — just bring your energy. Each class burns 400–600 calories while improving rhythm, coordination, and mood.'
    }
  },
  ru: {
    Boxing: {
      description: 'Интенсивные тренировки по боксу для любого уровня.',
      longDescription: 'Программа сочетает технические упражнения, работу на мешке и спарринги. Вы улучшите работу ног, скорость рук и защиту, сжигая до 800 калорий за тренировку. Подходит и новичкам, и опытным бойцам.'
    },
    Yoga: {
      description: 'Баланс и гибкость под руководством опытных инструкторов.',
      longDescription: 'Сочетание хатха- и виньяса-йоги для гибкости, ясности ума и осознания тела. Каждое занятие начинается с дыхательных практик и заканчивается расслаблением. Регулярная практика снижает стресс и заметно улучшает осанку.'
    },
    Strength: {
      description: 'Силовые тренировки с постепенным ростом нагрузки под ваши цели.',
      longDescription: 'Программы с прогрессивной нагрузкой, основанные на спортивной науке. Цель — набор мышц, снижение веса или спортивный результат — тренеры составят индивидуальную программу. Небольшие группы позволяют следить за техникой и добиваться максимума.'
    },
    Cycling: {
      description: 'Сайкл-тренировки, которые сжигают максимум калорий.',
      longDescription: 'Энергичные занятия на велотренажёрах с мотивирующей музыкой и интервалами. Тренажёры показывают мощность, каденс и сопротивление, поэтому прогресс легко отслеживать. Отлично для сердца и силы ног.'
    },
    Pilates: {
      description: 'Занятия на укрепление корпуса, осанку и устойчивость.',
      longDescription: 'Пилатес на ковриках и реформерах с акцентом на глубокие мышцы корпуса, выравнивание позвоночника и контроль движений. Подходит для восстановления, профилактики травм и функциональной силы. Часто его рекомендуют физиотерапевты.'
    },
    'Dance Fit': {
      description: 'Зажигательные танцевальные тренировки: кардио и координация.',
      longDescription: 'Фитнес на основе хореографии в стилях латино, хип-хоп и контемпорари. Опыт в танцах не нужен — достаточно хорошего настроения. За занятие сжигается 400–600 калорий, а чувство ритма, координация и настроение становятся лучше.'
    }
  },
  kk: {
    Boxing: {
      description: 'Кез келген деңгейге арналған қарқынды бокс жаттығулары.',
      longDescription: 'Бағдарлама техникалық жаттығуларды, қаппен жұмысты және спаррингтерді біріктіреді. Бір жаттығуда 800 калорияға дейін жағып, аяқ қимылын, қол жылдамдығын және қорғаныс техникасын жетілдіресіз. Жаңадан бастағандарға да, тәжірибелі боксшыларға да лайық.'
    },
    Yoga: {
      description: 'Тәжірибелі нұсқаушылармен тепе-теңдік пен икемділікті қалпына келтіріңіз.',
      longDescription: 'Икемділікті, ой анықтығын және денені сезінуді жақсартуға арналған хатха мен виньяса йогасының үйлесімі. Әр сабақ тыныс алу жаттығуларымен басталып, босаңсумен аяқталады. Тұрақты жаттығу стрессті азайтып, мүсінді айтарлықтай түзетеді.'
    },
    Strength: {
      description: 'Мақсатыңызға сай біртіндеп күшейетін күш жаттығулары.',
      longDescription: 'Спорт ғылымына негізделген, жүктемесі біртіндеп артатын бағдарламалар. Мақсатыңыз бұлшықет жинау, салмақ тастау немесе спорттық нәтиже болсын — жаттықтырушылар жеке бағдарлама құрады. Шағын топтарда техника мұқият қадағаланады.'
    },
    Cycling: {
      description: 'Калорияны барынша жағатын сайкл-жаттығулар.',
      longDescription: 'Шабыттандыратын музыкамен және интервалдармен өтетін велотренажердегі серпінді сабақтар. Тренажерлер қуатты, айналым жиілігін және кедергіні көрсетеді. Жүрек-қан тамырлары мен аяқ күшіне өте пайдалы.'
    },
    Pilates: {
      description: 'Дене бұлшықеттерін нығайтуға, мүсін мен тұрақтылыққа арналған сабақтар.',
      longDescription: 'Кілемше мен реформердегі пилатес: терең бұлшықеттерді жұмыс істету, омыртқаны түзету және қимылды бақылау. Оңалтуға, жарақаттың алдын алуға және функционалдық күшке өте қолайлы. Физиотерапевттер жиі ұсынады.'
    },
    'Dance Fit': {
      description: 'Кардио мен үйлесімділікті біріктіретін көңілді би жаттығулары.',
      longDescription: 'Латино, хип-хоп және контемпорари стильдеріндегі хореографияға негізделген фитнес. Би тәжірибесі қажет емес — тек жақсы көңіл-күй керек. Бір сабақта 400–600 калория жағылып, ырғақ сезімі, үйлесімділік пен көңіл-күй жақсарады.'
    }
  }
};

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './about.component.html',
  styleUrl: './about.component.css'
})
export class AboutComponent {
  selectedDirection: Direction | null = null;

  directions: Direction[] = [
    { key: 'Boxing', icon: '🥊', schedule: ['Mon 07:00', 'Wed 09:00', 'Fri 07:00', 'Sat 10:00'], levelKey: 'all', duration: 90, trainer: 'Aibek Dzhaksybekov' },
    { key: 'Yoga', icon: '🧘', schedule: ['Tue 08:00', 'Thu 08:00', 'Sat 09:00', 'Sun 10:00'], levelKey: 'beginner', duration: 75, trainer: 'Salima Nurova' },
    { key: 'Strength', icon: '🏋️', schedule: ['Mon 09:00', 'Tue 18:00', 'Thu 18:00', 'Sat 11:00'], levelKey: 'intermediate', duration: 90, trainer: 'Dmitry Voronov' },
    { key: 'Cycling', icon: '🚴', schedule: ['Mon 18:00', 'Wed 07:00', 'Fri 18:00', 'Sun 09:00'], levelKey: 'all', duration: 45, trainer: 'Madina Bekova' },
    { key: 'Pilates', icon: '🤸', schedule: ['Tue 10:00', 'Thu 10:00', 'Fri 09:00', 'Sun 11:00'], levelKey: 'all', duration: 60, trainer: 'Zarina Seitova' },
    { key: 'Dance Fit', icon: '💃', schedule: ['Wed 18:00', 'Fri 19:00', 'Sat 12:00', 'Sun 12:00'], levelKey: 'all', duration: 55, trainer: 'Madina Bekova' }
  ];

  constructor(public i18n: I18nService) {}

  text(dir: Direction): DirectionText {
    return DIRECTION_TEXT[this.i18n.lang()][dir.key];
  }

  /** 'Mon 07:00' → 'Пн 07:00' */
  slot(value: string): string {
    const [day, time] = value.split(' ');
    return `${this.i18n.t('day.' + day)} ${time}`;
  }

  openModal(dir: Direction) {
    this.selectedDirection = dir;
    document.body.style.overflow = 'hidden';
  }

  closeModal() {
    this.selectedDirection = null;
    document.body.style.overflow = '';
  }
}
