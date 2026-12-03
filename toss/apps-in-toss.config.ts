import { defineConfig } from "@apps-in-toss/web-framework/config";

// 앱인토스(토스 앱 안 미니앱) 설정. appName 은 콘솔 '앱 만들기' 의 appName(intoss://…) 과 똑같아야 한다.
// 콘솔에 다른 이름으로 만들었으면 여기만 고치고 `npm run build` 를 다시 돌린다.
export default defineConfig({
  appName: "ani-where",
  // 위치 · 사진 · 카메라를 쓰지 않는다 (둘러보기 전용). 권한을 쓰게 되면 여기에 먼저 적는다
  permissions: [],
  navigationBar: { withBackButton: true, withHomeButton: true },
  webView: { bounces: false, pullToRefreshEnabled: false },
  webBundleDir: "dist",
});
