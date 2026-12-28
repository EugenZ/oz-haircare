"use client";

import {
  CSSProperties,
  FormEvent,
  Fragment,
  KeyboardEvent,
  PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  useRef,
  useState,
} from "react";
import { HomeCareSection } from "@/app/home-care-section";
import { SiteBrand } from "@/app/site-brand";
import { SiteHeader, siteHeaderCopy } from "@/app/site-header";
import type { JournalArticle } from "@/lib/articles";
import { MONAT_SHOP_HREF, PRODUCT_STEPS } from "@/lib/home-care";
import { homeHref, journalArticlePath, localizeArticle, privacyHref } from "@/lib/i18n";
import { ADDRESS, ADDRESS_MAPS_URL } from "@/lib/messages";
import { SERVICES, formatDuration, serviceMinutes } from "@/lib/services";
import { slotsForDuration } from "@/lib/slots";
import { MEETING_MINUTES } from "@/lib/time";

type Language = "ru" | "en";
type Localized = { ru: string; en: string };
type ContactType = "phone" | "instagram";

type ServicePoint = {
  text: Localized;
  children?: Localized[];
};

type ServiceRate = {
  amount: string;
  label: Localized;
};

type Service = {
  number: string;
  title: Localized;
  price: Localized;
  rates?: ServiceRate[];
  includes: ServicePoint[];
  suitable?: Localized;
  note?: Localized;
};

type AboutPhoto = {
  src: string;
  alt: Localized;
  position?: string;
};

