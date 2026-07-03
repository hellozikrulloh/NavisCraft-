# NavisCraft TZ v2.0 — Tahlil, Raqobat va Yangi Texnik Topshiriq

Sana: 2026-07-02. Asos: TZ v1 (Playbook), mavjud kod (Phase 6), raqobat tadqiqoti va sinov natijalari.

---

## 1. Hozirgi holat (qayerda to'xtagan)

Git tarixi: 3 commit, oxirgisi "Phase 6 auth, supabase, freemium, UI polish".

**Ishlayapti:**
- Next.js 16 + Tailwind v4 + Bento grid UI (dark/light CSS variables bilan)
- Clerk auth (SignIn/UserButton, middleware), Supabase (proposals jadvali)
- `/api/generate` — Gemini 3.5 Flash / 3.1 Pro streaming proposal (5 bosqichli tuzilma system promptda)
- `/api/triage` — generateObject + Zod schema bilan 3 mezonli ICP ball
- Model fallback zanjiri, freemium (3 bepul urinish), sonner toast, framer-motion

**Sinov natijalari (2026-07-02):**
- `tsc --noEmit` — 1 xato topildi va tuzatildi: Clerk v7 da `afterSignOutUrl` prop olib tashlangan (page.tsx:185)
- ESLint — 1 ogohlantirish: `setFreeTrials` ni effect ichida sinxron chaqirish (react-hooks/set-state-in-effect)
- Model IDlari (`gemini-3.5-flash`, `gemini-3.1-pro-preview`) — haqiqiy, GA holatda tasdiqlandi
- `next build` sandbox muhitida SWC bus-error tufayli o'tmadi (muhit cheklovi, loyiha xatosi emas) — **foydalanuvchi mashinasida `npm run build` tekshirilishi shart**

---

## 2. Kritik muammolar (P0 — birinchi navbatda tuzatilsin)

### 2.1. API route'lar butunlay himoyasiz
`/api/generate` va `/api/triage` auth tekshirmaydi. Har kim curl bilan cheksiz chaqira oladi — Gemini API pulini yeydi. TZ v1 dagi Rate Limiting bo'limi umuman amalga oshirilmagan.

**Yechim:** route ichida `const { userId } = await auth()`; guest bo'lsa server-side hisoblagich (IP asosida, Upstash Redis yoki Supabase jadval) bilan 3 ta limit. Upstash `@upstash/ratelimit` — sliding window 10 req/min.

### 2.2. Freemium limiti faqat localStorage'da
`free_trials_used` ni DevTools'da o'chirib cheksiz foydalanish mumkin. **Yechim:** limit serverda (2.1 bilan birga hal bo'ladi).

### 2.3. Supabase yozuv client-side, RLS holati noma'lum
`page.tsx` to'g'ridan-to'g'ri anon key bilan `proposals` ga insert qiladi, `user_id: userId || 'guest'`. Clerk JWT Supabase'ga ulanmagan — RLS `auth.uid()` ishlamaydi. Agar RLS ochiq bo'lsa, istalgan odam boshqalarning proposal'larini o'qiy oladi.

**Yechim:** barcha DB yozuvlarni API route ichiga ko'chirish (service role key server-only), yoki Clerk↔Supabase Third-Party Auth integratsiyasi + qat'iy RLS:
```sql
create policy "own rows" on proposals
  for all using (auth.jwt()->>'sub' = user_id);
```

### 2.4. Profil ulanmaguncha AI raqamlarni to'qib chiqarish riski
System promptdagi *"increased conversion by 18%"* — shunchaki misol (placeholder). Lekin foydalanuvchi profili hali ulanmagani uchun AI "Proof" bosqichida real faktlarga tayanolmaydi va raqamlarni **to'qib chiqarishi** mumkin. Bu mijoz uchun xavfli (Upwork'da yolg'on da'vo = akkaunt bani). RAG/profil bo'limi (Phase 8) qo'shilgach bu risk yopiladi.

**Yechim:** `user_profile` bo'lmasa raqamli da'volarni taqiqlash; profil bo'lsa faqat undagi faktlardan foydalanish (3-bo'limga qarang).

### 2.5. streamText fallback aslida ishlamaydi
`streamText` lazy — xato try/catch ga emas, stream boshlanganda keladi. Fallback zanjiri faqat sinxron xatolarni ushlaydi. **Yechim:** `onError` callback yoki avval `generateText` bilan 1-token proba, yoxud AI SDK ning `wrapLanguageModel` / gateway fallback middleware.

