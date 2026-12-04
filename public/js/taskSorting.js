import { select } from "./reusable.js";

const response = fetch("");
const result = response.json();

const todoList = select("#todo-list");
const doList = select("#do-list");
const doneList = select("#done-list");

new Sortable(todoList, {
  group: "shared",
  animation: 150
});

new Sortable(doList, {
  group: "shared",
  animation: 150
});

new Sortable(doneList, {
  group: "shared",
  animation: 150
});