const copy = {
  ru: {
    hero: {
      eyebrowRole: "Трихолог",
      eyebrow: "Специалист по комплексному уходу за волосами и кожей головы",
      title: "Волосы, к которым хочется",
      titleEm: "прикасаться.",
      lead: "Разбираюсь в состоянии кожи головы и длины, чтобы собрать уход, который подходит именно вам — бережно, понятно, надолго.",
      choose: "Выбрать время и дату",
      procedures: "Посмотреть процедуры",
      notes: ["Диагностика", "Протокол", "Поддержка"],
      imageAlt: "Длинные волосы в солнечном свете",
      noteTop: "Уход без перегруза",
      noteTopSmall: "естественный результат",
      noteBottomSmall: "Главное",
      noteBottom: "понять причину",
    },
    ticker: ["Кожа головы", "Реконструкция", "Мягкий уход", "Живые волосы"],
    about: {
      label: "Обо мне",
      caption: "бережная работа|с каждой прядью",
      prevSlide: "Предыдущий слайд",
      nextSlide: "Следующий слайд",
      slideLabel: "Слайд",
      slides: [
        "Я Ольга, сертифицированный трихолог и специалист по восстановлению волос",
        "Я верю, что красивые и здоровые волосы начинаются не с одной процедуры, а с понимания их состояния и правильного ухода.",
        "В своей работе я придерживаюсь спокойного, индивидуального подхода — без громких обещаний, универсальных решений и ожиданий мгновенного результата. У каждого человека своя история волос: окрашивания, термические воздействия, домашний уход, изменения в организме и другие факторы, которые могут влиять на их состояние.",
        "Поэтому прежде чем выбирать процедуру, я внимательно выслушиваю ваши пожелания, изучаю состояние кожи головы и волос, задаю вопросы и помогаю определить, какой уход будет наиболее уместен именно в вашем случае.",
        "Моя задача — не просто улучшить внешний вид волос, а помочь вам лучше понимать их потребности.",
        "На встрече мы не ограничиваемся уходом в кресле. Вы получаете рекомендации по домашнему уходу, понимаете, какие привычки стоит пересмотреть, чего лучше избегать и как отслеживать изменения со временем. При необходимости мы обсуждаем дальнейший план процедур и домашней поддержки.",
        "Я работаю с качеством волос, их прочностью, эластичностью, гладкостью и внешним видом, уделяя внимание состоянию кожи головы. Если замечаю признаки, которые могут требовать медицинской оценки, рекомендую обратиться к соответствующему специалисту.",
        "Для меня важно, чтобы вы уходили не только с ощущением ухоженных волос, но и с ясным пониманием дальнейших шагов.",
        "Без спешки. Без лишних обещаний. С вниманием к вашим волосам и результату, который мы выстраиваем последовательно.",
      ],
      signature: "ЖГИРОВА ОЛЬГА — ваш специалист по волосам",
      certificatesTitle: "Дипломы и сертификаты",
      prevCertificate: "Предыдущий документ",
      nextCertificate: "Следующий документ",
      certificate: "Документ",
      viewCertificate: "Открыть в полном размере",
      processLabel: "Как всё проходит",
      process: [
        ["Слушаем", "что изменилось и чего хочется"],
        ["Смотрим", "кожа головы, длина, текстура"],
        ["Собираем", "процедура и план поддержки"],
      ],
    },
    services: {
      label: "Процедуры",
      title: "Выбираем не модное.",
      titleEm: "Выбираем ваше.",
      aside:
        "Каждая встреча начинается с вопросов и заканчивается планом, который можно поддерживать в обычной жизни.",
      details: "Подробнее",
      includes: "Включает",
      suitable: "Подходит, если у вас",
      more: "Дополнительные услуги",
      moreNumber: "05",
      morePrice: { ru: "$60–$280", en: "$60–$280" },
      notSure: "Не знаете, что выбрать?",
      message: "Напишите — помогу сориентироваться",
    },
    instagram: {
      label: "Видео и объяснения",
      title: "Загляните в",
      titleEm: "Instagram.",
      text: "Показываю процедуры изнутри, объясняю сложное простыми словами и делюсь маленькими привычками, которые меняют состояние волос.",
      open: "Открыть профиль",
    },
    gallery: {
      label: "Работы",
      title: "Тактильный результат.",
      prevPhoto: "Предыдущее фото работы",
      nextPhoto: "Следующее фото работы",
      alts: [
        "До и после: длинные золотистые волосы — сухие и пушистые до процедуры, гладкие и блестящие после",
        "До и после: тёмные волосы — пушистые до процедуры, гладкие и блестящие после",
        "До и после: длинные тёмные волосы — пушистые и волнистые до процедуры, гладкие и прямые после",
        "До и после: каштановое каре — сухое и тусклое до, плотное и блестящее после",
        "До и после, вид сбоку: тусклые русые волосы — и гладкие, с пепельным отливом и блеском",
        "До и после: медные волосы — спутанные и пористые до, ровные и блестящие после",
        "До и после: кожа головы под увеличением, с меньшим шелушением после",
      ],
    },
    journal: {
      label: "Журнал о волосах",
      title: "Полезное, которое хочется",
      titleEm: "сохранить.",
      read: "Читать статью",
      prevArticle: "Предыдущая статья",
      nextArticle: "Следующая статья",
    },
    homeCare: {
      label: "Домашний уход",
      title: "Уход не заканчивается",
      titleEm: "в кресле.",
      aside:
        "Я работаю с профессиональными средствами MONAT, но не ограничиваюсь одним брендом. В зависимости от состояния кожи головы, структуры волос и конкретной проблемы я подбираю уход из разных профессиональных линий. Для меня главное — не бренд, а то, насколько средство подходит именно вам.",
      monatNote:
        "Собрать заказ можно через меня: подскажу, что взять сразу, а что отложить — и в каком объёме.",
      monatLink: "Магазин MONAT",
      ctaTitle: "Не собирайте ритуал вслепую.",
      ctaText:
        "На консультации по домашнему уходу смотрю состояние кожи головы и длины, разбираю то, чем пользуетесь сейчас, и собираю схему: что, в каком порядке и как часто. Можно прийти со своими средствами — честно скажу, что оставить.",
      ctaButton: "Записаться на подбор ухода",
    },
    booking: {
      label: "Запись на встречу",
      title: "Начнём с",
      titleEm: "разговора.",
      text: "Выберите дату и время, оставьте контакты — я подтвержу запись и задам несколько вопросов перед встречей.",
      address: ADDRESS,
      schedule: "Пн–Пт · 10:00–18:00 · Сб — по запросу",
      date: "Дата",
      time: "Время",
      pickDate: "Выберите день",
      pickTime: "Выберите время",
      busy: "занято",
      checkingTime: "Проверяем время…",
      name: "Ваше имя",
      namePlaceholder: "Как к вам обращаться?",
      contact: "Телефон или Instagram",
      contactTypeAria: "Как с вами связаться",
      contactPhone: "Телефон",
      contactInstagram: "Instagram",
      contactPhonePlaceholder: "+1 310 555 0123",
      contactInstagramPlaceholder: "@username",
      interest: "Что вас интересует?",
      select: "Выберите процедуру",
      pickServiceFirst: "Сначала выберите процедуру",
      noSlots: "Для этой процедуры в этот день окон нет — выберите другую дату.",
      saturdayNote:
        "Суббота — по запросу: я свяжусь с вами и предложу точное время.",
      windowLabel: "Удобное время дня",
      windowAny: "Не важно",
      windowMorning: "Утро",
      windowAfternoon: "День",
      windowEvening: "Вечер",
      message: "Сообщение",
      optional: "необязательно",
      messagePlaceholder: "Расскажите, что происходит с волосами",
      submit: "Отправить заявку",
      privacyLead: "Нажимая кнопку, вы соглашаетесь на обработку",
      privacyLink: "персональных данных",
      successTitle: "Заявка отправлена.",
      successText:
        "Спасибо! Заявка ожидает подтверждения — я проверю выбранное время и подтвержу запись.",
      successTextSaturday:
        "Спасибо! Я рассмотрю заявку и предложу точное время — после вашего согласия запись будет подтверждена.",
      successPhone: "Подтверждение придёт SMS на ваш номер.",
      successInstagram: "Подтверждение придёт сообщением в Instagram.",
      successEmail:
        "На email уже отправлено письмо о заявке, а после подтверждения придёт приглашение в календарь.",
      another: "Отправить ещё одну заявку",
      email: "Email",
      emailPlaceholder: "you@example.com",
      emailHint:
        "Пришлём подтверждение и приглашение в Google / Apple Calendar.",
      sending: "Отправляю…",
      errorText: "Не удалось отправить заявку. Попробуйте ещё раз.",
      retry: "Попробовать снова",
    },
    footer: {
      label:
        "Трихолог · специалист по восстановлению волос и уходу за кожей головы",
      privacy: "Политика конфиденциальности",
      copyright: "© 2026 · с заботой о ваших волосах",
    },
  },
  en: {
    hero: {
      eyebrowRole: "Trichology",
      eyebrow: "hair restoration specialist and scalp treatment",
      title: "Hair you want to",
      titleEm: "reach for.",
      lead: "I look at the scalp and the lengths together, then build a care plan that fits you — gentle, clear, and made to last.",
      choose: "Choose date and time",
      procedures: "Explore treatments",
      notes: ["Diagnosis", "Protocol", "Support"],
      imageAlt: "Long hair in warm sunlight",
      noteTop: "Care without overload",
      noteTopSmall: "a natural result",
      noteBottomSmall: "First step",
      noteBottom: "understand the cause",
    },
    ticker: ["Scalp care", "Reconstruction", "Gentle rituals", "Living hair"],
    about: {
      label: "About",
      caption: "gentle work|with every strand",
      prevSlide: "Previous slide",
      nextSlide: "Next slide",
      slideLabel: "Slide",
      slides: [
        "I'm Olga, a certified trichologist and hair restoration specialist",
        "I believe hair that looks beautiful and healthy begins not with a single treatment, but with understanding its condition and the right care.",
        "I work in a calm, individual way — without loud promises, one-size-fits-all solutions, or the expectation of an instant result. Everyone's hair has its own history: colour, heat, home care, changes in the body, and other factors that can affect how it feels.",
        "So before choosing a treatment, I listen carefully to what you want, look at the scalp and the hair, ask questions, and help decide which care fits your case.",
        "My task is not only to improve how the hair looks, but to help you understand what it needs.",
        "A visit is more than care in the chair. You leave with home-care recommendations, a clearer sense of which habits to reconsider, what to avoid, and how to notice change over time. When it is useful, we talk through a further plan for treatments and support at home.",
        "I work with the quality of the hair — its strength, elasticity, smoothness, and appearance — and I pay attention to the scalp. If I notice signs that may need a medical assessment, I recommend seeing the right specialist.",
        "What matters to me is that you leave not only with the feeling of cared-for hair, but with a clear sense of the next steps.",
        "Without rush. Without extra promises. With attention to your hair, and to a result we build step by step.",
      ],
      signature: "OLGA ZHGIROVA — your hair specialist",
      certificatesTitle: "Diplomas and Certificates",
      prevCertificate: "Previous document",
      nextCertificate: "Next document",
      certificate: "Document",
      viewCertificate: "View full size",
      processLabel: "The process",
      process: [
        ["Listen", "what changed and what you want"],
        ["Look", "scalp, lengths, texture"],
        ["Build", "treatment and support plan"],
      ],
    },
    services: {
      label: "Treatments",
      title: "Not what is trending.",
      titleEm: "What is yours.",
      aside:
        "Every visit starts with questions and ends with a plan you can actually keep up with in everyday life.",
      details: "Details",
      includes: "Includes",
      suitable: "A good fit if you have",
      more: "Additional services",
      moreNumber: "05",
      morePrice: { ru: "$60–$280", en: "$60–$280" },
      notSure: "Not sure where to start?",
      message: "Write to me — I will help you choose",
    },
    instagram: {
      label: "Videos and explainers",
      title: "Visit",
      titleEm: "Instagram.",
      text: "See treatments from the inside, get clear explanations, and find small habits that change the way your hair feels.",
      open: "Open profile",
    },
    gallery: {
      label: "Work",
      title: "A tactile result.",
      prevPhoto: "Previous result photo",
      nextPhoto: "Next result photo",
      alts: [
        "Before and after: long golden hair, dry and frizzy before treatment, smooth and glossy after",
        "Before and after: dark hair, frizzy before treatment, smooth and glossy after",
        "Before and after: long dark hair, frizzy and wavy before treatment, smooth and straight after",
        "Before and after: a brown bob, dry and dull before, dense and glossy after",
        "Before and after, side view: dull light-brown hair, then sleek with an ash tone and shine",
        "Before and after: copper hair, tangled and porous before, even and glossy after",
        "Before and after: magnified scalp images showing less visible flaking",
      ],
    },
    journal: {
      label: "The hair journal",
      title: "Useful things worth",
      titleEm: "saving.",
      read: "Read article",
      prevArticle: "Previous article",
      nextArticle: "Next article",
    },
    homeCare: {
      label: "Home care",
      title: "Care doesn't stop",
      titleEm: "in the chair.",
      aside:
        "I work with professional MONAT products, but I don't limit myself to one brand. Depending on your scalp condition, hair structure, and the specific concern, I build a routine from different professional lines. What matters to me isn't the brand — it's how well the product suits you.",
      monatNote:
        "You can order through me: I'll tell you what to take right away, what can wait, and in what size.",
      monatLink: "MONAT store",
      ctaTitle: "Don't build a routine by guesswork.",
      ctaText:
        "At the home-care consult I look at your scalp and lengths, go through what you use now, and build the routine: which products, in what order, how often. Bring your current shelf — I'll tell you honestly what to keep.",
      ctaButton: "Book the care consult",
    },
    booking: {
      label: "Book a visit",
      title: "Let’s start with a",
      titleEm: "conversation.",
      text: "Choose a date and time, leave your details — I will confirm the visit and ask a few questions beforehand.",
      address: ADDRESS,
      schedule: "Mon–Fri · 10AM–6PM · Sat by request",
      date: "Date",
      time: "Time",
      pickDate: "Choose a day",
      pickTime: "Choose a time",
      busy: "busy",
      checkingTime: "Checking times…",
      name: "Your name",
      namePlaceholder: "What should I call you?",
      contact: "Phone or Instagram",
      contactTypeAria: "How should I reach you",
      contactPhone: "Phone",
      contactInstagram: "Instagram",
      contactPhonePlaceholder: "+1 310 555 0123",
      contactInstagramPlaceholder: "@username",
      interest: "What are you looking for?",
      select: "Choose a treatment",
      pickServiceFirst: "Choose a treatment first",
      noSlots: "No openings for this treatment on that day — please pick another date.",
      saturdayNote:
        "Saturday is by request: I'll get in touch and suggest an exact time.",
      windowLabel: "Preferred time of day",
      windowAny: "Any time",
      windowMorning: "Morning",
      windowAfternoon: "Afternoon",
      windowEvening: "Evening",
      message: "Message",
      optional: "optional",
      messagePlaceholder: "Tell me what is happening with your hair",
      submit: "Send request",
      privacyLead: "By sending this form, you agree to the processing of",
      privacyLink: "personal data",
      successTitle: "Request sent.",
      successText:
        "Thank you! Your request is waiting for confirmation — I'll check the time and confirm your visit.",
      successTextSaturday:
        "Thank you! I'll review your request and suggest an exact time — once you accept it, the visit is confirmed.",
      successPhone: "The confirmation will come by text message.",
      successInstagram: "The confirmation will come as an Instagram message.",
      successEmail:
        "We've emailed you about the request; the calendar invite follows once it's confirmed.",
      another: "Send another request",
      email: "Email",
      emailPlaceholder: "you@example.com",
      emailHint: "We'll send the confirmation and a Google / Apple Calendar invite.",
      sending: "Sending…",
      errorText: "We couldn't send your request. Please try again.",
      retry: "Try again",
    },
    footer: {
      label: "Trichology · hair restoration specialist and scalp treatment",
      privacy: "Privacy policy",
      copyright: "© 2026 · made with care for your hair",
    },
  },
} as const;

