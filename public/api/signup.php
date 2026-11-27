<?php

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

  if ($collection->findOne(["username" => $username])) {
    http_response_code(409);
    echo json_encode([
      "success" => false,
      "message" => "Nombre de usuario en uso"
    ]);
    exit;
  }

  $collection->insertOne([
    "username" => $username,
    "password" => password_hash($password, PASSWORD_DEFAULT),
    "admin" => false
  ]);
  http_response_code(201);
  echo json_encode(["success" => true]);
} catch (\Throwable $e) {
  error_log($e->getMessage());

  http_response_code(500);
  echo json_encode([
    "success" => false,
    "message" => "Ocurrió un error interno"
  ]);
  exit;
}
