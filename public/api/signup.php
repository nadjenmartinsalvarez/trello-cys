<?php

require_once __DIR__ . '/../../vendor/autoload.php';

use App\AuthService;
use App\Http;

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
  Http::json(["success" => false, "message" => "Método no permitido"], 405);
}

try {
  $auth = new AuthService();
  $auth->signup(
    $_POST["username"] ?? "",
    $_POST["password"] ?? ""
  );

  Http::json([
    "success" => true,
    "message" => "Cuenta creada correctamente"
  ], 201);

} catch (\RuntimeException $e) {
  Http::json([
    "success" => false,
    "message" => $e->getMessage()
  ], $e->getCode() ?: 400);

} catch (\Throwable $e) {
  error_log($e->getMessage());

  Http::json([
    "success" => false,
    "message" => "Ocurrió un error interno"
  ], 500);
}
