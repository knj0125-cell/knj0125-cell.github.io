const filters = document.querySelector(".filters");
const search = filters.querySelector("input");
const yearChoice = filters.querySelector("select");
const buttons = filters.querySelectorAll("button");
const years = document.querySelectorAll(".year");
const statusText = document.querySelector("#result");
const normalize = value => value.toLowerCase().replace(/[\s‐–-]+/g, "");
const papers = Array.from(document.querySelectorAll(".year .paper"), paper => ({
  paper,
  year: paper.closest(".year").querySelector("h2").textContent,
  text: normalize(paper.closest(".year").querySelector("h2").textContent + paper.textContent)
}));

function showResults() {
  const selection = Array.from(filters.querySelectorAll('[aria-pressed="true"]'), button => button.dataset.filter);
  const terms = search.value.trim().split(/\s+/).map(normalize);
  let count = 0;
  for (const {paper, text, year} of papers) {
    const categories = [paper.dataset.region, paper.dataset.type, "전체"];
    paper.hidden = (yearChoice.value !== "" && yearChoice.value !== year) ||
      !selection.every(value => categories.includes(value)) ||
      !terms.every(term => text.includes(term));
    if (!paper.hidden) count++;
  }
  for (const year of years) year.hidden = !year.querySelector(".paper:not([hidden])");
  statusText.textContent = count + "편";
  document.querySelector("#empty").hidden = count !== 0;
  if (filters.getBoundingClientRect().top < 2) filters.scrollIntoView();
}

const group = label => ["국내", "국제"].includes(label) ? "region" : "type";
for (const button of buttons) {
  button.addEventListener("click", () => {
    const label = button.dataset.filter;
    const activate = button.getAttribute("aria-pressed") !== "true";
    for (const other of buttons) {
      if (label === "전체" || group(label) === group(other.dataset.filter)) {
        other.setAttribute("aria-pressed", "false");
      }
    }
    if (label === "전체") {
      search.value = "";
      yearChoice.value = "";
    }
    button.setAttribute("aria-pressed", String(activate));
    buttons[0].setAttribute("aria-pressed", String(!filters.querySelector('button:not([data-filter="전체"])[aria-pressed="true"]')));
    showResults();
  });
}
search.addEventListener("input", showResults);
yearChoice.addEventListener("change", showResults);
filters.hidden = false;
showResults();
