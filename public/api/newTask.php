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

  $result = $tasks->createTask(
    $user["userId"],
    $_POST["projectId"] ?? "",
    $_POST["title"] ?? "",
    $_POST["description"] ?? "",
    (array) ($_POST["checklist"] ?? [])
  );

  Http::json([
    "success" => true,
    "taskId" => $result["taskId"]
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
