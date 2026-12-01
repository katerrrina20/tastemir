import { Component, OnInit, signal } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { TrainerCard, TrainerService } from '../../core/services/trainer.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { Lang } from '../../core/i18n/translations';

/** Дополнительные данные о тренерах, которых нет в базе (направления, расписание, стаж числом). */
interface TrainerExtra {
  name: string;
  directions: string[];   // Boxing, Yoga... — переводятся в шаблоне
  schedule: string[];     // 'Mon 07:00'
  years: number;
}

/** Тренер на странице = карточка из базы + дополнительные данные (если есть). */
export interface Trainer {
  id: number;
  name: string;
  initials: string;
  directions: string[];
  schedule: string[];
  years: number | null;
  db: TrainerCard | null;
}

interface TrainerText {
  specialization: string;
  bio: string;
  fullBio: string;
  certifications: string[];
  achievements: string[];
}

const TRAINER_TEXT: Record<Lang, Record<string, TrainerText>> = {
  en: {
    'Aibek Dzhaksybekov': {
      specialization: 'Head Boxing Coach',
      bio: 'Former national champion. Specializes in technique and footwork for all skill levels.',
      fullBio: 'Aibek is a former national boxing champion who competed professionally for 8 years before transitioning to coaching. His training methodology blends traditional boxing fundamentals with modern sports science. He has coached over 200 athletes ranging from complete beginners to national-level competitors.',
      certifications: ['AIBA Level 3 Coach', 'Sports Nutrition Certificate', 'First Aid & CPR'],
      achievements: ['National Champion 2012', 'Trained 3 national-team athletes', 'Coach of the Year 2021']
    },
    'Salima Nurova': {
      specialization: 'Yoga & Pilates',
      bio: 'Certified in Hatha and Vinyasa yoga. Passionate about mindful movement and recovery.',
      fullBio: 'Salima discovered yoga during her recovery from a sports injury and was so transformed by the practice that she became a full-time instructor. She is certified in both Hatha and Vinyasa styles and brings a deeply personal, therapeutic approach to every class. She also integrates breathwork and meditation into her sessions.',
      certifications: ['RYT-500 Yoga Alliance', 'Pilates Mat Certification', 'Trauma-Informed Yoga'],
      achievements: ['500+ hours of teaching', 'Retreat facilitator in Bali (2022)', '200 active regular students']
    },
    'Dmitry Voronov': {
      specialization: 'Strength & Conditioning',
      bio: 'Sports science graduate. Designs progressive programs for athletes and beginners alike.',
      fullBio: "Dmitry holds a degree in Sports Science from Kazakh National University. He specializes in evidence-based strength training, periodization, and body composition. His programs are meticulously structured and adapted to each client's physiology, goals, and schedule.",
      certifications: ['CSCS – NSCA', 'BSc Sports Science', 'PN Level 1 Nutrition'],
      achievements: ['Helped 50+ clients lose 10kg+', 'Published in KZ Sports Journal', 'Former competitive powerlifter']
    },
    'Madina Bekova': {
      specialization: 'Dance Fitness',
      bio: 'Choreographer turned fitness coach. Makes every session feel like a celebration.',
      fullBio: 'Madina trained as a professional dancer for 10 years before pivoting to fitness instruction. She brings her choreography background into every class, creating routines that are not only effective but genuinely fun. Her Dance Fit classes are consistently the most attended sessions at TasTemir.',
      certifications: ['Zumba Licensed Instructor', 'Indoor Cycling Certified', 'Group Fitness Instructor'],
      achievements: ['1,000+ classes taught', 'Featured in FitMag KZ', 'Community Favorite Award 2023']
    },
    'Ruslan Akhmetov': {
      specialization: 'CrossFit & Boxing',
      bio: 'CrossFit Level 2 trainer with a background in combat sports. High energy, high results.',
      fullBio: 'Ruslan brings the intensity of CrossFit and the discipline of combat sports into a unique hybrid training style. Every session with Ruslan pushes you to your limits in a supportive, motivating environment. He specializes in functional fitness and athletic conditioning for people who want serious results.',
      certifications: ['CrossFit Level 2 Trainer', 'MMA Conditioning Specialist', 'First Aid & CPR'],
      achievements: ['CrossFit Regional competitor 2019', 'Trained amateur MMA fighters', '98% client retention rate']
    },
    'Zarina Seitova': {
      specialization: 'Pilates & Yoga',
      bio: 'Focuses on rehabilitation and body awareness. Perfect for those recovering from injury.',
      fullBio: 'Zarina works closely with physiotherapists to design classes that support injury recovery, chronic pain management, and postural correction. Her approach is gentle, precise, and deeply educational — clients leave each session understanding their body better. She is particularly popular among clients aged 40+.',
      certifications: ['Balanced Body Pilates', 'Yoga for Rehabilitation', 'Functional Anatomy Course'],
      achievements: ['Specialist in post-surgery rehab', 'Partners with 3 local clinics', '100% satisfaction in surveys']
    }
  },
  ru: {
    'Aibek Dzhaksybekov': {
      specialization: 'Главный тренер по боксу',
      bio: 'Бывший чемпион страны. Ставит технику и работу ног спортсменам любого уровня.',
      fullBio: 'Айбек — бывший чемпион Казахстана по боксу, 8 лет выступавший профессионально, прежде чем стать тренером. Его методика сочетает классические основы бокса и современную спортивную науку. Он подготовил более 200 спортсменов — от новичков до участников национальных соревнований.',
      certifications: ['Тренер AIBA 3-го уровня', 'Сертификат по спортивному питанию', 'Первая помощь и СЛР'],
      achievements: ['Чемпион страны 2012', 'Подготовил 3 спортсменов сборной', 'Тренер года 2021']
    },
    'Salima Nurova': {
      specialization: 'Йога и пилатес',
      bio: 'Сертифицированный инструктор хатха- и виньяса-йоги. Любит осознанное движение и восстановление.',
      fullBio: 'Салима открыла для себя йогу, восстанавливаясь после спортивной травмы, и практика настолько изменила её, что она стала инструктором. У неё сертификаты по хатха- и виньяса-йоге, и к каждому занятию она подходит лично и бережно. На занятиях она также использует дыхательные практики и медитацию.',
      certifications: ['RYT-500 Yoga Alliance', 'Сертификат по пилатесу на ковриках', 'Йога с учётом травм'],
      achievements: ['Более 500 часов преподавания', 'Ведущая ретрита на Бали (2022)', '200 постоянных учеников']
    },
    'Dmitry Voronov': {
      specialization: 'Силовая и функциональная подготовка',
      bio: 'Выпускник по спортивной науке. Составляет прогрессивные программы для спортсменов и новичков.',
      fullBio: 'Дмитрий окончил Казахский национальный университет по специальности «Спортивная наука». Он специализируется на научно обоснованных силовых тренировках, периодизации и составе тела. Его программы чётко выстроены и подстроены под физиологию, цели и график каждого клиента.',
      certifications: ['CSCS – NSCA', 'Бакалавр спортивной науки', 'PN Level 1 — питание'],
      achievements: ['50+ клиентов похудели на 10 кг и больше', 'Публикации в KZ Sports Journal', 'Бывший пауэрлифтер']
    },
    'Madina Bekova': {
      specialization: 'Танцевальный фитнес',
      bio: 'Хореограф, ставшая фитнес-тренером. Превращает каждое занятие в праздник.',
      fullBio: 'Мадина 10 лет профессионально занималась танцами, прежде чем перейти в фитнес. Свой опыт хореографа она приносит на каждое занятие, и тренировки получаются не только эффективными, но и по-настоящему весёлыми. Её занятия Dance Fit — самые посещаемые в TasTemir.',
      certifications: ['Лицензированный инструктор Zumba', 'Сертификат по сайклингу', 'Инструктор групповых программ'],
      achievements: ['Более 1000 проведённых занятий', 'Статья в FitMag KZ', 'Награда «Любимец клуба» 2023']
    },
    'Ruslan Akhmetov': {
      specialization: 'Кроссфит и бокс',
      bio: 'Тренер CrossFit 2-го уровня с опытом в единоборствах. Много энергии — высокий результат.',
      fullBio: 'Руслан соединяет интенсивность кроссфита и дисциплину единоборств в собственный гибридный стиль. На его тренировках вы выходите за свои пределы в поддерживающей и мотивирующей атмосфере. Он специализируется на функциональном фитнесе и атлетической подготовке для тех, кто нацелен на серьёзный результат.',
      certifications: ['Тренер CrossFit 2-го уровня', 'Специалист по подготовке в MMA', 'Первая помощь и СЛР'],
      achievements: ['Участник регионального турнира CrossFit 2019', 'Готовил бойцов-любителей MMA', '98% клиентов остаются с ним']
    },
    'Zarina Seitova': {
      specialization: 'Пилатес и йога',
      bio: 'Работает над восстановлением и ощущением тела. Идеально после травм.',
      fullBio: 'Зарина вместе с физиотерапевтами разрабатывает занятия для восстановления после травм, работы с хронической болью и коррекции осанки. Её подход мягкий, точный и обучающий — после занятия клиенты лучше понимают своё тело. Особенно её любят клиенты старше 40 лет.',
      certifications: ['Balanced Body Pilates', 'Йога для реабилитации', 'Курс функциональной анатомии'],
      achievements: ['Специалист по реабилитации после операций', 'Сотрудничает с 3 клиниками', '100% довольных клиентов в опросах']
    }
  },
  kk: {
    'Aibek Dzhaksybekov': {
      specialization: 'Бокстан бас жаттықтырушы',
      bio: 'Бұрынғы ел чемпионы. Кез келген деңгейдегі спортшыларға техника мен аяқ қимылын үйретеді.',
      fullBio: 'Айбек — жаттықтырушы болғанға дейін 8 жыл кәсіби бокста өнер көрсеткен бұрынғы Қазақстан чемпионы. Оның әдістемесі бокстың классикалық негіздерін заманауи спорт ғылымымен ұштастырады. Ол жаңадан бастағандардан ұлттық жарыстарға қатысушыларға дейін 200-ден астам спортшы дайындады.',
      certifications: ['AIBA 3-деңгейлі жаттықтырушы', 'Спорттық тамақтану сертификаты', 'Алғашқы көмек және ЖӨР'],
      achievements: ['2012 жылғы ел чемпионы', 'Құраманың 3 спортшысын дайындады', '2021 жылдың жаттықтырушысы']
    },
    'Salima Nurova': {
      specialization: 'Йога және пилатес',
      bio: 'Хатха және виньяса йогасы бойынша сертификатталған нұсқаушы. Саналы қимыл мен қалпына келуді жақсы көреді.',
      fullBio: 'Салима йоганы спорттық жарақаттан кейін қалпына келу кезінде ашты, бұл тәжірибе оны соншалықты өзгерткені соншалық, ол нұсқаушы болды. Оның хатха және виньяса йогасы бойынша сертификаттары бар және әр сабаққа жеке әрі ұқыпты қарайды. Сабақтарында тыныс алу жаттығулары мен медитацияны да қолданады.',
      certifications: ['RYT-500 Yoga Alliance', 'Кілемшедегі пилатес сертификаты', 'Жарақатты ескеретін йога'],
      achievements: ['500 сағаттан астам сабақ', 'Балидегі ретриттің жүргізушісі (2022)', '200 тұрақты шәкірт']
    },
    'Dmitry Voronov': {
      specialization: 'Күш және функционалдық дайындық',
      bio: 'Спорт ғылымы бойынша түлек. Спортшылар мен жаңадан бастағандарға бағдарлама құрады.',
      fullBio: 'Дмитрий Қазақ ұлттық университетін «Спорт ғылымы» мамандығы бойынша бітірген. Ол ғылыми негізделген күш жаттығуларына, кезеңдеуге және дене құрамына маманданған. Оның бағдарламалары әр клиенттің физиологиясына, мақсатына және кестесіне мұқият бейімделеді.',
      certifications: ['CSCS – NSCA', 'Спорт ғылымының бакалавры', 'PN Level 1 — тамақтану'],
      achievements: ['50+ клиент 10 кг-нан астам арықтады', 'KZ Sports Journal-да мақалалары бар', 'Бұрынғы пауэрлифтер']
    },
    'Madina Bekova': {
      specialization: 'Би фитнесі',
      bio: 'Фитнес-жаттықтырушы болған хореограф. Әр сабақты мерекеге айналдырады.',
      fullBio: 'Мадина фитнеске ауысқанға дейін 10 жыл кәсіби бимен айналысқан. Хореограф ретіндегі тәжірибесін әр сабаққа әкеледі, сондықтан жаттығулар тиімді ғана емес, шынымен көңілді өтеді. Оның Dance Fit сабақтары — TasTemir-дегі ең көп келетін сабақтар.',
      certifications: ['Zumba лицензиялы нұсқаушысы', 'Сайклинг сертификаты', 'Топтық бағдарламалар нұсқаушысы'],
      achievements: ['1000-нан астам сабақ өткізді', 'FitMag KZ журналында жарияланды', '2023 «Клубтың сүйіктісі» марапаты']
    },
    'Ruslan Akhmetov': {
      specialization: 'Кроссфит және бокс',
      bio: 'Жекпе-жек тәжірибесі бар CrossFit 2-деңгейлі жаттықтырушы. Көп энергия — жоғары нәтиже.',
      fullBio: 'Руслан кроссфиттің қарқыны мен жекпе-жектің тәртібін өзіндік гибридті стильге біріктіреді. Оның жаттығуларында қолдау мен шабыт беретін ортада өз мүмкіндігіңіздің шегіне жетесіз. Ол байыпты нәтиже көздейтіндерге функционалдық фитнес пен атлетикалық дайындыққа маманданған.',
      certifications: ['CrossFit 2-деңгейлі жаттықтырушы', 'MMA дайындығы маманы', 'Алғашқы көмек және ЖӨР'],
      achievements: ['2019 CrossFit аймақтық жарысына қатысушы', 'Әуесқой MMA спортшыларын дайындады', 'Клиенттердің 98%-ы қалады']
    },
    'Zarina Seitova': {
      specialization: 'Пилатес және йога',
      bio: 'Қалпына келу мен денені сезінуге көңіл бөледі. Жарақаттан кейін өте қолайлы.',
      fullBio: 'Зарина физиотерапевтермен бірге жарақаттан кейін қалпына келуге, созылмалы ауырсынумен жұмыс істеуге және мүсінді түзетуге арналған сабақтар әзірлейді. Оның тәсілі жұмсақ, нақты және үйретуге бағытталған — сабақтан кейін клиенттер өз денесін жақсырақ түсінеді. Әсіресе 40 жастан асқан клиенттер оны жақсы көреді.',
      certifications: ['Balanced Body Pilates', 'Оңалтуға арналған йога', 'Функционалдық анатомия курсы'],
      achievements: ['Отадан кейінгі оңалту маманы', '3 клиникамен серіктес', 'Сауалнамаларда 100% қанағаттану']
    }
  }
};

