<?php

namespace App;

use RuntimeException;

class AuthService
{
  public function signup(string $username, string $password): void
  {
    $username = trim($username);

    if ($username === "" || $password === "") {
      throw new RuntimeException("Completa todos los campos", 400);
    }

    $users = Database::getCollection("users");

    if ($users->findOne(["username" => $username])) {
      throw new RuntimeException("Nombre de usuario en uso", 409);
    }

    $users->insertOne([
      "username" => $username,
      "password" => password_hash($password, PASSWORD_DEFAULT),
      "admin" => false
    ]);
  }
  private function startSession(): void
  {
    if (session_status() !== PHP_SESSION_ACTIVE) {
      session_start();
    }
  }
  public function getSessionUser(): ?array
  {
    $this->startSession();

    if (!isset($_SESSION["userId"])) {
      return null;
    }

    return [
      "userId" => $_SESSION["userId"],
      "username" => $_SESSION["username"],
      "admin" => $_SESSION["admin"] ?? false
    ];
  }
  //Igual que getSessionUser pero lanza error si no hay sesión activa
  public function requireSessionUser(): array
  {
    $user = $this->getSessionUser();

    if ($user === null) {
      throw new RuntimeException("No autorizado", 401);
    }

    return $user;
  }
  public function login(string $username, string $password): array
  {
    $username = trim($username);

    if ($username === "" || $password === "") {
      throw new RuntimeException("Completa todos los campos", 400);
    }

    $users = Database::getCollection("users");
    $user = $users->findOne(["username" => $username]);

    if (!$user || !password_verify($password, $user["password"])) {
      throw new RuntimeException("Usuario o contraseña incorrectos", 401);
    }

    $this->startSession();
    session_regenerate_id(true);

    $_SESSION["userId"] = (string) $user["_id"];
    $_SESSION["username"] = (string) $user["username"];
    $_SESSION["admin"] = (bool) ($user["admin"] ?? false);

    return [
      "username" => $_SESSION["username"],
      "admin" => $_SESSION["admin"]
    ];
  }
  public function logout(): void
  {
    $this->startSession();
    $_SESSION = [];
    session_destroy();
  }
}
