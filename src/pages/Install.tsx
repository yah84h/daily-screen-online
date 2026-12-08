import '@/web/tokens.css';
import '@/web/public.css';

export default function Install() {
  return (
    <div className="ds-root pub-auth" dir="rtl" lang="ar">
      <main>
        <section className="pub-form pub-install" aria-labelledby="install-title">
          <div>
            <h1 id="install-title">الإضافة إلى الشاشة الرئيسية</h1>
            <p className="pub-form-lead">
              خطوات بسيطة لإضافة الموقع كتطبيق على iPhone باستخدام Safari.
            </p>
          </div>
          <ol className="pub-steps">
            <li>
              افتح <a href="/">الصفحة الرئيسية للموقع</a> في متصفح Safari.
            </li>
            <li>اضغط زر المشاركة. قد تجده داخل قائمة الصفحة (⋯) أسفل الشاشة.</li>
            <li>اختر «إضافة إلى الشاشة الرئيسية».</li>
            <li>إذا ظهر خيار «فتح كتطبيق ويب» فقم بتفعيله.</li>
            <li>اضغط «إضافة».</li>
          </ol>
          <a className="ds-btn" href="/">
            فتح الصفحة الرئيسية
          </a>
        </section>
      </main>
    </div>
  );
}
