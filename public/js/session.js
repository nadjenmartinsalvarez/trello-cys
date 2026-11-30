import { select, selectAll } from "./reusable.js";

function setAccountName(username) {
  const accountName = select("#account-name");
  if (accountName) {
    accountName.textContent = username || "Cuenta";
  }
}

class SessionManager {
  constructor(form, loggedViews, unloggedViews, message, logoutButton) {
    this.form = form;
    this.loggedViews = loggedViews;
    this.unloggedViews = unloggedViews;
    this.message = message;

    this.form.addEventListener("submit", (event) => {
      this.handleSubmit(event);
    });

    logoutButton?.addEventListener("click", () => {
      this.handleLogout();
    });

    this.checkSession();
  }

  updateViews(isLoggedIn) {
    this.loggedViews.forEach((el) => {
      el.classList.toggle("d-none", !isLoggedIn);
    });

    this.unloggedViews.forEach((el) => {
      el.classList.toggle("d-none", isLoggedIn);
    });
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
        this.message.classList.remove("d-none");
        return;
      }

      if (endpoint.endsWith("/login.php")) {
        this.updateViews(true);
        setAccountName(result.username);
        this.message.textContent = "";
        this.message.classList.add("d-none");
        select("#auth-dialog")?.close();
      } else if (endpoint.endsWith("/signup.php")) {
        this.message.textContent = result.message ?? "Cuenta creada. Ya puedes entrar.";
        this.message.classList.remove("d-none");
      }
    } catch (error) {
      console.error(error);
      this.message.textContent = "No se pudo contactar con el servidor";
      this.message.classList.remove("d-none");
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

      this.updateViews(false);
      setAccountName(null);
      select("#account-dialog")?.close();
    } catch (error) {
      console.error(error);
      this.message.textContent = "No se pudo contactar con el servidor";
    }
  }

  async checkSession() {
    try {
      const response = await fetch("./api/session.php");
      const result = await response.json();

      this.updateViews(Boolean(result.authenticated));
      setAccountName(result.username);
    } catch (error) {
      console.error("Error comprobando sesión:", error);
      this.updateViews(false);
    }
  }
}

const loginForm = select("#user-form");
if (loginForm) {
  new SessionManager(
    loginForm,
    selectAll(".logged"),
    selectAll(".unlogged"),
    select("#auth-message"),
    select("#logout")
  );
}
