"use client";

import type { ProductStep } from "@/lib/home-care";
import type { Language } from "@/lib/messages";

export type HomeCareCopy = {
  label: string;
  title: string;
  titleEm: string;
  aside: string;
  monatNote: string;
  monatLink: string;
  ctaTitle: string;
  ctaText: string;
  ctaButton: string;
};

/**
 * The home-care shelf: concern-based ritual steps, the MONAT storefront link,
 * and a closing CTA that preselects the home-care consult in the booking form.
 */
export function HomeCareSection({
  language,
  copy,
  steps,
  shopHref,
  onBookConsult,
}: {
  language: Language;
  copy: HomeCareCopy;
  steps: ProductStep[];
  shopHref: string;
  onBookConsult: () => void;
}) {
  return (
    <section className="home-care section-pad" id="home-care">
      <div className="home-care-heading">
        <div className="section-intro">
          <p className="eyebrow">{copy.label}</p>
          <h2>
            {copy.title} <em>{copy.titleEm}</em>
          </h2>
        </div>
        <p className="heading-aside">{copy.aside}</p>
      </div>
      <div className="home-care-grid">
        {steps.map((step) => (
          <article className="home-care-step" key={step.number}>
            <span className="home-care-step-number">{step.number}</span>
            <h3>{step.title[language]}</h3>
            <p className="home-care-step-intro">{step.intro[language]}</p>
            <ul className="home-care-list">
              {step.items.map((item) => (
                <li className="home-care-item" key={item.name}>
                  <span className="home-care-name">{item.name}</span>
                  <p className="home-care-product-note">{item.note[language]}</p>
                  {item.suits ? <span className="home-care-suits">{item.suits[language]}</span> : null}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <p className="home-care-footnote">
        {copy.monatNote}{" "}
        <a href={shopHref} target="_blank" rel="noreferrer">
          {copy.monatLink} <span>↗</span>
        </a>
      </p>
      <div className="home-care-cta">
        <div>
          <h3>{copy.ctaTitle}</h3>
          <p>{copy.ctaText}</p>
        </div>
        <a className="button button-dark" href="#booking" onClick={onBookConsult}>
          {copy.ctaButton} <span>↗</span>
        </a>
      </div>
    </section>
  );
}