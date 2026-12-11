import { select } from "./reusable.js";
import { taskBoard } from "./taskSorting.js";

class TaskForm {
  constructor(form, dialog, message) {
    this.form = form;
    this.dialog = dialog;
    this.message = message;

    this.form.addEventListener("submit", (event) => {
      this.handleSubmit(event);
    });
  }

  async handleSubmit(event) {
    event.preventDefault();

    try {
      const response = await fetch(this.form.action, {
        method: "POST",
        body: new FormData(this.form)
      });

      const result = await response.json();

      if (!response.ok) {
        this.message.textContent = result.message ?? "No se pudo completar la solicitud";
        this.message.classList.remove("d-none");
        return;
      }

      this.form.reset();
      this.message.textContent = "";
      this.message.classList.add("d-none");
      this.dialog.close();
      taskBoard.loadTasks();
    } catch (error) {
      console.error(error);
      this.message.textContent = "No se pudo contactar con el servidor";
      this.message.classList.remove("d-none");
    }
  }
}

const newTaskForm = select("#new-task-form");
const shareForm = select("#share-form");

if (newTaskForm) {
  newTaskForm.elements.projectId.value = taskBoard.projectId ?? "";
  new TaskForm(newTaskForm, select("#new-task-dialog"), select("#new-task-message"));
}

if (shareForm) {
  new TaskForm(shareForm, select("#share-dialog"), select("#share-message"));

  //Los botones de compartir se crean al pintar cada tarea, por eso se escucha en document
  document.addEventListener("click", (event) => {
    const shareButton = event.target.closest(".share-button");

    if (shareButton) {
      shareForm.elements.taskId.value = shareButton.dataset.taskId;
      select("#share-message").classList.add("d-none");
      select("#share-dialog").showModal();
    }
  });
}
