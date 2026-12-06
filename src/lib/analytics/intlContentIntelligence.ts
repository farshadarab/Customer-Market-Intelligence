import * as XLSX from 'xlsx';
import type { CanonicalRecord, CanonicalService, SourceId } from './types.ts';
import {
  PERSONA_DEFINITIONS,
  SERVICE_LABELS_FA,
  STAGE_LABELS_FA,
} from './metricsEngine.ts';
import { scrubPii } from './normalizer.ts';

export type IntlContentScope = 'strict_international' | 'exclude_iran_domestic';

export interface ContentPersonaProfile {
  personaId: string;
  titleFa: string;
  titleEn: string;
  summaryFa: string;
  recordCount: number;
  uniquePeople: number;
  sharePct: number;
  paidOrInstallment: number;
  proposalOrSession: number;
  notFitCount: number;
  coreGoals: string[];
  topPainPoints: Array<{ painId: string; titleFa: string; count: number }>;
  objectionsAndFears: Array<{ objection: string; count: number }>;
  languageSignals: Array<{ label: string; count: number }>;
  readinessSignals: Array<{ label: string; count: number }>;
  messagingAngleFa: string;
  recommendedSocialFormats: string[];
  recommendedWebsiteAssets: string[];
  sampleQuotes: Array<{ recordId: string; field: string; quote: string }>;
}

export interface ContentPainPoint {
  painId: string;
  titleFa: string;
  titleEn: string;
  categoryFa: string;
  mentionCount: number;
  uniquePeopleCount: number;
  sharePct: number;
  affectedPersonas: Array<{ personaId: string; titleFa: string; count: number }>;
  customerLanguageTriggers: string[];
  socialMediaHooksFa: string[];
  websiteSeoTopicsFa: string[];
  sampleQuotes: Array<{ recordId: string; personaId: string; quote: string }>;
}

export interface ContentNeedItem {
  need: string;
  count: number;
  sharePct: number;
  paidOrInstallment: number;
  proposalOrSession: number;
  p1Count: number;
  p2Count: number;
  p3Count: number;
}

export interface CustomerQuestionTheme {
  themeId: string;
  questionClusterFa: string;
  intentFa: string;
  evidenceCount: number;
  relatedPainIds: string[];
  suggestedAnswerAngleFa: string;
  seoFaqSchemaQuestionFa: string;
  sampleVerbatimQuestions: Array<{ recordId: string; personaId: string; text: string }>;
}

export interface VerbatimCustomerQuestion {
  recordId: string;
  sourceId: SourceId;
  personaId: string;
  personaTitleFa: string;
  serviceFa: string;
  themeId: string;
  field: string;
  text: string;
}

export interface DestinationMarketItem {
  regionId: string;
  labelFa: string;
  labelEn: string;
  mentionCount: number;
  sharePct: number;
}

export interface ContentPillarBlueprint {
  pillarId: string;
  pillarTitleFa: string;
  targetPersonas: string[];
  corePainAddressedFa: string;
  weeklyCadenceSuggestionFa: string;
  socialPostIdeasFa: string[];
  websitePagesAndLeadMagnetsFa: string[];
  ctaAngleFa: string;
}

export interface IntlContentIntelligencePack {
  meta: {
    brand: string;
    scope: IntlContentScope;
    scopeLabelFa: string;
    generatedAt: string;
    piiStatus: 'anonymized_zero_pii';
    totalAllCrmRecords: number;
    excludedIranDomesticRecords: number;
    analyzedRecords: number;
    uniquePeople: number;
    recordsWithCleanCustomerText: number;
    sourceBreakdown: Array<{ sourceId: SourceId; count: number }>;
    exclusionNoteFa: string;
  };
  personas: ContentPersonaProfile[];
  painPoints: ContentPainPoint[];
  needs: ContentNeedItem[];
  questionThemes: CustomerQuestionTheme[];
  verbatimQuestions: VerbatimCustomerQuestion[];
  destinations: DestinationMarketItem[];
  contentPillars: ContentPillarBlueprint[];
}

const INTERNATIONAL_SIGNAL_RE =
  /مهاجرت|خارج|اروپا|آلمان|المان|کانادا|استرالیا|انگلستان|بریتانیا|لندن|هلند|امارات|دبی|دوبی|عمان|ترکیه|ارمنستان|ریموت|دلار|ارزی|بین.?الملل|جاب.?آفر|ویزا|آیلتس|ielts|remote|abroad|international|job\s*offer|germany|canada|europe|australia|visa|ats|linkedin|relocat|expat/i;

const DOMESTIC_ONLY_TEXT_RE =
  /استخدام در ایران|بازار کار ایران|شرکت‌های ایرانی|شرکت های ایرانی|مسیرهای استخدام در ایرن/i;

const URL_STRIP_RE = /https?:\/\/\S+|www\.\S+/gi;

const CANNED_SURVEY_PREFIX_RE =
  /^(بیش از نیمی از چالش|کمتر از نیمی از چالش|در حال حاضر در حوزه تخصصی|سابقه کاری دارم اما|بله، ترجیح می‌دهم|خیر، ترجیح|نوع همکاری شما بیشتر|کدام مورد|هنوز در حال بررسی|تجربه محدودی دارم|در حال حاضر زمان آزاد|چند درصد مسائل|کدام گزینه)/i;

const CANNED_EXACT_RE =
  /^(کار در شرکت داخلی|متوسط|متوسط رو به بالا|پیشرفته|ابتدایی|سایر|ایران|Other|Senior|Junior|Mid-level|Lead|Manager)$/i;

export function sanitizeContentQuote(raw: string): string {
  const scrubbed = scrubPii(raw || '')
    .replace(URL_STRIP_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!scrubbed || scrubbed.length < 18) return '';
  if (CANNED_SURVEY_PREFIX_RE.test(scrubbed) || CANNED_EXACT_RE.test(scrubbed)) return '';
  return scrubbed;
}

export function isIranDomesticRecord(r: CanonicalRecord): boolean {
  if (r.canonicalService === 'iran_technical_mentorship') return true;
  if (r.personaId === 'PERSONA_DOMESTIC_CAREER_SWITCHER') return true;
  const combined = `${r.rawService} ${r.sectionName}`;
  if (DOMESTIC_ONLY_TEXT_RE.test(combined) && !INTERNATIONAL_SIGNAL_RE.test(combined)) {
    return true;
  }
  return false;
}

export function isStrictInternationalRecord(r: CanonicalRecord): boolean {
  if (isIranDomesticRecord(r)) return false;
  if (
    r.canonicalService === 'job_offer_international' ||
    r.canonicalService === 'business_internationalization' ||
    r.canonicalService === 'work_experience_verification'
  ) {
    return true;
  }
  if (
    r.personaId === 'PERSONA_EXP_INT_SEEKER' ||
    r.personaId === 'PERSONA_B2B_FOUNDER_FREELANCER' ||
    r.personaId === 'PERSONA_WORK_CERT_NEEDER' ||
    r.personaId === 'PERSONA_JUNIOR_ASPIRANT'
  ) {
    return true;
  }
  const textBlob = [
    r.rawService,
    r.sectionName,
    ...r.customerStatements.map((s) => s.text),
  ].join(' ');
  return INTERNATIONAL_SIGNAL_RE.test(textBlob);
}

interface PainRule {
  painId: string;
  titleFa: string;
  titleEn: string;
  categoryFa: string;
  pattern: RegExp;
  needMatch?: string[];
  objectionMatch?: string[];
  triggers: string[];
  socialHooks: string[];
  seoTopics: string[];
}

