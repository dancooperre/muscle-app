import { describe, expect, it } from 'vitest'
import { numbersFor } from './scale'
import { boxesOf, readScale, type Spot } from './scaleread'

/** Made-up screens. A piece of text at x, y (top left) with its letter height. */
const t = (text: string, x: number, y: number, h = 30): Spot => { const w = text.length * h * 0.5; return { text, x: x + w / 2, y: y + h / 2, w, h } }
const read = readScale
const short = (s: Spot[]) => Object.fromEntries(Object.entries(read(s)).map(([k, f]) => [k, `${f.v}${f.unit}`]))

describe('reading a screenshot of a scale app', () => {
  it('a list with the name on the left and the number on the right', () => {
    const rows = [['Weight', '182.4 lb'], ['BMI', '25.4'], ['Body Fat', '18.2%'], ['Fat-free Body Weight', '149.2 lb'], ['Subcutaneous Fat', '16.1%'], ['Visceral Fat', '7'], ['Body Water', '59.1%'], ['Skeletal Muscle', '52.8%'], ['Muscle Mass', '141.8 lb'], ['Bone Mass', '7.5 lb'], ['Protein', '18.7%'], ['BMR', '1,832 kcal'], ['Metabolic Age', '27']]
    expect(short([t('7:32', 40, 10), t('Jan 1, 2027', 300, 60), ...rows.flatMap(([a, b], i) => [t(a, 60, 200 + i * 90), t(b, 700, 200 + i * 90), t('Normal', 900, 204 + i * 90, 22)])])).toEqual({
      weight: '182.4lb', bmi: '25.4', fat: '18.2%', subcutaneous: '16.1%', visceral: '7', water: '59.1%', skeletal: '52.8%', muscle: '141.8lb', bone: '7.5lb', protein: '18.7%', bmr: '1832kcal', metabolic: '27years' })
  })
  const grid = (cells: [string, string][], up: boolean) => cells.flatMap(([name, n], i) => { const x = 60 + (i % 3) * 330, y = 500 + Math.floor(i / 3) * 190; return [t(name, x, up ? y + 60 : y, 26), t(n, x, up ? y : y + 45, 44)] })
  const cells: [string, string][] = [['BMI', '23.1'], ['Body fat', '24.6%'], ['Water', '52.3%'], ['Muscle mass', '45.1 kg'], ['Bone mass', '2.4 kg'], ['Visceral fat', '4'], ['BMR', '1390 kcal'], ['Body age', '31'], ['Protein', '16.2%']]
  const grids = { bmi: '23.1', fat: '24.6%', water: '52.3%', muscle: '45.1kg', bone: '2.4kg', visceral: '4', bmr: '1390kcal', metabolic: '31years', protein: '16.2%', weight: '63.2kg' }
  it('tiles with the number under or above the name, and a big weight without a name', () => {
    const big = [t('63.2', 400, 200, 130), t('kg', 670, 270, 40), t('-0.4 kg since last week', 380, 380, 26)]
    expect(short([...big, ...grid(cells, true)])).toEqual(grids)
    expect(short([...big, ...grid(cells, false)])).toEqual(grids)
  })
  it('the name and the number in one piece of text, and the same thing as a weight and a part', () => {
    expect(short([t('Weight 182.4 lb', 50, 100), t('Body fat 18.2% Normal', 50, 200), t('Body fat mass 33.2 lb', 50, 300), t('MUSCLE MASS% 77.7%', 50, 400), t('MUSCLE MASS 141.8 lb', 50, 500)])).toEqual({ weight: '182.4lb', fat: '18.2%', muscle: '141.8lb' })
  })
  it('stone, a comma for a point, and kilojoules', () => {
    expect(short([t('Weight', 50, 100), t('12 st 11.4 lb', 600, 100), t('Body fat', 50, 200), t('18,2 %', 600, 200), t('BMR', 50, 300), t('7665 kJ', 600, 300)])).toEqual({ weight: '179.4lb', fat: '18.2%', bmr: '1832kcal' })
  })
  it('an lb that was read as Ib or 1b', () => {
    expect(short([t('Weight', 50, 100), t('182.4', 600, 100), t('Ib', 690, 105, 20), t('Muscle mass', 50, 200), t('141.81b', 600, 200), t('Bone mass 7.5 Ibs', 50, 300)])).toEqual({ weight: '182.4lb', muscle: '141.8lb', bone: '7.5lb' })
  })
  it('no unit that could be read: their own weight tells pounds from kilos', () => {
    const s = [t('Weight', 50, 100), t('182.4', 600, 100), t('Muscle mass', 50, 200), t('141.8', 600, 200)], big = [t('82.7', 400, 100, 130), t('BMI', 50, 400), t('25.4', 50, 440)]
    expect(readScale(s, 80)).toEqual({ weight: { v: 182.4, unit: 'lb' }, muscle: { v: 141.8, unit: 'lb' } })
    expect(readScale(big, 80).weight).toEqual({ v: 82.7, unit: 'kg' })
    expect(readScale(s)).toEqual({}); expect(readScale(s, 120)).toEqual({}); expect(readScale(big).weight).toBeUndefined()
  })
  it('leaves out what is not clear instead of guessing', () => {
    // no unit for a weight anywhere, a range, a change, a goal, a missing number and a sentence
    expect(short([t('Muscle mass', 50, 100), t('64.3', 600, 100), t('BMI', 50, 200), t('18.5 - 25', 600, 200), t('Body fat', 50, 300), t('+0.4%', 600, 300), t('Goal weight', 50, 400), t('170', 600, 400), t('Bone mass', 50, 500), t('--', 600, 500), t('Your body fat is lower than most people', 50, 600), t('12%', 900, 600)])).toEqual({})
    expect(short([t('Body water', 50, 100), t('1.2%', 600, 100), t('Visceral fat', 50, 200), t('85', 600, 200)])).toEqual({})
    expect(short([t('Total Fat 3g', 50, 100), t('4%', 600, 100), t('Protein 48g', 50, 200)])).toEqual({})
  })
  it('fills the form in the unit of the app, and never what is not for their age', () => {
    const r = read([t('Weight', 50, 100), t('80 kg', 600, 100), t('Fat mass', 50, 200), t('14.4 kg', 600, 200), t('Muscle mass', 50, 300), t('78%', 600, 300), t('Visceral fat', 50, 400), t('7', 600, 400)])
    expect(boxesOf(r, numbersFor(30), 'imperial')).toEqual({ weight: '176.4', text: { fat: '31.7', muscle: '78', visceral: '7' }, flip: { fat: true, muscle: true, visceral: false } })
    expect(boxesOf(r, numbersFor(15), 'metric')).toEqual({ weight: '80', text: { fat: '14.4', muscle: '78' }, flip: { fat: true, muscle: true } })
  })
})
