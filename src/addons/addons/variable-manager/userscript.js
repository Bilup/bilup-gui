const element = (tag, className, text) => {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
};

let activeDropdownClose = null;

const createDropdown = ({options = [], value = null, className = "", onChange}) => {
  const root = element("div", "sa-var-manager-dropdown" + (className ? ` ${className}` : ""));
  const trigger = element("button", "sa-var-manager-dropdown-trigger");
  trigger.type = "button";
  const label = element("span", "sa-var-manager-dropdown-label");
  trigger.appendChild(label);
  const menu = element("div", "sa-var-manager-dropdown-menu");
  menu.style.display = "none";
  document.body.appendChild(menu);
  root.appendChild(trigger);

  let currentOptions = options.slice();
  let currentValue = value;
  let isOpen = false;

  const renderLabel = () => {
    const selected = currentOptions.find((option) => option.value === currentValue);
    label.textContent = selected ? selected.label : "";
  };

  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    menu.style.display = "none";
    if (activeDropdownClose === close) activeDropdownClose = null;
    document.removeEventListener("pointerdown", handleOutside, true);
    document.removeEventListener("scroll", handleScroll, true);
    document.removeEventListener("keydown", handleKeydown, true);
    window.removeEventListener("resize", close);
  };

  const handleOutside = (event) => {
    if (root.contains(event.target) || menu.contains(event.target)) return;
    close();
  };

  const handleScroll = (event) => {
    if (menu.contains(event.target)) return;
    close();
  };

  const handleKeydown = (event) => {
    if (event.key === "Escape") close();
  };

  const reposition = () => {
    const rect = trigger.getBoundingClientRect();
    menu.style.left = `${rect.left}px`;
    menu.style.top = `${rect.bottom + 4}px`;
    menu.style.minWidth = `${rect.width}px`;
  };

  const renderMenu = () => {
    menu.textContent = "";
    for (const option of currentOptions) {
      const item = element("button", "sa-var-manager-dropdown-option", option.label);
      item.type = "button";
      item.classList.toggle("selected", option.value === currentValue);
      item.addEventListener("click", () => {
        currentValue = option.value;
        renderLabel();
        close();
        if (onChange) onChange(option.value);
      });
      menu.appendChild(item);
    }
  };

  trigger.addEventListener("click", (event) => {
    event.stopPropagation();
    if (isOpen) {
      close();
      return;
    }
    if (activeDropdownClose && activeDropdownClose !== close) activeDropdownClose();
    activeDropdownClose = close;
    renderMenu();
    menu.style.display = "block";
    reposition();
    isOpen = true;
    document.addEventListener("pointerdown", handleOutside, true);
    document.addEventListener("scroll", handleScroll, true);
    document.addEventListener("keydown", handleKeydown, true);
    window.addEventListener("resize", close);
  });

  renderLabel();

  return {
    element: root,
    close,
    getValue: () => currentValue,
    setOptions: (nextOptions, nextValue) => {
      currentOptions = nextOptions.slice();
      if (nextValue !== undefined) currentValue = nextValue;
      renderLabel();
      if (isOpen) renderMenu();
    },
  };
};