const PAIN_RULES: PainRule[] = [
  {
    painId: 'PAIN_JOB_OFFER_DISCOVERY',
    titleFa: 'پیدا نکردن فرصت شغلی واقعی، ریجکت‌های مکرر و نرسیدن به مصاحبه بین‌المللی',
    titleEn: 'International Job Offer Discovery & Repeated Rejections',
    categoryFa: 'جستجوی شغل و قیف اپلای',
    pattern: /جاب.?آفر|job\s*offer|فرصت شغلی|ریجکت|reject|مهاجرت کاری|اپلای|apply|مصاحبه نمی|پاسخ نمی|پیدا کردن شغل/i,
    needMatch: ['دریافت جاب‌آفر و مهاجرت کاری بین‌المللی'],
    triggers: ['پیدا کردن فرصت شغلی و Job Offer', 'اپلای‌های بی‌نتیجه و ریجکت خودکار', 'مهاجرت کاری بدون واسطه'],
    socialHooks: [
      'چرا بعد از ارسال ۵۰ رزومه برای شرکت‌های اروپایی حتی یک ایمیل مصاحبه هم نمی‌گیری؟',
      'تفاوت استراتژی اپلای برای جاب‌آفر آلمان و کانادا در ۲۰۲۶ با روش سنتی ارسال رزومه انبوه',
      '۳ اشتباه مرگبار متخصصان سنیور ایرانی که باعث ریجکت شدن در فیلتر اولیه HR اروپا می‌شود',
    ],
    seoTopics: [
      'راهنمای جامع دریافت جاب‌آفر بین‌المللی و مهاجرت کاری برای متخصصان (۲۰۲۶)',
      'چرا رزومه‌های اپلای بین‌المللی ریجکت می‌شوند؟ تحلیل خطاهای رایج متقاضیان',
      'نقشه راه اپلای مستقیم در اروپا، آلمان، کانادا و استرالیا برای متخصصان باسابقه',
    ],
  },
  {
    painId: 'PAIN_WORK_EXPERIENCE_PROOF',
    titleFa: 'چالش اثبات و مستندسازی سابقه کار (خویش‌فرما، پروژه‌ای، دولتی یا بدون بیمه)',
    titleEn: 'Work Experience Verification & Documentation Barriers',
    categoryFa: 'مدارک شغلی و تطابق سابقه',
    pattern: /سابقه کار|تایید سابقه|تائید|مدرک|گواهی اشتغال|فیش حقوقی|خویش.?فرما|سازمان دولتی|بیمه|ارزیابی سابقه|verification|certificate|reference letter/i,
    needMatch: ['تایید سابقه کار و مدارک شغلی'],
    triggers: ['سابقه کار بدون بیمه یا خویش‌فرما', 'عدم پذیرش سابقه سازمان دولتی/پروژه‌ای در مهاجرت', 'نیاز به مستندسازی قانونی سابقه کار و پورتفولیو'],
    socialHooks: [
      '۵ سال سابقه کار پروژه‌ای یا فریلنسری داری ولی بیمه نداری؟ کارفرمای خارجی چطور سابقت رو قبول می‌کنه؟',
      'چرا سابقه کار در سازمان‌های خاص یا خویش‌فرمایی برای مهاجرت به استرالیا و اروپا به مشکل می‌خوره؟',
      'چک‌لیست مستندسازی قانونی و حرفه‌ای سوابق کاری و پروژه‌ها بدون نیاز به گواهی صوری',
    ],
    seoTopics: [
      'نحوه اثبات سابقه کار فریلنسری و خویش‌فرمایی برای کارفرمایان بین‌المللی و مهاجرت کاری',
      'ارزیابی و مستندسازی سوابق شغلی (Work Experience Verification) چه استانداردهایی دارد؟',
      'چطور گپ شغلی یا سابقه غیرمرتبط را در پرونده کاری بین‌المللی به‌درستی ارائه کنیم؟',
    ],
  },
  {
    painId: 'PAIN_ROADMAP_UNCERTAINTY',
    titleFa: 'سردرگمی، ندانستن نقطه شروع و تردید در انتخاب مسیر یا کشور مقصد',
    titleEn: 'Career Roadmap Clarity & Where-to-Start Paralysis',
    categoryFa: 'تصمیم‌گیری و نقشه راه',
    pattern: /از کجا.*شروع|سردرگم|مسیر شغلی|انتخاب مسیر|تغییر مسیر|تغییر شغل|کدوم کشور|کدام کشور|گزینه|بلاتکلیف|roadmap|career switch|confused/i,
    needMatch: ['انتخاب مسیر شغلی و کوچینگ تخصصی'],
    triggers: ['نمی‌دانم دقیقاً از کجا باید شروع کنم', 'تردید بین مهاجرت تحصیلی و کاری', 'تغییر مسیر شغلی برای بازار بین‌الملل'],
    socialHooks: [
      'اگر ۳+ سال سابقه کار داری و نمی‌دونی برای کار بین‌المللی از کجا شروع کنی، این نقشه ۴ مرحله‌ای رو ببین',
      'مهاجرت تحصیلی یا جاب‌آفر مستقیم؟ جدول تصمیم‌گیری بر اساس سن، سابقه کار و بودجه',
      'تغییر مسیر شغلی به AI، محصول یا دیتا برای ورود به بازار جهانی؛ از کجا باید استارت زد؟',
    ],
    seoTopics: [
      'نقشه راه قدم‌به‌قدم ورود به بازار کار بین‌المللی برای کسانی که نمی‌دانند از کجا شروع کنند',
      'مقایسه مهاجرت کاری مستقیم، کار ریموت دلاری و مسیر تحصیلی برای متخصصان',
      'ارزیابی آمادگی بین‌المللی (Career Readiness Assessment): چه پیش‌نیازهایی واقعاً حیاتی‌اند؟',
    ],
  },
  {
    painId: 'PAIN_ATS_RESUME_LINKEDIN',
    titleFa: 'ضعف رزومه استاندارد ATS، پروفایل لینکدین و نبود پورتفولیوی بین‌المللی',
    titleEn: 'ATS Resume, LinkedIn Positioning & Portfolio Optimization',
    categoryFa: 'برندینگ شخصی و ابزارهای اپلای',
    pattern: /رزومه|resume|cv\b|ats|لینکدین|linkedin|پورتفولیو|portfolio|پروفایل حرفه/i,
    needMatch: ['اصلاح رزومه، لینکدین و پورتفولیو'],
    triggers: ['فقط لینکدین دارم و نمی‌دانم مناسب بازار بین‌المللی هست یا نه', 'رد شدن رزومه توسط سیستم ATS', 'تبدیل شرح وظایف به دستاورد عددی'],
    socialHooks: [
      'فقط یک پروفایل لینکدین فارسی-انگلیسی داری؟ ۵ سیگنالی که ریکروتر اروپایی در ۶ ثانیه چک می‌کنه',
      'چرا رزومه‌ای که در ایران عالی جواب می‌ده، توی ATS شرکت‌های اروپایی امتیاز زیر ۳۰ می‌گیره؟',
      'قبل و بعد یک رزومه واقعی متخصص محصول/فنی برای جاب‌آفر بین‌المللی (چطور دستاوردها رو بازنویسی کنیم)',
    ],
    seoTopics: [
      'چک‌لیست استانداردسازی رزومه ATS و پروفایل لینکدین برای بازار کار اروپا و کانادا',
      'چگونه پورتفولیوی بین‌المللی بسازیم که نظر مدیر فنی خارجی را جلب کند؟',
      'اشتباهات رایج در نگارش رزومه انگلیسی و کاورلتر برای جاب‌آفر',
    ],
  },
  {
    painId: 'PAIN_ENGLISH_INTERVIEW',
    titleFa: 'چالش زبان انگلیسی کاری و اضطراب مصاحبه فنی و رفتاری بین‌المللی',
    titleEn: 'Workplace English & International Technical/Behavioral Interviews',
    categoryFa: 'زبان و آمادگی مصاحبه',
    pattern: /زبان|انگلیسی|آیلتس|ielts|مصاحبه|interview|مکالمه|speaking|behavioral|technical interview|mock/i,
    needMatch: ['تقویت زبان انگلیسی و مصاحبه بین‌المللی'],
    triggers: ['زبان و مصاحبه', 'سطح زبان متوسط برای محیط کاری بین‌المللی', 'ناتوانی در دفاع از پروژه‌ها در مصاحبه انگلیسی'],
    socialHooks: [
      'برای گرفتن جاب‌آفر بین‌المللی واقعاً آیلتس ۷.۵ لازمه یا توانایی ارائه تجربه در مصاحبه؟',
      '۵ سوال رفتاری (Behavioral) که ۹۰٪ مصاحبه‌کننده‌های اروپایی می‌پرسن و نحوه پاسخ با متد STAR',
      'چطور با زبان انگلیسی سطح متوسط (B1/B2) در مصاحبه فنی بین‌المللی حرفه‌ای ظاهر بشی؟',
    ],
    seoTopics: [
      'راهنمای آمادگی مصاحبه شغلی بین‌المللی (Behavioral & Technical) به زبان انگلیسی',
      'حداقل سطح زبان انگلیسی مورد نیاز برای جاب‌آفر آلمان، هلند، کانادا و کار ریموت',
      'شبیه‌سازی مصاحبه بین‌المللی (Mock Interview): پرتکرارترین سوالات و دام‌های پاسخ‌دهی',
    ],
  },
  {
    painId: 'PAIN_REMOTE_B2B_GLOBAL',
    titleFa: 'ورود به کار ریموت دلاری، فریلنسری جهانی و بین‌المللی‌سازی کسب‌وکار (B2B)',
    titleEn: 'Remote USD/EUR Income, Global Freelancing & B2B Internationalization',
    categoryFa: 'درآمد ارزی و توسعه بین‌المللی',
    pattern: /ریموت|remote|دلار|ارزی|فریلنس|freelanc|کسب.?وکار|استارتاپ|مشتری.*خارجی|ارمنستان|بین.?المللی.?سازی|b2b|export|client/i,
    needMatch: ['بین‌المللی‌سازی کسب‌وکار و فریلنسری ارزی'],
    triggers: ['کسب درآمد از پروژه‌ها و همکاری‌های بین‌المللی', 'جذب مشتری خارجی برای کسب‌وکار یا فریلنسری', 'ورود به همکاری Remote با شرکت‌های بین‌المللی'],
    socialHooks: [
      'چطور بدون مهاجرت فیزیکی، اولین قرارداد ریموت یا مشتری خارجی خودت رو بگیری؟',
      'تفاوت پوزیشن‌یابی برای کار ریموت بین‌المللی با اپلای ویزای کاری (کدوم سریع‌تر نتیجه می‌ده؟)',
      'چالش‌های واقعی توسعه کسب‌وکار و جذب مشتری B2B خارجی از مبدا منطقه‌ای و راهکارهای عملی آن',
    ],
    seoTopics: [
      'راهنمای جامع یافتن کار ریموت بین‌المللی و همکاری با شرکت‌های خارجی از راه دور',
      'بین‌المللی‌سازی کسب‌وکارهای خدماتی و دیجیتال: از انتخاب بازار هدف تا جذب اولین کلاینت خارجی',
      'چگونه به عنوان فریلنسر یا متخصص مستقل نرخ دلاری خود را استانداردسازی کنیم؟',
    ],
  },
  {
    painId: 'PAIN_TRUST_VISA_COST',
    titleFa: 'نگرانی از ریسک ویزا، اعتماد به نتیجه، هزینه دلاری/ریالی و شفافیت قرارداد',
    titleEn: 'Visa Risk, ROI Trust Barriers & Pricing/Installment Sensitivity',
    categoryFa: 'اعتماد، ویزا و حساسیت قیمتی',
    pattern: /هزینه|قیمت|گران|مالی|تخفیف|بورسیه|قسط|اقساط|ویزا|تضمین|ریسک|اعتماد|بازگشت|تحریم|پاسپورت|sanction|cost|price|visa/i,
    objectionMatch: [
      'نگرانی بابت ریسک نتیجه، ویزا یا اعتماد',
      'حساسیت قیمتی / مشکل مالی و توان پرداخت',
    ],
    triggers: ['نگرانی از تحریم و پاسپورت ایرانی در کار ریموت/ویزا', 'درخواست شفافیت هزینه، اقساط یا بورسیه', 'تردید نسبت به واقعی بودن خروجی قبل از پرداخت سنگین'],
    socialHooks: [
      'آیا با پاسپورت ایرانی هنوز می‌شه جاب‌آفر اروپا یا کار ریموت گرفت؟ واقعیت‌های ۲۰۲۶ بدون اغراق',
      'قبل از اینکه پول سنگین به هر پکیج مهاجرت کاری بدی، این ۵ سوال شفافیت رو از مشاور بپرس',
      'چرا ما به جای وعده تضمینی غیرواقعی، روی ارزیابی دقیق پیش‌شرط‌ها و مسیر مرحله‌ای تمرکز می‌کنیم؟',
    ],
    seoTopics: [
      'بررسی واقع‌بینانه ریسک‌های ویزا، تحریم و شانس موفقیت مهاجرت کاری متخصصان ایرانی',
      'چگونه یک سرویس منتورینگ بین‌المللی معتبر را از وعده‌های غیرواقعی تشخیص دهیم؟',
      'شفافیت هزینه‌ها و بازگشت سرمایه (ROI) در برنامه‌های آماده‌سازی جاب‌آفر بین‌المللی',
    ],
  },
  {
    painId: 'PAIN_TIME_AND_SKILL_GAP',
    titleFa: 'کمبود زمان شاغلین تمام‌وقت و شکاف مهارت عملی (AI، محصول، دیتا و فنی)',
    titleEn: 'Time Constraints for Full-Time Professionals & Practical Skill/AI Gaps',
    categoryFa: 'زمان‌بندی و ارتقای مهارت تخصصی',
    pattern: /وقت|زمان|شاغل|تمام.?وقت|پروژه واقعی|پروژه عملی|کارآموزی|هوش مصنوعی|دیتا|محصول|ai\b|machine learning|product|ui\/ux|سابقه.*ندارم|تازه.?کار/i,
    needMatch: ['مهارت‌های AI، دیتا، محصول و فنی', 'کارآموزی، پروژه واقعی و تجربه عملی'],
    objectionMatch: ['کمبود زمان یا تأخیر ورود به برنامه'],
    triggers: ['محدودیت زمان آزاد در هفته برای شاغلین', 'نیاز به پروژه عملی و به‌روزرسانی مهارت‌های AI/محصول/فنی', 'نداشتن سابقه کافی برای اپلای مستقیم'],
    socialHooks: [
      'شاغل تمام‌وقتی و هفته‌ای فقط ۵ ساعت وقت آزاد داری؟ برنامه ۱۲ هفته‌ای آمادگی برای جاب‌آفر بدون فرسودگی',
      'مهارت‌های AI و محصولی که کارفرماهای اروپایی در ۲۰۲۶ توی هر رزومه فنی/محصولی دنبالش می‌گردن',
      'اگر هنوز زیر ۲ سال سابقه کار داری، چرا نباید مستقیم برای جاب‌آفر اپلای کنی و به جاش چه کاری انجام بدی؟',
    ],
    seoTopics: [
      'برنامه‌ریزی واقع‌بینانه آمادگی جاب‌آفر برای متخصصان شاغل با زمان محدود هفتگی',
      'کدام مهارت‌های AI، دیتا و مدیریت محصول بیشترین تقاضا را در بازار کار جهانی دارند؟',
      'مسیر صحیح تازه‌واردان برای ساخت تجربه عملی پیش از اقدام برای مهاجرت کاری',
    ],
  },
];