@Component({
  selector: 'app-trainers',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './trainers.component.html',
  styleUrl: './trainers.component.css'
})
export class TrainersComponent implements OnInit {
  selectedTrainer: Trainer | null = null;
  trainers = signal<Trainer[]>([]);

  private readonly extras: TrainerExtra[] = [
    { name: 'Aibek Dzhaksybekov', directions: ['Boxing', 'Strength'], years: 10, schedule: ['Mon 07:00', 'Wed 07:00', 'Fri 07:00', 'Sat 10:00'] },
    { name: 'Salima Nurova', directions: ['Yoga', 'Pilates'], years: 7, schedule: ['Tue 08:00', 'Thu 08:00', 'Sat 09:00', 'Sun 10:00'] },
    { name: 'Dmitry Voronov', directions: ['Strength', 'Cycling'], years: 8, schedule: ['Mon 09:00', 'Tue 18:00', 'Thu 18:00', 'Sat 11:00'] },
    { name: 'Madina Bekova', directions: ['Dance Fit', 'Cycling'], years: 5, schedule: ['Wed 18:00', 'Fri 19:00', 'Sat 12:00', 'Sun 12:00'] },
    { name: 'Ruslan Akhmetov', directions: ['Boxing', 'Strength'], years: 6, schedule: ['Tue 07:00', 'Thu 07:00', 'Sat 08:00', 'Sun 09:00'] },
    { name: 'Zarina Seitova', directions: ['Pilates', 'Yoga'], years: 4, schedule: ['Tue 10:00', 'Thu 10:00', 'Fri 09:00', 'Sun 11:00'] }
  ];

