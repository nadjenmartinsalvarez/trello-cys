<?php

require_once __DIR__ . '/../../vendor/autoload.php';

use App\AuthService;
use App\Http;
use App\TaskService;

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
  Http::json(["success" => false, "message" => "Método no permitido"], 405);
}

try {
  $auth = new AuthService();
  $user = $auth->requireSessionUser();

  $tasks = new TaskService();

  $tasks->shareTask(
    $user["userId"],
    $_POST["taskId"] ?? "",
    $_POST["username"] ?? ""
  );

  Http::json([
    "success" => true,
    "message" => "Tarea compartida correctamente"
  ]);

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