const DESTINATION_RULES: Array<{ regionId: string; labelFa: string; labelEn: string; pattern: RegExp }> = [
  {
    regionId: 'DEST_REMOTE_GLOBAL',
    labelFa: 'کار ریموت و درآمد ارزی بین‌المللی',
    labelEn: 'Global Remote / USD-EUR',
    pattern: /ریموت|remote|دلار|ارزی|فریلنس|freelanc|مشتری.*خارجی/i,
  },
  {
    regionId: 'DEST_GERMANY',
    labelFa: 'آلمان (فرصت شغلی / بلوکارت / چنسن‌کارت)',
    labelEn: 'Germany',
    pattern: /آلمان|المان|germany|berlin|munich|chancenkarte|blue\s*card/i,
  },
  {
    regionId: 'DEST_EUROPE_GENERAL',
    labelFa: 'اروپا (سایر کشورهای شنگن و اتحادیه اروپا)',
    labelEn: 'Europe (EU / Schengen)',
    pattern: /اروپا|europe|شنگن|schengen|هلند|netherlands|فرانسه|اتریش|سوئد|فنلاند|ایتالیا|اسپانیا/i,
  },
  {
    regionId: 'DEST_AUSTRALIA',
    labelFa: 'استرالیا (اسکیل‌ورکر / جاب‌آفر)',
    labelEn: 'Australia',
    pattern: /استرالیا|australia|sydney|melbourne|acs\b|vetassess/i,
  },
  {
    regionId: 'DEST_CANADA',
    labelFa: 'کانادا (اکسپرس انتری / جاب‌آفر / تحصیلی به کاری)',
    labelEn: 'Canada',
    pattern: /کانادا|canada|toronto|vancouver|express\s*entry/i,
  },
  {
    regionId: 'DEST_UK',
    labelFa: 'انگلستان / بریتانیا',
    labelEn: 'United Kingdom',
    pattern: /انگلستان|بریتانیا|لندن|united\s*kingdom|\buk\b|\blondon\b/i,
  },
  {
    regionId: 'DEST_USA',
    labelFa: 'آمریکا',
    labelEn: 'United States',
    pattern: /آمریکا|امریکا|united\s*states|\busa\b/i,
  },
  {
    regionId: 'DEST_UAE_GULF',
    labelFa: 'امارات، دبی و کشورهای حوزه خلیج فارس',
    labelEn: 'UAE / Dubai / Gulf',
    pattern: /امارات|دبی|دوبی|عمان|قطر|uae|dubai|oman|qatar/i,
  },
  {
    regionId: 'DEST_ARMENIA_TURKEY',
    labelFa: 'ارمنستان و ترکیه (هاب منطقه‌ای و توسعه کسب‌وکار)',
    labelEn: 'Armenia & Turkey (Regional Hubs)',
    pattern: /ارمنستان|ایروان|armenia|yerevan|ترکیه|استانبول|turkey|istanbul/i,
  },
];

const PERSONA_CONTENT_META: Record<
  string,
  {
    titleEn: string;
    coreGoals: string[];
    messagingAngleFa: string;
    socialFormats: string[];
    websiteAssets: string[];
  }
