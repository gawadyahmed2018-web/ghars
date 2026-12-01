# بوابة الدفع (Paymob)

الموقع فيه صفحة دفع جاهزة (`#checkout`). دلوقتي شغالة في **وضع تجريبي**: بتعمل كل الخطوات من غير ما تسحب فلوس.

## إزاي تشتغل لما نربطها

1. الأم بتختار الباقة وطريقة الدفع وتكتب بياناتها في موقع غرس.
2. الموقع بيبعت الطلب للدالة `paymob-create-intention`. الدالة دي بتحدد السعر بنفسها، وبتكلّم Paymob بالمفتاح السري.
3. Paymob بيرجّع `client_secret`، والموقع بيودّي الأم لصفحة Paymob الآمنة تدفع فيها (كارت، محفظة، فوري).
4. بعد الدفع، Paymob بيبعت تأكيد للدالة `paymob-webhook`، وهي بتتأكد من التوقيع (HMAC) قبل ما تعتبر الطلب مدفوع.
5. الأم بترجع لموقع غرس على صفحة «تم الاشتراك».

بيانات الكارت عمرها ما بتعدّي على موقعنا.

## المطلوب علشان نشغّلها (وضع الاختبار)

1. حساب على Paymob (accept.paymob.com)، وتحويله لوضع **Test**.
2. من الإعدادات: Secret key و Public key و HMAC secret، و Integration ID لكل طريقة دفع.
3. حساب Supabase، ونرفع الدالتين:
   ```
   supabase functions deploy paymob-create-intention --no-verify-jwt
   supabase functions deploy paymob-webhook --no-verify-jwt
   supabase secrets set PAYMOB_SECRET_KEY=... PAYMOB_HMAC_SECRET=... PAYMOB_CARD_ID=... PAYMOB_WALLET_ID=... PAYMOB_KIOSK_ID=... SITE_URL=... WEBHOOK_URL=...
   ```
4. في `app.js` جوّه الموقع:
   ```js
   const PAY = {mode:'live', endpoint:'<رابط دالة paymob-create-intention>', publicKey:'egy_pk_test_...'};
   ```
5. نجرّب بكروت الاختبار بتاعة Paymob، وبعد ما كله يشتغل نطلب التفعيل Live (محتاج سجل تجاري وبطاقة ضريبية).

**ماتحطش المفتاح السري (Secret key) ولا HMAC secret في الموقع أو في GitHub أبدًا.** مكانهم أسرار Supabase بس.
