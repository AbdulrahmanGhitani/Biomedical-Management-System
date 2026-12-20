export const namespaces = {
  common: {
    appName: { en: "bms.suez", ar: "ميد أكسِس" },
    search: { en: "Search", ar: "بحث" },
    save: { en: "Save", ar: "حفظ" },
    cancel: { en: "Cancel", ar: "إلغاء" },
    export: { en: "Export", ar: "تصدير" },
  },
  nav: {
    dashboard: { en: "Dashboard", ar: "لوحة التحكم" },
    assets: { en: "Assets", ar: "الأجهزة" },
    departments: { en: "Departments", ar: "الأقسام" },
    logs: { en: "Logs & Records", ar: "السجلات والفحوصات" },
    settings: { en: "Settings", ar: "الإعدادات" },
  },
  dashboard: {
    checksToday: { en: "Checks & logs today", ar: "الفحوصات والسجلات اليوم" },
    missedChecks: { en: "Missed checks this week", ar: "الفحوصات الفائتة هذا الأسبوع" },
  },
  logs: {
    history: { en: "Record history", ar: "سجل السجلات" },
    matrix: { en: "Monthly matrix", ar: "المصفوفة الشهرية" },
    trends: { en: "Compliance trends", ar: "اتجاهات الامتثال" },
    noRecords: { en: "No records found", ar: "لم يتم العثور على سجلات" },
  },
  validation: {
    required: { en: "This field is required", ar: "هذا الحقل مطلوب" },
    invalidNumber: { en: "Enter a valid number", ar: "أدخل رقماً صحيحاً" },
  },
  enums: {
    ready: { en: "Ready", ar: "جاهز" },
    overdue: { en: "Overdue", ar: "متأخر" },
    missed: { en: "Missed", ar: "فائت" },
    completed: { en: "Completed", ar: "مكتمل" },
  },
  errors: {
    forbidden: { en: "Access denied", ar: "تم رفض الوصول" },
    notFound: { en: "Page not found", ar: "الصفحة غير موجودة" },
    sessionExpired: {
      en: "Your session has expired. Sign in again to continue.",
      ar: "انتهت جلستك. سجّل الدخول مرة أخرى للمتابعة.",
    },
    badRequest: { en: "The request could not be understood.", ar: "تعذّر فهم الطلب." },
    validation: {
      en: "Check the highlighted fields and try again.",
      ar: "تحقق من الحقول المحددة وحاول مرة أخرى.",
    },
    conflict: {
      en: "This record changed elsewhere. Review the latest version before saving.",
      ar: "تم تعديل هذا السجل من مكان آخر. راجع أحدث نسخة قبل الحفظ.",
    },
    rateLimited: {
      en: "Too many requests. Wait a moment and try again.",
      ar: "عدد الطلبات كبير جدًا. انتظر قليلًا ثم حاول مرة أخرى.",
    },
    server: {
      en: "The service is temporarily unavailable. Try again shortly.",
      ar: "الخدمة غير متاحة مؤقتًا. حاول مرة أخرى بعد قليل.",
    },
    offline: {
      en: "You appear to be offline. Changes have not been sent.",
      ar: "يبدو أنك غير متصل. لم يتم إرسال التغييرات.",
    },
    timeout: {
      en: "The request took too long. Try again.",
      ar: "استغرق الطلب وقتًا طويلًا. حاول مرة أخرى.",
    },
    invalidResponse: {
      en: "The server returned an unexpected response.",
      ar: "أعاد الخادم استجابة غير متوقعة.",
    },
    unknown: { en: "Something went wrong. Try again.", ar: "حدث خطأ ما. حاول مرة أخرى." },
    retry: { en: "Retry", ar: "إعادة المحاولة" },
    loading: { en: "Loading", ar: "جارٍ التحميل" },
    empty: { en: "No records found", ar: "لم يتم العثور على سجلات" },
    conflictTitle: { en: "Save conflict", ar: "تعارض أثناء الحفظ" },
    dismiss: { en: "Dismiss", ar: "إغلاق" },
  },
  notifications: {
    saved: { en: "Saved successfully", ar: "تم الحفظ بنجاح" },
    exported: { en: "Export ready", ar: "التصدير جاهز" },
  },
} as const;

export type NamespaceName = keyof typeof namespaces;
export type NamespaceKey<N extends NamespaceName> = keyof (typeof namespaces)[N];
