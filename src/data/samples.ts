export interface SamplePassage {
  id: string;
  label: string;
  description: string;
  text: string;
}

export const SAMPLE_PASSAGES: SamplePassage[] = [
  {
    id: 'factual-errors',
    label: 'Factual & Grammar Flaws',
    description: 'Contains wrong historical dates, science myths, and grammar mistakes',
    text: `The Eiffel Tower was built in 1920 in London as a permanent radio antenna, and it remain the tallest stone monument in the world today. Because water boils at 50 degrees Celsius at sea level, engineers had to use special cooling pipes during construction. Many peoples visits the tower every year, and their amazed by it's height and design.`,
  },
  {
    id: 'accurate-science',
    label: 'Accurate Research Note',
    description: 'Factually sound passage ready for concise summarization',
    text: `Photosynthesis converts light energy into chemical energy inside plant chloroplasts. During the light-dependent reactions, chlorophyll absorbs solar photons to split water molecules, releasing oxygen as a byproduct and generating ATP and NADPH. In the subsequent Calvin cycle, enzymes fix atmospheric carbon dioxide into three-carbon sugars that sustain plant growth and form the base of most terrestrial food webs.`,
  },
  {
    id: 'business-memo',
    label: 'Draft Memo (Needs Polish)',
    description: 'Accurate points with weak vocabulary, passive phrasing, and punctuation slips',
    text: `In Q3 our customer support team handled 14,200 tickets which was a big increase compared to the previous quarter. Even though the volume went up by 18%, average first response time dropped from 6.4 hours to 3.9 hours because of the new triage workflow. Moving forward we should keep investing in self-service guides so repetitive billing questions doesn't overwhelm agents during peak hours.`,
  },
];

export const SAMPLE_SUMMARY_AUDIT = {
  source: `NASA's James Webb Space Telescope launched on December 25, 2021, aboard an Ariane 5 rocket from Kourou, French Guiana. Operating primarily in the infrared spectrum near the Sun-Earth L2 Lagrange point roughly 1.5 million kilometers from Earth, Webb uses a 6.5-meter gold-coated beryllium primary mirror to observe the earliest galaxies formed after the Big Bang and study exoplanet atmospheres.`,
  flawedSummary: `Launched in January 2022 from Florida, the James Webb Space Telescope orbits only 150,000 kilometers from Earth and uses ultraviolet lenses to photograph nearby planets. Its 12-meter aluminum mirror have allowed astronomers to discover alien life on Mars.`,
};
