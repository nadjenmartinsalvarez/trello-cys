import { select, selectAll, create } from "./reusable.js";
import { onSessionChange } from "./session.js";

const projectId = new URLSearchParams(window.location.search).get("id");

class TaskBoard {
  constructor(projectId, ideaList, todoList, doList, doneList, message) {
    this.projectId = projectId;
    //La posición en el array es el status de la tarea (0 idea, 1 todo, 2 doing, 3 done)
    this.lists = [ideaList, todoList, doList, doneList];
    this.message = message;
    this.isOwner = false;
    this.sortableReady = false;
    this.checkCount = 0;

    this.newTaskForm = select("#new-task-form");
    this.newTaskDialog = select("#new-task-dialog");
    this.newTaskMessage = select("#new-task-message");
    this.subtasksList = select("#subtasks-list");
    this.shareForm = select("#share-form");
    this.shareDialog = select("#share-dialog");
    this.shareMessage = select("#share-message");

    this.newTaskForm.elements.projectId.value = this.projectId ?? "";

    this.newTaskForm.addEventListener("submit", (event) => {
      this.handleFormSubmit(event, this.newTaskForm, this.newTaskDialog, this.newTaskMessage);
    });
    this.shareForm.addEventListener("submit", (event) => {
      this.handleFormSubmit(event, this.shareForm, this.shareDialog, this.shareMessage);
    });
    select("#add-subtask").addEventListener("click", () => {
      this.addSubtask();
    });

    onSessionChange((isLoggedIn) => {
      if (isLoggedIn) {
        this.loadBoard();
      }
    });
  }

  showMessage(text) {
    this.message.textContent = text;
    this.message.classList.toggle("d-none", text === "");
  }


  async loadBoard() {
    if (!this.projectId) {
      this.showMessage("No se ha indicado ningún proyecto");
      return;
    }

    const projectLoaded = await this.loadProject();

    if (projectLoaded) {
      this.setupSortable();
      this.loadTasks();
    }
  }

  async loadProject() {
    try {
      const response = await fetch(`./api/getProject.php?projectId=${encodeURIComponent(this.projectId)}`);
      const result = await response.json();

      if (!response.ok) {
        this.showMessage(result.message ?? "No se pudo cargar el proyecto");
        return false;
      }

      this.isOwner = result.projectIsOwner;
      select("#project-name").textContent = result.projectName;
      document.title = `${result.projectName} — Taskarp`;

      //Los botones solo para el propietario están ocultos por defecto
      selectAll(".owner-only").forEach((el) => {
        el.classList.toggle("d-none", !this.isOwner);
      });

      this.showMessage("");
      return true;
    } catch (error) {
      console.error(error);
      this.showMessage("No se pudo contactar con el servidor");
      return false;
    }
  }

  async loadTasks() {
    try {
      const response = await fetch(`./api/getTasks.php?projectId=${encodeURIComponent(this.projectId)}`);
      const result = await response.json();

      if (!response.ok) {
        this.showMessage(result.message ?? "No se pudieron cargar las tareas");
        return;
      }

      this.lists.forEach((eachList) => {
        eachList.replaceChildren();
      });

      result.forEach((eachTask) => {
        this.renderTask(eachTask);
      });
    } catch (error) {
      console.error(error);
      this.showMessage("No se pudo contactar con el servidor");
    }
  }

  renderTask(eachTask) {
    const item = create("li");
    item.className = "list-group-item vstack gap-2";
    item.dataset.taskId = eachTask.taskId;

    const title = create("div");
    title.className = "fw-semibold";
    title.textContent = eachTask.taskTitle;
    item.append(title);

    if (eachTask.taskDescription !== "") {
      const description = create("div");
      description.className = "fs-sm fg-2";
      description.textContent = eachTask.taskDescription;
      item.append(description);
    }

    //Switch de tarea completada en todas las tareas, solo el propietario puede cambiarlo
    title.classList.toggle("text-decoration-line-through", eachTask.taskDone);
    item.append(
      this.createCheckbox("Completada", eachTask.taskDone, (checkbox) => {
        this.handleComplete(eachTask.taskId, null, checkbox, title);
      }, true, !this.isOwner)
    );

    //Sub-tareas: un checkbox por cada elemento, cualquiera con la tarea puede marcarlas
    eachTask.taskChecklist.forEach((eachItem, index) => {
      item.append(
        this.createCheckbox(eachItem.text, eachItem.done, (checkbox) => {
          this.handleComplete(eachTask.taskId, index, checkbox);
        })
      );
    });

    if (eachTask.taskAssignedUsers.length > 0) {
      const assigned = create("div");
      assigned.className = "fs-sm fg-2";
      assigned.textContent = "Compartida con: " + eachTask.taskAssignedUsers.map(
        (eachUser) => eachUser.username
      ).join(", ");
      item.append(assigned);
    }

    //Solo el propietario puede compartir y eliminar
    if (this.isOwner) {
      const buttons = create("div");
      buttons.className = "d-flex gap-2";

      const shareButton = create("button");
      shareButton.type = "button";
      shareButton.className = "btn-subtle theme-secondary btn-sm";
      shareButton.textContent = "Compartir";
      shareButton.addEventListener("click", () => {
        this.openShareDialog(eachTask.taskId);
      });

      const deleteButton = create("button");
      deleteButton.type = "button";
      deleteButton.className = "btn-subtle theme-danger btn-sm";
      deleteButton.addEventListener("click", () => {
        this.handleDelete(eachTask.taskId);
      });

      const deleteIcon = create("i");
      deleteIcon.className = "bi bi-trash";
      deleteButton.append(deleteIcon);

      buttons.append(shareButton, deleteButton);
      item.append(buttons);
    }

    this.lists[eachTask.taskStatus].append(item);
  }

