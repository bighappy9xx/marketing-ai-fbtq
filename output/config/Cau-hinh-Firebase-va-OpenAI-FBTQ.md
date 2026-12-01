# Cấu hình Firebase và OpenAI cho Marketing AI FBTQ

Tài liệu dành cho quản trị viên triển khai dự án Marketing AI FBTQ. Các đoạn cấu hình có thể sao chép và điền bằng thông tin từ bảng điều khiển của bạn. Tài liệu đối chiếu với mã nguồn tại commit `023657f`.

| Thành phần | Cấu hình của hệ thống |
|---|---|
| Firebase project hiện tại | `mediafbtq-6e1bb` |
| Cloud Functions | Thế hệ 2, Node.js 22, `us-central1` |
| Website | [GitHub Pages của FBTQ](https://bighappy9xx.github.io/marketing-ai-fbtq/) |
| Dịch vụ AI | Firebase Functions gọi OpenAI Responses API cho chức năng văn bản |
| Khóa OpenAI | Secret Manager, tên `OPENAI_API_KEY` |

**Luồng dữ liệu** — Website đăng nhập qua Firebase Auth, truy cập Firestore theo Security Rules và gọi Cloud Functions bằng phiên đăng nhập. Functions kiểm tra tài khoản, quyền và hạn mức của tính năng trước khi gọi OpenAI.

## 1. Chuẩn bị

- Giải nén dự án, mở Terminal hoặc PowerShell ở thư mục có `firebase.json`.
- Cài Node.js 22 và [Firebase CLI](https://firebase.google.com/docs/cli). Dùng tài khoản Google có quyền đối với project đích. Cloud Functions cần project liên kết thanh toán phù hợp, ví dụ gói Blaze.
- Dùng project OpenAI API của công ty, bật thanh toán API và cấp quyền cho mô hình cần dùng. Gói ChatGPT trên web và thanh toán OpenAI API được quản lý riêng. [Thanh toán ChatGPT và API](https://help.openai.com/en/articles/8156019)

```sh
node --version
firebase --version
firebase login
firebase projects:list
firebase apps:list --project mediafbtq-6e1bb
npm ci
npm --prefix functions ci
npm run check:source
```

Nếu triển khai sang project khác, thay `mediafbtq-6e1bb` trong các lệnh và dùng toàn bộ thông số Web App của project mới. Kho mã đã có cấu hình triển khai. Chạy lệnh từ thư mục dự án để CLI đọc đúng `firebase.json`.

## 2. Kết nối Firebase với website

### Trong Firebase Console

1. Vào **Project settings → General → Your apps**. Chọn Web App hiện tại hoặc đăng ký Web App mới rồi mở cấu hình SDK.
2. Vào **Authentication → Sign-in method** và bật **Email/Password**. Trong **Authentication → Settings → Authorized domains**, kiểm tra tên miền website thực tế. Với GitHub Pages của FBTQ, tên miền là `bighappy9xx.github.io`. Nếu cần đăng nhập trên môi trường phát triển, kiểm tra miền phát triển đã có trong danh sách. [Firebase Authentication](https://firebase.google.com/docs/auth/web/password-auth) · [Miền được ủy quyền](https://firebase.google.com/docs/auth/faq-and-troubleshooting)
3. Với project mới, tạo Cloud Firestore mặc định `(default)`. Tạo Cloud Storage nếu triển khai chức năng dùng tệp trên Firebase Storage. Kiểm tra Rules và index theo mục 3 trước khi cho người dùng làm việc trên dữ liệu.
4. Với project mới chưa có Giám đốc, đăng ký tài khoản công việc qua website. Trong Authentication, xác minh đúng email và UID của chủ workspace. Quản trị viên Firebase duyệt **đúng một hồ sơ đã xác minh** tại `users/<UID>` trong Firestore với `approved` kiểu boolean, giá trị `true`, và `role` kiểu string, giá trị `director`. Sau đó dùng luồng mời và phân quyền của website cho các tài khoản tiếp theo. Với hệ thống đang chạy, kiểm tra hồ sơ và quyền hiện có.

### Trong mã nguồn

Sửa file `firebase-config.js` ở thư mục gốc nếu chuyển project hoặc thêm site key App Check dùng chung. Với project đang chạy, có thể giữ cấu hình Web App hiện có.

```js
window.FBTQ_FIREBASE_CONFIG = {
  apiKey: "DIEN_FIREBASE_WEB_API_KEY",
  authDomain: "DIEN_AUTH_DOMAIN_TU_FIREBASE_CONSOLE",
  projectId: "mediafbtq-6e1bb",
  storageBucket: "DIEN_STORAGE_BUCKET_TU_FIREBASE_CONSOLE",
  messagingSenderId: "DIEN_MESSAGING_SENDER_ID",
  appId: "DIEN_FIREBASE_WEB_APP_ID",
  appCheckSiteKey: ""
};
```

Dùng đúng giá trị SDK cho các trường, đặc biệt là `authDomain` và `storageBucket`. Firebase Web API key và reCAPTCHA **site key** là thông tin dùng trên trình duyệt. Quyền dữ liệu đến từ Firebase Authentication, Security Rules và các kiểm tra ở máy chủ. Khóa OpenAI, Page Token và khóa riêng của service account thuộc cấu hình máy chủ. [Bảo mật Firebase](https://firebase.google.com/support/guides/security-checklist)

### App Check khi dùng Gemini

Nếu bật Gemini qua Firebase AI Logic trên web, đăng ký Web App với **reCAPTCHA Enterprise** trong Firebase App Check. Điền **site key** vào `appCheckSiteKey` trong `firebase-config.js`, hoặc dùng trường tương ứng ở **Cài đặt hệ thống → Firebase & dữ liệu** để thử trên trình duyệt quản trị. Triển khai lại frontend để áp dụng cấu hình chung. Kiểm tra số liệu App Check trước khi bật bắt buộc xác thực trên dịch vụ. Luồng OpenAI phía máy chủ hiện dùng Firebase Auth và kiểm tra quyền trong callable. [App Check web với reCAPTCHA Enterprise](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)

## 3. Triển khai Rules và index

Các file dự án gồm `firestore.rules`, `firestore.indexes.json` và `storage.rules`. Với hệ thống đã chạy, so sánh với cấu hình đang triển khai và xác nhận các thay đổi trước khi áp dụng. Triển khai Storage sau khi bucket đã sẵn sàng.

```sh
firebase deploy --project mediafbtq-6e1bb --only firestore:rules,firestore:indexes
firebase deploy --project mediafbtq-6e1bb --only storage
```

Kiểm thử bằng một tài khoản chưa duyệt, một nhân viên đã duyệt và một tài khoản quản lý. Xác minh từng tài khoản chỉ truy cập được dữ liệu và thao tác đúng quyền của mình. Nếu Console đang xây index, chờ index sẵn sàng trước khi kết luận chức năng báo cáo hoặc hộp thư bị lỗi.

## 4. Lưu khóa OpenAI và chọn mô hình

1. Tạo khóa cho đúng project trong [OpenAI API Keys](https://platform.openai.com/api-keys), cấp quyền cho các endpoint mà đội ngũ sử dụng.
2. Chạy lệnh sau và dán khóa **chỉ khi CLI hỏi giá trị secret**. Dùng lời nhắc tương tác, giữ chế độ debug tắt. [Firebase Secret Manager](https://firebase.google.com/docs/functions/config-env#secret_parameters) · [Xác thực OpenAI API](https://developers.openai.com/api/reference/overview#authentication)

```sh
firebase functions:secrets:set OPENAI_API_KEY --project mediafbtq-6e1bb
```

Mã khóa nằm trong Secret Manager. Giữ khóa khỏi `firebase-config.js`, `.env`, GitHub, lịch sử lệnh, nhật ký và ảnh chụp. Khi đổi khóa, lưu phiên bản mới, triển khai lại những hàm sử dụng secret, kiểm tra chức năng rồi thu hồi khóa cũ. Nếu khóa đã lộ, thu hồi ngay trên OpenAI và thay khóa.

### Mô hình mặc định và tùy chọn ghi đè

Mã nguồn tại commit nêu trên mặc định `gpt-6-luna` cho văn bản. Kiểm tra quyền truy cập của project OpenAI trước khi chọn. Nếu cần ghi đè, sửa `functions/.env.mediafbtq-6e1bb` bằng **tên model**. Ví dụ dưới đây minh họa các biến có thể sử dụng. Các biến theo chức năng được ưu tiên hơn mặc định `OPENAI_MODEL`.

```dotenv
OPENAI_MODEL=gpt-6-luna
CONTENT_OPENAI_MODEL=gpt-6-luna
ASSISTANT_OPENAI_MODEL=gpt-6-luna
REPLY_OPENAI_MODEL=gpt-6-luna
CONTENT_REVIEW_OPENAI_MODEL=gpt-6-luna
CONTENT_REWRITE_OPENAI_MODEL=gpt-6-luna
STUDIO_HIGHLIGHTS_OPENAI_MODEL=gpt-6-luna
STUDIO_AI_IMAGE_MODEL=gpt-image-2.6-flare
```

Chỉ đặt các biến thực sự cần ghi đè. Tên ở trên lấy từ cấu hình dự án. Project OpenAI phải có quyền với model được chọn và model cần hỗ trợ tham số mà tính năng gửi, gồm **Structured Outputs** ở các luồng yêu cầu dữ liệu có cấu trúc. Kiểm tra riêng chức năng ảnh và âm thanh. [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)

## 5. Triển khai nhóm Cloud Functions cho OpenAI

Chạy lệnh sau khi đã lưu secret, từ thư mục gốc. Danh sách là nhóm OpenAI trong trình cài sẵn của dự án, gồm kiểm tra kết nối, Studio, trợ lý, kiểm duyệt và gợi ý trả lời.

```sh
firebase deploy --project mediafbtq-6e1bb --only functions:checkOpenAIConnection,functions:generateContentOpenAI,functions:askAssistantOpenai,functions:reviewContentAI,functions:suggestReplyOpenAI,functions:getStudioAISetup,functions:generateStudioImage,functions:transcribeStudioAudio,functions:analyzeStudioHighlightsOpenAI
```

Cách này giới hạn phạm vi triển khai trong nhóm OpenAI. Khi một tính năng gọi hàm ở `us-central1`, frontend và URL dịch vụ phải trỏ đến cùng Firebase project. Bot tự trả lời và gửi tin Messenger còn cần Meta App, Fanpage, webhook và các secret của Meta. Xem `FACEBOOK-CONNECT.md` trong dự án. Khi xoay khóa OpenAI trên hệ thống có bot, rà soát và triển khai lại cả các hàm bot đang dùng khóa đó.

## 6. Đưa cấu hình lên website và kiểm thử

1. Chạy `npm run build:web` để kiểm tra mã frontend. Với GitHub Pages, cập nhật kho theo workflow `.github/workflows/pages.yml` và đợi lần triển khai thành công.
2. Nếu đang dùng Firebase Hosting, chạy `firebase deploy --project mediafbtq-6e1bb --only hosting`. Predeploy hiện dùng `--include-desktop-downloads`. Nếu bạn dùng bản ZIP dự án thiếu bộ cài phân phối riêng và chỉ triển khai website, bỏ cờ đó khỏi lệnh predeploy trong `firebase.json` của bản triển khai.
3. Mở đúng website, tải lại và đăng nhập bằng tài khoản quản lý đã duyệt. Trong **Cài đặt hệ thống → Mô hình AI**, bấm **Kiểm tra OpenAI**. Sau khi thành công, chọn OpenAI làm nhà cung cấp mặc định nếu cần và bấm **Lưu cấu hình**.
4. Mở **Studio Nội Dung**, chọn OpenAI và gửi một prompt ngắn không chứa dữ liệu thật của khách. Kiểm tra Trợ lý FBTQ, kiểm duyệt và Studio bằng dữ liệu thử nếu sẽ dùng các chức năng đó.
5. Theo dõi lỗi, mức sử dụng và chi phí ở cả Firebase/Google Cloud và OpenAI. Dùng cảnh báo chi phí phù hợp với project của công ty.

## Tra cứu lỗi

| Hiện tượng | Kiểm tra |
|---|---|
| `unauthenticated` | Đăng nhập lại trên đúng website và xác nhận website kết nối đúng project. |
| `permission-denied` | Kiểm tra `users/<UID>`, trạng thái duyệt, vai trò, Rules hoặc IAM của đúng tài khoản, tùy bước bị lỗi. |
| Không tìm thấy callable, 404 hoặc báo CORS | Kiểm tra tên hàm, project, region, kết quả deploy và Cloud Functions Logs. Dùng lỗi máy chủ thực để chẩn đoán thay vì nới quyền truy cập dữ liệu. |
| OpenAI 401 | Kiểm tra trạng thái khóa và phiên bản secret đang được Functions sử dụng. |
| OpenAI 403 hoặc model không khả dụng | Kiểm tra project sở hữu khóa, quyền endpoint, quyền model và biến ghi đè. |
| `429` hoặc hết hạn mức | Xác định lỗi đến từ hạn mức của ứng dụng hay OpenAI. Kiểm tra mức sử dụng, thanh toán và giới hạn tốc độ. |
| Gemini báo thiếu App Check | Xác minh Web App đã đăng ký App Check, đúng site key và đúng tên miền. |
| Tạo nội dung được nhưng bot không phản hồi | Kiểm tra chế độ BOT, cấu hình Fanpage/hội thoại, webhook và quyền Meta trước khi thử lại. |

Xem log của hàm kiểm tra OpenAI khi cần đối chiếu thời điểm lỗi. Chỉ chia sẻ đoạn log đã che dữ liệu nhạy cảm.

```sh
firebase functions:log --project mediafbtq-6e1bb --only checkOpenAIConnection
```
