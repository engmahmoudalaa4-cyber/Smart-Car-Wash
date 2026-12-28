// ملف إعدادات هوية المغسلة - عدل هذه البيانات فقط لكل عميل جديد
window.BRAND_CONFIG = {
  // 1. بيانات المغسلة الأساسية
  name: "Smart Car Wash",
  tagline: "غسيل احترافي في المغسلة أو عند باب بيتك",
  logo: "logo.png", // مسار اللوجو داخل فولدر brand
  
  // 2. بيانات التواصل والعملة
  whatsapp: "201000000000", // رقم واتساب المغسلة بصيغة دولية بدون +
  currency: "ج.م",
  address: "القاهرة - مدينة نصر",

  // 3. إعدادات الدخول والألوان (الهوية البصرية)
  defaultAdminPin: "1234",  // باسورد المدير الافتراضي
  primaryColor: "#f59e0b",  // اللون الأساسي للزراير والأيقونات (ذهبي/برتقالي)
  darkBgColor: "#0a0a0c"    // لون الخلفية الداكنة
};

// 4. الربط بين الأجهزة (املأها من Firebase - الشرح في ملف اقرأني)
window.BRAND_CONFIG.staffEmail = "engmahmoudalaa4@gmail.com";   // إيميل حساب فريق العمل
window.BRAND_CONFIG.firebase = {
  apiKey: "AIzaSyDM-P6kLWLz3wj8BgAWkq4WJoTTN8Vg1Wg",
  authDomain: "smart-car-wash-e27f8.firebaseapp.com",
  databaseURL: "https://smart-car-wash-e27f8-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "smart-car-wash-e27f8",
  appId: "1:414652667995:web:090088a215abce1acdc77e"
};
