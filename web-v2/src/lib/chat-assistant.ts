// Rule-based customer assistant for the Fajr Parsa public site (KAF-25 / PR #24).
// Answers ONLY from the site's own content: the service catalog (6 groups),
// the enquiry countries, the request flow and the contact panel. Client-side
// only: no backend, no network, no cost.
//
// Red lines (never break them):
// - never give a fixed price; prices are confirmed by the office after review.
// - never promise a visa will be issued; issuance is the destination's decision.
// - never take a payment; payment is arranged with the office.
// - a specific reservation, a document list, a processing time, or anything
//   uncertain hands the customer to the office on WhatsApp.
import { countryServices } from '../content/countries'
import { serviceGroups } from '../content/services'

// Owner-directed WhatsApp Business number for the assistant (0785867036).
// Note: the site's shared office-contact fallback (93777377774) is used by the
// request form; the assistant hands off to the Business number here.
export const CHAT_ASSISTANT_WHATSAPP = '93785867036'

export type ChatAssistantReply = {
  text: string
  whatsappText?: string
  suggestions?: string[]
}

type CountryAlias = { name: string; aliases: readonly string[] }

const countryAliases: readonly CountryAlias[] = [
  { name: 'ایران', aliases: ['ایران', 'تهران', 'مشهد', 'شیراز', 'اصفهان'] },
  { name: 'پاکستان', aliases: ['پاکستان', 'اسلام‌آباد', 'اسلام آباد', 'کراچی', 'لاهور'] },
  { name: 'امارات', aliases: ['امارات', 'دبی', 'دوبی', 'ابوظبی'] },
  { name: 'عمان', aliases: ['عمان', 'مسقط'] },
  { name: 'ترکیه', aliases: ['ترکیه', 'استانبول', 'انقره', 'آنکارا'] },
  { name: 'تاجیکستان', aliases: ['تاجیکستان', 'دوشنبه'] },
  { name: 'ازبکستان', aliases: ['ازبکستان', 'سمرقند', 'تاشکند'] },
  { name: 'قزاقستان', aliases: ['قزاقستان', 'آلماتی', 'آستانه'] },
  { name: 'روسیه', aliases: ['روسیه', 'مسکو', 'روسی'] },
  { name: 'چین', aliases: ['چین', 'پکن'] },
  { name: 'هند', aliases: ['هند', 'دهلی'] },
  { name: 'عربستان سعودی', aliases: ['عربستان', 'سعودی', 'مکه', 'مدینه', 'حج', 'عمره'] },
  { name: 'عراق', aliases: ['عراق', 'کربلا', 'نجف', 'بغداد'] },
  { name: 'مالیزیا', aliases: ['مالیزیا', 'مالزی', 'کوالالامپور'] },
  { name: 'مالدیو', aliases: ['مالدیو', 'ماله'] },
  { name: 'جاپان', aliases: ['جاپان', 'ژاپن', 'توکیو'] },
]

const serviceKeywords: readonly { title: string; keywords: readonly string[] }[] = [
  { title: 'ویزا و اقامت', keywords: ['ویزا', 'اقامت', 'تمدید', 'تغییر وضعیت'] },
  { title: 'دعوتنامه و تجارت', keywords: ['دعوتنامه', 'دعوت‌نامه', 'دعوت نامه', 'تجارت', 'تجارتی', 'نمایشگاه', 'سفر کاری', 'سجل'] },
  { title: 'پرواز و هتل', keywords: ['پرواز', 'تکت', 'بلیت', 'بلیط', 'هتل', 'بوکینگ', 'رزرو'] },
  { title: 'زیارت و کاروان', keywords: ['زیارت', 'کاروان', 'حج', 'عمره', 'عتبات'] },
  { title: 'اسناد و کنسولی', keywords: ['اسناد', 'ترجمه', 'تصدیق', 'سفارت', 'وقت سفارت', 'مدارک', 'فرم'] },
  { title: 'خدمات مکمل سفر', keywords: ['بیمه', 'ترانسفر', 'پشتیبان'] },
]

// Request flow, exact steps from the site's "مسیر درخواست" section.
const REQUEST_STEPS =
  'مسیر درخواست:\n۱. انتخاب خدمت — کشور، نوع خدمت و گزینه مناسب\n۲. زمان و تعداد مسافران — زمان تقریبی و تعداد همراهان\n۳. مرور درخواست — جزئیات را پیش از ارسال ببینید\n۴. گفت‌وگو با مشاور — ارسال انتخابی در واتساپ و هماهنگی با دفتر'