> = {
  PERSONA_EXP_INT_SEEKER: {
    titleEn: 'Experienced International Job-Offer Seekers',
    coreGoals: [
      'دریافت جاب‌آفر مستقیم از شرکت‌های اروپایی، کانادایی یا استرالیایی',
      'استانداردسازی رزومه ATS، پروفایل لینکدین و استراتژی اپلای هدفمند',
      'آمادگی مصاحبه فنی/رفتاری انگلیسی و عبور از فیلترهای HR بین‌المللی',
    ],
    messagingAngleFa:
      'پیام کلیدی: شما تجربه تخصصی دارید، اما مدل ارائه آن با استاندارد ریکروترهای بین‌المللی هماهنگ نیست. تمرکز روی «مهندسی قیف اپلای، رزومه نتیجه‌محور و مصاحبه واقعی» به جای وعده‌های کلی مهاجرتی.',
    socialFormats: [
      'ریلز تحلیل قبل/بعد رزومه و پروفایل لینکدین (Teardown)',
      'کاروسل چک‌لیست اپلای در آلمان/اروپا/کانادا',
      'پست متنی لینکدین با کیس‌استادی واقعی مصاحبه و مذاکره حقوق',
    ],
    websiteAssets: [
      'لندینگ کلینیک ارزیابی آمادگی جاب‌آفر بین‌المللی (Assessment)',
      'مقالات Pillar سئو درباره رزومه ATS، مصاحبه بین‌المللی و استراتژی لینکدین',
      'چک‌لیست دانلودی (Lead Magnet) استانداردسازی پرونده اپلای بین‌المللی',
    ],
  },
  PERSONA_WORK_CERT_NEEDER: {
    titleEn: 'Work Experience Verification & Documentation Seekers',
    coreGoals: [
      'مستندسازی و تایید رسمی سوابق کاری (فریلنسری، پروژه‌ای، خویش‌فرمایی یا بدون بیمه)',
      'آماده‌سازی پرونده شغلی قابل استعلام برای کارفرمای خارجی یا ارزیابی مهاجرتی',
      'تبدیل پروژه‌های پراکنده به پورتفولیو و کارنامه حرفه‌ای معتبر',
    ],
    messagingAngleFa:
      'پیام کلیدی: شفافیت و اصالت قانونی در اثبات سابقه کار. آموزش نحوه مستندسازی صحیح پروژه‌ها، نامه‌های مرجع (Reference Letter) و مرزبندی شفاف با روش‌های غیرقانونی/صوری.',
    socialFormats: [
      'ریلز پرسش‌وپاسخ: چطور سابقه فریلنسری بدون بیمه را مستند کنیم؟',
      'کاروسل تفاوت مستندسازی قانونی سابقه کار با خطاهای ردکننده پرونده',
      'پست آموزشی ساختار صحیح Reference Letter و پورتفولیوی قابل استناد',
    ],
    websiteAssets: [
      'صفحه راهنمای کامل ارزیابی و مستندسازی سابقه کار بین‌المللی',
      'بخش FAQ تخصصی درباره سوابق پروژه‌ای، دولتی و خویش‌فرمایی',
    ],
  },
  PERSONA_B2B_FOUNDER_FREELANCER: {
    titleEn: 'B2B Founders, Growth Leads & Global Freelancers',
    coreGoals: [
      'کسب درآمد ارزی از پروژه‌های ریموت و مشتریان بین‌المللی',
      'بین‌المللی‌سازی کسب‌وکار، ساختاردهی فروش B2B و ورود به هاب‌های منطقه‌ای/جهانی',
      'استقرار فرایندهای جذب مشتری خارجی، پوزیشن‌یابی برند و قراردادهای بین‌المللی',
    ],
    messagingAngleFa:
      'پیام کلیدی: رشد درآمد ارزی با رویکرد اجرایی و بی‌تعارف (B2B Positioning، لینکدین اوت‌ریچ، ساختار قیمت‌گذاری دلاری و زیرساخت همکاری بین‌المللی).',
    socialFormats: [
      'پست‌های تحلیلی لینکدین درباره جذب اولین کلاینت خارجی B2B',
      'ویدئوهای کوتاه کیس‌استادی تغییر جایگاه از فریلنسر داخلی به پارتنر بین‌المللی',
      'رشته‌پست ساختار پروپوزال و قیمت‌گذاری دلاری خدمات',
    ],
    websiteAssets: [
      'لندینگ سرویس بین‌المللی‌سازی کسب‌وکار و همکاری‌های فرامرزی',
      'مقالات تخصصی لینکدین مارکتینگ B2B و ساختار قراردادهای بین‌المللی',
    ],
  },
  PERSONA_JUNIOR_ASPIRANT: {
    titleEn: 'Early-Career International Aspirants (Pre-Qualification Gap)',
    coreGoals: [
      'کشف مسیر واقع‌بینانه برای رسیدن به سطح قابل‌استخدام در بازار جهانی',
      'کسب تجربه پروژه‌ای واقعی و پر کردن شکاف سابقه کار و زبان',
    ],
    messagingAngleFa:
      'پیام کلیدی: صداقت کامل درباره پیش‌شرط‌های بازار بین‌المللی (چرا بدون ۲–۳ سال تجربه واقعی اپلای مستقیم شکست می‌خورد) و ارائه نقشه راه پلکانی برای آماده شدن.',
    socialFormats: [
      'ریلز هشدارآمیز و صادقانه: چرا الان برای جاب‌آفر اپلای نکنید؟',
      'کاروسل نقشه راه ۱۸ ماهه از جونیور تا آمادگی بازار بین‌الملل',
    ],
    websiteAssets: [
      'مقاله راهنمای پیش‌نیازهای واقعی مهاجرت کاری برای تازه‌واردان',
      'آزمون خودارزیابی رایگان (آیا الان برای جاب‌آفر آماده‌ام؟)',
    ],
  },
  PERSONA_CAREER_EXPLORER: {
    titleEn: 'International Career Switchers & Roadmap Explorers',
    coreGoals: [
      'تشخیص بهترین تخصص و کشور/بازار هدف متناسب با پیشینه فعلی',
      'تغییر مسیر شغلی هدفمند (مثلاً به AI، محصول، دیتا یا UX) برای آینده بین‌المللی',
    ],
    messagingAngleFa:
      'پیام کلیدی: تصمیم‌گیری مبتنی بر داده بازار جهانی، نه هیجان یا شایعات شبکه‌های اجتماعی. کمک به انتخاب مسیر کم‌ریسک و قابل‌اندازه‌گیری.',
    socialFormats: [
      'ویدئوهای مقایسه تخصص‌های پرتقاضا در بازار جهانی ۲۰۲۶',
      'کاروسل چارچوب انتخاب بین کار ریموت، مهاجرت کاری یا تغییر تخصص',
    ],
    websiteAssets: [
      'صفحه مشاوره ارزیابی و طراحی نقشه راه شغلی بین‌المللی',
      'مقالات راهنمای تغییر مسیر شغلی (Career Switch) به حوزه‌های پرتقاضای جهانی',
    ],
  },
  PERSONA_STUDENT_OR_JUNIOR: {
    titleEn: 'Students & Prospective Abroad Learners',
    coreGoals: [
      'آماده‌سازی مهارت و پورتفولیو برای کارآموزی یا ورود به بازار کار هم‌زمان با مهاجرت تحصیلی',
      'انتخاب مهارت‌های کاربردی بین‌المللی پیش از خروج از کشور یا حین تحصیل در خارج',
    ],
    messagingAngleFa:
      'پیام کلیدی: مدرک دانشگاهی به تنهایی در خارج شغل نمی‌آورد؛ ساخت پورتفولیوی استاندارد، لینکدین و زبان کاری را از همین حالا شروع کنید.',
    socialFormats: [
      'ریلز برای دانشجویان متقاضی/مقیم خارج: ۳ کاری که قبل از فارغ‌التحصیلی برای کارآموزی اروپا باید انجام دهی',
      'کاروسل ساخت رزومه دانشجویی استاندارد اروپا و کانادا',
    ],
    websiteAssets: [
      'مقاله راهنمای یافتن کارآموزی بین‌المللی برای دانشجویان ایرانی در خارج',
      'چک‌لیست آمادگی شغلی حین تحصیل در دانشگاه‌های خارجی',
    ],
  },
  PERSONA_UNCLASSIFIED: {
    titleEn: 'General International Inquiries (Needs Discovery)',
    coreGoals: [
      'کسب اطلاعات شفاف درباره خدمات بین‌المللی GoalEarn، شرایط ورود و هزینه',
    ],
    messagingAngleFa:
      'پیام کلیدی: شفاف‌سازی سریع خدمات، شرایط صلاحیت و گام اول ارزیابی تا کاربر مردد در کمتر از ۶۰ ثانیه مسیر خودش را پیدا کند.',
    socialFormats: ['پست‌های معرفی شفاف خدمات و سوالات متداول (FAQ)'],
    websiteAssets: ['صفحه راهنمای شروع سریع (Start Here) و FAQ جامع goalearnint.com'],
  },
};

interface QuestionThemeRule {
  themeId: string;
  questionClusterFa: string;
  intentFa: string;
  pattern: RegExp;
  relatedPainIds: string[];
  suggestedAnswerAngleFa: string;
  seoFaqSchemaQuestionFa: string;
}

const QUESTION_THEME_RULES: QuestionThemeRule[] = [
  {
    themeId: 'FAQ_ELIGIBILITY_START',
    questionClusterFa: 'آیا با سن، رشته، سابقه کار یا سطح زبان فعلی من شانس جاب‌آفر یا مهاجرت کاری دارم و از کجا شروع کنم؟',
    intentFa: 'ارزیابی صلاحیت اولیه (Qualification & First Step)',
    pattern: /شروع|آیا|میشه|میشود|شانس|سن|سالمه|رشته|شرایط|مناسب.*هست|از کجا|آمادگی/i,
    relatedPainIds: ['PAIN_ROADMAP_UNCERTAINTY', 'PAIN_JOB_OFFER_DISCOVERY'],
    suggestedAnswerAngleFa:
      'ارائه معیارهای واقعی ارزیابی (۳+ سال سابقه قابل‌اثبات، زبان B2+، هم‌خوانی تخصص با بازار هدف) و هدایت به فرم ارزیابی یا نقشه راه مرحله‌ای.',
    seoFaqSchemaQuestionFa: 'حداقل شرایط سابقه کار، سن و زبان برای دریافت جاب‌آفر بین‌المللی چیست؟',
  },
  {
    themeId: 'FAQ_WORK_EXPERIENCE_VERIFY',
    questionClusterFa: 'سابقه کار بدون بیمه، خویش‌فرمایی، دولتی یا فریلنسری چطور برای کارفرمای خارجی و مهاجرت قابل اثبات است؟',
    intentFa: 'مستندسازی و تایید سابقه کار (Work Proof)',
    pattern: /سابقه|بیمه|خویش.?فرما|دولتی|تایید|تائید|گواهی|فیش|قبول نمی|مستند/i,
    relatedPainIds: ['PAIN_WORK_EXPERIENCE_PROOF'],
    suggestedAnswerAngleFa:
      'توضیح روش‌های قانونی مستندسازی (قرارداد پروژه‌ای، پورتفولیو، تاییدیه کارفرما/کلاینت، ارزیابی مهارتی) و رد صریح هرگونه مدرک‌سازی صوری.',
    seoFaqSchemaQuestionFa: 'چگونه سابقه کار فریلنسری یا بدون بیمه را برای جاب‌آفر و مهاجرت کاری اثبات کنیم؟',
  },
  {
    themeId: 'FAQ_COST_SCHOLARSHIP_ROI',
    questionClusterFa: 'هزینه خدمات، شرایط اقساط، بورسیه یا تخفیف و میزان تضمین/بازگشت سرمایه چقدر است؟',
    intentFa: 'شفافیت قیمت، اقساط و ریسک مالی (Pricing & Trust)',
    pattern: /هزینه|قیمت|بورسیه|تخفیف|قسط|اقساط|مالی|تضمین|پکیج|قرارداد|چقدر/i,
    relatedPainIds: ['PAIN_TRUST_VISA_COST'],
    suggestedAnswerAngleFa:
      'شفاف‌سازی ساختار مرحله‌ای (ورود با ارزیابی/کلینیک کم‌ریسک پیش از تعهد بزرگ)، توضیح صادقانه درباره نبود «تضمین ویزا» و تمرکز روی خروجی‌های قابل اندازه‌گیری (رزومه، مصاحبه، قیف اپلای).',
    seoFaqSchemaQuestionFa: 'هزینه برنامه‌های آماده‌سازی جاب‌آفر و منتورینگ بین‌المللی چطور محاسبه می‌شود و آیا امکان پرداخت مرحله‌ای وجود دارد؟',
  },
  {
    themeId: 'FAQ_RESUME_LINKEDIN_INTERVIEW',
    questionClusterFa: 'چرا رزومه و لینکدین من پاسخ نمی‌گیرد و چطور برای مصاحبه انگلیسی بین‌المللی آماده شوم؟',
    intentFa: 'بهینه‌سازی ابزار اپلای و مصاحبه (ATS & Interview)',
    pattern: /رزومه|لینکدین|پورتفولیو|مصاحبه|زبان|انگلیسی|آیلتس|ats|linkedin|cv|interview/i,
    relatedPainIds: ['PAIN_ATS_RESUME_LINKEDIN', 'PAIN_ENGLISH_INTERVIEW'],
    suggestedAnswerAngleFa:
      'نمایش تفاوت استانداردهای ATS و لینکدین بین‌المللی با بازار داخلی، ساختار پاسخ‌گویی STAR و اهمیت تمرین مصاحبه شبیه‌سازی‌شده (Mock Interview).',
    seoFaqSchemaQuestionFa: 'چطور رزومه و پروفایل لینکدین خود را برای عبور از سیستم ATS شرکت‌های بین‌المللی بهینه کنیم؟',
  },
  {
    themeId: 'FAQ_REMOTE_AND_B2B',
    questionClusterFa: 'چطور از راه دور (Remote) پروژه یا شغل دلاری بگیریم یا کسب‌وکار خود را بین‌المللی کنیم؟',
    intentFa: 'درآمد ارزی ریموت و توسعه B2B جهانی',
    pattern: /ریموت|فریلنس|دلار|ارزی|کسب.?وکار|استارتاپ|مشتری.*خارجی|ارمنستان|همکاری.*بین.?الملل|remote|freelanc/i,
    relatedPainIds: ['PAIN_REMOTE_B2B_GLOBAL'],
    suggestedAnswerAngleFa:
      'تفکیک مسیر استخدام ریموت از فریلنسری پروژه‌ای و فروش B2B، معرفی کانال‌های جذب کلاینت خارجی و نکات کلیدی اعتمادسازی و تحویل حرفه‌ای.',
    seoFaqSchemaQuestionFa: 'بهترین مسیر برای یافتن کار ریموت بین‌المللی یا جذب مشتری خارجی برای متخصصان و کسب‌وکارها چیست؟',
  },
  {
    themeId: 'FAQ_CAREER_SWITCH_SKILL',
    questionClusterFa: 'چطور تغییر مسیر شغلی بدهم یا مهارت‌های AI، محصول، دیتا و نرم‌افزار را برای بازار جهانی یاد بگیرم؟',
    intentFa: 'تغییر مسیر شغلی و پر کردن شکاف مهارت (Upskilling)',
    pattern: /تغییر مسیر|تغییر شغل|یاد بگیرم|بوت.?کمپ|دوره|پروژه|هوش مصنوعی|برنامه نویسی|طراحی|محصول|ui\/ux|ai\b/i,
    relatedPainIds: ['PAIN_TIME_AND_SKILL_GAP', 'PAIN_ROADMAP_UNCERTAINTY'],
    suggestedAnswerAngleFa:
      'ارائه معیار انتخاب مهارت‌های پرتقاضا در بازار جهانی و توضیح اینکه چه زمانی ارتقای مهارت به تنهایی کافی است و چه زمانی نیاز به پروژه عملی و منتورینگ وجود دارد.',
    seoFaqSchemaQuestionFa: 'برای تغییر مسیر شغلی به سمت حوزه‌های پرتقاضای جهانی (مانند AI، محصول و نرم‌افزار) چه پیش‌نیازهایی لازم است؟',
  },
];

