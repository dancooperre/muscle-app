/** Where the season rules, the test results and the full plan come from. Shown on the Credits page. */
export const SEASON_SOURCES = {
  season: { name: 'Lifting days by season: The Sport Journal', url: 'https://thesportjournal.org/article/resistance-training-among-competitive-mountain-bikers-and-adherence-to-recommended-training-guidelines/' },
  ronnestad: { name: 'Keeping strength in season: Rønnestad and others, 2011', url: 'https://nih.brage.unit.no/nih-xmlui/handle/11250/171044' },
  spiering: { name: 'The least training that keeps strength: Spiering and others, 2021', url: 'https://doi.org/10.1519/jsc.0000000000003964' },
  schumann: { name: 'Lifting and endurance together: Schumann and others, 2022', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/' },
  seitz: { name: 'Stronger legs and faster sprints: Seitz and others, 2014', url: 'https://link.springer.com/doi/10.1007/s40279-014-0227-1' },
  timing: { name: 'Stopwatch or electronic 40-yard times: Mann and others, 2015', url: 'https://journals.lww.com/nsca-jscr/Fulltext/2015/06000/Validity_and_Reliability_of_Hand_and_Electronic.7.aspx' },
  lockie: { name: 'College football test results: Lockie and others, 2016', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5968883' },
  bujnovsky: { name: 'Youth soccer test results: Bujnovsky and others, 2019', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6409586' },
  carbs: { name: 'Carbs for athletes: Gatorade Sports Science Institute, after Burke and others, 2011', url: 'https://www.gssiweb.org/gssiu_content/pdf/FINAL%20Carbohydrate%20Intake%20Recommendations%20for%20Athletes_6.3.21.pdf' },
  briggs: { name: 'Young players eat too little on hard days: Briggs and others, 2015', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4632420/' },
  aap: { name: 'Rest and overuse in young athletes: American Academy of Pediatrics', url: 'https://www.aafp.org/pubs/afp/issues/2007/1201/p1725.html' },
  gain: { name: 'Safe weight gain for young athletes: American Academy of Pediatrics', url: 'https://www.healthychildren.org/English/healthy-living/sports/Pages/Safe-Weight-Loss-and-Weight-Gain-for-Young-Athletes.aspx' },
} as const
export type SourceKey = keyof typeof SEASON_SOURCES
