import { OffCredit } from '../components/FoodSheet'
import { Card, LinkButton, Screen } from '../components/ui'

const A = ({ href, children }: { href: string; children: string }) => <a className="font-semibold text-accent underline" target="_blank" rel="noreferrer" href={href}>{children}</a>
/** Where the data comes from. Add new sources here. */
export default function Credits() {
  return (
    <Screen title="Sources and credits" action={<LinkButton to="/more" size="sm" icon="back">Settings</LinkButton>}>
      <Card><h2 className="font-bold">Exercise animations</h2>
        <p className="mt-1 text-sm text-muted">Animated for this app. The figure is based on <A href="https://sketchfab.com/3d-models/male-mesh-bodybuilder-a2f2a1642e074abd8acaf76b1f521aba">Male Mesh - Bodybuilder</A> by <A href="https://sketchfab.com/minglanders1">minglanders1</A>, licensed under <A href="http://creativecommons.org/licenses/by/4.0/">CC BY 4.0</A>. We re-rigged it, animated it, added fists and painted the muscle regions.</p>
        <p className="mt-2 text-sm text-muted">Muscle regions were mapped with <A href="https://github.com/Z-Anatomy/Models-of-human-anatomy">Z-Anatomy</A> by Gauthier Kervyn and Marcin Zielinski (<A href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</A>), derived from <A href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/">BodyParts3D</A>, © The Database Center for Life Science (<A href="https://creativecommons.org/licenses/by-sa/2.1/jp/">CC BY-SA 2.1 Japan</A>). Files converted by <A href="https://github.com/ArianArsenal/anatomy-explorer">ArianArsenal</A>.</p>
        <p className="mt-2 text-sm text-muted">Exercises without an animation link to how-to videos on YouTube. Those belong to their channels, which are named under each video.</p>
      </Card>
      <Card><h2 className="font-bold">Recipes and pictures</h2><p className="mt-1 text-sm text-muted">The recipes were written for this app, and their numbers are estimates from USDA food values. The meal pictures were made with AI in <A href="https://www.canva.com">Canva</A>, so they show an example and not a photo of the real dish.</p></Card>
      <Card><h2 className="font-bold">Built-in food list</h2><p className="mt-1 text-sm text-muted">U.S. Department of Agriculture, Agricultural Research Service. National Nutrient Database for Standard Reference, Release 28, now part of <A href="https://fdc.nal.usda.gov">FoodData Central</A>. Public domain.</p></Card>
      <Card><h2 className="font-bold">Scanned products</h2><p className="mt-1 text-sm text-muted">Looked up by barcode, kept on your phone for 90 days, and never mixed into our own list.</p><OffCredit /></Card>
      <Card><h2 className="font-bold">Food allergies</h2><p className="mt-1 text-sm text-muted">The list follows the 9 major allergens of the <A href="https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies">U.S. Food and Drug Administration</A> and the 14 of the <A href="https://www.food.gov.uk/business-guidance/allergen-guidance-for-food-businesses">UK Food Standards Agency</A>. Which foods often go together comes from <A href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11250430/">Warren and others, 2024</A>.</p></Card>
      <Card><h2 className="font-bold">Your day and snack ideas</h2><p className="mt-1 text-sm text-muted">How much room there is above your goal follows <A href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10620361/">Helms and others, 2023</A>. Protein in the evening: <A href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6415027">Snijders and others, 2019</A>.</p></Card>
      <Card><h2 className="font-bold">Food score and Daily Fuel</h2><p className="mt-1 text-sm text-muted">Our own formulas, made for building muscle. They are a guide, not medical advice.</p></Card>
      <Card><h2 className="font-bold">Letters</h2><p className="mt-1 text-sm text-muted"><A href="https://rsms.me/inter/">Inter</A>, <A href="https://fonts.google.com/specimen/Nunito">Nunito</A>, <A href="https://fonts.google.com/specimen/Archivo">Archivo</A> and <A href="https://www.brailleinstitute.org/freefont/">Atkinson Hyperlegible Next</A> by the Braille Institute, all under the SIL Open Font License.</p></Card>
      <Card><h2 className="font-bold">Barcode reader and QR codes</h2><p className="mt-1 text-sm text-muted"><A href="https://github.com/Sec-ant/barcode-detector">barcode-detector</A> and <A href="https://github.com/Sec-ant/zxing-wasm">zxing-wasm</A> (MIT), built on <A href="https://github.com/zxing-cpp/zxing-cpp">ZXing-C++</A> (Apache 2.0), and <A href="https://github.com/kazuhikoarase/qrcode-generator">qrcode-generator</A> (MIT).</p></Card>
    </Screen>
  )
}