const personalReview: ServicePoint = {
  text: {
    ru: "Персональный разбор состояния волос и кожи головы: разбор анализов крови, дефициты, рекомендации по питанию и образу жизни",
    en: "A personal review of your hair and scalp: bloodwork, deficiencies, and recommendations for nutrition and lifestyle",
  },
};

const careRecommendations: ServicePoint = {
  text: {
    ru: "Рекомендации по уходу и подбор профессиональных продуктов",
    en: "Care recommendations and a selection of professional products",
  },
};

const resultNote: Localized = {
  ru: "Результат процедуры сохраняется в среднем до 1 месяца — в зависимости от типа волос и домашнего ухода.",
  en: "The result lasts about a month on average, depending on your hair type and home care.",
};

const services: Service[] = [
  {
    number: "01",
    title: {
      ru: "Диагностика кожи головы и волос (трихоскопия)",
      en: "Scalp and hair diagnosis (trichoscopy)",
    },
    price: { ru: "$50", en: "$50" },
    includes: [
      {
        text: {
          ru: "Анализ кожи головы с помощью трихоскопа",
          en: "Scalp analysis with a trichoscope",
        },
      },
      {
        text: {
          ru: "Оценка плотности и состояния волос",
          en: "Assessment of hair density and condition",
        },
      },
      {
        text: {
          ru: "Проверка пористости и накоплений",
          en: "A check of porosity and buildup",
        },
      },
      personalReview,
      careRecommendations,
    ],
    suitable: {
      ru: "Выпадение волос, сухость и стянутость кожи головы, жирность, перхоть и неопределённое состояние кожи головы",
      en: "Hair loss, a dry or tight scalp, oiliness, dandruff, or an unclear scalp condition",
    },
  },
  {
    number: "02",
    title: {
      ru: "Детокс кожи головы и балансирующий ритуал",
      en: "Scalp detox and balancing ritual",
    },
    price: { ru: "$100–$130", en: "$100–$130" },
    rates: [
      {
        amount: "$100",
        label: { ru: "короткие волосы", en: "short hair" },
      },
      {
        amount: "$130",
        label: { ru: "ниже плеч", en: "below the shoulders" },
      },
    ],
    includes: [
      {
        text: {
          ru: "Диагностика кожи головы и волос с помощью трихоскопа",
          en: "Scalp and hair diagnosis with a trichoscope",
        },
      },
      personalReview,
      {
        text: {
          ru: "Глубокое очищение кожи головы",
          en: "A deep scalp cleanse",
        },
      },
      {
        text: {
          ru: "Удаление накоплений",
          en: "Buildup removal",
        },
      },
      {
        text: {
          ru: "Маска для кожи головы",
          en: "A scalp mask",
        },
      },
      {
        text: {
          ru: "Массаж для улучшения микроциркуляции",
          en: "Massage to support microcirculation",
        },
      },
      {
        text: {
          ru: "Увлажняющее и балансирующее восстановление",
          en: "Moisturising, balancing restoration",
        },
      },
      {
        text: {
          ru: "Питание волос по длине",
          en: "Nourishment along the lengths",
        },
      },
      careRecommendations,
    ],
    suitable: {
      ru: "Выпадение волос, сухость и стянутость кожи головы, жирность, перхоть, неопределённое состояние кожи головы, сухие и ломкие волосы по длине",
      en: "Hair loss, a dry or tight scalp, oiliness, dandruff, an unclear scalp condition, or dry, brittle lengths",
    },
  },
  {
    number: "03",
    title: {
      ru: "Полный ритуал восстановления волос",
      en: "Full hair restoration ritual",
    },
    price: { ru: "$150–$280", en: "$150–$280" },
    rates: [
      {
        amount: "$150",
        label: { ru: "короткие, ниже ушей, каре", en: "short, below the ears, a bob" },
      },
      {
        amount: "$170",
        label: { ru: "до плеч", en: "to the shoulders" },
      },
      {
        amount: "$200",
        label: { ru: "густые, до плеч", en: "thick hair to the shoulders" },
      },
      {
        amount: "$250",
        label: { ru: "длинные волосы", en: "long hair" },
      },
      {
        amount: "$280",
        label: { ru: "длинные густые волосы", en: "long, thick hair" },
      },
    ],
    includes: [
      {
        text: {
          ru: "Диагностика кожи головы и волос с помощью трихоскопа",
          en: "Scalp and hair diagnosis with a trichoscope",
        },
      },
      personalReview,
      {
        text: {
          ru: "Детокс и очищение кожи головы: скраб и специальная маска для скальпа. Последовательность и количество шагов зависят от состояния кожи головы",
          en: "Scalp detox and cleanse: a scrub and a scalp mask. The sequence and number of steps depend on the condition of the scalp",
        },
      },
      {
        text: {
          ru: "Реконструкция длины — процедура подбирается индивидуально",
          en: "Length reconstruction, chosen individually for the condition of the hair",
        },
      },
      {
        text: {
          ru: "Интенсивное увлажнение и питание",
          en: "Intensive moisture and nourishment",
        },
      },
      {
        text: {
          ru: "Запечатывание кутикулы",
          en: "Cuticle sealing",
        },
      },
      {
        text: {
          ru: "Укладка феном",
          en: "Blow-dry",
        },
      },
    ],
    suitable: {
      ru: "Перхоть, выпадение волос, неокрашенные, но сухие и ломкие по длине, повреждённые волосы, окрашенные и сухие волосы",
      en: "Dandruff, hair loss, uncoloured hair that is dry and breaking, damaged hair, or coloured, dry hair",
    },
    note: resultNote,
  },
  {
    number: "04",
    title: {
      ru: "Базовое восстановление (экспресс-уход)",
      en: "Basic restoration (express care)",
    },
    price: { ru: "$100", en: "$100" },
    includes: [
      {
        text: {
          ru: "Очищающий шампунь и скраб для кожи головы",
          en: "Cleansing shampoo and a scalp scrub",
        },
      },
      {
        text: {
          ru: "Экспресс-маска для восстановления и увлажнения кожи головы",
          en: "An express mask to restore and moisturise the scalp",
        },
      },
      {
        text: {
          ru: "Увлажнение волос по длине",
          en: "Moisture along the lengths",
        },
      },
      {
        text: {
          ru: "Восстановление секущихся кончиков",
          en: "Split-end repair",
        },
      },
      {
        text: {
          ru: "Укладка феном",
          en: "Blow-dry",
        },
      },
    ],
    suitable: {
      ru: "Перхоть, жирность корней, сухие секущиеся волосы",
      en: "Dandruff, oily roots, or dry, split ends",
    },
  },
  {
    number: "05",
    title: {
      ru: "Окрашивание в один тон и базовый уход",
      en: "Single-tone colour and basic care",
    },
    price: { ru: "$150", en: "$150" },
    includes: [
      {
        text: {
          ru: "Окрашивание в один тон",
          en: "Single-tone colour",
        },
      },
      {
        text: {
          ru: "Пост-уход: шампунь, маска и кондиционер",
          en: "Post-care: shampoo, mask, and conditioner",
        },
      },
      {
        text: {
          ru: "Базовое восстановление",
          en: "Basic restoration",
        },
      },
      {
        text: {
          ru: "Укладка феном",
          en: "Blow-dry",
        },
      },
    ],
  },
  {
    number: "06",
    title: {
      ru: "Окрашивание в один тон и полное восстановление",
      en: "Single-tone colour and full restoration",
    },
    price: { ru: "$280", en: "$280" },
    includes: [
      {
        text: {
          ru: "Окрашивание в один тон",
          en: "Single-tone colour",
        },
      },
      {
        text: {
          ru: "Диагностика скальпа и волос с помощью трихоскопа",
          en: "Scalp and hair diagnosis with a trichoscope",
        },
      },
      {
        text: {
          ru: "Профессиональное восстановление по результатам диагностики: холодная реконструкция, коллагеновое восстановление или ботокс для волос",
          en: "Professional restoration chosen from the diagnosis: cold reconstruction, collagen restoration, or hair botox",
        },
      },
      {
        text: {
          ru: "Глубокое увлажнение и питание",
          en: "Deep moisture and nourishment",
        },
      },
      {
        text: {
          ru: "Запечатывание структуры волоса",
          en: "Sealing the hair structure",
        },
      },
      {
        text: {
          ru: "Укладка феном",
          en: "Blow-dry",
        },
      },
    ],
    note: resultNote,
  },
  {
    number: "07",
    title: {
      ru: "Мытьё и укладка по типу волос",
      en: "Wash and style for your hair type",
    },
    price: { ru: "$60–$90", en: "$60–$90" },
    includes: [
      {
        text: {
          ru: "Мытьё головы с подбором шампуня под тип волос",
          en: "A wash with a shampoo matched to your hair type",
        },
      },
      {
        text: {
          ru: "Деликатное очищение кожи головы",
          en: "A gentle scalp cleanse",
        },
      },
      {
        text: {
          ru: "Кондиционирование или лёгкий уход",
          en: "Conditioning or light care",
        },
      },
      {
        text: {
          ru: "Профессиональная укладка с учётом типа волос",
          en: "Professional styling for your hair type",
        },
        children: [
          { ru: "Тонкие волосы — объём", en: "Fine hair — volume" },
          {
            ru: "Кудрявые волосы — подчёркнутая текстура",
            en: "Curly hair — defined texture",
          },
          {
            ru: "Сухие волосы — увлажняющая укладка",
            en: "Dry hair — a moisturising style",
          },
          {
            ru: "Повреждённые волосы — щадящая термозащита",
            en: "Damaged hair — gentle heat protection",
          },
        ],
      },
    ],
  },
  {
    number: "08",
    title: { ru: "Подравнивание кончиков", en: "Trim" },
    price: { ru: "$30–$50", en: "$30–$50" },
    rates: [
      {
        amount: "$50",
        label: {
          ru: "с мытьём головы: шампунь, кондиционер и маска",
          en: "with a wash: shampoo, conditioner, and mask",
        },
      },
      {
        amount: "$30",
        label: { ru: "без мытья головы", en: "without a wash" },
      },
    ],
    includes: [],
  },
  {
    number: "09",
    title: { ru: "Укладка", en: "Styling" },
    price: { ru: "$80–$100", en: "$80–$100" },
    rates: [
      {
        amount: "$100",
        label: { ru: "локоны, с мытьём головы", en: "curls, with a wash" },
      },
      {
        amount: "$80",
        label: { ru: "локоны, без мытья головы", en: "curls, without a wash" },
      },
    ],
    includes: [],
  },
];

