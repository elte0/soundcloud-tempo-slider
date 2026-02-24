export {};

const oofImageUrl: string = (window as any).browser.runtime.getURL("images/oof.png");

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

// Fallback: send it once just in case the page is already ready
sendInit();
