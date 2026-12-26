## تحلیل تأثیر درخواست تغییر CR-001

**پروژه:** Done & Dusted  

**اعضای تیم:**  
- محمد معین کاشفی‌نژاد
- سبحان براتی‌زاده

---

### ۱. خلاصه‌ی تغییر
افزودن فیلد `priority` به مدل `Task` با سه سطح مجاز (`LOW`, `MEDIUM`, `HIGH`) و مقدار پیش‌فرض `MEDIUM`. این تغییر بر پایگاه داده، بک‌اند، فرانت‌اند، API، آزمون‌ها و مستندات اثر می‌گذارد.

---

### ۲. بخش‌های تحت تأثیر

#### ۲.۱. پایگاه داده (PostgreSQL + Prisma)

| مورد | تغییر موردنیاز |
| :--- | :--- |
| فایل `backend/prisma/schema.prisma` | افزودن فیلد `priority String @default("MEDIUM")` به مدل `Task` |
| مهاجرت (Migration) | ساخت فایل migration جدید با `prisma migrate dev` که ستون `priority` را با مقدار پیش‌فرض `'MEDIUM'` اضافه می‌کند |
| داده‌های موجود | رکوردهای قبلی به‌صورت خودکار مقدار `MEDIUM` می‌گیرند (با `DEFAULT` در SQL) — هیچ داده‌ای حذف یا خراب نمی‌شود |

**ریسک:** اگر Migration به‌درستی اجرا نشود، ممکن است ستون با `NULL` پر شود. راه‌حل: استفاده از `@default("MEDIUM")` در Prisma که در SQL به `DEFAULT 'MEDIUM'` ترجمه می‌شود.

---

#### ۲.۲. بک‌اند (Express + Zod)

| فایل | تغییر موردنیاز |
| :--- | :--- |
| `backend/src/validators/task.validator.ts` | افزودن `PRIORITIES = ["LOW", "MEDIUM", "HIGH"]`؛ افزودن فیلد `priority` به `createTaskSchema` و `updateTaskSchema` با `z.enum(...).optional().default("MEDIUM")` |
| `backend/src/controllers/task.controller.ts` | افزودن `priority` به `data` در `createTask` و `updateTask` (بدون تغییر در `getTasks` چون Prisma خودش همه‌ی فیلدها را برمی‌گرداند) |
| `backend/src/routes/task.routes.ts` | تغییری لازم نیست (همان مسیرها، ولی بدنه‌ی درخواست حالا `priority` را هم می‌پذیرد) |
| `backend/src/middlewares/validate.ts` | تغییری لازم نیست (همان `KNOWN_CODES` کافی است، چون کد خطای جدیدی اضافه نمی‌شود — مقادیر نامعتبر با `INVALID_INPUT` رد می‌شوند) |

**نکته‌ی سازگاری:** فیلد `priority` در بدنه‌ی درخواست **اختیاری** است. اگر فرانت‌اند قدیمی درخواست بدون `priority` بفرستد، مقدار پیش‌فرض `MEDIUM` اعمال می‌شود. این تضمین می‌کند API فعلی نشکند.

---

#### ۲.۳. API (قرارداد)

| Endpoint | تغییر |
| :--- | :--- |
| `POST /api/tasks` | بدنه‌ی درخواست: افزودن `priority` (اختیاری). پاسخ: شامل `priority` |
| `PUT /api/tasks/:id` | بدنه‌ی درخواست: افزودن `priority` (اختیاری). پاسخ: شامل `priority` |
| `GET /api/tasks` | پاسخ: هر شیء `Task` حالا فیلد `priority` دارد |
| `PATCH /api/tasks/:id/status` | بدون تغییر (فقط `status` تغییر می‌کند) |
| `DELETE /api/tasks/:id` | بدون تغییر |

**مستندات تحت تأثیر:** `docs/01-api-contract.md` (افزودن فیلد `priority` به مدل داده و توضیح در endpointها)، `docs/02-error-codes.md` (اگر کد خطای جدیدی اضافه شود — فعلاً فقط `INVALID_INPUT` کافی است).

---

#### ۲.۴. فرانت‌اند (Next.js + React)

