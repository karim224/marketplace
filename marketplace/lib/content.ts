import type { Locale } from "./i18n";
type Doc = { title: string; note?: string; items: [string, string][] };
export const content: Record<"how" | "pricing" | "help" | "terms" | "privacy", Record<Locale, Doc>> = {
  how: {
    en: { title: "How it works", items: [["Available now", "Create one account, choose freelancer, client or both, complete your profile, show your work, post projects and send proposals."], ["Being built", "Hiring, contracts, buying services, messaging, workspaces and payments."]] },
    ar: { title: "كيف تعمل المنصة", items: [["متاح الآن", "أنشئ حسابًا واحدًا، واختر مستقلًا أو عميلًا أو كليهما، وأكمل ملفك واعرض أعمالك وانشر المشاريع وأرسل العروض."], ["قيد التطوير", "التوظيف والعقود وشراء الخدمات والرسائل ومساحات العمل والمدفوعات."]] },
  },
  pricing: {
    en: { title: "Planned pricing", note: "Nothing is charged today. Payments and paid plans are not available yet, and these figures may change before launch.", items: [["Transaction fees", "Freelancer commission 10%, client service fee 2%."], ["Freelancer plans", "Free, Pro $9/month, Business $19/month."], ["Client plans", "Free, Plus $15/month, Business $39/month."]] },
    ar: { title: "الأسعار المخططة", note: "لا يتم تحصيل أي رسوم حاليًا. المدفوعات والاشتراكات غير متاحة بعد، وقد تتغير هذه الأرقام قبل الإطلاق.", items: [["رسوم المعاملات", "عمولة المستقل 10%، ورسوم خدمة العميل 2%."], ["خطط المستقلين", "مجانية، برو 9 دولارات شهريًا، أعمال 19 دولارًا."], ["خطط العملاء", "مجانية، بلس 15 دولارًا شهريًا، أعمال 39 دولارًا."]] },
  },
  help: {
    en: { title: "Help", items: [["Can one account hire and freelance?", "Yes. Switch roles from your dashboard."], ["I did not get the verification email", "Log in and use the send button on your dashboard. Check spam."], ["I forgot my password", "Use the forgot password link on the login page."], ["I lost my authenticator", "Enter one of your recovery codes instead of the 6-digit code."]] },
    ar: { title: "المساعدة", items: [["هل يمكنني التوظيف والعمل بحساب واحد؟", "نعم. بدّل الدور من لوحة التحكم."], ["لم تصلني رسالة التأكيد", "سجّل الدخول واستخدم زر الإرسال في لوحة التحكم، وتحقق من البريد غير المرغوب."], ["نسيت كلمة المرور", "استخدم رابط نسيت كلمة المرور في صفحة الدخول."], ["فقدت تطبيق المصادقة", "أدخل أحد رموز الاستعادة بدلًا من الرمز."]] },
  },
  terms: {
    en: { title: "Terms (draft)", note: "Draft for testing. It must be reviewed by a lawyer before public launch.", items: [["Accounts", "Give accurate information, keep your credentials private and use one account per person."], ["Conduct", "No fraud, impersonation, harassment or unlawful content. Accounts may be suspended."], ["Payments", "The platform does not currently process payments or offer escrow."]] },
    ar: { title: "الشروط (مسودة)", note: "مسودة للاختبار، ويجب أن يراجعها محامٍ قبل الإطلاق العام.", items: [["الحسابات", "قدّم بيانات صحيحة، وحافظ على سرية بيانات الدخول، واستخدم حسابًا واحدًا لكل شخص."], ["السلوك", "يُمنع الاحتيال وانتحال الشخصية والإساءة والمحتوى غير القانوني، وقد يتم إيقاف الحسابات."], ["المدفوعات", "المنصة لا تعالج المدفوعات حاليًا ولا تقدم خدمة ضمان."]] },
  },
  privacy: {
    en: { title: "Privacy Policy (draft)", note: "Draft for testing. It must be reviewed by a lawyer before public launch.", items: [["What we store", "Account and profile details you enter, projects, proposals, uploaded files, sessions (device and IP address) and security logs."], ["What others see", "Your public profile, pictures and public portfolio are visible to anyone. Proposals are visible only to you and that project’s client."], ["Why", "To run your account and protect it."], ["Cookies", "One essential sign-in cookie. Theme choice stays in your browser."], ["Your requests", "A contact channel for access and deletion requests must be added before launch."]] },
    ar: { title: "سياسة الخصوصية (مسودة)", note: "مسودة للاختبار، ويجب أن يراجعها محامٍ قبل الإطلاق العام.", items: [["ما نخزنه", "بيانات الحساب والملف التي تدخلها، والمشاريع والعروض والملفات المرفوعة، والجلسات (الجهاز وعنوان IP) وسجلات الأمان."], ["ما يراه الآخرون", "ملفك العام وصورك وأعمالك العامة مرئية للجميع. العروض لا يراها إلا أنت وعميل المشروع."], ["السبب", "لتشغيل حسابك وحمايته."], ["ملفات الارتباط", "ملف ضروري واحد لتسجيل الدخول. اختيار المظهر يبقى في متصفحك."], ["طلباتك", "يجب إضافة وسيلة تواصل لطلبات الاطلاع والحذف قبل الإطلاق."]] },
  },
};