  createCheckbox(text, isDone, onChange, isSwitch = false, isDisabled = false) {
    const field = create("div");
    field.className = "form-field";

    const checkbox = create("input");
    checkbox.type = "checkbox";
    if (!isSwitch) {
      checkbox.className = "check";
    }
    checkbox.id = `check-${this.checkCount++}`;
    checkbox.checked = isDone;
    checkbox.disabled = isDisabled;

    const label = create("label");
    label.htmlFor = checkbox.id;
    label.textContent = text;

    checkbox.addEventListener("change", () => {
      onChange(checkbox);
    });

    if (isSwitch) {
      //En Bootstrap 6 el switch es un contenedor .switch con el input dentro
      const switchWrapper = create("div");
      switchWrapper.className = "switch";
      switchWrapper.append(checkbox);
      field.append(switchWrapper, label);
    } else {
      field.append(checkbox, label);
    }

    return field;
  }


  async handleComplete(taskId, checklistIndex, checkbox, title = null) {
    const formData = new FormData();
    formData.append("taskId", taskId);
    formData.append("done", checkbox.checked);
    if (checklistIndex !== null) {
      formData.append("checklistIndex", checklistIndex);
    }

    try {
      const response = await fetch("./api/completeTask.php", {
        method: "POST",
        body: formData
      });
      const result = await response.json();

      if (!response.ok) {
        //Si falla se devuelve el checkbox a como estaba
        checkbox.checked = !checkbox.checked;
        this.showMessage(result.message ?? "No se pudo completar la solicitud");
        return;
      }

      //Si es la tarea en general se tacha o destacha el título
      if (title) {
        title.classList.toggle("text-decoration-line-through", checkbox.checked);
      }

      this.showMessage("");
    } catch (error) {
      console.error(error);
      checkbox.checked = !checkbox.checked;
      this.showMessage("No se pudo contactar con el servidor");
    }
  }

  async handleDelete(taskId) {
    const formData = new FormData();
    formData.append("taskId", taskId);

    try {
      const response = await fetch("./api/deleteTask.php", {
        method: "POST",
        body: formData
      });
      const result = await response.json();

      if (!response.ok) {
        this.showMessage(result.message ?? "No se pudo eliminar la tarea");
        return;
      }

      this.showMessage("");
      this.loadTasks();
    } catch (error) {
      console.error(error);
      this.showMessage("No se pudo contactar con el servidor");
    }
  }

  setupSortable() {
    if (this.sortableReady) {
      return;
    }
    this.sortableReady = true;

    this.lists.forEach((eachList) => {
      new Sortable(eachList, {
        group: "shared",
        animation: 150,
        sort: false, //El orden dentro de una lista no se guarda, solo el cambio de lista
        disabled: !this.isOwner, //Solo el propietario puede mover tareas
        filter: ".check, .switch, label, button",
        preventOnFilter: false,
        onEnd: (event) => {
          this.handleMove(event);
        }
      });
    });
  }

  async handleMove(event) {
    if (event.from === event.to) {
      return;
    }

    const formData = new FormData();
    formData.append("taskId", event.item.dataset.taskId);
    formData.append("status", event.to.dataset.status);

    try {
      const response = await fetch("./api/moveTask.php", {
        method: "POST",
        body: formData
      });
      const result = await response.json();

      if (!response.ok) {
        this.showMessage(result.message ?? "No se pudo mover la tarea");
      } else {
        this.showMessage("");
      }
    } catch (error) {
      console.error(error);
      this.showMessage("No se pudo contactar con el servidor");
    }

    //Se vuelve a pintar todo para que quede como está en la base de datos
    this.loadTasks();
  }

  addSubtask() {
    const row = create("div");
    row.className = "hstack gap-2";

    const input = create("input");
    input.type = "text";
    input.name = "checklist[]";
    input.className = "form-control";
    input.placeholder = "Texto de la sub-tarea";

    const deleteButton = create("button");
    deleteButton.type = "button";
    deleteButton.className = "btn-outline theme-danger";

    const deleteIcon = create("i");
    deleteIcon.className = "bi bi-trash";
    deleteButton.append(deleteIcon);

    deleteButton.addEventListener("click", () => {
      row.remove();
    });

    row.append(input, deleteButton);
    this.subtasksList.append(row);
    input.focus();
  }

  openShareDialog(taskId) {
    this.shareForm.elements.taskId.value = taskId;
    this.shareMessage.classList.add("d-none");
    this.shareDialog.showModal();
  }

  async handleFormSubmit(event, form, dialog, message) {
    event.preventDefault();

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form)
      });

      const result = await response.json();

      if (!response.ok) {
        message.textContent = result.message ?? "No se pudo completar la solicitud";
        message.classList.remove("d-none");
        return;
      }

      form.reset();
      this.subtasksList.replaceChildren(); //Quita los inputs de sub-tarea que se hayan añadido
      message.textContent = "";
      message.classList.add("d-none");
      dialog.close();
      this.loadTasks();
    } catch (error) {
      console.error(error);
      message.textContent = "No se pudo contactar con el servidor";
      message.classList.remove("d-none");
    }
  }
}

new TaskBoard(
  projectId,
  select("#idea-list"),
  select("#todo-list"),
  select("#do-list"),
  select("#done-list"),
  select("#board-message")
);
