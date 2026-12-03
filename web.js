// 웹(아이패드·브라우저)에서 열었을 때만: 창 조작 버튼 숨기고, 홈 화면 앱처럼 동작하게
(function () {
  if (window.api) return;                       // 윈도우·맥 앱에서는 아무것도 안 함
  document.documentElement.classList.add("web");
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