  constructor(public i18n: I18nService, private trainerService: TrainerService) {}

  ngOnInit(): void {
    // Тренеры берутся из базы. Если сервер недоступен — показываем встроенный список.
    this.trainerService.getTrainers().subscribe({
      next: (cards) => this.trainers.set(cards.map((card) => this.build(card))),
      error: () => this.trainers.set(this.extras.map((e, i) => this.build(null, e, i)))
    });
  }

  private build(card: TrainerCard | null, extra?: TrainerExtra, index = 0): Trainer {
    const name = card?.name ?? extra?.name ?? '';
    const ex = extra ?? this.extras.find((e) => e.name.toLowerCase() === name.toLowerCase());
    return {
      id: card?.id ?? -(index + 1),
      name,
      initials: name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase(),
      directions: ex?.directions ?? [],
      schedule: ex?.schedule ?? [],
      years: ex?.years ?? null,
      db: card
    };
  }

  /**
   * Тексты карточки на текущем языке.
   * Если тренер не менял текст в кабинете (в базе остался исходный английский),
   * показываем готовый перевод. Если поменял — показываем его текст как есть.
   */
  text(trainer: Trainer): TrainerText {
    const lang = this.i18n.lang();
    const local = TRAINER_TEXT[lang][trainer.name];
    const seed = TRAINER_TEXT.en[trainer.name];
    const db = trainer.db;

    if (!local) {
      return {
        specialization: db?.specialization ?? '',
        bio: db?.bio ?? '',
        fullBio: db?.description || db?.bio || '',
        certifications: [],
        achievements: []
      };
    }
    const pick = (dbValue: string | undefined, seedValue: string, localValue: string) =>
      !dbValue || same(dbValue, seedValue) ? localValue : dbValue;

    return {
      specialization: pick(db?.specialization, seed.specialization, local.specialization),
      bio: pick(db?.bio, seed.bio, local.bio),
      fullBio: pick(db?.description, seed.fullBio, local.fullBio),
      certifications: local.certifications,
      achievements: local.achievements
    };
  }