export function buildIntlContentIntelligencePack(
  allRecords: CanonicalRecord[],
  scope: IntlContentScope = 'strict_international',
  personaFilter?: string
): IntlContentIntelligencePack {
  const excludedIranDomesticRecords = allRecords.filter((r) => isIranDomesticRecord(r)).length;
  let cohort =
    scope === 'strict_international'
      ? allRecords.filter((r) => isStrictInternationalRecord(r))
      : allRecords.filter((r) => !isIranDomesticRecord(r));

  if (personaFilter && personaFilter !== 'ALL') {
    cohort = cohort.filter((r) => r.personaId === personaFilter);
  }

  const totalCount = cohort.length;
  const uniquePeople = new Set(cohort.map((r) => r.personKey)).size;

  // Pre-compute clean statements and full searchable blob per record
  const recordHelpers = cohort.map((r) => {
    const cleanStatements = r.customerStatements
      .map((s) => ({ field: s.field, text: sanitizeContentQuote(s.text) }))
      .filter((s) => s.text.length > 0);
    const fullText = [
      r.rawService,
      r.sectionName,
      r.specialtyDomain,
      r.experienceLevel,
      r.languageLevel,
      ...r.customerStatements.map((s) => s.text),
      ...r.internalNotes.map((n) => n.text),
      ...r.linkedComments.map((c) => c.content),
    ].join(' ');
    return { record: r, cleanStatements, fullText };
  });

  const recordsWithCleanCustomerText = recordHelpers.filter(
    (h) => h.cleanStatements.length > 0
  ).length;

  // Source breakdown
  const sourceCounts = new Map<SourceId, number>();
  for (const r of cohort) {
    sourceCounts.set(r.sourceId, (sourceCounts.get(r.sourceId) ?? 0) + 1);
  }
  const sourceBreakdown = [...sourceCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([sourceId, count]) => ({ sourceId, count }));

  // Pain points computation
  const painRecordsMap = new Map<string, typeof recordHelpers>();
  for (const rule of PAIN_RULES) {
    const matched = recordHelpers.filter(({ record, fullText }) => {
      if (rule.pattern.test(fullText)) return true;
      if (rule.needMatch?.some((n) => record.detectedNeeds.includes(n))) return true;
      if (rule.objectionMatch?.some((o) => record.detectedObjections.includes(o))) return true;
      return false;
    });
    painRecordsMap.set(rule.painId, matched);
  }

  const painPoints: ContentPainPoint[] = PAIN_RULES.map((rule) => {
    const matched = painRecordsMap.get(rule.painId) ?? [];
    const byPersona = new Map<string, number>();
    for (const h of matched) {
      byPersona.set(h.record.personaId, (byPersona.get(h.record.personaId) ?? 0) + 1);
    }
    const affectedPersonas = [...byPersona.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([personaId, count]) => ({
        personaId,
        titleFa: PERSONA_DEFINITIONS[personaId]?.titleFa ?? personaId,
        count,
      }));

    // Pick diverse narrative quotes matching this pain rule
    const seenTexts = new Set<string>();
    const sampleQuotes: Array<{ recordId: string; personaId: string; quote: string }> = [];
    for (const h of matched) {
      if (sampleQuotes.length >= 4) break;
      const bestStmt =
        h.cleanStatements.find(
          (s) =>
            rule.pattern.test(s.text) &&
            /توضیحات|description|چالش|هدف|زمینه/i.test(s.field)
        ) ??
        h.cleanStatements.find((s) => rule.pattern.test(s.text)) ??
        h.cleanStatements.find((s) => /توضیحات|description|چالش/i.test(s.field));
      if (!bestStmt) continue;
      const snippet = bestStmt.text.slice(0, 220);
      if (seenTexts.has(snippet)) continue;
      seenTexts.add(snippet);
      sampleQuotes.push({
        recordId: h.record.recordId,
        personaId: h.record.personaId,
        quote: snippet,
      });
    }

    return {
      painId: rule.painId,
      titleFa: rule.titleFa,
      titleEn: rule.titleEn,
      categoryFa: rule.categoryFa,
      mentionCount: matched.length,
      uniquePeopleCount: new Set(matched.map((m) => m.record.personKey)).size,
      sharePct: totalCount > 0 ? Number(((matched.length / totalCount) * 100).toFixed(1)) : 0,
      affectedPersonas,
      customerLanguageTriggers: rule.triggers,
      socialMediaHooksFa: rule.socialHooks,
      websiteSeoTopicsFa: rule.seoTopics,
      sampleQuotes,
    };
  }).sort((a, b) => b.mentionCount - a.mentionCount);

  // Personas computation
  const byPersonaHelpers = new Map<string, typeof recordHelpers>();
  for (const h of recordHelpers) {
    const arr = byPersonaHelpers.get(h.record.personaId) ?? [];
    arr.push(h);
    byPersonaHelpers.set(h.record.personaId, arr);
  }

  const personas: ContentPersonaProfile[] = [...byPersonaHelpers.entries()]
    .map(([personaId, list]) => {
      const def = PERSONA_DEFINITIONS[personaId] ?? PERSONA_DEFINITIONS.PERSONA_UNCLASSIFIED;
      const contentMeta = PERSONA_CONTENT_META[personaId] ?? PERSONA_CONTENT_META.PERSONA_UNCLASSIFIED;

      const objCounts = new Map<string, number>();
      const langCounts = new Map<string, number>();
      const readinessCounts = new Map<string, number>();
      const painCounts = new Map<string, number>();

      for (const h of list) {
        const r = h.record;
        for (const o of r.detectedObjections) {
          objCounts.set(o, (objCounts.get(o) ?? 0) + 1);
        }
        if (r.languageLevel && !/^\d{4,}$/.test(r.languageLevel) && r.languageLevel.length <= 75) {
          langCounts.set(r.languageLevel, (langCounts.get(r.languageLevel) ?? 0) + 1);
        }
        const readyStmt = r.customerStatements.find((s) => /آمادگی|وضعیت کاری/i.test(s.field));
        if (readyStmt && readyStmt.text.length <= 80 && !/https?:\/\//i.test(readyStmt.text)) {
          readinessCounts.set(readyStmt.text, (readinessCounts.get(readyStmt.text) ?? 0) + 1);
        }
        for (const rule of PAIN_RULES) {
          if (
            rule.pattern.test(h.fullText) ||
            rule.needMatch?.some((n) => r.detectedNeeds.includes(n)) ||
            rule.objectionMatch?.some((o) => r.detectedObjections.includes(o))
          ) {
            painCounts.set(rule.painId, (painCounts.get(rule.painId) ?? 0) + 1);
          }
        }
      }

      const topPainPoints = [...painCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([painId, count]) => ({
          painId,
          titleFa: PAIN_RULES.find((p) => p.painId === painId)?.titleFa ?? painId,
          count,
        }));

      const seenQuotes = new Set<string>();
      const sampleQuotes: Array<{ recordId: string; field: string; quote: string }> = [];
      for (const h of list) {
        if (sampleQuotes.length >= 3) break;
        const best =
          h.cleanStatements.find((s) => /توضیحات|description|چالش|هدف/i.test(s.field)) ??
          h.cleanStatements[0];
        if (!best) continue;
        const snippet = best.text.slice(0, 210);
        if (seenQuotes.has(snippet)) continue;
        seenQuotes.add(snippet);
        sampleQuotes.push({ recordId: h.record.recordId, field: best.field, quote: snippet });
      }

      return {
        personaId,
        titleFa: def.titleFa,
        titleEn: contentMeta.titleEn,
        summaryFa: def.summaryFa,
        recordCount: list.length,
        uniquePeople: new Set(list.map((h) => h.record.personKey)).size,
        sharePct: totalCount > 0 ? Number(((list.length / totalCount) * 100).toFixed(1)) : 0,
        paidOrInstallment: list.filter(
          (h) =>
            h.record.paymentStatus === 'paid' ||
            h.record.paymentStatus === 'partial_or_installment'
        ).length,
        proposalOrSession: list.filter(
          (h) =>
            h.record.canonicalStage === 'proposal_or_contract' ||
            h.record.canonicalStage === 'session_or_interview'
        ).length,
        notFitCount: list.filter(
          (h) => h.record.canonicalStage === 'not_fit_or_disqualified'
        ).length,
        coreGoals: contentMeta.coreGoals,
        topPainPoints,
        objectionsAndFears: [...objCounts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([objection, count]) => ({ objection, count })),
        languageSignals: [...langCounts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([label, count]) => ({ label, count })),
        readinessSignals: [...readinessCounts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([label, count]) => ({ label, count })),
        messagingAngleFa: contentMeta.messagingAngleFa,
        recommendedSocialFormats: contentMeta.socialFormats,
        recommendedWebsiteAssets: contentMeta.websiteAssets,
        sampleQuotes,
      };
    })
    .sort((a, b) => b.recordCount - a.recordCount);

  // Needs matrix (excluding the Iran-domestic need tag)
  const needMap = new Map<string, CanonicalRecord[]>();
  for (const r of cohort) {
    for (const n of r.detectedNeeds) {
      if (n === 'یافتن شغل و استخدام تخصصی در ایران') continue;
      const arr = needMap.get(n) ?? [];
      arr.push(r);
      needMap.set(n, arr);
    }
  }
  const needs: ContentNeedItem[] = [...needMap.entries()]
    .map(([need, list]) => ({
      need,
      count: list.length,
      sharePct: totalCount > 0 ? Number(((list.length / totalCount) * 100).toFixed(1)) : 0,
      paidOrInstallment: list.filter(
        (r) => r.paymentStatus === 'paid' || r.paymentStatus === 'partial_or_installment'
      ).length,
      proposalOrSession: list.filter(
        (r) =>
          r.canonicalStage === 'proposal_or_contract' ||
          r.canonicalStage === 'session_or_interview'
      ).length,
      p1Count: list.filter((r) => r.periodId === 'P1').length,
      p2Count: list.filter((r) => r.periodId === 'P2').length,
      p3Count: list.filter((r) => r.periodId === 'P3').length,
    }))
    .sort((a, b) => b.count - a.count);

  // Destinations breakdown
  const destinations: DestinationMarketItem[] = DESTINATION_RULES.map((dest) => {
    const count = recordHelpers.filter((h) => dest.pattern.test(h.fullText)).length;
    return {
      regionId: dest.regionId,
      labelFa: dest.labelFa,
      labelEn: dest.labelEn,
      mentionCount: count,
      sharePct: totalCount > 0 ? Number(((count / totalCount) * 100).toFixed(1)) : 0,
    };
  })
    .filter((d) => d.mentionCount > 0)
    .sort((a, b) => b.mentionCount - a.mentionCount);

  // Extract genuine anonymized verbatim customer questions & inquiries
  const verbatimQuestions: VerbatimCustomerQuestion[] = [];
  const seenQuestionTexts = new Set<string>();
  const questionCueRe =
    /[؟?]|چطور|چگونه|آیا|میشه|میشود|می‌شه|می‌شود|می‌خوام بدونم|سوال|شرایط|هزینه|قبول نمی|چکار باید|نمی‌دانم|نمیدونم|از کجا/i;

  for (const h of recordHelpers) {
    const r = h.record;
    const narrativeStmts = h.cleanStatements.filter((s) =>
      /توضیحات|description|چالش|هدف|زمینه|سوال|نیاز/i.test(s.field)
    );
    const candidatePool = narrativeStmts.length > 0 ? narrativeStmts : h.cleanStatements;
    const picked =
      candidatePool.find((s) => questionCueRe.test(s.text) && s.text.length >= 25) ??
      narrativeStmts.find((s) => s.text.length >= 45);
    if (!picked) continue;

    const cleanSnippet = picked.text.slice(0, 280);
    if (seenQuestionTexts.has(cleanSnippet)) continue;
    seenQuestionTexts.add(cleanSnippet);

    const matchedTheme =
      QUESTION_THEME_RULES.find((t) => t.pattern.test(cleanSnippet)) ??
      QUESTION_THEME_RULES[0];

    verbatimQuestions.push({
      recordId: r.recordId,
      sourceId: r.sourceId,
      personaId: r.personaId,
      personaTitleFa: PERSONA_DEFINITIONS[r.personaId]?.titleFa ?? r.personaId,
      serviceFa: SERVICE_LABELS_FA[r.canonicalService as CanonicalService] ?? r.canonicalService,
      themeId: matchedTheme.themeId,
      field: picked.field,
      text: cleanSnippet,
    });
  }

  // Categorized FAQ themes grounded in cohort records + verbatim excerpts
  const questionThemes: CustomerQuestionTheme[] = QUESTION_THEME_RULES.map((rule) => {
    const matchingRecords = recordHelpers.filter((h) => rule.pattern.test(h.fullText));
    const matchingVerbatim = verbatimQuestions
      .filter((q) => q.themeId === rule.themeId)
      .slice(0, 5)
      .map((q) => ({ recordId: q.recordId, personaId: q.personaId, text: q.text }));

    return {
      themeId: rule.themeId,
      questionClusterFa: rule.questionClusterFa,
      intentFa: rule.intentFa,
      evidenceCount: matchingRecords.length,
      relatedPainIds: rule.relatedPainIds,
      suggestedAnswerAngleFa: rule.suggestedAnswerAngleFa,
      seoFaqSchemaQuestionFa: rule.seoFaqSchemaQuestionFa,
      sampleVerbatimQuestions: matchingVerbatim,
    };
  }).sort((a, b) => b.evidenceCount - a.evidenceCount);

  // Actionable Content Pillars for goalearnint.com
  const contentPillars: ContentPillarBlueprint[] = [
    {
      pillarId: 'PILLAR_01_INTL_JOB_ENGINEERING',
      pillarTitleFa: 'مهندسی جاب‌آفر بین‌المللی، رزومه ATS و مصاحبه (ستون اصلی جذب)',
      targetPersonas: ['PERSONA_EXP_INT_SEEKER', 'PERSONA_CAREER_EXPLORER'],
      corePainAddressedFa:
        'ریجکت‌های مکرر، ضعف رزومه/لینکدین بین‌المللی و اضطراب مصاحبه انگلیسی',
      weeklyCadenceSuggestionFa: '۲ ریلز/ویدئو کوتاه + ۲ پست لینکدین + ۱ مقاله SEO عمیق در هفته',
      socialPostIdeasFa: [
        'نقد و اصلاح زنده یک رزومه واقعی (ناشناس) برای بازار کار آلمان و اروپا',
        'چرا ۶۰ ثانیه اول مصاحبه HR اروپایی سرنوشت اپلای شما را تعیین می‌کند؟',
        'چک‌لیست لینکدین برای دیده‌شدن توسط ریکروترهای اروپا و کانادا',
      ],
      websitePagesAndLeadMagnetsFa: [
        'صفحه ارزیابی رایگان آمادگی جاب‌آفر (International Readiness Quiz)',
        'مقاله جامع استاندارد رزومه ATS برای بازار کار اروپا و کانادا (goalearnint.com/blog)',
      ],
      ctaAngleFa: 'دعوت به جلسه/کلینیک تشخیصی ۱۸۰ دقیقه‌ای یا ارزیابی رایگان پروفایل بین‌المللی',
    },
    {
      pillarId: 'PILLAR_02_EXPERIENCE_PROOF',
      pillarTitleFa: 'مستندسازی و اثبات قانونی سابقه کار و پورتفولیو',
      targetPersonas: ['PERSONA_WORK_CERT_NEEDER', 'PERSONA_EXP_INT_SEEKER'],
      corePainAddressedFa:
        'مشکل اثبات سوابق کاری پروژه‌ای، خویش‌فرمایی، دولتی یا فاقد بیمه در پرونده‌های بین‌المللی',
      weeklyCadenceSuggestionFa: '۱ کاروسل آموزشی + ۱ ریلز پرسش‌وپاسخ + ۱ صفحه راهنمای FAQ در ماه',
      socialPostIdeasFa: [
        'چطور سابقه کار فریلنسری بدون بیمه را به شکل قانونی برای کارفرمای خارجی مستند کنیم؟',
        'تفاوت تاییدیه معتبر سابقه کار با اشتباهات پرریسک در ارزیابی مهاجرتی استرالیا و اروپا',
      ],
      websitePagesAndLeadMagnetsFa: [
        'صفحه سرویس Work Experience Verification & Portfolio Audit در goalearnint.com',
        'قالب استاندارد Reference Letter و چک‌لیست مستندات شغلی',
      ],
      ctaAngleFa: 'درخواست ارزیابی مستندات و سوابق شغلی پیش از شروع اپلای',
    },
    {
      pillarId: 'PILLAR_03_REMOTE_B2B_GLOBAL',
      pillarTitleFa: 'کار ریموت دلاری، فریلنسری جهانی و بین‌المللی‌سازی کسب‌وکار',
      targetPersonas: ['PERSONA_B2B_FOUNDER_FREELANCER', 'PERSONA_EXP_INT_SEEKER'],
      corePainAddressedFa:
        'چالش جذب کلاینت خارجی، همکاری ریموت بدون مهاجرت فیزیکی و توسعه B2B فرامرزی',
      weeklyCadenceSuggestionFa: '۲ پست تخصصی لینکدین + ۱ کیس‌استادی وبلاگ در هر دو هفته',
      socialPostIdeasFa: [
        'نقشه راه تبدیل مهارت تخصصی به قرارداد ریموت دلاری برای متخصصان شاغل',
        'چطور خدمات B2B خود را برای مشتریان بین‌المللی پوزیشن و قیمت‌گذاری کنیم؟',
      ],
      websitePagesAndLeadMagnetsFa: [
        'لندینگ بین‌المللی‌سازی کسب‌وکار و کوچینگ درآمد ارزی',
        'راهنمای لینکدین اوت‌ریچ و پروپوزال‌نویسی بین‌المللی',
      ],
      ctaAngleFa: 'رزرو جلسه استراتژی توسعه بازار بین‌المللی یا دریافت راهنمای کلاینت‌یابی',
    },
    {
      pillarId: 'PILLAR_04_MYTH_BUSTING_TRUST',
      pillarTitleFa: 'شفافیت، رفع ابهامات ویزا/تحریم و فیلتر صادقانه مخاطبان',
      targetPersonas: [
        'PERSONA_EXP_INT_SEEKER',
        'PERSONA_JUNIOR_ASPIRANT',
        'PERSONA_STUDENT_OR_JUNIOR',
      ],
      corePainAddressedFa:
        'نگرانی بابت ریسک ویزا و اعتماد، حساسیت قیمتی و پیش‌فیلتر کردن افراد فاقد پیش‌شرط (کاهش Not Fit)',
      weeklyCadenceSuggestionFa: '۱ ویدئو گفت‌وگومحور (Founder POV) + ۱ ریلز پاسخ به سوالات پرتکرار',
      socialPostIdeasFa: [
        'چه کسانی اصلاً نباید الان برای جاب‌آفر خارجی اقدام کنند؟ (پاسخ صادقانه GoalEarn)',
        'واقعیت شانس جاب‌آفر با پاسپورت ایرانی در ۲۰۲۶؛ کدام کشورها و تخصص‌ها هنوز باز هستند؟',
        'چرا برنامه‌های ما مرحله‌ای طراحی شده‌اند تا قبل از هزینه سنگین، مسیرتان را تست کنید؟',
      ],
      websitePagesAndLeadMagnetsFa: [
        'صفحه جامع سوالات متداول (FAQ با Schema SEO) در goalearnint.com',
        'صفحه شفافیت فرایند منتورینگ، پیش‌نیازها و معیارهای پذیرش',
      ],
      ctaAngleFa: 'خودارزیابی ۲ دقیقه‌ای صلاحیت پیش از رزرو جلسه مشاوره',
    },
  ];

  return {
    meta: {
      brand: 'goalearnint.com',
      scope,
      scopeLabelFa:
        scope === 'strict_international'
          ? 'مشتریان بین‌الملل و غیربازار داخلی ایران (Strict International)'
          : 'تمامی مشتریان به جز بازار داخلی ایران (Exclude Iran Domestic)',
      generatedAt: new Date().toISOString(),
      piiStatus: 'anonymized_zero_pii',
      totalAllCrmRecords: allRecords.length,
      excludedIranDomesticRecords,
      analyzedRecords: totalCount,
      uniquePeople,
      recordsWithCleanCustomerText,
      sourceBreakdown,
      exclusionNoteFa:
        'تمامی رکوردهای «برنامه استخدام و منتورینگ در ایران» (iran_technical_mentorship) و پرسونای «متقاضیان ارتقا/استخدام در بازار ایران» (PERSONA_DOMESTIC_CAREER_SWITCHER) و همچنین شاخص‌های اقتصاد کلان داخلی ایران از این بسته تحلیلی حذف شده‌اند. خروجی کاملاً بدون PII (بدون ایمیل، تلفن، نام یا لینک رزومه شخصی) است.',
    },
    personas,
    painPoints,
    needs,
    questionThemes,
    verbatimQuestions: verbatimQuestions.slice(0, 120),
    destinations,
    contentPillars,
  };
}