const featuredServices = services.slice(0, 4);
const extraServices = services.slice(4);


// Alt texts live in copy.*.gallery.alts, in the same order.
// Position the photos with embedded labels so the labels stay inside the frame.
const galleryImages = [
  {
    src: "/gallery/golden-long-before-after.webp",
    width: 1157,
    height: 975,
    position: "center bottom",
  },
  {
    src: "/gallery/dark-gloss-before-after.webp",
    width: 1199,
    height: 811,
    position: "40% center",
  },
  {
    src: "/gallery/dark-long-before-after.webp",
    width: 1206,
    height: 1100,
  },
  {
    src: "/gallery/brown-bob-before-after.webp",
    width: 1206,
    height: 876,
  },
  {
    src: "/gallery/ash-brown-before-after.webp",
    width: 1113,
    height: 1094,
  },
  {
    src: "/gallery/copper-before-after.webp",
    width: 1106,
    height: 973,
  },
  {
    src: "/gallery/scalp-before-after.webp",
    width: 1206,
    height: 975,
  },
];

// Matching slides at each end let native swipes continue across the boundary.
const gallerySlides = [galleryImages.length - 1, ...galleryImages.keys(), 0];

// Previous about photo kept at /memory/about-salon.jpg.
// Add another portrait by placing a file in public/ and appending it here.
const aboutPhotos: AboutPhoto[] = [
  {
    src: "/about-01.jpg",
    alt: {
      ru: "Ольга в кабинете с прибором для анализа волос",
      en: "Olga in the treatment room with a hair-analysis device",
    },
    position: "50% 22%",
  },
  {
    src: "/about-02.jpg",
    alt: {
      ru: "Ольга сушит волосы клиента феном в кабинете",
      en: "Olga drying a client's hair with a hair dryer in the salon",
    },
    position: "35% 18%",
  },
  {
    src: "/about-03.jpg",
    alt: {
      ru: "Консультация клиента перед процедурой",
      en: "A client consultation before a treatment",
    },
    position: "center 50%",
  },
  {
    src: "/about-04.jpg",
    alt: {
      ru: "Процедура ухода за кожей головы",
      en: "Scalp care treatment",
    },
    position: "center 40%",
  },
  {
    src: "/about-05.jpg",
    alt: {
      ru: "Специалист изучает кожу головы, раздвигая волосы",
      en: "A specialist examining the scalp by parting the hair",
    },
    position: "center 45%",
  },
  {
    src: "/about-06.jpg",
    alt: {
      ru: "Линия средств для домашнего ухода за волосами",
      en: "A set of products for at-home hair care",
    },
    position: "center 50%",
  },
  {
    src: "/about-07.jpg",
    alt: {
      ru: "Проверка прочности и эластичности пряди волос",
      en: "Testing the strength and elasticity of a hair strand",
    },
    position: "center 50%",
  },
  {
    src: "/about-08.jpg",
    alt: {
      ru: "План домашнего ухода за волосами на неделю",
      en: "A weekly plan for at-home hair care",
    },
    position: "center 50%",
  },
  {
    src: "/about-09.jpg",
    alt: {
      ru: "Длинные здоровые волосы со спины",
      en: "Long, healthy hair seen from behind",
    },
    position: "center 38%",
  },
];

// Slight per-slide rotation so the inactive photos read as a fanned stack;
// the active card straightens to 0deg (mirrors the reference layout).
const aboutRotations = [5, -3, 7, -6, 4, -8, 6, -4, 2];

// Add a diploma or certificate by placing a file in public/ and appending it here.
const certificates: AboutPhoto[] = [
  {
    src: "/certificates/hair-master-diploma.jpg",
    alt: {
      ru: "Диплом Hair Master Ольги Жгировой, Expert X",
      en: "Expert X Hair Master diploma awarded to Olga Zhgirova",
    },
  },
  {
    src: "/certificates/hair-master-certificate.jpg",
    alt: {
      ru: "Сертификат Hair Master Ольги Жгировой, Expert X",
      en: "Expert X Hair Master certificate awarded to Olga Zhgirova",
    },
  },
  {
    src: "/certificates/expert-1.webp",
    alt: {
      ru: "Программа обучения Hair Master, Expert X",
      en: "Expert X Hair Master training program",
    },
  },
  {
    src: "/certificates/expert-3.webp",
    alt: {
      ru: "Диплом Mini MBA по укладке, стрижке и окрашиванию волос",
      en: "Mini MBA diploma in hair styling, cutting and color design",
    },
  },
  {
    src: "/certificates/scalp-peelings.webp",
    alt: {
      ru: "Сертификат Expert X по пилингам кожи головы",
      en: "Expert X certificate in scalp peelings",
    },
  },
  {
    src: "/certificates/cold-reconstruction.webp",
    alt: {
      ru: "Сертификат Expert X по холодной реконструкции волос",
      en: "Expert X certificate in cold hair reconstruction",
    },
  },
  {
    src: "/certificates/trichology.jpg",
    alt: {
      ru: "Сертификат Expert X по трихологии Ольги Жгировой",
      en: "Expert X Trichology certificate awarded to Olga Zhgirova",
    },
  },
];

const homeCareConsult = SERVICES.find((service) => service.id === "home-care");

function toISODate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromISODate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Start times offered for `iso`, generated for the selected treatment's
// duration; for today only slots that haven't started yet are kept.
function availableSlots(iso: string, duration: number = MEETING_MINUTES, now = new Date()) {
  const slots = slotsForDuration(duration);
  const date = fromISODate(iso);
  if (date.getTime() !== startOfDay(now).getTime()) return slots;
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  return slots.filter((slot) => {
    const [hours, minutes] = slot.split(":").map(Number);
    return hours * 60 + minutes > minutesNow;
  });
}

function isDateOpen(iso: string, now = new Date()) {
  const date = fromISODate(iso);
  if (date.getDay() === 0) return false;
  if (date < startOfDay(now)) return false;
  // Saturday is by request: no slot grid, but the day can be requested.
  if (date.getDay() === 6) return true;
  return availableSlots(iso, MEETING_MINUTES, now).length > 0;
}