  /** Стаж: из базы, а если там исходное «10 years» — на текущем языке */
  experience(trainer: Trainer): string {
    const dbValue = trainer.db?.experience?.trim();
    if (trainer.years !== null && (!dbValue || dbValue === `${trainer.years} years`)) {
      return this.years(trainer.years);
    }
    return dbValue ?? '';
  }

  /** 10 → '10 years' / '10 лет' / '10 жыл' */
  years(n: number): string {
    const lang = this.i18n.lang();
    if (lang === 'kk') return `${n} жыл`;
    if (lang === 'en') return `${n} years`;
    const mod10 = n % 10, mod100 = n % 100;
    const word = mod10 === 1 && mod100 !== 11 ? 'год'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'года' : 'лет';
    return `${n} ${word}`;
  }

  slot(value: string): string {
    const [day, time] = value.split(' ');
    return `${this.i18n.t('day.' + day)} ${time}`;
  }

  openModal(trainer: Trainer) {
    this.selectedTrainer = trainer;
    document.body.style.overflow = 'hidden';
  }

  closeModal() {
    this.selectedTrainer = null;
    document.body.style.overflow = '';
  }
}

/** Сравнение текстов без учёта пробелов и старого названия клуба */
function same(a: string, b: string): boolean {
  const norm = (x: string) => x.replace(/FitBook/g, 'TasTemir').replace(/\s+/g, ' ').trim();
  return norm(a) === norm(b);
}