const OFFICE_CONTACT =
  'دفتر فجر پارسا:\n• آدرس: کابل، دشت برچی، مارکیت پیوند، منزل دوم، دفتر ۸۵\n• تلفن: 0775807016\n• ایمیل: fp.rpc.khwaja@gmail.com\nبرای گفت‌وگو مستقیم، از دکمهٔ واتساپ زیر استفاده کنید.'

const QUICK_SUGGESTIONS = ['ویزای ایران', 'تکت و هتل', 'چطور درخواست بدهم؟', 'قیمت چنده؟'] as const

function normalize(input: string): string {
  return input
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[ة]/g, 'ه')
    .replace(/[ً-ٖـ‌‍]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function includesAny(text: string, words: readonly string[]): boolean {
  const normalized = normalize(text)
  return words.some(word => normalized.includes(normalize(word)))
}

function findCountry(text: string): string | null {
  const known: Set<string> = new Set(countryServices.map(country => country.name))
  const normalized = normalize(text)
  for (const entry of countryAliases) {
    if (!known.has(entry.name)) continue
    if (entry.aliases.some(alias => normalized.includes(normalize(alias)))) return entry.name
  }
  return null
}

function findService(text: string): { title: string; desc: string; keywords: readonly string[] } | null {
  const normalized = normalize(text)
  for (const entry of serviceKeywords) {
    const group = serviceGroups.find(item => item.title === entry.title)
    if (!group) continue
    if (entry.keywords.some(keyword => normalized.includes(normalize(keyword)))) {
      return { title: group.title, desc: group.desc, keywords: entry.keywords }
    }
  }
  return null
}

function countriesForService(keywords: readonly string[]): string[] {
  return countryServices
    .filter(country =>
      country.services.some(service => keywords.some(keyword => normalize(service).includes(normalize(keyword)))),
    )
    .map(country => country.name)
}

function handoff(topic: string): { whatsappText: string } {
  return { whatsappText: `سلام، از دستیار سایت فجر پارسا پیام می‌دهم. پرسش من: ${topic}` }
}

export function answerChatAssistant(question: string): ChatAssistantReply {
  const text = question.trim()
  if (!text) {
    return {
      text: 'سلام! من دستیار فجر پارسا هستم. نام کشور یا خدمت را بنویسید تا معلومات همان را بگویم.',
      suggestions: [...QUICK_SUGGESTIONS],
    }
  }
  const country = findCountry(text)
  const service = findService(text)
  const context = [service?.title, country].filter(Boolean).join(' در ')

  // Red lines first: price, payment, visa promise, duration, documents.
  if (includesAny(text, ['قیمت', 'نرخ', 'هزینه', 'چنده', 'چند است', 'فیس', 'مصرف'])) {
    return {
      text: 'قیمت دقیق به مقصد، نوع خدمت و جزئیات درخواست بستگی دارد و دفتر پس از بررسی می‌گوید. در این گفت‌وگو قیمت قطعی داده نمی‌شود.',
      ...handoff(context ? `قیمت ${context}` : 'قیمت خدمات'),
      suggestions: ['چطور درخواست بدهم؟', 'آدرس دفتر کجاست؟'],
    }
  }
  if (includesAny(text, ['پرداخت', 'پول بدهم', 'پول بدم', 'حساب بانکی', 'کارت بانکی'])) {
    return {
      text: 'پرداخت در این گفت‌وگو انجام نمی‌شود. برای پرداخت و هماهنگی مالی، با دفتر در واتساپ در تماس شوید.',
      ...handoff('پرداخت و هماهنگی مالی'),
    }
  }
  if (includesAny(text, ['ویزا']) && includesAny(text, ['می‌شود', 'میشود', 'میشه', 'تضمین', 'حتمی', 'صد درصد', '۱۰۰', '100', 'صدور'])) {
    return {
      text: 'صدور ویزا به تصمیم سفارت و کشور مقصد است و فجر پارسا وعدهٔ صدور ویزا نمی‌دهد. دفتر پروندهٔ شما را بررسی می‌کند و شرایط را می‌گوید.',
      ...handoff(context || 'شرایط ویزا'),
    }
  }
  if (includesAny(text, ['چقدر طول', 'مدت زمان', 'چند روز طول', 'طول می‌کشد', 'طول میکشد'])) {
    return {
      text: 'مدت زمان به مقصد و نوع ویزا بستگی دارد و در سایت مشخص نشده است؛ دفتر پس از بررسی پرونده، زمان تقریبی را می‌گوید.',
      ...handoff(context || 'مدت زمان ویزا'),
    }
  }
  if (includesAny(text, ['مدارک', 'چه اسنادی', 'چی لازم', 'چه چیزهایی لازم', 'برای شروع'])) {
    return {
      text: 'فهرست دقیق مدارک به مقصد و نوع خدمت بستگی دارد و دفتر پس از بررسی پرونده می‌گوید. در گام اول به ارسال تصویر پاسپورت یا اسناد هویتی نیازی نیست.',
      ...handoff(context || 'مدارک لازم'),
      suggestions: ['چطور درخواست بدهم؟', 'آدرس دفتر کجاست؟'],
    }
  }
  if (includesAny(text, ['پیگیری', 'پرونده', 'رسید', 'وضعیت پرونده', 'کد رهگیری'])) {
    return {
      text: 'این صفحه وضعیت پرونده‌های مشتریان را نمایش نمی‌دهد. شمارهٔ پرونده یا اطلاعات درج‌شده در رسید را آماده کنید و با دفتر تماس بگیرید.',
      ...handoff('پیگیری پرونده'),
    }
  }

  if (country) {
    const record = countryServices.find(item => item.name === country)
    const services = record ? record.services.join('\n• ') : ''
    return {
      text: `${country} — خدمات قابل بررسی:\n• ${services}\n\nشرایط، مدارک و هزینهٔ دقیق هر درخواست پس از بررسی با دفتر مشخص می‌شود.`,
      suggestions: ['چطور درخواست بدهم؟', 'قیمت چنده؟'],
    }
  }

  if (service) {
    const countries = countriesForService(service.keywords)
    const countriesLine =
      countries.length > 0 ? `\n\nکشورهای قابل بررسی برای این خدمت: ${countries.join('، ')}.` : ''
    return {
      text: `${service.title}: ${service.desc}${countriesLine}\nبرای جزئیات کشور، نام کشور را بنویسید.`,
      suggestions: ['چطور درخواست بدهم؟', 'قیمت چنده؟'],
    }
  }

  if (includesAny(text, ['فقط یک خدمت', 'یک خدمت', 'تک خدمت'])) {
    return {
      text: 'بله؛ می‌توانید برای یک خدمت مشخص مانند ویزا، تکت یا هتل مشاوره بخواهید، یا دربارهٔ خدمات ترکیبی سؤال کنید.',
      suggestions: ['ویزای ایران', 'تکت و هتل'],
    }
  }
  if (includesAny(text, ['درخواست', 'ثبت‌نام', 'ثبت نام', 'مراحل', 'چطور', 'چگونه', 'از کجا شروع'])) {
    return { text: REQUEST_STEPS, suggestions: ['قیمت چنده؟', 'آدرس دفتر کجاست؟'] }
  }
  if (includesAny(text, ['آدرس', 'دفتر', 'تماس', 'تلفن', 'شماره تماس', 'کجاست', 'موقعیت', 'ایمیل'])) {
    return { text: OFFICE_CONTACT, ...handoff('تماس با دفتر') }
  }
  if (includesAny(text, ['خدمات', 'خدمت', 'چه خدماتی', 'چی کار'])) {
    return {
      text: `خدمات فجر پارسا:\n• ${serviceGroups.map(group => group.title).join('\n• ')}\n\nنام خدمت یا کشور را بنویسید تا جزئیات همان را بگویم.`,
      suggestions: ['ویزای ایران', 'تکت و هتل'],
    }
  }
  if (includesAny(text, ['مقصد', 'کشورها', 'کجا می‌شود رفت', 'لیست کشور'])) {
    return {
      text: `کشورهای قابل بررسی در سایت:\n${countryServices.map(item => item.name).join('، ')}\n\nنام کشور را بنویسید تا خدمات همان کشور را بگویم.`,
      suggestions: ['ویزای ایران', 'تکت و هتل'],
    }
  }
  if (includesAny(text, ['سلام', 'درود', 'صبح بخیر', 'عصر بخیر', 'شب بخیر', 'hello', 'hi'])) {
    return {
      text: 'سلام! من دستیار فجر پارسا هستم. از معلومات همین سایت پاسخ می‌دهم؛ قیمت دقیق، شرایط نهایی و صدور ویزا را دفتر تأیید می‌کند. چه کمکی می‌توانم بکنم؟',
      suggestions: [...QUICK_SUGGESTIONS],
    }
  }

  return {
    text: 'متوجه پرسش شما نشدم. می‌توانید نام کشور یا خدمت را بنویسید؛ یا مستقیم با دفتر در واتساپ گفت‌وگو کنید.',
    ...handoff(text.slice(0, 200)),
    suggestions: [...QUICK_SUGGESTIONS],
  }
}