export function intlContentPackToMarkdown(pack: IntlContentIntelligencePack): string {
  const lines: string[] = [];
  lines.push(`# GoalEarn International (goalearnint.com) — Customer & Content Intelligence Brief`);
  lines.push('');
  lines.push(`- **دامنه تحلیل:** ${pack.meta.scopeLabelFa}`);
  lines.push(`- **تاریخ تولید:** ${pack.meta.generatedAt}`);
  lines.push(`- **رکوردهای تحلیل‌شده (غیربازار ایران):** ${pack.meta.analyzedRecords} رکورد (${pack.meta.uniquePeople} نفر یکتا)`);
  lines.push(`- **رکوردهای بازار داخلی ایران که حذف شدند:** ${pack.meta.excludedIranDomesticRecords} رکورد`);
  lines.push(`- **وضعیت حریم خصوصی:** ${pack.meta.piiStatus} (فاقد ایمیل، شماره تماس، نام و لینک رزومه)`);
  lines.push(`- **توضیح فیلتر:** ${pack.meta.exclusionNoteFa}`);
  lines.push('');

  lines.push('## ۱. دسته‌بندی مشتریان و پرسوناهای بین‌المللی (Personas & Segments)');
  lines.push('');
  for (const p of pack.personas) {
    lines.push(`### ${p.titleFa} (${p.titleEn})`);
    lines.push(
      `- **حجم شواهد CRM:** ${p.recordCount} رکورد (${p.uniquePeople} نفر یکتا — ${p.sharePct}٪) | پروپوزال/جلسه: ${p.proposalOrSession} | پرداخت/اقساط: ${p.paidOrInstallment} | Not Fit: ${p.notFitCount}`
    );
    lines.push(`- **توضیح:** ${p.summaryFa}`);
    lines.push(`- **اهداف و نیازهای اصلی:** ${p.coreGoals.join(' | ')}`);
    if (p.topPainPoints.length > 0) {
      lines.push(
        `- **دردها و چالش‌های پرتکرار:** ${p.topPainPoints.map((x) => `${x.titleFa} (${x.count})`).join(' ؛ ')}`
      );
    }
    if (p.objectionsAndFears.length > 0) {
      lines.push(
        `- **موانع ذهنی و اعتراضات:** ${p.objectionsAndFears.map((x) => `${x.objection} (${x.count})`).join(' ؛ ')}`
      );
    }
    lines.push(`- **زاویه پیام‌رسانی برای goalearnint.com:** ${p.messagingAngleFa}`);
    lines.push(`- **قالب‌های پیشنهادی سوشال مدیا:** ${p.recommendedSocialFormats.join(' | ')}`);
    lines.push(`- **دارایی‌های پیشنهادی سایت/SEO:** ${p.recommendedWebsiteAssets.join(' | ')}`);
    if (p.sampleQuotes.length > 0) {
      lines.push('- **نقل‌قول‌های واقعی ناشناس مشتریان:**');
      for (const q of p.sampleQuotes) {
        lines.push(`  - [${q.recordId}] «${q.quote}»`);
      }
    }
    lines.push('');
  }

  lines.push('## ۲. ماتریس چالش‌ها، دردها و قلاب‌های تولید محتوا (Pain Points & Content Hooks)');
  lines.push('');
  for (const pain of pack.painPoints) {
    lines.push(`### ${pain.titleFa} (${pain.mentionCount} اشاره — ${pain.sharePct}٪)`);
    lines.push(`- **دسته‌بندی:** ${pain.categoryFa} | **افراد یکتا:** ${pain.uniquePeopleCount}`);
    lines.push(`- **عبارات و زبان مشتری:** ${pain.customerLanguageTriggers.join(' | ')}`);
    lines.push('- **قلاب‌های پیشنهادی سوشال مدیا (Reels / LinkedIn / Carousel):**');
    for (const h of pain.socialMediaHooksFa) lines.push(`  - ${h}`);
    lines.push('- **عناوین پیشنهادی مقالات سایت و SEO:**');
    for (const s of pain.websiteSeoTopicsFa) lines.push(`  - ${s}`);
    if (pain.sampleQuotes.length > 0) {
      lines.push('- **شواهد واقعی مشتریان:**');
      for (const q of pain.sampleQuotes) {
        lines.push(`  - [${q.recordId}] «${q.quote}»`);
      }
    }
    lines.push('');
  }

  lines.push('## ۳. بازارها و مقاصد بین‌المللی پرتقاضا در داده‌های مشتریان');
  lines.push('');
  for (const d of pack.destinations) {
    lines.push(`- **${d.labelFa}** (${d.labelEn}): ${d.mentionCount} اشاره (${d.sharePct}٪)`);
  }
  lines.push('');

  lines.push('## ۴. نیازهای پرتکرار مشتریان بین‌الملل (به تفکیک روند ۳ دوره)');
  lines.push('');
  for (const n of pack.needs) {
    lines.push(
      `- **${n.need}**: ${n.count} رکورد (${n.sharePct}٪) — دوره ۱: ${n.p1Count} | دوره ۲: ${n.p2Count} | دوره ۳: ${n.p3Count} | جلسه/پروپوزال: ${n.proposalOrSession}`
    );
  }
  lines.push('');

  lines.push('## ۵. بانک سوالات پرتکرار مشتریان برای FAQ سایت و محتوای پرسش‌وپاسخ');
  lines.push('');
  for (const qt of pack.questionThemes) {
    lines.push(`### ${qt.questionClusterFa} (${qt.evidenceCount} شواهد مرتبط)`);
    lines.push(`- **نیت کاربر:** ${qt.intentFa}`);
    lines.push(`- **سوال استاندارد FAQ سایت (SEO Schema):** ${qt.seoFaqSchemaQuestionFa}`);
    lines.push(`- **زاویه پاسخ محتوایی:** ${qt.suggestedAnswerAngleFa}`);
    if (qt.sampleVerbatimQuestions.length > 0) {
      lines.push('- **نمونه سوالات/توضیحات واقعی مشتریان:**');
      for (const v of qt.sampleVerbatimQuestions.slice(0, 3)) {
        lines.push(`  - [${v.recordId}] «${v.text}»`);
      }
    }
    lines.push('');
  }

  lines.push('## ۶. ستون‌های محتوایی پیشنهادی (Content Pillars) برای goalearnint.com');
  lines.push('');
  for (const pil of pack.contentPillars) {
    lines.push(`### ${pil.pillarTitleFa}`);
    lines.push(`- **درد اصلی هدف:** ${pil.corePainAddressedFa}`);
    lines.push(`- **ریتم انتشار پیشنهادی:** ${pil.weeklyCadenceSuggestionFa}`);
    lines.push(`- **ایده‌های سوشال مدیا:** ${pil.socialPostIdeasFa.join(' | ')}`);
    lines.push(`- **صفحات سایت و Lead Magnet:** ${pil.websitePagesAndLeadMagnetsFa.join(' | ')}`);
    lines.push(`- **فراخوان اقدام (CTA):** ${pil.ctaAngleFa}`);
    lines.push('');
  }

  return lines.join('\n');
}

