// The MONAT home-care shelf shown in the "Home care" section. The shelf follows
// the ritual, not the catalogue: concern-based steps in the order they happen.
// Product names stay in English — that is how RU-speaking clients say them too.
// Claims stay cosmetic (MONAT sells cosmetics, not medicine); the supplement
// item carries the БАД disclaimer.
import type { Localized } from "./messages";

export type ProductItem = {
  name: string;
  note: Localized;
  suits?: Localized;
};

export type ProductStep = {
  number: string;
  title: Localized;
  intro: Localized;
  items: ProductItem[];
};

// Olga's MONAT Market Partner storefront. Kept in one place so the home-care
// shelf and the structured data (lib/seo.ts) never point at different shops.
export const MONAT_SHOP_HREF = "https://olgazhgirova.mymonat.com";

export const PRODUCT_STEPS: ProductStep[] = [
  {
    number: "01",
    title: { ru: "Очищение", en: "Cleansing" },
    intro: {
      ru: "Мягкое очищение по типу волос — не «один шампунь на всех».",
      en: "A gentle wash matched to your hair type — not one shampoo for everyone.",
    },
    items: [
      {
        name: "Renew™ Shampoo",
        note: {
          ru: "Увлажняющий шампунь для волос средней и большей плотности: комплекс REJUVENIQE®, пантенол, гиалуронат.",
          en: "A moisturising wash for medium and thick hair: the REJUVENIQE® complex, panthenol, hyaluronate.",
        },
        suits: { ru: "для сухих, плотных или окрашенных волос", en: "for dry, thick, or coloured hair" },
      },
      {
        name: "Volumizing Revive™ Shampoo",
        note: {
          ru: "Лёгкий шампунь для тонких волос: чисто промывает и не утяжеляет, поддерживает объём.",
          en: "A lightweight wash for fine hair: cleanses properly without weighing it down, keeps the volume.",
        },
        suits: { ru: "для тонких волос без объёма", en: "for fine, flat hair" },
      },
    ],
  },
  {
    number: "02",
    title: { ru: "Кожа головы", en: "Scalp" },
    intro: {
      ru: "Основа ритуала: сначала очистить от накоплений, затем успокоить, затем поддержать корни ежедневно.",
      en: "The heart of the ritual: clear the buildup, calm the skin, then support the roots every day.",
    },
    items: [
      {
        name: "Scalp Purifying Scrub",
        note: {
          ru: "Скраб с яблочным уксусом, AHA-кислотами и розовой глиной: убирает себум и накопления, готовит кожу головы к уходу.",
          en: "A scrub with apple cider vinegar, AHAs, and pink clay: lifts sebum and buildup, preps the scalp for what follows.",
        },
        suits: { ru: "при жирности корней и накоплениях", en: "for oily roots and buildup" },
      },
      {
        name: "Scalp Comfort™ Rebalancing Serum",
        note: {
          ru: "Успокаивающая сыворотка для сухой и чувствительной кожи: увлажняет, приносит комфорт, уменьшает видимое шелушение.",
          en: "A soothing serum for dry, sensitive skin: hydrates, brings comfort, reduces visible flaking.",
        },
        suits: { ru: "при сухости, стянутости, раздражённости", en: "for dry, tight, sensitive scalps" },
      },
      {
        name: "IR Clinical™ Hair Thinning Defense Serum",
        note: {
          ru: "Ежедневная сыворотка для корней: кофеин, мелатонин и пептидный комплекс CAPIXYL™ — волосы выглядят более плотными и густыми.",
          en: "A daily root serum: caffeine, melatonin, and the CAPIXYL™ peptide complex — hair looks denser and fuller.",
        },
        suits: { ru: "когда волосы заметно поредели, пробор стал шире", en: "when hair looks thinner, the part is wider" },
      },
    ],
  },
  {
    number: "03",
    title: { ru: "Длина", en: "Lengths" },
    intro: {
      ru: "Маски и несмываемый уход — по состоянию: увлажнение, поддержка после окрашивания, защита от ломкости.",
      en: "Masks and leave-ins, chosen by condition: moisture, support after colour, protection against breakage.",
    },
    items: [
      {
        name: "Replenish™ Masque",
        note: {
          ru: "Интенсивное увлажнение и блеск для сухих волос — после солнца, фена и окрашивания.",
          en: "Intense moisture and shine for dry hair — after sun, heat, and colour.",
        },
        suits: { ru: "для сухих и тусклых волос", en: "for dry, dull hair" },
      },
      {
        name: "Damage Repair Bond Support Masque",
        note: {
          ru: "Поддержка структуры волоса после осветления и химии: меньше ломкости, ровная длина.",
          en: "Bond support for bleached and chemically treated hair: less breakage, more even lengths.",
        },
        suits: { ru: "для осветлённых и повреждённых волос", en: "for bleached or chemically treated hair" },
      },
      {
        name: "Bond IQ™ Peptide Therapy Leave-In Crème",
        note: {
          ru: "Несмываемый крем с пептидами на каждый день: меньше ломкости при расчёсывании и укладке.",
          en: "A daily peptide leave-in cream: less breakage when combing and styling.",
        },
        suits: { ru: "для окрашенной, хрупкой длины", en: "for coloured, fragile lengths" },
      },
      {
        name: "REJUVENIQE® Oil",
        note: {
          ru: "Тот самый фирменный эликсир: смесь растительных масел для длины, кончиков и кожи — и сердце салонных ритуалов.",
          en: "The signature elixir: a blend of plant oils for lengths, ends, and skin — and the heart of my in-chair rituals.",
        },
      },
    ],
  },
  {
    number: "04",
    title: { ru: "Поддержка изнутри", en: "From within" },
    intro: {
      ru: "О питании и анализах мы говорим на каждой встрече. Добавки — только поддержка, когда дефицитов нет; подбираю индивидуально.",
      en: "We talk nutrition and bloodwork at every visit. Supplements are support only — sensible when there are no deficiencies, and chosen individually.",
    },
    items: [
      {
        name: "MONAT THE IR™",
        note: {
          ru: "Ежедневный комплекс с биотином, пальмой сабаля и женьшенем — нутритивная поддержка волос.",
          en: "A daily complex with biotin, saw palmetto, and ginseng — nutritional support for hair.",
        },
        suits: {
          ru: "БАД. Не является лекарственным средством",
          en: "Dietary supplement — not intended to diagnose, treat, cure, or prevent any disease",
        },
      },
    ],
  },
];