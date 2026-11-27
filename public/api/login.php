<?php

session_start();
require_once __DIR__ . '/../../vendor/autoload.php';
header("Content-Type: application/json; charset=utf-8");

$username = trim($_POST["username"] ?? "");
$password = $_POST["password"] ?? "";

if ($username === "" || $password === "") {
  http_response_code(400);
  echo json_encode([
    "success" => false,
    "message" => "Completa todos los campos"
  ]);
  exit;
}

try {
  $client = new MongoDB\Client(getenv("MONGODB_URI"));
  $collection = $client->selectCollection(
    getenv("MONGODB_DATABASE"),
    "users"
  );

  $user = $collection->findOne(["username" => $username]);

  if ($user === null || !password_verify($password, $user["password"])) {
    http_response_code(401);
    echo json_encode([
      "success" => false,
      "message" => "Nombre de usuario o contraseña incorrectos"
    ]);
    exit;
  }
  session_regenerate_id(true);
  $_SESSION["user_id"] = (string) $user["_id"];
  $_SESSION["username"] = $username;
  $_SESSION["admin"] = isset($user["admin"]) && $user["admin"] === true;
  echo json_encode([
    "success" => true,
    "admin" => $_SESSION["admin"],
    "username" => $username
  ]);
} catch (\Throwable $e) {
  error_log($e->getMessage());

  http_response_code(500);
  echo json_encode([
    "success" => false,
    "message" => "Ocurrió un error interno"
  ]);
  exit;
}