| فایل | تغییر موردنیاز |
| :--- | :--- |
| `frontend/frontend/lib/types.ts` | افزودن `priority: "LOW" \| "MEDIUM" \| "HIGH"` به نوع `Task`؛ افزودن `PRIORITIES` به `TASK_LIMITS` یا ثابت جدا |
| `frontend/frontend/lib/api.ts` | به‌روزرسانی امضای `createTask` و `updateTask` برای پذیرش `priority` (اختیاری) |
| `frontend/frontend/components/AddTaskForm.tsx` | افزودن انتخابگر اولویت (پیش‌فرض `MEDIUM`) |
| `frontend/frontend/components/EditTaskModal.tsx` | افزودن انتخابگر اولویت برای تغییر مقدار فعلی |
| `frontend/frontend/components/TaskList.tsx` | نمایش اولویت هر وظیفه (مثلاً با نشان رنگی) |
| `frontend/frontend/messages/fa.json` و `en.json` | افزودن ترجمه‌های `priority.LOW`, `priority.MEDIUM`, `priority.HIGH` و برچسب‌های فرم |

---

#### ۲.۵. آزمون‌ها

| مورد | تغییر |
| :--- | :--- |
| `backend/src/tests/task.test.ts` | افزودن دو تست جدید (طبق بخش ۶ صورت پروژه): (۱) ثبت بدون اولویت → `MEDIUM`؛ (۲) ویرایش `MEDIUM` به `HIGH` و ماندگاری |
| تست‌های رگرسیون | اجرای مجدد ۱۹ تست قبلی برای اطمینان از عدم تخریب قابلیت‌های اسپرینت ۱ و ۲ |
| تست سازگاری داده | بررسی اینکه رکوردهای موجود پس از Migration اولویت `MEDIUM` گرفته‌اند |

---

#### ۲.۶. مستندات

| سند | تغییر |
| :--- | :--- |
| `README.md` | افزودن `priority` به جدول API و توضیح قابلیت جدید |
| `docs/01-api-contract.md` | به‌روزرسانی مدل Task و endpointها |
| مستندات جدید فاز ۳ | گزارش تحلیل تأثیر (همین سند)، گزارش آزمون تغییر، Release Notes |

---

### ۳. تلاش تقریبی موردنیاز

| بخش | تخمین زمان |
| :--- | :---: |
| تغییر schema.prisma + Migration | ۳۰ دقیقه |
| تغییرات Validator + Controller | ۱ ساعت |
| تست‌های جدید + اجرای رگرسیون | ۱ ساعت |
| هماهنگی و تغییرات فرانت‌اند (توسط هم‌تیمی) | ۲ ساعت |
| مستندسازی و Release | ۱ ساعت |
| **مجموع** | **~۵.۵ ساعت** |

---

### ۴. ریسک‌ها و راهکارهای کاهش

| ریسک | احتمال | اثر | راهکار کاهش |
| :--- | :---: | :---: | :--- |
| Migration داده‌های موجود را خراب کند | کم | بالا | استفاده از `DEFAULT 'MEDIUM'` در SQL؛ تست Migration روی دیتابیس تست قبل از اجرا روی اصلی |
| فرانت‌اند قدیمی با API جدید سازگار نباشد | متوسط | متوسط | `priority` اختیاری است؛ مقدار پیش‌فرض اعمال می‌شود |
| ناهماهنگی تایپ‌ها بین فرانت و بک | متوسط | متوسط | به‌روزرسانی هم‌زمان `types.ts` و `task.validator.ts`؛ تست یکپارچگی |
| تست‌های رگرسیون شکست بخورند | کم | بالا | اجرای کامل تست‌ها پس از هر تغییر؛ بررسی دقیق تفاوت‌ها |
| Timeout دیتابیس Neon در تست‌ها | متوسط | کم | Timeout تست‌ها قبلاً به ۱۵ ثانیه افزایش یافته است |

---

### ۵. نتیجه‌گیری

تغییر `CR-001` از نظر فنی قابل اجراست و ریسک‌های آن با راهکارهای ذکرشده قابل مدیریت است. تأثیر تغییر بر پایگاه داده، بک‌اند، فرانت‌اند و آزمون‌ها به‌طور کامل شناسایی شده و برنامه‌ی پیاده‌سازی مشخص است.

**پیشنهاد:** پیاده‌سازی در شاخه‌ی `feature/task-priority` از شاخه‌ی `main` (خط مبنای `v1.0.0`) آغاز شود.

**آماده برای تأیید نهایی تیم و شروع پیاده‌سازی.**