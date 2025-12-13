const oofImageUrl = chrome.runtime.getURL("images/oof.png")

window.postMessage({
    source: "soundcloud-tempo-slider",
    type: "INIT",
    oofImageURL: oofImageUrl
}, "*")