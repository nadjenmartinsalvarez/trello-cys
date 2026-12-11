import { select, selectAll, create } from "./reusable.js";
import { onSessionChange } from "./session.js";

const projectId = new URLSearchParams(window.location.search).get("id");

class TaskBoard {
  constructor(projectId, todoList, doList, doneList, message) {
    this.projectId = projectId;
    //La posición en el array es el status de la tarea (0 todo, 1 doing, 2 done)
    this.lists = [todoList, doList, doneList];
    this.message = message;
    this.isOwner = false;
    this.sortableReady = false;
    this.checkCount = 0;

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

    if (eachTask.taskChecklist.length > 0) {
      //Modo checklist: un checkbox por cada elemento
      eachTask.taskChecklist.forEach((eachItem, index) => {
        item.append(
          this.createCheckbox(eachItem.text, eachItem.done, (checkbox) => {
            this.handleComplete(eachTask.taskId, index, checkbox);
          })
        );
      });
    } else {
      item.append(
        this.createCheckbox("Completada", eachTask.taskDone, (checkbox) => {
          this.handleComplete(eachTask.taskId, null, checkbox);
        })
      );
    }

    if (eachTask.taskAssignedUsers.length > 0) {
      const assigned = create("div");
      assigned.className = "fs-sm fg-2";
      assigned.textContent = "Compartida con: " + eachTask.taskAssignedUsers.map(
        (eachUser) => eachUser.username
      ).join(", ");
      item.append(assigned);
    }

    if (this.isOwner) {
      const shareButton = create("button");
      shareButton.type = "button";
      shareButton.className = "share-button btn-subtle theme-secondary btn-sm";
      shareButton.dataset.taskId = eachTask.taskId;
      shareButton.textContent = "Compartir";
      item.append(shareButton);
    }

    this.lists[eachTask.taskStatus].append(item);
  }

  createCheckbox(text, isDone, onChange) {
    const field = create("div");
    field.className = "form-field";

    const checkbox = create("input");
    checkbox.type = "checkbox";
    checkbox.className = "check";
    checkbox.id = `check-${this.checkCount++}`;
    checkbox.checked = isDone;

    const label = create("label");
    label.htmlFor = checkbox.id;
    label.textContent = text;

    checkbox.addEventListener("change", () => {
      onChange(checkbox);
    });

    field.append(checkbox, label);
    return field;
  }

  async handleComplete(taskId, checklistIndex, checkbox) {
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

      this.showMessage("");
    } catch (error) {
      console.error(error);
      checkbox.checked = !checkbox.checked;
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
        filter: ".check, label, button",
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
}

export const taskBoard = new TaskBoard(
  projectId,
  select("#todo-list"),
  select("#do-list"),
  select("#done-list"),
  select("#board-message")
);
