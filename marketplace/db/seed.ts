// Reference data only (categories). No users, projects or reviews are ever seeded.
import { db, categories } from "./index";
const list: [string, string, string][] = [
  ["graphic-design","Graphic Design","التصميم الجرافيكي"],["web-development","Web Development","تطوير المواقع"],["mobile-development","Mobile App Development","تطوير تطبيقات الموبايل"],["ui-ux","UI/UX Design","تصميم واجهات وتجربة المستخدم"],["video-editing","Video Editing","مونتاج الفيديو"],
  ["digital-marketing","Digital Marketing","التسويق الرقمي"],["seo","SEO","تحسين محركات البحث"],["content-writing","Content Writing","كتابة المحتوى"],["translation","Translation","الترجمة"],["virtual-assistance","Virtual Assistance","المساعدة الافتراضية"],
  ["cybersecurity","Cybersecurity","الأمن السيبراني"],["data-analysis","Data Analysis","تحليل البيانات"],["ai-ml","AI and Machine Learning","الذكاء الاصطناعي وتعلم الآلة"],["photography","Photography","التصوير الفوتوغرافي"],["architecture","Architecture","العمارة"],
  ["engineering","Engineering","الهندسة"],["accounting","Accounting","المحاسبة"],["consulting","Business Consulting","استشارات الأعمال"],["animation","Animation","الرسوم المتحركة"],["social-media","Social Media Management","إدارة وسائل التواصل"],
];
await db.insert(categories).values(list.map(([slug, nameEn, nameAr], sortOrder) => ({ slug, nameEn, nameAr, sortOrder }))).onConflictDoNothing();
console.log(`Seeded ${list.length} categories`);
process.exit(0);
