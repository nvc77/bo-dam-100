BO DAM PRO - BAN GIAO DIEN NANG CAP

1. Nen tang
- Node.js + Express + WebSocket giu nguyen tu du an goc.
- Giao dien moi nam trong public/index.html.
- Cac xu ly ket noi phong, truyen am thanh, PTT, kenh, goi rieng, mute/kick, SOS, chuong, nghe lai va moi phong duoc giu lai.

2. Chay thu
- Cai Node.js 18 tro len.
- Mo terminal tai thu muc du an.
- Chay: npm install
- Chay: npm start
- Mo: http://localhost:3000 (hoac cong PORT do moi truong Render cap).

3. Deploy Render
- Giai nen ZIP va dua toan bo noi dung len GitHub repository dang ket noi voi Render.
- Build Command: npm install
- Start Command: npm start
- Deploy lai service.

4. Luu y kiem thu
- Da kiem tra cu phap JavaScript inline va server.js bang node --check.
- Chua the chay kiem thu microphone/WebSocket thuc te trong moi truong dong goi nay vi chua co dependencies duoc cai dat va khong co thiet bi microphone de test.
- Can kiem tra tren HTTPS va cho phep quyen microphone; cac trinh duyet iOS/Android co han che rieng voi audio khi chay nen.
- Chuc nang ban do mo Google Maps; vi tri chi duoc lay khi nguoi dung bam nut va cap quyen.
