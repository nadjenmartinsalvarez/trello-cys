import { select, create } from "./reusable.js";
import { onSessionChange } from "./session.js";

class ProjectManager {
  constructor(list, form, dialog, message, formMessage) {
    this.list = list;
    this.form = form;
    this.dialog = dialog;
    this.message = message;
    this.formMessage = formMessage;

    this.form.addEventListener("submit", (event) => {
      this.handleSubmit(event);
    });

    onSessionChange((isLoggedIn) => {
      if (isLoggedIn) {
        this.loadProjects();
      }
    });
  }

  showMessage(text) {
    this.message.textContent = text;
    this.message.classList.toggle("d-none", text === "");
  }

  showFormMessage(text) {
    this.formMessage.textContent = text;
    this.formMessage.classList.toggle("d-none", text === "");
  }

  async loadProjects() {
    try {
      const response = await fetch("./api/getProjects.php");
      const result = await response.json();

      if (!response.ok) {
        this.list.replaceChildren();
        this.showMessage(result.message ?? "No se pudieron cargar los proyectos");
        return;
      }

      this.showMessage("");
      this.list.replaceChildren();

      if (result.length === 0) {
        const emptyItem = create("li");
        emptyItem.className = "list-group-item fg-2";
        emptyItem.textContent = "Todavía no tienes proyectos";
        this.list.append(emptyItem);
        return;
      }

      result.forEach((eachProject) => {
        this.renderProject(eachProject);
      });
    } catch (error) {
      console.error(error);
      this.showMessage("No se pudo contactar con el servidor");
    }
  }

  renderProject(eachProject) {
    const item = create("li");
    item.className = "list-group-item d-flex align-items-center gap-2";

    const link = create("a");
    link.className = "flex-grow-1 d-flex justify-content-between align-items-center gap-3";
    link.href = `project.html?id=${encodeURIComponent(eachProject.projectId)}`;

    const name = create("span");
    name.className = "fw-semibold";
    name.textContent = eachProject.projectName;

    const info = create("span");
    info.className = "d-flex align-items-center gap-2";

    if (!eachProject.projectIsOwner) {
      const badge = create("span");
      badge.className = "badge theme-secondary";
      badge.textContent = "Compartido";
      info.append(badge);
    }

    const date = create("small");
    date.className = "fg-2";
    date.textContent = new Date(eachProject.projectUpdatedAt).toLocaleString("es-ES");
    info.append(date);

    link.append(name, info);
    item.append(link);

    //Solo el propietario puede eliminar el proyecto
    if (eachProject.projectIsOwner) {
      const deleteButton = create("button");
      deleteButton.type = "button";
      deleteButton.className = "btn-subtle theme-danger btn-sm";

      const icon = create("i");
      icon.className = "bi bi-trash";
      deleteButton.append(icon);

      deleteButton.addEventListener("click", () => {
        this.handleDelete(eachProject.projectId);
      });
      item.append(deleteButton);
    }

    this.list.append(item);
  }

  async handleDelete(projectId) {
    const formData = new FormData();
    formData.append("projectId", projectId);

    try {
      const response = await fetch("./api/deleteProject.php", {
        method: "POST",
        body: formData
      });
      const result = await response.json();

      if (!response.ok) {
        this.showMessage(result.message ?? "No se pudo eliminar el proyecto");
        return;
      }

      this.loadProjects();
    } catch (error) {
      console.error(error);
      this.showMessage("No se pudo contactar con el servidor");
    }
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
        this.showFormMessage(result.message ?? "No se pudo completar la solicitud");
        return;
      }

      this.form.reset();
      this.showFormMessage("");
      this.dialog.close();
      this.loadProjects();
    } catch (error) {
      console.error(error);
      this.showFormMessage("No se pudo contactar con el servidor");
    }
  }
}

const projectsList = select("#projects-list");
if (projectsList) {
  new ProjectManager(
    projectsList,
    select("#project-form"),
    select("#project-dialog"),
    select("#projects-message"),
    select("#project-message")
  );
}
