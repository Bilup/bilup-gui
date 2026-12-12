export default async function ({ addon, console, msg }) {
  const vm = addon.tab.traps.vm;

  let buttonOuter;
  let button;
  let capturing = false;

  const takeSnapshot = () => {
    const renderer = vm.runtime.renderer;
    if (capturing || !renderer || typeof renderer.requestSnapshot !== "function") {
      addon.tab.showToast({text: msg("failed"), textColor: "#ff6b6b", duration: 4});
      return;
    }
    capturing = true;
    renderer.requestSnapshot(async (dataURI) => {
      try {
        if (!navigator.clipboard || typeof window.ClipboardItem === "undefined") {
          throw new Error("Clipboard image writing is not supported");
        }
        const blob = await (await fetch(dataURI)).blob();
        await navigator.clipboard.write([new ClipboardItem({"image/png": blob})]);
        addon.tab.showToast({
          text: msg("copied"),
          image: dataURI,
          duration: 3,
        });
      } catch (e) {
        console.error(e);
        addon.tab.showToast({text: msg("failed"), textColor: "#ff6b6b", duration: 4});
      } finally {
        capturing = false;
      }
    });
  };

  while (true) {
    await addon.tab.waitForElement(
      '[class^="stage-header_stage-size-row"], [class^="stage-header_fullscreen-buttons-row_"]',
      {
        markAsSeen: true,
        reduxEvents: [
          "scratch-gui/mode/SET_PLAYER",
          "scratch-gui/mode/SET_FULL_SCREEN",
          "fontsLoaded/SET_FONTS_LOADED",
          "scratch-gui/locales/SELECT_LOCALE",
        ],
      }
    );

    if (addon.tab.editorMode !== "editor") {
      if (buttonOuter) buttonOuter.remove();
      continue;
    }

    if (!button) {
      buttonOuter = Object.assign(document.createElement("div"), {
        className: "sa-snapshot-container",
      });
      button = Object.assign(document.createElement("div"), {
        className: addon.tab.scratchClass("button_outlined-button", "stage-header_stage-button"),
        title: msg("snapshot"),
      });
      const content = Object.assign(document.createElement("div"), {
        className: addon.tab.scratchClass("button_content"),
      });
      const icon = Object.assign(document.createElement("img"), {
        className: addon.tab.scratchClass("stage-header_stage-button-icon"),
        draggable: false,
        src: addon.self.getResource("/icons/camera.svg") /* rewritten by pull.js */,
      });
      content.appendChild(icon);
      button.appendChild(content);
      buttonOuter.appendChild(button);
      button.addEventListener("click", takeSnapshot);
    }

    addon.tab.appendToSharedSpace({ space: "stageHeader", element: buttonOuter, order: 0 });
  }
}
