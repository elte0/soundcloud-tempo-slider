export {};

declare var browser: any;

const oofImageUrl: string = browser.runtime.getURL("images/oof.png");

function injectScript(file: string): void {
  const script: HTMLScriptElement = document.createElement("script");
  script.src = browser.runtime.getURL(file);
  (document.head || document.documentElement).appendChild(script);
}

function sendInit(): void {
  window.postMessage(
    {
      source: "soundcloud-tempo-slider",
      type: "INIT",
      oofImageURL: oofImageUrl,
    },
    "*"
  );
}

window.addEventListener("message", (event: MessageEvent) => {
  if (event.source !== window || (event as any).data?.source !== "soundcloud-tempo-slider") return;
  if ((event as any).data.type === "READY") {
    sendInit();
  }
});

// Inject page.js into the page context
injectScript("page.js");

// Fallback: send it once just in case the page is already ready
sendInit();
