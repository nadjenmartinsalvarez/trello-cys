export { select, selectAll, create };

function select(selection) {
  return document.querySelector(selection);
}

function selectAll(selection) {
  return document.querySelectorAll(selection);
}

function create(selection) {
  return document.createElement(selection);
}