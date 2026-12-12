export default async function createMemoryTab({ debug, addon, console, msg }) {
  const vm = addon.tab.traps.vm;

  const tab = debug.createHeaderTab({
    text: msg("tab-memory"),
    icon: addon.self.getResource("/icons/memory.svg") /* rewritten by pull.js */,
  });

  const content = Object.assign(document.createElement("div"), {
    className: "sa-memory-tab-content",
  });

  const createStatCard = (label, colorClass) => {
    const card = Object.assign(document.createElement("div"), {
      className: "sa-memory-card",
    });
    const labelElement = Object.assign(document.createElement("div"), {
      className: "sa-memory-card-label",
      textContent: label,
    });
    const valueElement = Object.assign(document.createElement("div"), {
      className: `sa-memory-card-value ${colorClass}`,
      textContent: "0",
    });
    card.appendChild(labelElement);
    card.appendChild(valueElement);
    return {card, valueElement};
  };

  const statsGrid = Object.assign(document.createElement("div"), {
    className: "sa-memory-stats",
  });
  const statValues = {
    clones: createStatCard(msg("memory-clones"), "accent"),
    variables: createStatCard(msg("memory-variables"), "data"),
    variableChars: createStatCard(msg("memory-variable-chars"), "plain"),
    lists: createStatCard(msg("memory-lists"), "data"),
    listItems: createStatCard(msg("memory-list-items"), "data"),
  };
  for (const stat of Object.values(statValues)) {
    statsGrid.appendChild(stat.card);
  }

  const createChartCard = (title) => {
    const card = Object.assign(document.createElement("div"), {
      className: "sa-memory-chart-card",
    });
    const header = Object.assign(document.createElement("div"), {
      className: "sa-memory-chart-header",
    });
    const titleElement = Object.assign(document.createElement("h3"), {
      textContent: title,
    });
    const valueElement = Object.assign(document.createElement("span"), {
      className: "sa-memory-chart-value",
      textContent: "0",
    });
    header.appendChild(titleElement);
    header.appendChild(valueElement);

    const body = Object.assign(document.createElement("div"), {
      className: "sa-memory-chart-body",
    });
    const yAxis = Object.assign(document.createElement("div"), {
      className: "sa-memory-y-axis",
    });
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "sa-memory-chart-svg");
    svg.setAttribute("viewBox", "0 0 1000 240");
    svg.setAttribute("preserveAspectRatio", "none");
    const grid = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("class", "sa-memory-chart-line");
    svg.appendChild(grid);
    svg.appendChild(line);
    body.appendChild(yAxis);
    body.appendChild(svg);
    card.appendChild(header);
    card.appendChild(body);

    return {
      card,
      valueElement,
      yAxis,
      grid,
      line,
      history: [],
    };
  };

  const variableChart = createChartCard(msg("memory-variable-data-size"));
  const listChart = createChartCard(msg("memory-list-items-title"));

  content.appendChild(statsGrid);
  content.appendChild(variableChart.card);
  content.appendChild(listChart.card);

  const numberFormatter = new Intl.NumberFormat();
  const formatNumber = (value) => numberFormatter.format(Math.round(value));

  const getOrderedTargets = () => {
    const stage = vm.runtime.getTargetForStage();
    const sprites = vm.runtime.targets.filter((target) => target.isOriginal && !target.isStage);
    return (stage ? [stage] : []).concat(sprites);
  };

  const collectData = () => {
    let variables = 0;
    let variableChars = 0;
    let lists = 0;
    let listItems = 0;
    for (const target of getOrderedTargets()) {
      for (const variable of Object.values(target.variables)) {
        if (variable.type === "broadcast_msg") continue;
        const value = variable.value;
        if (variable.type === "list") {
          lists++;
          listItems += Array.isArray(value) ? value.length : 0;
        } else {
          variables++;
          variableChars += String(value === undefined || value === null ? "" : value).length;
        }
      }
    }
    const clones = vm.runtime.targets.filter((target) => !target.isOriginal).length;
    return {clones, variables, variableChars, lists, listItems};
  };

  const renderChart = (chart, value) => {
    const history = chart.history;
    if (history.length === 0 || history[history.length - 1] !== value) {
      history.push(value);
      if (history.length > 120) history.shift();
    }
    let max = 1000;
    for (const sample of history) {
      if (sample > max) max = sample;
    }
    const step = Math.max(200, Math.ceil(max / 5 / 200) * 200);
    max = step * 5;

    chart.valueElement.textContent = formatNumber(value);
    chart.yAxis.textContent = "";
    for (let i = 5; i >= 0; i--) {
      const label = Object.assign(document.createElement("span"), {
        textContent: formatNumber(step * i),
      });
      chart.yAxis.appendChild(label);
    }

    chart.grid.textContent = "";
    for (let i = 0; i <= 5; i++) {
      const y = (i / 5) * 240;
      const gridLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
      gridLine.setAttribute("x1", "0");
      gridLine.setAttribute("x2", "1000");
      gridLine.setAttribute("y1", String(y));
      gridLine.setAttribute("y2", String(y));
      gridLine.setAttribute("class", "sa-memory-grid-line");
      gridLine.setAttribute("vector-effect", "non-scaling-stroke");
      chart.grid.appendChild(gridLine);
    }

    const points = [];
    if (history.length === 0) {
      points.push("0,240", "1000,240");
    } else if (history.length === 1) {
      const y = 240 - (history[0] / max) * 240;
      points.push(`0,${y}`, `1000,${y}`);
    } else {
      for (let i = 0; i < history.length; i++) {
        const x = (i / (history.length - 1)) * 1000;
        const y = 240 - (history[i] / max) * 240;
        points.push(`${x},${y}`);
      }
    }
    chart.line.setAttribute("points", points.join(" "));
  };

  const sample = () => {
    const data = collectData();
    statValues.clones.valueElement.textContent = formatNumber(data.clones);
    statValues.variables.valueElement.textContent = formatNumber(data.variables);
    statValues.variableChars.valueElement.textContent = formatNumber(data.variableChars);
    statValues.lists.valueElement.textContent = formatNumber(data.lists);
    statValues.listItems.valueElement.textContent = formatNumber(data.listItems);
    renderChart(variableChart, data.variableChars);
    renderChart(listChart, data.listItems);
  };

  let visible = false;
  let interval = null;
  const start = () => {
    sample();
    if (interval) clearInterval(interval);
    interval = setInterval(() => {
      if (visible) sample();
    }, 250);
  };
  const show = () => {
    visible = true;
    start();
  };
  const hide = () => {
    visible = false;
  };

  start();

  return {
    tab,
    content,
    buttons: [],
    show,
    hide,
  };
}
