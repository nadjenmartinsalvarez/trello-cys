import { select, create } from "./reusable.js";
import { onSessionChange } from "./session.js";
import { Toast } from "https://cdn.jsdelivr.net/npm/bootstrap@6.0.0-alpha.2/dist/js/bootstrap.bundle.min.js";

class NotificationManager {
  constructor(drawer, list, counter, toastContainer) {
    this.drawer = drawer;
    this.list = list;
    this.counter = counter;
    this.toastContainer = toastContainer;
    this.notificationsArray = [];
    this.knownIds = new Set();
    this.intervalId = null;

    //Al abrir el drawer se marcan todas como leídas
    this.drawer.addEventListener("shown.bs.drawer", () => {
      this.handleOpen();
    });

    onSessionChange((isLoggedIn) => {
      if (isLoggedIn) {
        this.start();
      } else {
        this.stop();
      }
    });
  }

  start() {
    this.stop();
    this.loadNotifications();
    this.intervalId = setInterval(() => {
      this.loadNotifications();
    }, 10000);
  }

  stop() {
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.notificationsArray = [];
    this.knownIds.clear();
    this.renderList();
    this.renderCounter();
  }

  async loadNotifications() {
    try {
      const response = await fetch("./api/getNotifications.php");
      const result = await response.json();

      if (!response.ok) {
        return;
      }

      this.notificationsArray = result;
      this.renderList();
      this.renderCounter();

      //Solo sale toast de las que no se han leído y no se han enseñado ya
      result.forEach((eachNotification) => {
        if (!eachNotification.notificationRead && !this.knownIds.has(eachNotification.notificationId)) {
          this.showToast(eachNotification);
        }
        this.knownIds.add(eachNotification.notificationId);
      });
    } catch (error) {
      console.error("Error cargando notificaciones:", error);
    }
  }

  async handleOpen() {
    try {
      const response = await fetch("./api/readNotifications.php", {
        method: "POST"
      });

      if (!response.ok) {
        return;
      }

      this.notificationsArray.forEach((eachNotification) => {
        eachNotification.notificationRead = true;
      });
      this.renderCounter();
    } catch (error) {
      console.error("Error marcando notificaciones:", error);
    }
  }

  renderList() {
    this.list.replaceChildren();

    if (this.notificationsArray.length === 0) {
      const emptyItem = create("li");
      emptyItem.className = "list-group-item fg-2";
      emptyItem.textContent = "No tienes notificaciones";
      this.list.append(emptyItem);
      return;
    }

    this.notificationsArray.forEach((eachNotification) => {
      const link = create("a");
      link.className = "list-group-item list-group-item-action vstack gap-1";
      link.href = `project.html?id=${encodeURIComponent(eachNotification.notificationProjectId)}`;

      const text = create("span");
      text.textContent = eachNotification.notificationText;
      if (!eachNotification.notificationRead) {
        text.classList.add("fw-semibold");
      }

      const date = create("small");
      date.className = "fg-2";
      date.textContent = new Date(eachNotification.notificationCreatedAt).toLocaleString("es-ES");

      link.append(text, date);
      this.list.append(link);
    });
  }

  renderCounter() {
    const unreadCount = this.notificationsArray.filter(
      (eachNotification) => !eachNotification.notificationRead
    ).length;

    this.counter.textContent = unreadCount;
    this.counter.classList.toggle("d-none", unreadCount === 0);
  }

  showToast(eachNotification) {
    const toast = create("div");
    toast.className = "toast theme-primary";
    toast.setAttribute("role", "alert");
    toast.setAttribute("aria-live", "assertive");
    toast.setAttribute("aria-atomic", "true");

    const header = create("div");
    header.className = "toast-header";

    const title = create("strong");
    title.className = "me-auto";
    title.textContent = "Nueva invitación";

    const closeButton = create("button");
    closeButton.type = "button";
    closeButton.className = "btn-close";
    closeButton.setAttribute("data-bs-dismiss", "toast");
    closeButton.setAttribute("aria-label", "Cerrar");

    const body = create("div");
    body.className = "toast-body";
    body.textContent = eachNotification.notificationText;

    header.append(title, closeButton);
    toast.append(header, body);
    this.toastContainer.append(toast);

    //Cuando se oculta se quita del DOM para no acumular toasts
    toast.addEventListener("hidden.bs.toast", () => {
      toast.remove();
    });

    Toast.getOrCreateInstance(toast).show();
  }
}

const notificationsDrawer = select("#notifications-drawer");
if (notificationsDrawer) {
  new NotificationManager(
    notificationsDrawer,
    select("#notifications-list"),
    select("#notifications-count"),
    select("#toast-container")
  );
}
