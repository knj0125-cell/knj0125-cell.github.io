const filters = document.querySelector(".filters");
const tabs = Array.from(filters.querySelectorAll('[role="tab"]'));
const regions = filters.querySelectorAll("[data-region]");
const search = filters.querySelector("input");
const yearChoice = filters.querySelector("select");
const statusText = document.querySelector("#result");
const empty = document.querySelector("#empty");
const normalize = value => value.toLowerCase().replace(/[\s‐–-]+/g, "");
const papers = Array.from(document.querySelectorAll(".year .paper"), paper => {
  const year = paper.closest(".year").dataset.year;
  const info = paper.querySelector(".paper-info");
  const text = normalize(year + paper.dataset.region + paper.dataset.type + info.textContent + (paper.dataset.alternate || ""));
  return {paper, year, text};
});

function showResults() {
  const terms = search.value.trim().split(/\s+/).map(normalize);
  const panel = document.querySelector('[role="tabpanel"]:not([hidden])');
  const region = filters.querySelector('[aria-pressed="true"]').dataset.region;
  let count = 0;
  for (const {paper, text, year} of papers) {
    paper.hidden = !panel.contains(paper) || (region && paper.dataset.region !== region) ||
      (yearChoice.value && yearChoice.value !== year) || !terms.every(term => text.includes(term));
    if (!paper.hidden) count++;
  }
  for (const year of panel.querySelectorAll(".year")) {
    year.hidden = !year.querySelector(".paper:not([hidden])");
  }
  for (const group of panel.querySelectorAll(".publication-group")) {
    const matches = group.querySelectorAll(".paper:not([hidden])").length;
    group.hidden = matches === 0;
    group.querySelector("small").textContent = matches + "편";
  }
  statusText.textContent = count + "편";
  empty.hidden = count !== 0;
  if (filters.getBoundingClientRect().top < 0) filters.scrollIntoView();
}

function selectGroup(tab, regionButton) {
  const years = new Set();
  for (const button of tabs) {
    const active = button === tab;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
    document.getElementById(button.getAttribute("aria-controls")).hidden = !active;
  }
  for (const button of regions) {
    button.setAttribute("aria-pressed", String(button === regionButton));
  }
  const panel = document.getElementById(tab.getAttribute("aria-controls"));
  const region = regionButton.dataset.region;
  for (const group of panel.querySelectorAll(".publication-group")) {
    if (!region || group.dataset.region === region) {
      for (const year of group.querySelectorAll(".year")) years.add(year.dataset.year);
    }
  }
  const previous = yearChoice.value;
  yearChoice.replaceChildren(new Option("모든 연도", ""));
  for (const year of Array.from(years).sort().reverse()) yearChoice.add(new Option(year));
  if (years.has(previous)) yearChoice.value = previous;
  showResults();
}

for (const tab of tabs) {
  tab.addEventListener("click", () => selectGroup(tab, filters.querySelector('[aria-pressed="true"]')));
  tab.addEventListener("keydown", event => {
    const index = tabs.indexOf(tab);
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].click();
    tabs[next].focus();
  });
}
for (const button of regions) {
  button.addEventListener("click", () => selectGroup(filters.querySelector('[aria-selected="true"]'), button));
}
empty.querySelector("button").addEventListener("click", () => {
  search.value = "";
  yearChoice.value = "";
  selectGroup(filters.querySelector('[aria-selected="true"]'), regions[0]);
  search.focus();
});
search.addEventListener("input", showResults);
yearChoice.addEventListener("change", showResults);
filters.hidden = false;
selectGroup(tabs[0], regions[0]);
