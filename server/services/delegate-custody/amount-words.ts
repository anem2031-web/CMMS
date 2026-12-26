// Only integer halalas from the immutable statement are used for wording.
const ones = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
const feminine = ["", "واحدة", "اثنتان", "ثلاث", "أربع", "خمس", "ست", "سبع", "ثمانٍ", "تسع"];
const tens = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const hundreds = [
  "",
  "مائة",
  "مائتان",
  "ثلاثمائة",
  "أربعمائة",
  "خمسمائة",
  "ستمائة",
  "سبعمائة",
  "ثمانمائة",
  "تسعمائة",
];
const combine = (...parts: string[]) => parts.filter(Boolean).join(" و");

function part(n: number, f = false): string {
  const u = f ? feminine : ones;
  if (n < 10) return u[n];
  if (n === 10) return f ? "عشر" : "عشرة";
  if (n === 11) return f ? "إحدى عشرة" : "أحد عشر";
  if (n === 12) return f ? "اثنتا عشرة" : "اثنا عشر";
  if (n < 20) return (n === 18 && f ? "ثماني" : u[n % 10]) + (f ? " عشرة" : " عشر");
  if (n < 100) return combine(u[n % 10], tens[Math.floor(n / 10)]);
  return combine(hundreds[Math.floor(n / 100)], part(n % 100, f));
}
function denom(n: number, f: boolean): string {
  if (!n) return "";
  const unit = f ? "هللة" : "ريال";
  if (n === 1) return f ? "هللة واحدة" : "ريال واحد";
  if (n === 2) return f ? "هللتان" : "ريالان";
  if (n === 200) return "مائتا " + unit;
  const tail = n % 100;
  if (n > 100 && (tail === 1 || tail === 2)) return combine(part(n - tail), denom(tail, f));
  return (
    part(n, f) +
    " " +
    (tail >= 3 && tail <= 10 ? (f ? "هللات" : "ريالات") : !tail ? unit : f ? "هللة" : "ريالًا")
  );
}
const scales = [
  ["ألف", "ألفان", "آلاف"],
  ["مليون", "مليونان", "ملايين"],
  ["مليار", "ملياران", "مليارات"],
  ["تريليون", "تريليونان", "تريليونات"],
];
function scale(n: number, index: number, last: boolean): string {
  const [one, two, plural] = scales[index];
  if (n === 1) return one;
  if (n === 2) return last ? two.slice(0, -1) : two;
  if (n % 100 === 1 || n % 100 === 2) return combine(part(n - (n % 100)), scale(n % 100, index, last));
  return (
    (n === 200 ? "مائتا" : part(n)) +
    " " +
    (n % 100 >= 3 && n % 100 <= 10 ? plural : one + (last || n % 100 === 0 ? "" : "ًا"))
  );
}
export function amountWords(cents: number) {
  if (!Number.isSafeInteger(cents)) throw new Error("قيمة غير صالحة للتفقيط");
  if (!cents) return "فقط صفر ريال لا غير.";
  const r = Math.floor(Math.abs(cents) / 100);
  const segments: string[] = [];
  for (let j = scales.length - 1; j >= 0; j--) {
    const factor = 1000 ** (j + 1),
      n = Math.floor(r / factor) % 1000;
    if (n) segments.push(scale(n, j, r % factor === 0));
  }
  const whole = combine(...segments, denom(r % 1000, false)) + (r && r % 1000 === 0 ? " ريال" : "");
  return (
    "فقط " + (cents < 0 ? "سالب " : "") + combine(whole, denom(Math.abs(cents) % 100, true)) + " لا غير."
  );
}
