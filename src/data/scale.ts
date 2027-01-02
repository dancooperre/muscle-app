/**
 * The numbers newer scales show besides weight (Dan, January 1, 2027). One entry for each: a new number is one line here.
 * Ranges live in src/lib/scale.ts, and only where a source we could read has them. Masses are saved in kg.
 */
export type ScaleId = 'fat' | 'bmi' | 'visceral' | 'muscle' | 'water' | 'bone' | 'bmr' | 'metabolic' | 'skeletal' | 'subcutaneous' | 'protein'
export interface ScaleNumber {
  id: ScaleId
  label: string
  unit: '%' | 'mass' | 'kcal' | 'years' | ''
  /** the lowest and highest number we believe, as it is saved */
  lo: number
  hi: number
  /** what it is, in one plain line */
  what: string
  /** some scales show it as a weight and some as a part of it, so both can be typed */
  both?: boolean
  /** made for adults: never shown under 18 */
  adult?: boolean
  /** fewer scales have it, so it waits behind one button */
  rare?: boolean
}
export const SCALE_NUMBERS: ScaleNumber[] = [
  { id: 'fat', label: 'Body fat', unit: '%', lo: 2, hi: 75, both: true, what: 'The part of your weight that is fat. Everyone needs some.' },
  { id: 'muscle', label: 'Muscle mass', unit: 'mass', lo: 8, hi: 160, both: true, what: 'On most scales, everything that is not fat or bone. That includes water and organs, so a glass of water can move it.' },
  { id: 'bmi', label: 'BMI', unit: '', lo: 8, hi: 90, what: 'Your weight compared with your height. It cannot tell muscle from fat, so it is only a rough guide and often reads too high for people with a lot of muscle.' },
  { id: 'visceral', label: 'Visceral fat', unit: '', lo: 0.5, hi: 60, adult: true, what: 'A score for the fat deep in your belly, around your organs. Brands use different scores, so compare it only with your own.' },
  { id: 'water', label: 'Body water', unit: '%', lo: 20, hi: 85, both: true, what: 'The part of your weight that is water. It changes through the day with drinks, food, sweat and sleep.' },
  { id: 'bone', label: 'Bone mass', unit: 'mass', lo: 0.3, hi: 10, both: true, what: 'A guess of the minerals in your bones. It hardly ever changes, and it does not say how strong your bones are.' },
  { id: 'bmr', label: 'BMR', unit: 'kcal', lo: 500, hi: 5000, adult: true, what: 'The calories your body uses in a day of complete rest. Your plan uses its own formula, not this number.' },
  { id: 'metabolic', label: 'Metabolic age', unit: 'years', lo: 5, hi: 120, adult: true, what: 'Your BMR compared with the average of other ages. Some scales call it body age. Each brand has its own way, so take it lightly.' },
  { id: 'skeletal', label: 'Skeletal muscle', unit: '%', lo: 5, hi: 75, both: true, rare: true, what: 'Only the muscles you can train, such as your arms and legs. It is always lower than muscle mass.' },
  { id: 'subcutaneous', label: 'Fat under the skin', unit: '%', lo: 1, hi: 70, both: true, adult: true, rare: true, what: 'Also called subcutaneous fat: the fat you can pinch. It is part of your body fat.' },
  { id: 'protein', label: 'Protein', unit: '%', lo: 3, hi: 35, both: true, rare: true, what: 'The part of your weight that is protein, mostly in muscle. It is not the protein you eat.' },
]

/** Also on Credits. */
export const SCALE_SOURCES = {
  gallagher: { name: 'Gallagher and others, 2000', url: 'https://pubmed.ncbi.nlm.nih.gov/10966886/' },
  tanita: { name: 'the healthy range chart of Tanita', url: 'https://cdn.shopify.com/s/files/1/0047/1629/8274/files/Healthy_Range_Chart_Tracking_Pad_-_Non-Segmental_Monitor_fill.pdf' },
  withings: { name: 'Withings', url: 'https://support.withings.com/hc/en-us/articles/220035767-Body-Cardio-What-are-the-normal-ranges-for-' },
  cdc: { name: 'CDC', url: 'https://www.cdc.gov/bmi/faq/index.html' },
  accuracy: { name: 'a study of 3 smart scales, 2021', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8122302/' },
  compare: { name: 'Majmudar and others, 2022', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9243018' },
  methodist: { name: 'Houston Methodist', url: 'https://www.houstonmethodist.org/blog/articles/2022/apr/are-body-composition-scales-accurate/' },
  safety: { name: 'Withings on safety', url: 'https://support.withings.com/hc/ja/articles/14106527994385-Body-Smart-Frequently-asked-questions-about-safety' },
  kids: { name: 'Tanita on children', url: 'https://tanita.co.uk/bc-718' },
}