export default async function ({ addon, console, msg }) {
  const vm = addon.tab.traps.vm;

  const setIconName = (span, name) => {
    const url = addon.self.getResource(`/icons/${name}.svg`);
    span.style.setProperty("--sa-icon", `url("${url}")`);
  };

  const createIcon = (name, className) => {
    const span = element("span", "sa-var-manager-icon" + (className ? ` ${className}` : ""));
    setIconName(span, name);
    return span;
  };

  const SECTIONS = [
    {id: "all", label: msg("all"), icon: "database"},
    {id: "variables", label: msg("variables"), icon: "variable"},
    {id: "lists", label: msg("lists"), icon: "list"},
    {id: "cloud", label: msg("cloud"), icon: "cloud"},
  ];

  let selectedTargetId = null;
  let section = "all";
  let query = "";
  let scopeFilter = "all";
  let selectedId = null;
  let renderedDetailId = null;
  let renderedIds = "";
  let targetSignature = "";

  const getTargets = () => {
    const stage = vm.runtime.getTargetForStage();
    const sprites = vm.runtime.targets.filter((target) => target.isOriginal && !target.isStage);
    return sprites.concat(stage ? [stage] : []);
  };

  const getTargetById = (id) => vm.runtime.getTargetById(id) || vm.runtime.getEditingTarget();

  const getTargetLabel = (target) => (target && target.isStage ? msg("stage") : target.getName());

  const getSelectedTarget = () => getTargetById(selectedTargetId) || vm.runtime.getEditingTarget();

  const getData = () => {
    const target = getSelectedTarget();
    if (!target) return [];
    const stage = vm.runtime.getTargetForStage();
    const stageVariables = stage ? stage.variables : {};
    const entries = [];
    const push = (variable, owner) => {
      if (!variable || variable.type === "broadcast_msg") return;
      entries.push({
        id: variable.id,
        variable,
        target: owner,
        scope: owner.isStage || stageVariables[variable.id] ? "global" : "local",
        isCloud: !!variable.isCloud,
        isList: variable.type === "list",
      });
    };
    Object.values(target.variables).forEach((variable) => push(variable, target));
    if (!target.isStage) {
      Object.values(stageVariables).forEach((variable) => {
        if (!entries.some((entry) => entry.id === variable.id)) push(variable, stage);
      });
    }
    return entries;
  };

  const getEntry = (id) => getData().find((entry) => entry.id === id) || null;

  const matchesSection = (entry) => {
    if (section === "variables") return !entry.isList && !entry.isCloud;
    if (section === "lists") return entry.isList;
    if (section === "cloud") return entry.isCloud;
    return true;
  };

  const valuePreview = (entry) => {
    const value = entry.variable.value;
    if (entry.isList) return Array.isArray(value) ? value.join(", ") : "";
    return String(value === undefined || value === null ? "" : value);
  };

  const formatListPreview = (entry) => {
    const value = Array.isArray(entry.variable.value) ? entry.variable.value : [];
    if (value.length === 0) return msg("empty-list");
    const preview = value.slice(0, 3).join(", ");
    return msg("list-preview", {
      num: value.length,
      preview: value.length > 3 ? `${preview}…` : preview,
    });
  };

  const formatValue = (entry) => {
    if (entry.isList) return formatListPreview(entry);
    const text = valuePreview(entry);
    return text.length > 80 ? `${text.slice(0, 80)}…` : text;
  };

  const countBlockUses = (id) => {
    let count = 0;
    for (const target of vm.runtime.targets) {
      const blocks = target.blocks && target.blocks._blocks;
      if (!blocks) continue;
      for (const block of Object.values(blocks)) {
        if (!block || !block.fields) continue;
        for (const fieldName of ["VARIABLE", "LIST"]) {
          const field = block.fields[fieldName];
          if (field && field.id === id) count++;
        }
      }
    }
    return count;
  };

  const isMonitored = (id) => {
    const state = vm.runtime._monitorState && vm.runtime._monitorState.get(id);
    return !!(state && state.visible);
  };

  const ensureMonitorBlock = (entry) => {
    if (vm.runtime.monitorBlocks.getBlock(entry.id)) return;
    const fieldName = entry.isList ? "LIST" : "VARIABLE";
    const block = {
      id: entry.id,
      opcode: entry.isList ? "data_listcontents" : "data_variable",
      fields: {},
      inputs: {},
      next: null,
      parent: null,
      shadow: false,
      topLevel: true,
      isMonitored: false,
      targetId: entry.scope === "local" ? entry.target.id : null,
    };
    block.fields[fieldName] = {
      name: fieldName,
      id: entry.id,
      value: entry.variable.name,
    };
    vm.runtime.monitorBlocks.createBlock(block);
  };

  const setMonitored = (entry, visible) => {
    ensureMonitorBlock(entry);
    vm.runtime.monitorBlocks.changeBlock(
      {
        id: entry.id,
        element: "checkbox",
        value: visible,
      },
      vm.runtime
    );
  };

  const getCounts = () => {
    const entries = getData();
    return {
      all: entries.length,
      variables: entries.filter((entry) => !entry.isList && !entry.isCloud).length,
      lists: entries.filter((entry) => entry.isList).length,
      cloud: entries.filter((entry) => entry.isCloud).length,
    };
  };

  /* ------------------------------------------------------------------ */
  /* DOM                                                                 */
  /* ------------------------------------------------------------------ */

  const varWindow = addon.tab.createWindow({
    id: "variableManagerV2",
    title: msg("window-title"),
    width: 1120,
    height: 740,
    minWidth: 900,
    minHeight: 560,
  });

  const app = element("div", "sa-var-manager-app");

  const sidebar = element("aside", "sa-var-manager-sidebar");
  const targetLabel = element("div", "sa-var-manager-sidebar-label", msg("editing-data-for"));
  const targetDropdown = createDropdown({
    options: [],
    className: "sa-var-manager-target-dropdown",
    onChange: (id) => {
      selectedTargetId = id;
      selectedId = null;
      renderAll();
    },
  });
  const nav = element("div", "sa-var-manager-nav");
  const navButtons = {};
  const navCounts = {};
  for (const info of SECTIONS) {
    const button = element("button", "sa-var-manager-nav-button");
    button.type = "button";
    button.dataset.section = info.id;
    const count = element("span", "sa-var-manager-count", "0");
    button.appendChild(createIcon(info.icon));
    button.appendChild(element("span", "sa-var-manager-nav-label", info.label));
    button.appendChild(count);
    button.addEventListener("click", () => {
      section = info.id;
      renderedIds = "";
      renderAll();
    });
    navButtons[info.id] = button;
    navCounts[info.id] = count;
    nav.appendChild(button);
  }
  const refreshButton = element("button", "sa-var-manager-refresh");
  refreshButton.type = "button";
  refreshButton.appendChild(createIcon("refresh"));
  refreshButton.appendChild(element("span", "", msg("refresh-data")));
  refreshButton.addEventListener("click", () => {
    refreshTargets();
    renderedIds = "";
    renderAll();
  });
  sidebar.appendChild(targetLabel);
  sidebar.appendChild(targetDropdown.element);
  sidebar.appendChild(nav);
  sidebar.appendChild(refreshButton);

  const listPane = element("section", "sa-var-manager-list-pane");
  const listHeader = element("div", "sa-var-manager-list-header");
  const listHeaderText = element("div", "sa-var-manager-list-header-text");
  const listTitle = element("h2", "sa-var-manager-list-title", msg("all"));
  const listCount = element("div", "sa-var-manager-list-count", "");
  listHeaderText.appendChild(listTitle);
  listHeaderText.appendChild(listCount);
  const newDataButton = element("button", "sa-var-manager-new-data");
  newDataButton.type = "button";
  newDataButton.appendChild(createIcon("plus"));
  newDataButton.appendChild(element("span", "", msg("new-data")));
  listHeader.appendChild(listHeaderText);
  listHeader.appendChild(newDataButton);

  const filters = element("div", "sa-var-manager-filters");
  const searchWrap = element("div", "sa-var-manager-search");
  searchWrap.appendChild(createIcon("search"));
  const searchInput = element("input", "sa-var-manager-search-input");
  searchInput.type = "text";
  searchInput.placeholder = msg("search-names-values");
  searchInput.addEventListener("input", () => {
    query = searchInput.value;
    renderedIds = "";
    renderList();
  });
  searchWrap.appendChild(searchInput);
  const scopeDropdown = createDropdown({
    options: [
      {value: "all", label: msg("all")},
      {value: "global", label: msg("global")},
      {value: "local", label: msg("local")},
    ],
    value: "all",
    className: "sa-var-manager-scope-dropdown",
    onChange: (value) => {
      scopeFilter = value;
      renderedIds = "";
      renderList();
    },
  });
  filters.appendChild(searchWrap);
  filters.appendChild(scopeDropdown.element);
  const listElement = element("div", "sa-var-manager-list");
  listPane.appendChild(listElement);

  const detail = element("section", "sa-var-manager-detail");

  const emptyState = element("div", "sa-var-manager-empty");
  emptyState.appendChild(createIcon("database", "sa-var-manager-empty-icon"));
  emptyState.appendChild(element("h3", "", msg("select-something")));
  emptyState.appendChild(element("p", "", msg("select-something-desc")));

  const editor = element("div", "sa-var-manager-editor");
  const detailHead = element("div", "sa-var-manager-detail-head");
  const detailIcon = element("span", "sa-var-manager-detail-icon");
  const detailHeadText = element("div", "sa-var-manager-detail-head-text");
  const detailName = element("div", "sa-var-manager-detail-name", "");
  const detailSubtitle = element("div", "sa-var-manager-detail-subtitle", "");
  detailHeadText.appendChild(detailName);
  detailHeadText.appendChild(detailSubtitle);
  detailHead.appendChild(detailIcon);
  detailHead.appendChild(detailHeadText);

  const nameSection = element("div", "sa-var-manager-name-section");
  nameSection.appendChild(element("div", "sa-var-manager-label", msg("name")));
  const nameRow = element("div", "sa-var-manager-name-row");
  const nameInput = element("input", "sa-var-manager-name-input");
  nameInput.type = "text";
  const nameCheck = element("button", "sa-var-manager-name-check");
  nameCheck.type = "button";
  nameCheck.appendChild(createIcon("check"));
  nameRow.appendChild(nameInput);
  nameRow.appendChild(nameCheck);
  nameSection.appendChild(nameRow);

  const valueSection = element("div", "sa-var-manager-value-section");
  valueSection.appendChild(element("div", "sa-var-manager-label", msg("value")));
  const valueInput = element("textarea", "sa-var-manager-value-input");
  const valueHint = element("div", "sa-var-manager-hint", msg("save-hint"));
  const valueActions = element("div", "sa-var-manager-value-actions");
  const valueSave = element("button", "sa-var-manager-save", msg("save"));
  valueSave.type = "button";
  valueActions.appendChild(valueSave);
  valueSection.appendChild(valueInput);
  valueSection.appendChild(valueHint);
  valueSection.appendChild(valueActions);

  const listSection = element("div", "sa-var-manager-list-section");
  const listToolbar = element("div", "sa-var-manager-list-toolbar");
  const listRange = element("span", "sa-var-manager-list-range", "");
  const listButtons = element("div", "sa-var-manager-list-buttons");
  const addItemButton = element("button", "sa-var-manager-add-item");
  addItemButton.type = "button";
  addItemButton.appendChild(createIcon("plus"));
  addItemButton.appendChild(element("span", "", msg("add-item")));
  const clearListButton = element("button", "sa-var-manager-clear-list", msg("clear-list"));
  clearListButton.type = "button";
  listButtons.appendChild(addItemButton);
  listButtons.appendChild(clearListButton);
  listToolbar.appendChild(listRange);
  listToolbar.appendChild(listButtons);
  const listItems = element("div", "sa-var-manager-list-items");
  listSection.appendChild(listToolbar);
  listSection.appendChild(listItems);

  const bottomRow = element("div", "sa-var-manager-bottom");
  const monitorLabel = element("label", "sa-var-manager-monitor");
  const monitorCheckbox = element("input", "sa-var-manager-monitor-checkbox");
  monitorCheckbox.type = "checkbox";
  monitorLabel.appendChild(monitorCheckbox);
  monitorLabel.appendChild(createIcon("eye"));
  monitorLabel.appendChild(element("span", "", msg("show-monitor")));
  const deleteButton = element("button", "sa-var-manager-delete");
  deleteButton.type = "button";
  deleteButton.appendChild(createIcon("trash"));
  deleteButton.appendChild(element("span", "", msg("delete")));
  bottomRow.appendChild(monitorLabel);
  bottomRow.appendChild(deleteButton);

  editor.appendChild(detailHead);
  editor.appendChild(nameSection);
  editor.appendChild(valueSection);
  editor.appendChild(listSection);
  editor.appendChild(bottomRow);

  detail.appendChild(emptyState);
  detail.appendChild(editor);

  const toolbar = element("div", "sa-var-manager-toolbar");
  toolbar.appendChild(listHeader);
  toolbar.appendChild(filters);
  const body = element("div", "sa-var-manager-body");
  body.appendChild(listPane);
  body.appendChild(detail);
  const main = element("div", "sa-var-manager-main");
  main.appendChild(toolbar);
  main.appendChild(body);
  app.appendChild(sidebar);
  app.appendChild(main);

  const dialogOverlay = element("div", "sa-var-manager-dialog-overlay");
  const dialogBox = element("div", "sa-var-manager-dialog");
  dialogOverlay.appendChild(dialogBox);
  app.appendChild(dialogOverlay);

  const closeDialog = () => {
    dialogOverlay.style.display = "none";
    dialogBox.textContent = "";
  };

  const showDialog = (title, content, actions) => {
    dialogBox.textContent = "";
    dialogBox.appendChild(element("div", "sa-var-manager-dialog-title", title));
    const body = element("div", "sa-var-manager-dialog-body");
    body.appendChild(content);
    dialogBox.appendChild(body);
    const actionRow = element("div", "sa-var-manager-dialog-actions");
    for (const action of actions) {
      const button = element(
        "button",
        "sa-var-manager-dialog-button" + (action.kind ? ` ${action.kind}` : ""),
        action.label
      );
      button.type = "button";
      button.addEventListener("click", () => action.onClick(closeDialog));
      actionRow.appendChild(button);
    }
    dialogBox.appendChild(actionRow);
    dialogOverlay.style.display = "flex";
    const firstInput = dialogBox.querySelector("input");
    if (firstInput) firstInput.focus();
  };

  dialogOverlay.addEventListener("pointerdown", (event) => {
    if (event.target === dialogOverlay) closeDialog();
  });

  varWindow.content.appendChild(app);

  /* ------------------------------------------------------------------ */
  /* Rendering                                                            */
  /* ------------------------------------------------------------------ */

  const refreshTargets = () => {
    const targets = getTargets();
    const signature = targets.map((target) => `${target.id}:${target.getName()}`).join("|");
    if (signature === targetSignature) return;
    targetSignature = signature;
    targetDropdown.setOptions(
      targets.map((target) => ({value: target.id, label: getTargetLabel(target)})),
      selectedTargetId
    );
    if (!targets.some((target) => target.id === selectedTargetId)) {
      const editing = vm.runtime.getEditingTarget();
      selectedTargetId = editing && editing.id ? editing.id : targets.length ? targets[0].id : null;
      targetDropdown.setOptions(
        targets.map((target) => ({value: target.id, label: getTargetLabel(target)})),
        selectedTargetId
      );
    }
  };

  const updateNav = () => {
    const counts = getCounts();
    for (const info of SECTIONS) {
      navCounts[info.id].textContent = String(counts[info.id]);
      navButtons[info.id].classList.toggle("active", section === info.id);
    }
  };

  const getFilteredEntries = () => {
    const normalizedQuery = query.trim().toLowerCase();
    return getData()
      .filter(matchesSection)
      .filter((entry) => {
        if (scopeFilter === "all") return true;
        return entry.scope === scopeFilter;
      })
      .filter((entry) => {
        if (!normalizedQuery) return true;
        const haystack = `${entry.variable.name} ${valuePreview(entry)}`.toLowerCase();
        return haystack.includes(normalizedQuery);
      })
      .sort((a, b) => a.variable.name.localeCompare(b.variable.name));
  };

  const renderList = () => {
    const entries = getFilteredEntries();
    const previousScroll = listElement.scrollTop;
    renderedIds = entries.map((entry) => entry.id).join(",");
    listElement.textContent = "";
    listTitle.textContent = msg(section);
    listCount.textContent =
      entries.length === 1 ? msg("one-item") : msg("items", {num: entries.length});
    if (entries.length === 0) {
      listElement.appendChild(element("div", "sa-var-manager-no-data", msg("no-data")));
      return;
    }
    for (const entry of entries) {
      const row = element("button", "sa-var-manager-row");
      row.type = "button";
      row.dataset.id = entry.id;
      if (entry.id === selectedId) row.classList.add("selected");
      const iconName = entry.isCloud ? "cloud" : entry.isList ? "list" : "variable";
      const iconClass = entry.isList
        ? "sa-var-manager-row-icon sa-var-manager-row-icon-list"
        : "sa-var-manager-row-icon";
      row.appendChild(createIcon(iconName, iconClass));
      const text = element("div", "sa-var-manager-row-text");
      text.appendChild(element("div", "sa-var-manager-row-name", entry.variable.name));
      text.appendChild(element("div", "sa-var-manager-row-value", formatValue(entry)));
      row.appendChild(text);
      row.appendChild(element("span", "sa-var-manager-badge", msg(entry.scope)));
      const initiallyMonitored = isMonitored(entry.id);
      const eye = createIcon(initiallyMonitored ? "eye" : "eye-off", "sa-var-manager-row-eye");
      eye.classList.toggle("active", initiallyMonitored);
      eye.addEventListener("click", (event) => {
        event.stopPropagation();
        const next = !isMonitored(entry.id);
        setMonitored(entry, next);
        setIconName(eye, next ? "eye" : "eye-off");
        eye.classList.toggle("active", next);
      });
      row.appendChild(eye);
      row.addEventListener("click", () => {
        selectedId = entry.id;
        renderAll();
      });
      listElement.appendChild(row);
    }
    listElement.scrollTop = previousScroll;
  };

  const commitValue = (entry, value) => {
    vm.setVariableValue(entry.target.id, entry.id, value);
    selectedId = entry.id;
    renderAll();
  };

  const renderListItems = (entry) => {
    const items = Array.isArray(entry.variable.value) ? entry.variable.value : [];
    listItems.textContent = "";
    listRange.textContent = msg("list-range", {
      start: items.length === 0 ? 0 : 1,
      end: items.length,
      total: items.length,
    });
    items.forEach((item, index) => {
      const row = element("div", "sa-var-manager-list-item");
      row.appendChild(element("span", "sa-var-manager-list-index", String(index + 1)));
      const input = element("input", "sa-var-manager-list-input");
      input.type = "text";
      input.value = String(item);
      input.addEventListener("change", () => {
        const value = Array.from(listItems.querySelectorAll("input")).map((child) => child.value);
        vm.setVariableValue(entry.target.id, entry.id, value);
      });
      row.appendChild(input);
      const remove = element("button", "sa-var-manager-list-remove");
      remove.type = "button";
      remove.appendChild(createIcon("trash"));
      remove.addEventListener("click", () => {
        const value = Array.from(listItems.querySelectorAll("input")).map((child) => child.value);
        value.splice(index, 1);
        vm.setVariableValue(entry.target.id, entry.id, value);
        renderListItems(entry);
        renderList();
      });
      row.appendChild(remove);
      listItems.appendChild(row);
    });
  };

  const renderDetail = () => {
    const entry = getEntry(selectedId);
    if (!entry) {
      renderedDetailId = null;
      emptyState.style.display = "";
      editor.style.display = "none";
      return;
    }
    emptyState.style.display = "none";
    editor.style.display = "";
    const iconName = entry.isCloud ? "cloud" : entry.isList ? "list" : "variable";
    detailIcon.textContent = "";
    detailIcon.appendChild(
      createIcon(
        iconName,
        entry.isList
          ? "sa-var-manager-detail-icon-inner sa-var-manager-detail-icon-list"
          : "sa-var-manager-detail-icon-inner"
      )
    );
    detailName.textContent = entry.variable.name;
    const scopeLabel = entry.scope === "global" ? msg("global") : getTargetLabel(entry.target);
    const blockUses = msg("block-uses", {num: countBlockUses(entry.id)});
    detailSubtitle.textContent = `${scopeLabel} 路 ${blockUses}`;
    if (renderedDetailId !== entry.id) {
      nameInput.value = entry.variable.name;
      renderedDetailId = entry.id;
    }
    monitorCheckbox.checked = isMonitored(entry.id);
    valueSection.style.display = entry.isList ? "none" : "";
    listSection.style.display = entry.isList ? "" : "none";
    if (entry.isList) {
      renderListItems(entry);
    } else {
      if (document.activeElement !== valueInput) {
        valueInput.value = String(entry.variable.value);
      }
    }
  };

  const renderAll = () => {
    refreshTargets();
    updateNav();
    renderList();
    renderDetail();
  };

  const saveName = () => {
    const entry = getEntry(selectedId);
    if (!entry) return;
    const newName = nameInput.value.trim();
    if (!newName || newName === entry.variable.name) {
      nameInput.value = entry.variable.name;
      return;
    }
    const target = entry.target;
    const stage = vm.runtime.getTargetForStage();
    const conflicts = Object.values(target.variables).some(
      (variable) => variable.id !== entry.id && variable.name === newName
    ) ||
      (stage && !target.isStage &&
        Object.values(stage.variables).some(
          (variable) => variable.id !== entry.id && variable.name === newName
        ));
    if (conflicts) {
      nameInput.value = entry.variable.name;
      return;
    }
    try {
      const workspace = Blockly.getMainWorkspace();
      if (workspace && workspace.getVariableById(entry.id)) {
        workspace.renameVariableById(entry.id, newName);
      } else {
        target.renameVariable(entry.id, newName);
        vm.emitWorkspaceUpdate();
      }
    } catch (e) {
      console.error(e);
    }
    renderAll();
  };

  const saveValue = () => {
    const entry = getEntry(selectedId);
    if (!entry || entry.isList) return;
    commitValue(entry, valueInput.value);
  };

  nameCheck.addEventListener("click", saveName);
  nameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveName();
    }
  });
  valueSave.addEventListener("click", saveValue);
  valueInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      saveValue();
    }
  });
  monitorCheckbox.addEventListener("change", () => {
    const entry = getEntry(selectedId);
    if (entry) setMonitored(entry, monitorCheckbox.checked);
  });
  deleteButton.addEventListener("click", () => {
    const entry = getEntry(selectedId);
    if (!entry) return;
    const message = element(
      "div",
      "sa-var-manager-dialog-message",
      msg("delete-confirm", {name: entry.variable.name})
    );
    showDialog(msg("delete"), message, [
      {label: msg("cancel"), onClick: closeDialog},
      {
        label: msg("delete"),
        kind: "danger",
        onClick: () => {
          entry.target.deleteVariable(entry.id);
          vm.emitWorkspaceUpdate();
          selectedId = null;
          closeDialog();
          renderAll();
        },
      },
    ]);
  });
  addItemButton.addEventListener("click", () => {
    const entry = getEntry(selectedId);
    if (!entry || !entry.isList) return;
    const value = Array.isArray(entry.variable.value) ? entry.variable.value.slice() : [];
    value.push("");
    vm.setVariableValue(entry.target.id, entry.id, value);
    renderListItems(entry);
    renderList();
  });
  clearListButton.addEventListener("click", () => {
    const entry = getEntry(selectedId);
    if (!entry || !entry.isList) return;
    vm.setVariableValue(entry.target.id, entry.id, []);
    renderListItems(entry);
    renderList();
  });
  newDataButton.addEventListener("click", () => {
    const selectedTarget = getSelectedTarget();
    const selectedIsStage = !!(selectedTarget && selectedTarget.isStage);
    const defaultScope = selectedIsStage ? "global" : "local";
    const form = element("div", "sa-var-manager-dialog-form");
    const nameInput = element("input", "sa-var-manager-dialog-input");
    nameInput.type = "text";
    const scopeDropdown = createDropdown({
      options: selectedIsStage
        ? [{value: "global", label: msg("global")}]
        : [
            {value: "local", label: msg("local")},
            {value: "global", label: msg("global")},
          ],
      value: defaultScope,
      className: "sa-var-manager-dialog-dropdown",
      onChange: () => updateTypes(),
    });
    const typeDropdown = createDropdown({
      options: [],
      value: section === "lists" ? "list" : section === "cloud" ? "cloud" : "variable",
      className: "sa-var-manager-dialog-dropdown",
    });
    const updateTypes = () => {
      const isGlobal = scopeDropdown.getValue() === "global";
      const options = [
        {value: "variable", label: msg("variables")},
        {value: "list", label: msg("lists")},
      ];
      if (isGlobal) options.push({value: "cloud", label: msg("cloud")});
      let nextValue = typeDropdown.getValue();
      if (!options.some((option) => option.value === nextValue)) nextValue = "variable";
      typeDropdown.setOptions(options, nextValue);
    };
    updateTypes();
    const error = element("div", "sa-var-manager-dialog-error", "");
    form.appendChild(element("div", "sa-var-manager-label", msg("name")));
    form.appendChild(nameInput);
    form.appendChild(element("div", "sa-var-manager-label", msg("scope")));
    form.appendChild(scopeDropdown.element);
    form.appendChild(element("div", "sa-var-manager-label", msg("new-data-type")));
    form.appendChild(typeDropdown.element);
    form.appendChild(error);
    const create = () => {
      const name = nameInput.value.trim();
      if (!name) {
        error.textContent = msg("name-required");
        nameInput.focus();
        return;
      }
      const scope = scopeDropdown.getValue();
      const type = typeDropdown.getValue();
      if (type === "cloud" && scope !== "global") return;
      const target = scope === "global" ? vm.runtime.getTargetForStage() : getSelectedTarget();
      if (!target) return;
      if (target.isStage && scope === "local") return;
      if (Object.values(target.variables).some((variable) => variable.name === name)) {
        error.textContent = msg("name-exists");
        return;
      }
      const id = `sa-var-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const isList = type === "list";
      const isCloud = type === "cloud";
      const typeValue = isList ? "list" : "";
      const workspace = Blockly.getMainWorkspace();
      const editingTarget = vm.runtime.getEditingTarget();
      if (workspace && (target.isStage || (editingTarget && target.id === editingTarget.id))) {
        workspace.createVariable(name, typeValue, id, !target.isStage, isCloud);
      } else {
        target.createVariable(id, name, typeValue, isCloud);
        vm.emitWorkspaceUpdate();
      }
      section = isCloud ? "cloud" : isList ? "lists" : "variables";
      selectedId = id;
      closeDialog();
      renderAll();
    };
    nameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        create();
      }
    });
    showDialog(msg("new-data"), form, [
      {label: msg("cancel"), onClick: closeDialog},
      {label: msg("create"), kind: "primary", onClick: create},
    ]);
  });

  /* ------------------------------------------------------------------ */
  /* Live updates                                                         */
  /* ------------------------------------------------------------------ */

  const refreshLive = () => {
    if (!varWindow.isOpen) return;
    const signature = getTargets().map((target) => `${target.id}:${target.getName()}`).join("|");
    if (signature !== targetSignature) refreshTargets();
    const entries = getFilteredEntries();
    const ids = entries.map((entry) => entry.id).join(",");
    if (ids !== renderedIds) {
      updateNav();
      renderList();
      renderDetail();
      return;
    }
    updateNav();
    for (const entry of entries) {
      const row = listElement.querySelector(`[data-id="${entry.id}"]`);
      if (!row) continue;
      const nameElement = row.querySelector(".sa-var-manager-row-name");
      const valueElement = row.querySelector(".sa-var-manager-row-value");
      if (nameElement && nameElement.textContent !== entry.variable.name) {
        nameElement.textContent = entry.variable.name;
      }
      const preview = formatValue(entry);
      if (valueElement && valueElement.textContent !== preview) {
        valueElement.textContent = preview;
      }
      const eye = row.querySelector(".sa-var-manager-row-eye");
      if (eye) {
        const active = isMonitored(entry.id);
        setIconName(eye, active ? "eye" : "eye-off");
        eye.classList.toggle("active", active);
      }
    }
    const entry = getEntry(selectedId);
    if (entry) {
      const blockUses = msg("block-uses", {num: countBlockUses(entry.id)});
      const scopeLabel = entry.scope === "global" ? msg("global") : getTargetLabel(entry.target);
      detailSubtitle.textContent = `${scopeLabel} 路 ${blockUses}`;
      monitorCheckbox.checked = isMonitored(entry.id);
      if (detailName.textContent !== entry.variable.name) {
        detailName.textContent = entry.variable.name;
      }
      if (!entry.isList && document.activeElement !== valueInput) {
        const text = String(entry.variable.value);
        if (valueInput.value !== text) valueInput.value = text;
      }
      if (entry.isList && !listItems.contains(document.activeElement)) {
        const current = Array.from(listItems.querySelectorAll("input")).map(
          (input) => input.value
        );
        const value = Array.isArray(entry.variable.value) ? entry.variable.value : [];
        if (JSON.stringify(current) !== JSON.stringify(value.map(String))) {
          renderListItems(entry);
        }
      }
    }
  };

  setInterval(refreshLive, 400);

  vm.runtime.on("PROJECT_LOADED", () => {
    targetSignature = "";
    renderedIds = "";
    if (varWindow.isOpen) renderAll();
  });

  addon.self.addEventListener("disabled", () => {
    varWindow.close();
  });

  const openWindow = () => {
    const editing = vm.runtime.getEditingTarget();
    if (editing && editing.id && !getTargets().some((target) => target.id === selectedTargetId)) {
      selectedTargetId = editing.id;
    }
    targetSignature = "";
    renderedIds = "";
    varWindow.open();
    refreshTargets();
    renderAll();
  };

  addon.tab.addMenuItem({
    id: "variableManager",
    label: msg("window-title"),
    order: 20,
    onClick: openWindow,
  });
}
