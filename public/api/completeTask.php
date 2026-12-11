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

  //Si no llega checklistIndex es una tarea normal (sin checklist)
  $checklistIndex = ($_POST["checklistIndex"] ?? "") === "" ? null : (int) $_POST["checklistIndex"];

  $tasks->completeTask(
    $user["userId"],
    $_POST["taskId"] ?? "",
    $checklistIndex,
    ($_POST["done"] ?? "") === "true"
  );

  Http::json(["success" => true]);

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
