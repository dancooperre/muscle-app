/** Kind words for the daily check. `minor: false` = only for adults. Add a line to give people more variety. */
export type Mood = 'short' | 'tiny' | 'okay' | 'good' | 'sore'
export interface Pep { text: string; minor?: false }

export const PEP: Record<Mood, Pep[]> = {
  short: [
    { text: 'Short nights happen to everyone. Showing up on a day like this still counts in full.' },
    { text: 'One short night does not undo your progress. Keep the reps clean and let easy be easy.' },
    { text: 'You are tired, not weaker. Muscle takes weeks to build, and one night can not take it away.' },
    { text: 'A lighter workout today is a smart one. You are still in the game.' },
    { text: 'Do a little less, and do it well. That is what people who last for years do.' },
  ],
  tiny: [
    { text: 'That was a very short night. Rest is part of getting stronger, so be kind to yourself today.' },
    { text: 'Your only job today is to look after yourself. Your progress will wait for you.' },
  ],
  okay: [
    { text: 'A little under what you need, and still a day to be proud of.' },
    { text: 'Good enough to train. Warm up well and see how the first sets feel.' },
    { text: 'You do not need a perfect night to have a good workout.' },
  ],
  good: [
    { text: 'You slept well. Your body used that time to build muscle.' },
    { text: 'Rested and ready. This is a good day to chase one more clean rep.' },
    { text: 'That sleep was training too. Now go and use it.' },
    { text: 'Great night. Whatever is on the plan today, you have it in you.' },
  ],
  sore: [
    { text: 'Sore means you worked. Move gently, drink enough, and it will pass.' },
    { text: 'Your muscles are catching up. Going lighter today helps them do it.' },
  ],
}

export const SLEEP_TIPS: Pep[] = [
  { text: 'Go to bed and get up at the same time every day, also at the weekend.' },
  { text: 'Put your phone and other screens away 30 minutes before bed.' },
  { text: 'Keep your bedroom quiet, dark and cool.' },
  { text: 'Have your last big meal a few hours before bed. A small snack is fine.' },
  { text: 'Skip coffee and energy drinks in the afternoon and evening.', minor: false },
]