export function intlContentPackToXlsxBuffer(pack: IntlContentIntelligencePack): Buffer {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary & Destinations
  const summaryRows: Array<Array<string | number>> = [
    ['شاخص / فیلد', 'مقدار'],
    ['برند هدف', pack.meta.brand],
    ['دامنه تحلیل', pack.meta.scopeLabelFa],
    ['تاریخ تولید', pack.meta.generatedAt],
    ['کل رکوردهای CRM', pack.meta.totalAllCrmRecords],
    ['رکوردهای بازار داخلی ایران (حذف‌شده)', pack.meta.excludedIranDomesticRecords],
    ['رکوردهای بین‌الملل تحلیل‌شده', pack.meta.analyzedRecords],
    ['افراد یکتای بین‌الملل', pack.meta.uniquePeople],
    ['رکوردهای دارای متن تمیز مشتری', pack.meta.recordsWithCleanCustomerText],
    ['وضعیت حریم خصوصی', 'کاملاً ناشناس (بدون ایمیل، تلفن، نام و لینک شخصی)'],
    ['', ''],
    ['مقصد / بازار بین‌المللی', 'تعداد اشاره', 'سهم (٪)'],
    ...pack.destinations.map((d) => [d.labelFa, d.mentionCount, d.sharePct]),
    ['', ''],
    ['نیاز مشتری (غیربازار ایران)', 'تعداد رکورد', 'سهم (٪)', 'دوره ۱', 'دوره ۲', 'دوره ۳', 'جلسه/پروپوزال'],
    ...pack.needs.map((n) => [
      n.need,
      n.count,
      n.sharePct,
      n.p1Count,
      n.p2Count,
      n.p3Count,
      n.proposalOrSession,
    ]),
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(summaryRows);
  ws1['!cols'] = [{ wch: 44 }, { wch: 24 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws1, '1_Summary_Markets');

  // Sheet 2: Personas & Content Map
  const personaRows: Array<Array<string | number>> = [
    [
      'شناسه پرسونا',
      'عنوان پرسونا (فارسی)',
      'عنوان (انگلیسی)',
      'تعداد رکورد',
      'افراد یکتا',
      'سهم (٪)',
      'جلسه/پروپوزال',
      'پرداخت/اقساط',
      'Not Fit',
      'اهداف و نیازها',
      'دردهای اصلی',
      'موانع و اعتراضات',
      'زاویه پیام‌رسانی goalearnint.com',
      'قالب‌های سوشال مدیا',
      'صفحات سایت / SEO',
      'نمونه نقل‌قول واقعی (ناشناس)',
    ],
    ...pack.personas.map((p) => [
      p.personaId,
      p.titleFa,
      p.titleEn,
      p.recordCount,
      p.uniquePeople,
      p.sharePct,
      p.proposalOrSession,
      p.paidOrInstallment,
      p.notFitCount,
      p.coreGoals.join(' | '),
      p.topPainPoints.map((x) => `${x.titleFa} (${x.count})`).join(' | '),
      p.objectionsAndFears.map((x) => `${x.objection} (${x.count})`).join(' | '),
      p.messagingAngleFa,
      p.recommendedSocialFormats.join(' | '),
      p.recommendedWebsiteAssets.join(' | '),
      p.sampleQuotes.map((q) => `[${q.recordId}] ${q.quote}`).join(' || '),
    ]),
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(personaRows);
  ws2['!cols'] = [
    { wch: 24 },
    { wch: 36 },
    { wch: 28 },
    { wch: 11 },
    { wch: 11 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 42 },
    { wch: 42 },
    { wch: 36 },
    { wch: 46 },
    { wch: 38 },
    { wch: 38 },
    { wch: 52 },
  ];
  XLSX.utils.book_append_sheet(wb, ws2, '2_Personas_Segments');

  // Sheet 3: Pain Points & Content Hooks
  const painRows: Array<Array<string | number>> = [
    [
      'شناسه درد',
      'چالش / درد مشتری (فارسی)',
      'عنوان انگلیسی',
      'دسته‌بندی',
      'تعداد اشاره',
      'افراد یکتا',
      'سهم (٪)',
      'پرسوناهای درگیر',
      'زبان مشتری (Triggers)',
      'قلاب‌های سوشال مدیا',
      'عناوین مقاله و SEO سایت',
      'شواهد واقعی مشتریان',
    ],
    ...pack.painPoints.map((p) => [
      p.painId,
      p.titleFa,
      p.titleEn,
      p.categoryFa,
      p.mentionCount,
      p.uniquePeopleCount,
      p.sharePct,
      p.affectedPersonas.map((a) => `${a.titleFa} (${a.count})`).join(' | '),
      p.customerLanguageTriggers.join(' | '),
      p.socialMediaHooksFa.join(' | '),
      p.websiteSeoTopicsFa.join(' | '),
      p.sampleQuotes.map((q) => `[${q.recordId}] ${q.quote}`).join(' || '),
    ]),
  ];
  const ws3 = XLSX.utils.aoa_to_sheet(painRows);
  ws3['!cols'] = [
    { wch: 24 },
    { wch: 44 },
    { wch: 30 },
    { wch: 22 },
    { wch: 11 },
    { wch: 11 },
    { wch: 10 },
    { wch: 36 },
    { wch: 36 },
    { wch: 52 },
    { wch: 52 },
    { wch: 52 },
  ];
  XLSX.utils.book_append_sheet(wb, ws3, '3_Pain_Points_Hooks');

  // Sheet 4: FAQ Themes & Content Pillars
  const faqRows: Array<Array<string | number>> = [
    [
      'شناسه خوشه سوال',
      'سوال پرتکرار مشتریان',
      'نیت کاربر',
      'تعداد شواهد CRM',
      'سوال استاندارد FAQ سایت (SEO)',
      'زاویه پاسخ محتوایی',
      'نمونه سوالات واقعی مشتریان',
    ],
    ...pack.questionThemes.map((q) => [
      q.themeId,
      q.questionClusterFa,
      q.intentFa,
      q.evidenceCount,
      q.seoFaqSchemaQuestionFa,
      q.suggestedAnswerAngleFa,
      q.sampleVerbatimQuestions.map((v) => `[${v.recordId}] ${v.text}`).join(' || '),
    ]),
  ];
  const ws4 = XLSX.utils.aoa_to_sheet(faqRows);
  ws4['!cols'] = [
    { wch: 24 },
    { wch: 46 },
    { wch: 28 },
    { wch: 14 },
    { wch: 46 },
    { wch: 48 },
    { wch: 56 },
  ];
  XLSX.utils.book_append_sheet(wb, ws4, '4_Customer_FAQ_Bank');

  // Sheet 5: Verbatim Anonymized Customer Voice
  const voiceRows: Array<Array<string>> = [
    ['شناسه رکورد', 'منبع CRM', 'پرسونا', 'سرویس', 'خوشه سوال', 'فیلد فرم', 'متن واقعی ناشناس مشتری'],
    ...pack.verbatimQuestions.map((v) => [
      v.recordId,
      v.sourceId,
      v.personaTitleFa,
      v.serviceFa,
      v.themeId,
      v.field,
      v.text,
    ]),
  ];
  const ws5 = XLSX.utils.aoa_to_sheet(voiceRows);
  ws5['!cols'] = [
    { wch: 18 },
    { wch: 14 },
    { wch: 34 },
    { wch: 28 },
    { wch: 24 },
    { wch: 24 },
    { wch: 72 },
  ];
  XLSX.utils.book_append_sheet(wb, ws5, '5_Verbatim_Voice');

  // Sheet 6: Content Pillars Blueprint
  const pillarRows: Array<Array<string>> = [
    ['شناسه ستون', 'عنوان ستون محتوایی', 'پرسوناهای هدف', 'درد هدف', 'ریتم انتشار', 'ایده‌های سوشال مدیا', 'صفحات سایت و Lead Magnet', 'فراخوان اقدام (CTA)'],
    ...pack.contentPillars.map((c) => [
      c.pillarId,
      c.pillarTitleFa,
      c.targetPersonas.join(' | '),
      c.corePainAddressedFa,
      c.weeklyCadenceSuggestionFa,
      c.socialPostIdeasFa.join(' | '),
      c.websitePagesAndLeadMagnetsFa.join(' | '),
      c.ctaAngleFa,
    ]),
  ];
  const ws6 = XLSX.utils.aoa_to_sheet(pillarRows);
  ws6['!cols'] = [
    { wch: 26 },
    { wch: 38 },
    { wch: 28 },
    { wch: 40 },
    { wch: 28 },
    { wch: 52 },
    { wch: 46 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, ws6, '6_Content_Pillars');

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

export function intlContentPackToCsv(pack: IntlContentIntelligencePack): string {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'نوع رکورد',
    'شناسه',
    'عنوان / پرسونا / سوال',
    'تعداد شواهد',
    'سهم (%)',
    'دردها / زبان مشتری / جزئیات',
    'پیشنهاد محتوای سوشال مدیا',
    'پیشنهاد محتوای سایت / SEO',
    'نقل‌قول واقعی ناشناس',
  ];
  const rows: Array<Array<string | number>> = [
    ...pack.personas.map((p) => [
      'پرسونا',
      p.personaId,
      p.titleFa,
      p.recordCount,
      p.sharePct,
      p.topPainPoints.map((x) => x.titleFa).join(' | '),
      p.recommendedSocialFormats.join(' | '),
      p.recommendedWebsiteAssets.join(' | '),
      p.sampleQuotes[0]?.quote ?? '',
    ]),
    ...pack.painPoints.map((p) => [
      'چالش و درد مشتری',
      p.painId,
      p.titleFa,
      p.mentionCount,
      p.sharePct,
      p.customerLanguageTriggers.join(' | '),
      p.socialMediaHooksFa.join(' | '),
      p.websiteSeoTopicsFa.join(' | '),
      p.sampleQuotes[0]?.quote ?? '',
    ]),
    ...pack.questionThemes.map((q) => [
      'سوال پرتکرار (FAQ)',
      q.themeId,
      q.questionClusterFa,
      q.evidenceCount,
      '',
      q.intentFa,
      q.suggestedAnswerAngleFa,
      q.seoFaqSchemaQuestionFa,
      q.sampleVerbatimQuestions[0]?.text ?? '',
    ]),
  ];

  const lines = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))];
  return '\uFEFF' + lines.join('\r\n');
}

export const STAGE_LABELS_REF = STAGE_LABELS_FA;
