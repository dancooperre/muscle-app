import { OffCredit } from '../components/FoodSheet'
import { Card, LinkButton, Screen } from '../components/ui'

const A = ({ href, children }: { href: string; children: string }) => <a className="font-semibold text-accent underline" target="_blank" rel="noreferrer" href={href}>{children}</a>
/** Where the data comes from. Add new sources here. */
export default function Credits() {
  return (
    <Screen title="Sources and credits" action={<LinkButton to="/more" size="sm" icon="back">Settings</LinkButton>}>
      <Card><h2 className="font-bold">Built-in food list</h2><p className="mt-1 text-sm text-muted">U.S. Department of Agriculture, Agricultural Research Service. National Nutrient Database for Standard Reference, Release 28, now part of <A href="https://fdc.nal.usda.gov">FoodData Central</A>. Public domain.</p></Card>
      <Card><h2 className="font-bold">Scanned products</h2><p className="mt-1 text-sm text-muted">Looked up by barcode, kept on your phone for 90 days, and never mixed into our own list.</p><OffCredit /></Card>
      <Card><h2 className="font-bold">Food score and Daily Fuel</h2><p className="mt-1 text-sm text-muted">Our own formulas, made for building muscle. They are a guide, not medical advice.</p></Card>
      <Card><h2 className="font-bold">Barcode reader and QR codes</h2><p className="mt-1 text-sm text-muted"><A href="https://github.com/Sec-ant/barcode-detector">barcode-detector</A> and <A href="https://github.com/Sec-ant/zxing-wasm">zxing-wasm</A> (MIT), built on <A href="https://github.com/zxing-cpp/zxing-cpp">ZXing-C++</A> (Apache 2.0), and <A href="https://github.com/kazuhikoarase/qrcode-generator">qrcode-generator</A> (MIT).</p></Card>
    </Screen>
  )
}