### 2.6. Yolg'on statistika
"18% Conversion Rate" hard-code qilingan; "Proposals Sent" — **butun jadval** bo'yicha (hamma foydalanuvchilar), shaxsiy emas. Ishonchni yo'qotadi. **Yechim:** faqat real, per-user metrikalar; ma'lumot bo'lmasa bo'sh holat ("Track your first proposal").

### 2.7. Triage matematikasi modelga ishonib topshirilgan
`totalScore` ni model o'zi hisoblaydi (sum + 40 base). Model xato qo'shishi mumkin, "base 40" esa ballni sun'iy shishiradi. TZ v1 da 5 mezon (har biri 0-20) bor edi, faqat 3 tasi qilingan. **Yechim:** 5 mezonni schema'da qaytarish, yig'indini serverda hisoblash, base ballni olib tashlash.

---

## 3. Raqobat tahlili (2026 bozori)

| Raqobatchi | Narx | Kuchli tomoni | Bizda yo'q narsasi |
|---|---|---|---|
| [Upwork Uma](https://www.upwork.com) (built-in) | Bepul | Upwork ichida, Upwork datasi | Platformaga o'rnatilgan |
| [PouncerAI](https://www.pouncer.ai/ai-proposal-tool-for-upwork) | 10 ta bepul/oy, $16/oy | Chrome ext, Profile Optimizer, job alerts, community | Extension, profil tahlili |
| [Upwex](https://upwex.io/) | $4.99–8.99/oy | 0-100 job score (GO/CAUTION/SKIP), CRM sync, auto-bid, autofill | CRM, autofill, auto-bid |
| [GigRadar](https://gigradar.io/) | $0.6–2/proposal | Agentliklar uchun 24/7 auto-bidder, analytics | Agency segmenti, scanner |
| [BidPilotPro](https://www.bidpilotpro.com/) | Free + Pro | **Embeddings bilan past-work matching**, message copilot | RAG matching (TZ'da bor, qilinmagan!) |
| [Proposal Genie](https://www.proposalgenie.ai/) | $3.99–9.99/oy | Multi-platform, skill profillari, arzon | Ko'p platforma |

**Bozor xulosalari:**
1. **Hamma g'olib Chrome extension'da.** Copy-paste web-app ishqalanishi (friction) katta — freelancer Upwork sahifasidan chiqmasligi kerak.
2. **Shaxsiylashtirish hal qiluvchi:** AI-xom proposal'larda javob darajasi 24% → ~0% ga tushadi; AI + shaxsiy tahrir 48% gacha yuqori win-rate beradi ([Upwex tadqiqoti](https://upwex.io/blog/upwork-proposal-generator/)). Demak "humanization" va real profil-faktlar — asosiy qiymat.
3. **Narx oralig'i:** solo $4–16/oy. Bizning Pro uchun $9–12/oy optimal.
4. **Bo'sh joy (nisha):** hech kim to'liq "strategiya copilot" emas — triage + proposal + follow-up + win-rate analytics bitta tizimda. NavisCraft'ning 100-ballik triage + psixologik karkas (PAS/AIDA) yondashuvi differensiator bo'la oladi, lekin faqat real profil-data bilan.

**Umumiy baho: 5.5/10.** UI va stack tanlovi kuchli (8/10), AI arxitektura sodda lekin to'g'ri yo'nalishda (6/10), xavfsizlik va monetizatsiya jiddiy yetilmagan (2/10), differensiatsiya hozircha yo'q — TZ v1 dagi eng qimmatli qismlar (RAG, 5-mezonli triage, multi-step) qilinmagan (4/10).

---

## 4. Yangi TZ — Bosqichlar (Phase 7–12)

### Phase 7 — Xavfsizlik va poydevor (P0, ~1 hafta)
- [ ] `/api/*` ga Clerk `auth()` + guest server-side limit (2.1, 2.2)
- [ ] DB yozuvlarni server route'ga ko'chirish, RLS yoqish va tekshirish (2.3)
- [ ] Upstash Redis rate limit: auth user 20/kun (free), Pro cheksiz
- [ ] Triage: 5 mezon, server-side yig'indi (2.7)
- [ ] Fake statlarni olib tashlash, per-user real stats (2.6)
- [ ] streamText fallback'ni to'g'rilash (2.5)
- **Qabul mezoni:** curl bilan authsiz so'rov 401; localStorage o'chirilsa ham limit ishlaydi; RLS testi: user A user B qatorini o'qiy olmaydi.

### Phase 8 — Foydalanuvchi profili va RAG (differensiator, ~2 hafta)
- [ ] `profiles` jadvali: skills, stack, portfolio loyihalar, **real natijalar** (raqamlar), yozish uslubi namunasi
- [ ] Onboarding: Upwork profil matnini paste → AI struktura ajratadi
- [ ] Supabase **pgvector**: portfolio + eski muvaffaqiyatli proposal'lar embedding (Gemini `text-embedding-004` yoki keyingisi)
- [ ] Generate pipeline (multi-step, TZ v1 3.1 bo'yicha):
  1. Job tahlili → pain points JSON
  2. pgvector similarity search → top-3 mos portfolio fakt
  3. Proposal yozish — **faqat topilgan faktlar bilan**, `<user_profile>`, `<job_description>`, `<retrieved_proof>` XML teglarda
- [ ] Profil bo'sh bo'lsa: raqamli da'volar taqiqlangan "safe mode"
- **Qabul mezoni:** proposal ichidagi har bir raqam profildagi faktdan izlanadi; to'qilgan raqam = test fail.

### Phase 9 — Dashboard va tarix (~1 hafta)
- [ ] `/dashboard` (himoyalangan route allaqachon middleware'da): proposal tarixi, qidiruv, qayta ishlatish
- [ ] Har proposalga natija belgilash: yuborildi / javob keldi / yutildi → real win-rate hisoblanadi
- [ ] Edit-in-place + "Regenerate with feedback" (ohang: professional/friendly/bold)
- [ ] Copy-to-clipboard, so'z hisobi (150–250 nazorati)

### Phase 10 — Monetizatsiya (Stripe, ~1 hafta)
- [ ] Rejalar: Free (5 proposal/oy, Flash), Pro $9/oy (200/oy, Pro model, RAG), Agency $29/oy (keyinroq)
- [ ] Stripe Checkout + webhooks (`checkout.session.completed`, `invoice.payment_failed`) → `entitlements` jadvali
- [ ] Billing portal (obunani boshqarish)
- **Qabul mezoni:** to'lov bekor qilinganda entitlement 1 daqiqada tushadi (webhook test).

### Phase 11 — Chrome Extension (bozorga kirish sharti, ~2-3 hafta)
- [ ] Manifest V3, Upwork job sahifasida sidebar
- [ ] Job description auto-detect → 1 klik triage + proposal
- [ ] Clerk session sync (extension auth)
- [ ] Upwork ToS ga rioya: **auto-bid QILINMAYDI** (ban riski; GigRadar/Upwex bu segmentda, biz "human-in-the-loop" pozitsiyasida qolamiz — bu marketing afzallik: "AI drafts, you decide")

### Phase 12 — Sifat va o'sish
- [ ] Humanization pass: AI-detektor naqshlarini yumshatish, foydalanuvchi uslubiga moslash (profil yozuv namunasidan)
- [ ] Follow-up message generator (BidPilotPro'ning Message Copilot'iga javob)
- [ ] Win-rate analytics: qaysi triage ball oralig'i yutadi → foydalanuvchiga "faqat 70+ ga bid qiling" ko'rsatmasi real data bilan
- [ ] A/B: PAS vs AIDA natijalari per-user
- [ ] Landing page + SEO (raqobatchilar blog-content bilan o'ynayapti)

---

## 5. Texnik qarorlar (o'zgarishlar TZ v1 ga nisbatan)

| Mavzu | TZ v1 | TZ v2 qarori |
|---|---|---|
| Vektor baza | Pinecone yoki pgvector | **Faqat Supabase pgvector** (bitta infra, bepul tier yetadi) |
| Rate limit | Vercel KV | **Upstash Redis** (Vercel KV endi Upstash marketplace orqali) |
| OpenAI safety_identifier | Bor | Gemini ishlatilgani uchun keyinga (OpenAI qo'shilsa qaytariladi) |
| Auto-bid | Yo'q edi | **Ataylab yo'q** — pozitsiya: sifat > hajm |
| DB yozuv | Client-side | **Server-only** (service role) |
| Triage | 3 mezon UI | 5 mezon, server yig'indi, base ballsiz |

## 6. Muvaffaqiyat metrikalari
- Aktivatsiya: ro'yxatdan o'tganlarning 60%+ birinchi proposal yaratadi
- Retention: 30 kunlik qaytish 25%+
- Sifat: foydalanuvchi tahririsiz yuborilgan proposal ulushi < 50% bo'lishi ham normal — biz draft berish tezligini o'lchaymiz (< 15 soniya)
- Konversiya: Free → Pro 5%+
