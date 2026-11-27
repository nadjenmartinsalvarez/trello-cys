import { select, selectAll, create } from "./reusable";

class SessionManager {
  constructor(form, loggedViews, unloggedViews, message, logoutButton) {
    this.form = form;
    this.loggedViews = loggedViews;
    this.unloggedViews = unloggedViews;
    this.message = message;

    this.form.addEventListener("submit", (event) => {
      this.handleSubmit(event);
    });

    logoutButton.addEventListener("click", () => {
      this.handleLogout();
    });

    this.checkSession();
  }

  setLoggedViewsInvisible(loggedSelection) {
    this.loggedViews.forEach((loggedInstance) => {
      loggedInstance.classList.toggle("hidden", loggedSelection);
    });
  };

  setUnloggedViewsVisible(classSelect) {
    this.unloggedViews.forEach()
  }

  async handleSubmit(event) {
    event.preventDefault();

    const endpoint = event.submitter?.hasAttribute("formaction")
      ? event.submitter.formAction
      : this.form.action;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body: new FormData(this.form)
      });

      const result = await response.json();

      if (!response.ok) {
        this.message.textContent = result.message ?? "No se pudo completar la solicitud";
        this.message.classList.toggle("hidden");
        return;
      }

      if (endpoint.endsWith("/login.php")) {
        this.guestView.hidden = true;
        this.setLoggedViewsVisible(true);
        this.message.textContent = "";
      }
    } catch {
      this.message.textContent = "No se pudo contactar con el servidor";
    }
  }

  async handleLogout() {
    try {
      const response = await fetch("./api/logout.php", {
        method: "POST"
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        this.message.textContent = "No se pudo cerrar la sesión";
        return;
      }

      this.setLoggedViewsVisible(false);
      this.setAdminViewsVisible(false);
      select("#purchaseHistory")?.classList.add("hidden");
      if (select("#historyButton")) {
        select("#historyButton").textContent = "Ver historial de compras";
      }
    } catch {
      this.message.textContent = "No se pudo contactar con el servidor";
    }
  }

  async checkSession() {
    const response = await fetch("../api/session");
    const result = await response.json();

    this.setLoggedViewsVisible(result.authenticated);
    this.setAdminViewsVisible(result.admin === true);
    setAccountName(result.username);
    if (result.authenticated) {
      await refreshCart();
    }
  }
}

const loginForm = select("#user-form");
if (loginForm) {
  new SessionManager(
    loginForm,
    select("#not-logged"),
    selectAll(".logged"),
    select("#auth-message"),
    select("#logout")
  );
}