function ServiceRow({
  id,
  service,
  language,
  isOpen,
  onToggle,
  detailsLabel,
  includesLabel,
  suitableLabel,
}: {
  service: Service;
  language: Language;
  isOpen: boolean;
  onToggle: () => void;
  detailsLabel: string;
  includesLabel: string;
  suitableLabel: string;
  id?: string;
}) {
  const detailsId = "service-details-" + service.number;

  return (
    <article id={id} className={isOpen ? "service-card is-open" : "service-card"}>
      <div className="service-topline">
        <span>{service.number}</span>
        <span>{service.price[language]}</span>
      </div>
      <div className="service-body">
        <div className="service-title-row">
          <h3>{service.title[language]}</h3>
          <button
            className="service-toggle"
            type="button"
            aria-expanded={isOpen}
            aria-controls={detailsId}
            onClick={onToggle}
            aria-label={detailsLabel + ": " + service.title[language]}
          >
            <svg viewBox="0 0 12 8" aria-hidden="true">
              <path d="M1 1.5 L6 6.5 L11 1.5" />
            </svg>
          </button>
        </div>
        <div className="service-panel" id={detailsId} hidden={!isOpen}>
          <ul className="service-prices">
            {service.rates ? (
              service.rates.map((rate) => (
                <li key={rate.amount + rate.label[language]}>
                  <b>{rate.amount}</b>
                  <span>{rate.label[language]}</span>
                </li>
              ))
            ) : (
              <li>
                <b>{service.price[language]}</b>
              </li>
            )}
          </ul>
          {service.includes.length > 0 && (
            <>
              <p className="service-kicker">{includesLabel}</p>
              <ul className="service-details">
                {service.includes.map((item) => (
                  <li key={item.text[language]}>
                    {item.text[language]}
                    {item.children && (
                      <ul>
                        {item.children.map((child) => (
                          <li key={child[language]}>{child[language]}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {service.suitable && (
            <p className="service-suitable">
              <span>{suitableLabel}</span>
              {service.suitable[language]}
            </p>
          )}
          {service.note && (
            <p className="service-note">{service.note[language]}</p>
          )}
        </div>
      </div>
    </article>
  );
}

function ServiceSubItem({
  service,
  language,
  includesLabel,
  suitableLabel,
}: {
  service: Service;
  language: Language;
  includesLabel: string;
  suitableLabel: string;
}) {
  const priceText = service.rates
    ? service.rates.map((r) => r.amount + " " + r.label[language]).join(" · ")
    : service.price[language];
  const includesText = service.includes
    .map((item) => {
      const parts = [item.text[language]];
      if (item.children) {
        parts.push(item.children.map((child) => child[language]).join(" / "));
      }
      return parts.join(" · ");
    })
    .join(" · ");

  return (
    <li className="service-subitem">
      <div className="service-subitem-head">
        <h4>{service.title[language]}</h4>
        <span className="service-subitem-price">{priceText}</span>
      </div>
      {includesText && (
        <p className="service-subitem-includes">
          <span>{includesLabel}</span>
          {includesText}
        </p>
      )}
      {service.suitable && (
        <p className="service-subitem-suitable">
          <span>{suitableLabel}</span>
          {service.suitable[language]}
        </p>
      )}
      {service.note && <p className="service-subitem-note">{service.note[language]}</p>}
    </li>
  );
}

function upcomingOpenDays(count = 18, now = new Date()) {
  const days: string[] = [];
  const cursor = startOfDay(now);
  for (let step = 0; step < 80 && days.length < count; step += 1) {
    const iso = toISODate(cursor);
    if (isDateOpen(iso, now)) days.push(iso);
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

// The booking "open days" list depends on the viewer's local time (timezone +
// today), which differs between the server and the browser. Render an empty list
// on the server and populate it on the client so hydration never mismatches.
// The server snapshot must keep the same array identity across calls — React
// warns and re-renders endlessly when `useSyncExternalStore` returns a new one.
const EMPTY_OPEN_DAYS: string[] = [];
let openDaysCache: string[] | null = null;

function getOpenDays(): string[] {
  if (openDaysCache === null) openDaysCache = upcomingOpenDays();
  return openDaysCache;
}

function getServerOpenDays(): string[] {
  return EMPTY_OPEN_DAYS;
}

function subscribeToOpenDays(): () => void {
  return () => {};
}

function formatOpenDay(iso: string, language: Language) {
  const date = fromISODate(iso);
  const day = date.toLocaleDateString(
    language === "ru" ? "ru-RU" : "en-GB",
    {
      weekday: "short",
      day: "numeric",
      month: "long",
    },
  );
  if (date.getDay() !== 6) return day;
  return `${day} · ${language === "ru" ? "по запросу" : "by request"}`;
}

export default function Home({
  articles,
  initialLanguage,
}: {
  articles: JournalArticle[];
  initialLanguage: Language;
}) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [openService, setOpenService] = useState<string | null>(null);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [contactType, setContactType] = useState<ContactType>("phone");
  const [submittedWithEmail, setSubmittedWithEmail] = useState(false);

  const handleContactTypeKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const next: ContactType = contactType === "phone" ? "instagram" : "phone";
    setContactType(next);
    event.currentTarget.parentElement
      ?.querySelector<HTMLButtonElement>(`[data-contact-type="${next}"]`)
      ?.focus();
  };
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [busyFor, setBusyFor] = useState<{
    date: string;
    service: string;
    slots: string[];
  }>({
    date: "",
    service: "",
    slots: [],
  });
  const [aboutPhotoIndex, setAboutPhotoIndex] = useState(0);
  const [certificateIndex, setCertificateIndex] = useState(0);
  const aboutSwipeStart = useRef<number | null>(null);
  const certificateSwipeStart = useRef<number | null>(null);
  const galleryTrackRef = useRef<HTMLDivElement>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const articlesGridRef = useRef<HTMLDivElement>(null);
  const [journalScroll, setJournalScroll] = useState({ canPrev: false, canNext: false });

  const scrollGallery = (direction: -1 | 1) => {
    const track = galleryTrackRef.current;
    if (!track) return;
    const width = track.getBoundingClientRect().width;
    const current = Math.round(track.scrollLeft / width) - 1;
    const next = (current + direction + galleryImages.length) % galleryImages.length;
    track.scrollLeft = (next + 1) * width;
  };

  const updateGalleryScroll = (track: HTMLDivElement) => {
    const width = track.getBoundingClientRect().width;
    const position = track.scrollLeft;
    const count = galleryImages.length;
    const index = (Math.round(position / width) + count - 1) % count;

    if (position < 1 || position > (count + 1) * width - 1) {
      track.scrollLeft = (index + 1) * width;
    }
    setGalleryIndex(index);
  };

  useLayoutEffect(() => {
    const track = galleryTrackRef.current;
    if (!track) return;
    // Show the first photo before hydration, then enable the loop before paint.
    track.dataset.loopReady = "";
    track.scrollLeft = track.getBoundingClientRect().width;
  }, []);

  const updateJournalScroll = useCallback(() => {
    const el = articlesGridRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setJournalScroll({
      canPrev: el.scrollLeft > 2,
      canNext: el.scrollLeft < maxScroll - 2,
    });
  }, []);

  const scrollJournal = (direction: -1 | 1) => {
    const el = articlesGridRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(".article-card");
    const gap = 18;
    const step = (card?.offsetWidth ?? el.clientWidth) + gap;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  // The home-care CTA scrolls to the booking form, clears any previous
  // confirmation, and preselects the consult; `selectedService` stores the
  // localized label shown in the form.
  const pickHomeCare = () => {
    setSubmitted(false);
    setSubmitError(null);
    setSubmittedWithEmail(false);
    if (homeCareConsult) setSelectedService(homeCareConsult.title[language]);
  };

  const t = copy[language];
  const hasAboutPhotos = aboutPhotos.length > 1;

  const showAboutPhoto = (index: number) => {
    const count = aboutPhotos.length;
    setAboutPhotoIndex(((index % count) + count) % count);
  };

  const handleAboutPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!hasAboutPhotos) return;
    if ((event.target as HTMLElement).closest("button")) return;
    aboutSwipeStart.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  // The active photo follows the pointer through CSS variables set on the DOM
  // node, so a drag does not re-render the whole page on every move.
  const dragAboutPhoto = (carousel: HTMLElement, delta: number | null) => {
    const photo = carousel.querySelector<HTMLElement>(".about-photo.is-active");
    if (!photo) return;
    if (delta == null) {
      photo.classList.remove("is-dragging");
      photo.style.removeProperty("--dx");
      photo.style.removeProperty("--drot");
      return;
    }
    photo.classList.add("is-dragging");
    photo.style.setProperty("--dx", `${delta}px`);
    photo.style.setProperty("--drot", `${delta / 24}deg`);
  };

  const handleAboutPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (aboutSwipeStart.current == null) return;
    dragAboutPhoto(event.currentTarget, event.clientX - aboutSwipeStart.current);
  };

  const handleAboutPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (aboutSwipeStart.current == null) return;
    const delta = event.clientX - aboutSwipeStart.current;
    aboutSwipeStart.current = null;
    dragAboutPhoto(event.currentTarget, null);
    if (Math.abs(delta) < 48) return;
    showAboutPhoto(aboutPhotoIndex + (delta < 0 ? 1 : -1));
  };

  const certificate = certificates[certificateIndex];
  const hasCertificates = certificates.length > 1;

  const showCertificate = (index: number) => {
    const count = certificates.length;
    if (count === 0) return;
    setCertificateIndex(((index % count) + count) % count);
  };

  const handleCertificatePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!hasCertificates) return;
    if ((event.target as HTMLElement).closest("button, a")) return;
    certificateSwipeStart.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleCertificatePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (certificateSwipeStart.current == null) return;
    const delta = event.clientX - certificateSwipeStart.current;
    certificateSwipeStart.current = null;
    if (Math.abs(delta) < 48) return;
    showCertificate(certificateIndex + (delta < 0 ? 1 : -1));
  };

  const openDays = useSyncExternalStore(
    subscribeToOpenDays,
    getOpenDays,
    getServerOpenDays,
  );
  // The chosen treatment decides how long the visit is, which decides the
  // offered start times — so a treatment must be picked before a time.
  const serviceDuration = selectedService ? serviceMinutes(selectedService) : null;
  // Saturday visits are by request: the client asks for the day (optionally a
  // rough time of day), Olga proposes the exact time. No slot grid is shown.
  const saturdaySelected =
    selectedDate !== "" && fromISODate(selectedDate).getDay() === 6;
  const timeSlots =
    selectedDate && serviceDuration !== null && !saturdaySelected
      ? availableSlots(selectedDate, serviceDuration)
      : [];

  // Keep ?lang in the address bar so reloads, shared links, and the way back
  // from an article land in the same language.
  const changeLanguage = (next: Language) => {
    setLanguage(next);
    // Service labels are language-specific; drop the choice rather than keep a
    // value that no longer matches an option.
    setSelectedService("");
    const url = new URL(window.location.href);
    if (next === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    window.history.replaceState(window.history.state, "", url);
  };

  useEffect(() => {
    const el = articlesGridRef.current;
    if (!el) return;
    updateJournalScroll();
    el.addEventListener("scroll", updateJournalScroll, { passive: true });
    const observer = new ResizeObserver(updateJournalScroll);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", updateJournalScroll);
      observer.disconnect();
    };
  }, [updateJournalScroll, language]);

  // When a date + treatment are chosen, ask the server which of that day's
  // slots are already busy on Olya's calendar for the treatment's duration and
  // grey those out so they can't be picked. State is only written after the
  // async response, so the effect never sets state during render (avoids
  // react-hooks/set-state-in-effect).
  useEffect(() => {
    if (!selectedDate || serviceDuration === null || saturdaySelected) return;
    const daySlots = availableSlots(selectedDate, serviceDuration);
    if (daySlots.length === 0) return; // nothing to check; the form shows a hint
    let cancelled = false;
    const params = new URLSearchParams({
      date: selectedDate,
      slots: daySlots.join(","),
      minutes: String(serviceDuration),
    });
    fetch(`/api/bookings/availability?${params.toString()}`)
      .then((response) =>
        response.json().catch(() => ({ busy: [] as string[] })),
      )
      .then((json) => {
        if (cancelled) return;
        const busy = Array.isArray(json.busy) ? json.busy : [];
        setBusyFor({
          date: selectedDate,
          service: selectedService,
          slots: busy.filter((slot: string) => daySlots.includes(slot)),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setBusyFor({ date: selectedDate, service: selectedService, slots: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, selectedService, serviceDuration, saturdaySelected]);

  // Busy slots only apply to the date + treatment they were fetched for;
  // "checking" is true until a result has arrived for the current pair.
  const busyMatches =
    busyFor.date === selectedDate && busyFor.service === selectedService;
  const busySlots = busyMatches ? busyFor.slots : [];
  const slotsChecking =
    selectedDate !== "" && serviceDuration !== null && timeSlots.length > 0 && !busyMatches;

  const resetBooking = () => {
    setSubmitted(false);
    setSelectedDate("");
    setSelectedService("");
    setBusyFor({ date: "", service: "", slots: [] });
    setSubmitError(null);
    setSubmittedWithEmail(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      contactType,
      contact: String(data.get("contact") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      date: String(data.get("date") ?? "").trim(),
      time: String(data.get("time") ?? "").trim(),
      preferredWindow: String(data.get("preferredWindow") ?? "").trim(),
      service: String(data.get("service") ?? "").trim(),
      message: String(data.get("message") ?? "").trim(),
      language,
    };

    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response
        .json()
        .catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        status?: string;
      };
      if (!response.ok || json.ok === false) {
        throw new Error(json.error ?? `HTTP ${response.status}`);
      }
      setSubmittedWithEmail(payload.email !== "");
      setSubmitted(true);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : String(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main lang={language}>
      <SiteHeader
        onHome
        language={language}
        languageHrefs={{ ru: homeHref("ru"), en: homeHref("en") }}
        onLanguageChange={changeLanguage}
      />

      <section className="hero section-pad" id="top">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-line">
              <span className="eyebrow-dot" aria-hidden="true" />
              {t.hero.eyebrowRole}
            </span>
            <span className="eyebrow-line">
              <span className="eyebrow-dot" aria-hidden="true" />
              {t.hero.eyebrow}
            </span>
          </p>
          <h1>
            {t.hero.title} <em>{t.hero.titleEm}</em>
          </h1>
          <p className="hero-lead">{t.hero.lead}</p>
          <div className="hero-actions">
            <a className="button button-dark" href="#booking">
              {t.hero.choose} <span>↗</span>
            </a>
            <a className="text-link" href="#services">
              {t.hero.procedures} <span>↓</span>
            </a>
          </div>
          <div className="hero-notes">
            {t.hero.notes.map((note, index) => (
              <span key={note}>
                0{index + 1} <b>{note}</b>
              </span>
            ))}
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-image-wrap">
            <img
              src="/hero-hair.png"
              alt={t.hero.imageAlt}
              className="hero-image"
              fetchPriority="high"
            />
          </div>
          <div className="floating-note floating-note-top">
            <span className="note-icon">✦</span>
            <span>
              <b>{t.hero.noteTop}</b>
              <small>{t.hero.noteTopSmall}</small>
            </span>
          </div>
          <a
            className="floating-note floating-note-bottom"
            href={"#service-" + services[0].number}
            onClick={() => setOpenService(services[0].number)}
            aria-label={services[0].title[language]}
          >
            <span className="note-number">01</span>
            <span>
              <small>{t.hero.noteBottomSmall}</small>
              <b>{t.hero.noteBottom}</b>
            </span>
          </a>
        </div>
      </section>

      <div className="ticker" aria-label="Focus areas">
        <div className="ticker-track">
          {t.ticker.concat(t.ticker).map((item, index) => (
            <span key={item + index}>
              {item}
              <i>✳</i>
            </span>
          ))}
        </div>
      </div>

      <section className="about section-pad" id="about">
        <div className="section-intro">
          <p className="eyebrow">{t.about.label}</p>
        </div>

        <div
          className="about-carousel"
          role="region"
          aria-roledescription="carousel"
          aria-label={t.about.label}
          onPointerDown={handleAboutPointerDown}
          onPointerMove={handleAboutPointerMove}
          onPointerUp={handleAboutPointerUp}
          onPointerCancel={(event) => {
            aboutSwipeStart.current = null;
            dragAboutPhoto(event.currentTarget, null);
          }}
        >
          <div className="about-grid">
            <div className="about-stack">
              <div className="about-photos">
                {aboutPhotos.map((photo, index) => {
                  const dist = Math.min(
                    Math.abs(index - aboutPhotoIndex),
                    aboutPhotos.length -
                      Math.abs(index - aboutPhotoIndex)
                  );
                  const isActive = index === aboutPhotoIndex;
                  // Deeper cards fade + shrink so the inactive photos read as a
                  // layered, fanned stack behind the active card (reference look).
                  const opacity = isActive
                    ? 1
                    : dist === 1
                      ? 0.92
                      : dist === 2
                        ? 0.72
                        : dist === 3
                          ? 0.5
                          : 0;
                  const scale = isActive
                    ? 1
                    : dist === 1
                      ? 0.97
                      : dist === 2
                        ? 0.94
                        : 0.91;
                  const figureStyle: CSSProperties = { opacity, zIndex: 20 - dist };
                  (figureStyle as Record<string, string | number>)["--rot"] = `${
                    aboutRotations[index] ?? 0
                  }deg`;
                  (figureStyle as Record<string, string | number>)["--sc"] = scale;
                  return (
                    <figure
                      key={photo.src}
                      className={isActive ? "about-photo is-active" : "about-photo"}
                      style={figureStyle}
                      aria-hidden={!isActive}
                    >
                      <img
                        src={photo.src}
                        alt={isActive ? photo.alt[language] : ""}
                        className="about-image"
                        style={{ objectPosition: photo.position ?? "center" }}
                        loading={index < 2 ? "eager" : "lazy"}
                        draggable={false}
                      />
                    </figure>
                  );
                })}
              </div>
              <span className="image-caption">
                {t.about.caption.split("|").map((line) => (
                  <span key={line}>
                    {line}
                    <br />
                  </span>
                ))}
              </span>
            </div>

            <div className="about-panel">
              <p className="about-counter" aria-hidden="true">
                <span className="about-counter-current">
                  {String(aboutPhotoIndex + 1).padStart(2, "0")}
                </span>
                <span className="about-counter-sep" aria-hidden="true">
                  /
                </span>
                <span className="about-counter-total">
                  {String(aboutPhotos.length).padStart(2, "0")}
                </span>
              </p>

              <div className="about-copy">
                <p key={aboutPhotoIndex} aria-live="polite" className="about-slide-text">
                  {t.about.slides[aboutPhotoIndex]}
                </p>
                <div className="signature">
                  <span className="signature-line" />
                  <span>{t.about.signature}</span>
                </div>
              </div>

              <div className="about-nav">
                <button
                  type="button"
                  className="about-nav-btn about-nav-prev"
                  aria-label={t.about.prevSlide}
                  onClick={() => showAboutPhoto(aboutPhotoIndex - 1)}
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  className="about-nav-btn about-nav-next"
                  aria-label={t.about.nextSlide}
                  onClick={() => showAboutPhoto(aboutPhotoIndex + 1)}
                >
                  <span aria-hidden="true">›</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="process-row">
          <div className="process-label">{t.about.processLabel}</div>
          {t.about.process.map((step, index) => (
            <div className="process-step" key={step[0]}>
              <span>0{index + 1}</span>
              <b>{step[0]}</b>
              <small>{step[1]}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="services section-pad section-tint" id="services">
        <div className="services-heading">
          <div className="section-intro">
            <p className="eyebrow">{t.services.label}</p>
            <h2>
              {t.services.title} <em>{t.services.titleEm}</em>
            </h2>
          </div>
          <p className="heading-aside">{t.services.aside}</p>
        </div>
        <div className="services-list">
          {featuredServices.map((service) => (
            <ServiceRow
              key={service.number}
              service={service}
              language={language}
              id={"service-" + service.number}
              isOpen={openService === service.number}
              onToggle={() =>
                setOpenService((current) =>
                  current === service.number ? null : service.number,
                )
              }
              detailsLabel={t.services.details}
              includesLabel={t.services.includes}
              suitableLabel={t.services.suitable}
            />
          ))}
          <article
            className={
              extrasOpen ? "service-card service-more is-open" : "service-card service-more"
            }
          >
            <div className="service-topline">
              <span>{t.services.moreNumber}</span>
              <span>{t.services.morePrice[language]}</span>
            </div>
            <div className="service-body">
              <div className="service-title-row">
                <h3>{t.services.more}</h3>
                <button
                  className="service-toggle"
                  type="button"
                  aria-expanded={extrasOpen}
                  aria-controls="extra-services"
                  onClick={() => setExtrasOpen((open) => !open)}
                  aria-label={t.services.more}
                >
                  <svg viewBox="0 0 12 8" aria-hidden="true">
                    <path d="M1 1.5 L6 6.5 L11 1.5" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="service-extra-list" id="extra-services" hidden={!extrasOpen}>
              <ul className="service-subitems">
                {extraServices.map((service) => (
                  <ServiceSubItem
                    key={service.number}
                    service={service}
                    language={language}
                    includesLabel={t.services.includes}
                    suitableLabel={t.services.suitable}
                  />
                ))}
              </ul>
            </div>
          </article>
        </div>
        <div className="services-footnote">
          <span>{t.services.notSure}</span>
          <a href="#booking">
            {t.services.message} <span>↗</span>
          </a>
        </div>
      </section>

      <section className="instagram-strip section-pad">
        <div className="instagram-intro">
          <div className="instagram-badge">◎</div>
          <div>
            <p className="eyebrow">{t.instagram.label}</p>
            <h2>
              {t.instagram.title} <em>{t.instagram.titleEm}</em>
            </h2>
          </div>
        </div>
        <p className="instagram-copy">{t.instagram.text}</p>
        <a
          className="button button-outline"
          href="https://www.instagram.com/olga_zhgirova"
          target="_blank"
          rel="noreferrer"
        >
          {t.instagram.open} <span>↗</span>
        </a>
      </section>

      <section className="gallery section-pad" id="gallery">
        <div className="section-intro">
          <p className="eyebrow">{t.gallery.label}</p>
          <h2 id="gallery-title">{t.gallery.title}</h2>
        </div>
        <div className="gallery-carousel" role="region" aria-roledescription="carousel" aria-labelledby="gallery-title">
          <div
            className="gallery-track"
            id="gallery-track"
            ref={galleryTrackRef}
            onScroll={(event) => updateGalleryScroll(event.currentTarget)}
          >
            {gallerySlides.map((index, slot) => {
              const image = galleryImages[index];
              const isCopy = slot === 0 || slot === gallerySlides.length - 1;
              return (
                <figure
                  className="gallery-item"
                  key={isCopy ? `${image.src}-copy` : image.src}
                  data-loop-copy={isCopy ? "" : undefined}
                  aria-hidden={isCopy || index !== galleryIndex}
                >
                  <img
                    src={image.src}
                    alt={isCopy ? "" : t.gallery.alts[index]}
                    width={image.width}
                    height={image.height}
                    style={image.position ? { objectPosition: image.position } : undefined}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                </figure>
              );
            })}
          </div>
          <div className="gallery-nav">
            <button
              type="button"
              className="about-nav-btn gallery-nav-btn"
              aria-label={t.gallery.prevPhoto}
              aria-controls="gallery-track"
              onClick={() => scrollGallery(-1)}
            >
              <span aria-hidden="true">‹</span>
            </button>
            <span className="gallery-position" aria-live="polite">
              {galleryIndex + 1} / {galleryImages.length}
              <span className="sr-only">. {t.gallery.alts[galleryIndex]}</span>
            </span>
            <button
              type="button"
              className="about-nav-btn gallery-nav-btn"
              aria-label={t.gallery.nextPhoto}
              aria-controls="gallery-track"
              onClick={() => scrollGallery(1)}
            >
              <span aria-hidden="true">›</span>
            </button>
          </div>
        </div>
      </section>

      <section className="journal section-pad section-tint" id="journal">
        <div className="journal-heading">
          <div className="section-intro">
            <p className="eyebrow">{t.journal.label}</p>
            <h2>
              {t.journal.title} <em>{t.journal.titleEm}</em>
            </h2>
          </div>
          <div className="journal-heading-actions">
            <div className="journal-nav">
              <button
                type="button"
                className="about-nav-btn journal-nav-btn"
                aria-label={t.journal.prevArticle}
                disabled={!journalScroll.canPrev}
                onClick={() => scrollJournal(-1)}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                type="button"
                className="about-nav-btn journal-nav-btn"
                aria-label={t.journal.nextArticle}
                disabled={!journalScroll.canNext}
                onClick={() => scrollJournal(1)}
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>
          </div>
        </div>
        <div
          className="journal-carousel"
          role="region"
          aria-roledescription="carousel"
          aria-label={t.journal.label}
        >
          <div className="articles-grid" ref={articlesGridRef}>
            {articles.map((article, index) => {
              const card = localizeArticle(article, language);
              return (
                <article className="article-card" key={article.slug}>
                  <div className="article-number">
                    {String(index + 1).padStart(2, "0")}
                  </div>
                  <div lang={card.lang}>
                    <div className="article-meta">
                      <span>{card.tag}</span>
                      <span>{card.time}</span>
                    </div>
                    <h3>{card.title}</h3>
                    <p>{card.text}</p>
                  </div>
                  <a
                    href={journalArticlePath(article.slug, language)}
                    aria-label={t.journal.read + ": " + card.title}
                  >
                    {t.journal.read} <span>↗</span>
                  </a>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <HomeCareSection
        language={language}
        copy={t.homeCare}
        steps={PRODUCT_STEPS}
        shopHref={MONAT_SHOP_HREF}
        onBookConsult={pickHomeCare}
      />

      <section className="booking section-pad" id="booking">
        <div className="booking-heading">
          <p className="eyebrow eyebrow-light">
            <span className="eyebrow-dot" aria-hidden="true" />
            <span className="eyebrow-text">{t.booking.label}</span>
          </p>
          <h2>
            {t.booking.title} <em>{t.booking.titleEm}</em>
          </h2>
          <p>{t.booking.text}</p>
          <div className="booking-details">
            <a href={ADDRESS_MAPS_URL} target="_blank" rel="noreferrer">
              {t.booking.address} <span>↗</span>
            </a>
            <span>{t.booking.schedule}</span>
          </div>
        </div>
        <div className="booking-form-wrap">
          {submitError ? (
            <div className="form-error" role="alert">
              <p>{t.booking.errorText} {submitError}</p>
              <button
                className="text-link text-link-light"
                type="button"
                onClick={resetBooking}
              >
                {t.booking.retry} <span>↗</span>
              </button>
            </div>
          ) : submitted ? (
            <div className="form-success">
              <span className="success-mark">✓</span>
              <h3>{t.booking.successTitle}</h3>
              <p>
                {saturdaySelected
                  ? t.booking.successTextSaturday
                  : t.booking.successText}
              </p>
              <p className="booking-pending-note">
                {contactType === "instagram"
                  ? t.booking.successInstagram
                  : t.booking.successPhone}
                {submittedWithEmail ? ` ${t.booking.successEmail}` : ""}
              </p>
              <button
                className="text-link text-link-light"
                type="button"
                onClick={resetBooking}
              >
                {t.booking.another} <span>↗</span>
              </button>
            </div>
          ) : (
            <form className="booking-form" onSubmit={handleSubmit}>
              <label>
                <span>{t.booking.name}</span>
                <input
                  type="text"
                  name="name"
                  placeholder={t.booking.namePlaceholder}
                  required
                />
              </label>
              <div className="contact-field">
                <div
                  className="contact-type"
                  role="radiogroup"
                  aria-label={t.booking.contactTypeAria}
                >
                  {(["phone", "instagram"] as const).map((type, index) => (
                    <Fragment key={type}>
                      {index > 0 ? <span aria-hidden="true">/</span> : null}
                      <button
                        type="button"
                        role="radio"
                        className={contactType === type ? "is-active" : ""}
                        aria-checked={contactType === type}
                        tabIndex={contactType === type ? 0 : -1}
                        data-contact-type={type}
                        onClick={() => setContactType(type)}
                        onKeyDown={handleContactTypeKey}
                      >
                        {type === "phone"
                          ? t.booking.contactPhone
                          : t.booking.contactInstagram}
                      </button>
                    </Fragment>
                  ))}
                </div>
                <input type="hidden" name="contactType" value={contactType} />
                <label>
                  <span className="visually-hidden">{t.booking.contact}</span>
                  <input
                    key={contactType}
                    type={contactType === "phone" ? "tel" : "text"}
                    name="contact"
                    inputMode={contactType === "phone" ? "tel" : "text"}
                    autoComplete={contactType === "phone" ? "tel" : "off"}
                    autoCapitalize="none"
                    placeholder={
                      contactType === "phone"
                        ? t.booking.contactPhonePlaceholder
                        : t.booking.contactInstagramPlaceholder
                    }
                    required
                  />
                </label>
              </div>
              <label className="span-2">
                <span>
                  {t.booking.email} <small>{t.booking.optional}</small>
                </span>
                <input
                  type="email"
                  name="email"
                  placeholder={t.booking.emailPlaceholder}
                />
                <small className="form-hint">{t.booking.emailHint}</small>
              </label>
              <label className="span-2">
                <span>{t.booking.interest}</span>
                <select
                  name="service"
                  required
                  value={selectedService}
                  onChange={(event) => setSelectedService(event.target.value)}
                >
                  <option value="" disabled>
                    {t.booking.select}
                  </option>
                  {SERVICES.map((treatment) => (
                    <option key={treatment.id} value={treatment.title[language]}>
                      {treatment.hideDuration
                        ? treatment.title[language]
                        : `${treatment.title[language]} · ${formatDuration(treatment.minutes, language)}`}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t.booking.date}</span>
                <select
                  name="date"
                  required
                  value={selectedDate}
                  onChange={(event) => setSelectedDate(event.target.value)}
                >
                  <option value="" disabled>
                    {t.booking.pickDate}
                  </option>
                  {openDays.map((iso) => (
                    <option key={iso} value={iso}>
                      {formatOpenDay(iso, language)}
                    </option>
                  ))}
                </select>
              </label>
              {saturdaySelected ? (
                <label>
                  <span>
                    {t.booking.windowLabel} <small>{t.booking.optional}</small>
                  </span>
                  <select name="preferredWindow" defaultValue="" key={selectedDate}>
                    <option value="">{t.booking.windowAny}</option>
                    <option value="morning">{t.booking.windowMorning}</option>
                    <option value="afternoon">{t.booking.windowAfternoon}</option>
                    <option value="evening">{t.booking.windowEvening}</option>
                  </select>
                  <small className="form-hint">{t.booking.saturdayNote}</small>
                </label>
              ) : (
                <label>
                  <span>{t.booking.time}</span>
                  <select
                    name="time"
                    required
                    defaultValue=""
                    key={`${selectedDate}·${selectedService}`}
                    disabled={!selectedDate || serviceDuration === null || slotsChecking}
                  >
                    <option value="" disabled>
                      {serviceDuration === null ? t.booking.pickServiceFirst : t.booking.pickTime}
                    </option>
                    {timeSlots.map((slot) => {
                      const busy = busySlots.includes(slot);
                      return (
                        <option key={slot} value={slot} disabled={busy}>
                          {busy ? `${slot} · ${t.booking.busy}` : slot}
                        </option>
                      );
                    })}
                  </select>
                  {selectedDate && slotsChecking ? (
                    <small className="form-hint">{t.booking.checkingTime}</small>
                  ) : selectedDate &&
                    serviceDuration !== null &&
                    !slotsChecking &&
                    timeSlots.length === 0 ? (
                    <small className="form-hint">{t.booking.noSlots}</small>
                  ) : null}
                </label>
              )}
              <label className="span-2">
                <span>
                  {t.booking.message} <small>{t.booking.optional}</small>
                </span>
                <textarea
                  name="message"
                  placeholder={t.booking.messagePlaceholder}
                  rows={3}
                />
              </label>
              <button
                className="button button-light"
                type="submit"
                disabled={submitting}
              >
                {submitting ? t.booking.sending : t.booking.submit} <span>↗</span>
              </button>
              <p className="form-privacy">
                {t.booking.privacyLead}{" "}
                <a className="form-privacy-link" href={privacyHref(language)}>
                  {t.booking.privacyLink}
                </a>
                .
              </p>
            </form>
          )}
        </div>
      </section>

      <section className="certificates section-pad" id="certificates">
        <h2>{t.about.certificatesTitle}</h2>
        {certificate ? (
          <div
            className="about-slider certificate-slider"
            role="region"
            aria-roledescription="carousel"
            aria-label={t.about.certificatesTitle}
            onPointerDown={handleCertificatePointerDown}
            onPointerUp={handleCertificatePointerUp}
            onPointerCancel={() => {
              certificateSwipeStart.current = null;
            }}
          >
            <img
              key={certificate.src}
              src={certificate.src}
              alt={certificate.alt[language]}
              className="certificate-image"
              style={{ objectPosition: certificate.position ?? "center" }}
              loading="lazy"
              draggable={false}
            />
            {hasCertificates ? (
              <div className="certificate-controls">
                <button
                  type="button"
                  className="about-slider-btn about-slider-prev"
                  aria-label={t.about.prevCertificate}
                  onClick={() => showCertificate(certificateIndex - 1)}
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <div className="about-slider-dots">
                  {certificates.map((item, index) => (
                    <button
                      key={item.src}
                      type="button"
                      className={index === certificateIndex ? "is-active" : ""}
                      aria-label={`${t.about.certificate} ${index + 1}`}
                      aria-current={index === certificateIndex ? "true" : undefined}
                      onClick={() => showCertificate(index)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="about-slider-btn about-slider-next"
                  aria-label={t.about.nextCertificate}
                  onClick={() => showCertificate(certificateIndex + 1)}
                >
                  <span aria-hidden="true">›</span>
                </button>
              </div>
            ) : null}
            <p className="certificate-caption" aria-live="polite">{certificate.alt[language]}</p>
            <a className="text-link certificate-view" href={certificate.src} target="_blank" rel="noopener noreferrer">
              {t.about.viewCertificate}<span aria-hidden="true">↗</span>
            </a>
          </div>
        ) : null}
      </section>

      <footer className="site-footer section-pad">
        <SiteBrand href="#top" ariaLabel={siteHeaderCopy[language].brandAria} />
        <p>{t.footer.label}</p>
        <a
          className="footer-instagram"
          href="https://www.instagram.com/olga_zhgirova"
          target="_blank"
          rel="noreferrer"
        >
          Instagram <span>↗</span>
        </a>
        <a className="footer-privacy" href={privacyHref(language)}>
          {t.footer.privacy}
        </a>
        <span className="footer-note">{t.footer.copyright}</span>
      </footer>
    </main>
  );
}
